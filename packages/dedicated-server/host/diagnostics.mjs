/* global window, navigator, queueMicrotask */

// Playwright installs this in the dedicated owner, before the first player joins.
export async function installMatchDiagnostics({ roomId, build }) {
	const { game, get, lib, ui, _status } = await import("/noname.js");
	const write = window.nonameWriteMatchDiagnostics;
	const observers = new Map();
	const probes = new Map();
	const lastHands = new Map();
	const dirty = new Set();
	const completed = new WeakSet();
	let active = false, flushing, sequence = 0, checkpointId = 0, timer, probeScheduled = false;
	let rows = [], videoCursor = 0, initialDeckRecorded = false;

	function submit(method, data) {
		// Keep browser-to-Node writes ordered, including exports requested during a flush.
		const result = (flushing ?? Promise.resolve()).then(() => write(method, data));
		flushing = result.catch(() => {});
		return result;
	}

	function record(type, data) {
		if (!active) return;
		const common = { sequence: ++sequence, time: new Date().toISOString(), type };
		try {
			rows.push(JSON.stringify({ ...common, ...data }));
		} catch {
			rows.push(JSON.stringify({ ...common, type: "record-error", source: type }));
		}
		if (rows.length >= 100) void flush().catch(() => {});
		else timer ??= setTimeout(() => { void flush().catch(() => {}); }, 250);
	}

	function flush(sync = false) {
		clearTimeout(timer);
		timer = undefined;
		const batch = rows;
		rows = [];
		return batch.length || sync ? submit("append", { batch, sync }) : flushing;
	}

	function seatOf(player) {
		return player && [...game.players, ...game.dead].includes(player) ? Number(player.dataset.position) + 1 : null;
	}

	function cardInfo(card) {
		return { id: card?.cardid ?? null, name: card?.name, suit: card?.suit, number: card?.number, nature: card?.nature };
	}

	function description(event) {
		if (!event) return null;
		return {
			name: event.name, step: event.step, parent: event.parent?.name, skill: event.skill,
			player: seatOf(event.player), card: event.card?.name, turn: game.phaseNumber, round: game.roundNumber,
		};
	}

	function counts(players) {
		return players.map(player => ({ seat: seatOf(player), hand: player.countCards("h") }));
	}

	function mergeCounts(expected, observed) {
		return expected.map(({ seat, hand }, index) => {
			const view = observed[index];
			const stage = view.hand === null ? "guest-unavailable" : view.hand !== hand ? "guest-hand" : view.badge !== hand ? "guest-badge" : "in-sync";
			return { seat, hostHand: hand, guestHand: view.hand, guestBadge: view.badge, stage };
		});
	}

	function validCounts(entries, length) {
		return Array.isArray(entries) && entries.length === length && entries.every(value =>
			Array.isArray(value) && value.length === 2 && value.every(n => n === null || Number.isSafeInteger(n) && n >= 0));
	}

	function checkpoint(reason, event, players, recipients = [...observers.keys()]) {
		if (!players.length || !recipients.length) return;
		const id = ++checkpointId;
		const expected = counts(players);
		const pending = new Set(recipients.filter(client => !client.closed));
		if (!pending.size) return;
		const expiry = setTimeout(() => {
			probes.delete(id);
			for (const client of pending) {
				record("hand-observation", { checkpoint: id, observer: observers.get(client).seat, status: "missing" });
			}
		}, 5000);
		probes.set(id, { expected, pending, expiry });
		record("checkpoint", { checkpoint: id, reason, event, host: expected });
		const ids = players.map(player => player.playerid);
		for (const client of pending) client.send("dsMatchProbe", roomId, id, ids, reason);
	}

	function dirtyHand(player) {
		if (!player?.playerid || !active) return;
		const cards = new Set(player.getCards("h"));
		const previous = lastHands.get(player) ?? new Set();
		const gained = [...cards].filter(card => !previous.has(card));
		const lost = [...previous].filter(card => !cards.has(card));
		lastHands.set(player, cards);
		if (!gained.length && !lost.length) return;
		record("hand-change", {
			seat: seatOf(player), event: description(_status.event), count: cards.size,
			gained: gained.map(cardInfo), lost: lost.map(cardInfo),
		});
		dirty.add(player);
		if (probeScheduled) return;
		probeScheduled = true;
		// Gain and loss broadcasts can finish after addVideo("update") in the same stack.
		queueMicrotask(() => {
			probeScheduled = false;
			const players = [...dirty];
			dirty.clear();
			checkpoint("hand-update", description(_status.event), players);
		});
	}

	function captureReplay() {
		for (; videoCursor < lib.video.length; videoCursor++) {
			record("replay", { entry: lib.video[videoCursor] });
		}
	}

	const addVideo = game.addVideo;
	game.addVideo = function (type, player, content) {
		const result = addVideo.call(this, type, player, content);
		if (active) {
			captureReplay();
			if (type === "update") dirtyHand(player);
			if (type === "init") {
				record("opening", {
					players: game.players.map(current => ({
						seat: seatOf(current), main: current.name1, deputy: current.name2, hp: current.hp, maxHp: current.maxHp, hujia: current.hujia,
						hand: current.getCards("h").map(cardInfo),
					})),
					pile: Array.from(ui.cardPile.children, cardInfo),
				});
			}
		}
		return result;
	};

	lib.announce.subscribe("Noname.Game.Event.Changed", ([event, previous]) => {
		if (!active || !event) return;
		record("event", { event: description(event) });
		if (previous?.finished && previous.result !== undefined && !completed.has(previous)) {
			completed.add(previous);
			const result = previous.result;
			record("result", {
				event: description(previous), result: typeof result === "object" && result !== null ? {
					bool: result.bool, control: result.control, skill: result.skill, index: result.index,
					cards: result.cards?.map?.(cardInfo), targets: result.targets?.map?.(seatOf),
					links: result.links?.filter?.(link => typeof link === "string" || typeof link === "number"),
				} : result,
			});
		}
		if (!initialDeckRecorded && event.name === "gameDraw" && ui.cardPile?.childElementCount) {
			initialDeckRecorded = true;
			record("deck", { order: Array.from(ui.cardPile.children, cardInfo) });
		}
	});

	const wash = game.washCard;
	game.washCard = function () {
		const previous = game.shuffleNumber;
		const result = wash.call(this);
		if (active && game.shuffleNumber !== previous) {
			record("shuffle", { event: description(_status.event), order: Array.from(ui.cardPile.children, cardInfo) });
		}
		return result;
	};

	const send = lib.element.GameEvent.prototype.send;
	lib.element.GameEvent.prototype.send = function () {
		const client = this.player?.ws;
		const viewer = observers.get(client);
		if (viewer) {
			record("prompt", { observer: viewer.seat, event: description(this) });
			const dialog = this.name === "chooseControl" && this._set.find(([key]) => key === "dialog")?.[1];
			const origin = dialog && get.itemtype(dialog[1]) === "cards" && this.getParent(event => event.card?.name === "zhibi", true);
			if (origin) {
				const target = origin.target ?? origin.targets?.[0];
				if (target) checkpoint("zhibi-view-hand", { ...description(this), card: "zhibi", target: seatOf(target) }, [target]);
			}
		}
		return send.call(this);
	};

	const server = lib.message.server;
	server.dsMatchObservation = function (id, observed, clientBuild, clientEvent) {
		const probe = probes.get(id);
		const observer = observers.get(this);
		if (!observer || !probe?.pending.has(this) || !validCounts(observed, probe.expected.length)) return;
		probe.pending.delete(this);
		if (!probe.pending.size) {
			clearTimeout(probe.expiry);
			probes.delete(id);
		}
		if (!observer.build && typeof clientBuild === "string" && /^[a-f0-9]{40}$/.test(clientBuild)) {
			observer.build = clientBuild;
			record("client", { observer: observer.seat, build: clientBuild });
		}
		record("hand-observation", {
			checkpoint: id, observer: observer.seat, event: typeof clientEvent === "string" ? clientEvent.slice(0, 80) : null,
			counts: mergeCounts(probe.expected, observed.map(([hand, badge]) => ({ hand, badge }))),
		});
	};

	server.dsMatchMark = async function (id, observed, marker) {
		const observer = observers.get(this);
		if (!observer || this.closed || !Number.isSafeInteger(id) || observer.exporting) return;
		if (!Array.isArray(observed) || observed.length > 8) return;
		const entries = [];
		const seen = new Set();
		for (const entry of observed) {
			if (!Array.isArray(entry) || entry.length !== 3 || typeof entry[0] !== "string" ||
				!Object.hasOwn(lib.playerOL, entry[0]) || seen.has(entry[0]) || !validCounts([entry.slice(1)], 1)) return;
			const [playerId, hand, badge] = entry;
			const player = lib.playerOL[playerId];
			if (seatOf(player) === null) return;
			seen.add(playerId);
			entries.push({ player, hand, badge });
		}
		observer.exporting = true;
		try {
			record("mark", {
				observer: observer.seat, event: description(_status.event),
				clientTime: typeof marker?.time === "string" && marker.time.length === 24 && Number.isFinite(Date.parse(marker.time)) ? marker.time : null,
				lastCheckpoint: Number.isSafeInteger(marker?.lastCheckpoint) && marker.lastCheckpoint <= checkpointId ? marker.lastCheckpoint : null,
				clientEvent: typeof marker?.event === "string" ? marker.event.slice(0, 80) : null,
				counts: mergeCounts(counts(entries.map(entry => entry.player)), entries),
			});
			await flush(true);
			const url = await submit("export", observer.seat);
			if (!this.closed) this.send("dsMatchDownload", roomId, id, url);
		} catch {
			if (!this.closed) this.send("dsMatchDownload", roomId, id, null);
		} finally {
			observer.exporting = false;
		}
	};

	server.dsMatchError = function (message, stack, event) {
		const observer = observers.get(this);
		if (!observer || typeof message !== "string" || (observer.errors ?? 0) >= 30) return;
		observer.errors = (observer.errors ?? 0) + 1;
		record("error", {
			observer: observer.seat, message: message.slice(0, 500),
			stack: typeof stack === "string" ? stack.slice(0, 8000) : null,
			event: typeof event === "string" ? event.slice(0, 80) : null,
		});
		void flush(true).catch(() => {});
	};

	window.addEventListener("noname-error-report", event => {
		record("error", { event: description(_status.event), report: String(event.detail).slice(0, 16000) });
		void flush(true).catch(() => {});
	});

	return {
		begin(seats) {
			for (const { client, player } of seats) observers.set(client, { seat: seatOf(player) });
			active = true;
			void submit("begin", {
				time: new Date().toISOString(), build, browser: navigator.userAgent, version: lib.version,
				mode: lib.configOL.mode, deck: lib.configOL.guozhan_mode, pool: lib.configOL.guozhanPool,
				chooseTimeout: lib.configOL.choose_timeout, seats: counts(game.players).map(({ seat }) => seat),
			}).catch(() => {});
			record("settings", { config: lib.configOL });
			captureReplay();
			for (const client of observers.keys()) client.send("dsMatchReady", roomId);
		},
		disconnect(client) {
			const observer = observers.get(client);
			if (observer) record("disconnect", { observer: observer.seat, event: description(_status.event) });
		},
		async close() {
			for (const { expiry } of probes.values()) clearTimeout(expiry);
			probes.clear();
			active = false;
			await flush(true);
		},
	};
}
