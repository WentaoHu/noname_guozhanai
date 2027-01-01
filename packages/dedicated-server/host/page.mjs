/* global ReadableStream, queueMicrotask, crypto, _status */
// Serialized by Playwright. Keep the controller in a JSHandle, off the guest protocol.
export async function installHost({ humans, generation, roomId, lobby, config, recorder, controlled }) {
	const { game, ui, lib, get, _status: status } = await import("/noname.js");
	const socket = game.ws;
	const owner = game.connectPlayers?.[0];
	if (!status.waitingForPlayer || !status.paused || !ui.connectStartButton || game.online ||
		!game.onlineroom || game.roomId !== roomId || !owner?.playerid || owner.playerid !== game.onlinezhu ||
		new URL(socket.url).origin !== new URL("ws://" + lobby).origin ||
		socket.readyState !== WebSocket.OPEN || lib.configOL.mode !== "guozhan" || Number(lib.configOL.number) !== 8) {
		throw Error("独立国战八人房未就绪");
	}

	let stream, failure, frozen, mapped = false, over = false;
	let last, consumed, serial = 0;
	let expectedConfig = config;
	let startControl = controlled ? { epoch: 0, confirmed: false } : undefined;

	function configMismatch() {
		if (!expectedConfig) return;
		const mismatch = Object.keys(expectedConfig).find(key => JSON.stringify(lib.configOL[key]) !== JSON.stringify(expectedConfig[key]));
		if (mismatch) return mismatch;
		if (get.is.mountCombined() !== expectedConfig.mount_combine) return "mount_combine";
	}
	function canApply() {
		return !frozen && !failure && status.waitingForPlayer && !!ui.connectStartButton &&
			(!controlled || startControl.saving);
	}
	const aliases = new WeakMap();
	const exited = new WeakSet();
	const reader = new ReadableStream({ start(controller) { stream = controller; } }).getReader();
	const started = Promise.withResolvers();
	const delivery = Promise.withResolvers();
	const pending = new Map();

	function fail(message) {
		if (failure) return;
		failure = Error(message);
		stream.error(failure);
		started.resolve(false);
		delivery.resolve(false);
	}
	socket.addEventListener("close", () => fail("大厅 owner 断开"));
	socket.addEventListener("error", () => fail("大厅连接异常"));

	function roster() {
		const seats = [];
		const keys = new Set([game.onlineKey]);
		const ids = new Set(["1"]);
		for (const p of game.connectPlayers.slice(1)) {
			const client = p.ws;
			if (p === game.me || !p.playerid || !client?.inited || client.closed ||
				p.classList.contains("unselectable2") || !lib.node.clients.includes(client) ||
				lib.node.observing.includes(client) || client.id !== p.playerid || client.ws.wsid !== client.id ||
				!client.onlineKey || keys.has(client.onlineKey) || ids.has(client.id)) continue;
			keys.add(client.onlineKey);
			ids.add(client.id);
			if (!aliases.has(client)) aliases.set(client, ++serial);
			seats.push({ client, slot: game.connectPlayers.indexOf(p), id: client.id, seatId: "seat-" + aliases.get(client) });
		}
		return seats;
	}

	// Only the owner can read this queue. Guests supply a command, never its sender.
	let messages;
	const inbox = new ReadableStream({ start(controller) { messages = controller; } }).getReader();
	let connected = false;
	let previousMembers;
	const announced = new WeakSet();
	const receipts = new Map();
	function online() {
		return frozen
			? frozen.filter(({ client }) => client.inited && !client.closed && lib.node.clients.includes(client) &&
				!lib.node.observing.includes(client) && client.id === client.ws.wsid)
			: roster();
	}
	function refreshSettings() {
		if (!connected) return;
		const players = online();
		const key = JSON.stringify([mapped, over, players.map(p => p.seatId)]);
		if (previousMembers === key) return;
		previousMembers = key;
		messages.enqueue({ seats: players.map(p => p.seatId) });
	}

	function publish() {
		if (failure || (frozen && !mapped) || (controlled && !startControl.epoch)) return;
		if (mapped && frozen.some(s => lib.playerOL[s.id] !== s.player || s.player.ws !== s.client)) {
			return fail("对局中真人绑定发生变化");
		}
		const list = frozen ?? roster();
		const state = {
			generation, roomId, phase: over ? "over" : mapped ? "playing" : "waiting",
			humans: list.map(({ seatId, player, client }) => ({
				seatId, dead: mapped && game.dead.includes(player), left: mapped && client.closed,
				...(exited.has(client) && { exited: true }),
			})),
			...(controlled && { control: startControl }),
		};
		const key = JSON.stringify(state);
		if (key !== last) {
			last = key;
			stream.enqueue(state);
			refreshSettings();
		}
	}

	// Reject surplus/duplicate admissions, including attempts to rebind an existing
	// player by id. Reconnection authorization belongs to a later milestone.
	const server = lib.message.server;
	// The owner's local click remains available. Guests never use the legacy
	// room-owner actions, including if a future adapter grants them management.
	for (const action of ["startGame", "restartRoom", "changeRoomConfig", "changeNumConfig"]) {
		server[action] = function () {};
	}
	server.dsSettings = function (payload) {
		if (!connected || typeof payload !== "string") return;
		const sender = online().find(({ client }) => client === this);
		if (!sender) return;
		let command;
		try {
			command = JSON.parse(payload);
		} catch {
			return;
		}
		if (!command || typeof command !== "object" || Array.isArray(command)) return;
		messages.enqueue({ seatId: sender.seatId, command });
	};
	server.dsSettingsSeen = function (nonce) {
		const receipt = receipts.get(this);
		if (!receipt || receipt.nonce !== nonce) return;
		receipt.resolve();
		receipts.delete(this);
	};
	const leaveRoom = server.leaveRoom;
	server.leaveRoom = function () {
		if (frozen?.some(({ client }) => client === this)) exited.add(this);
		return leaveRoom.call(this);
	};
	const init = server.init;
	server.init = function (version, config, ...rest) {
		if (this.onlineKey || this.closed) return;
		const others = lib.node.clients.filter(c => c !== this && c.onlineKey && !c.closed && !lib.node.observing.includes(c));
		const canObserve = mapped && !over && lib.configOL.observe && lib.configOL.observeReady;
		if ((frozen ? !canObserve : others.length >= humans) ||
			typeof config?.onlineKey !== "string" || !config.onlineKey || config.onlineKey === game.onlineKey ||
			others.some(c => c.onlineKey === config.onlineKey)) {
			this.send("denied", frozen ? "gaming" : "number");
			this.ws.close();
			return;
		}
		// The engine treats an ID in init as a seat claim before checking spectator admission.
		return init.call(this, version, { ...config, id: undefined }, ...rest);
	};
	const update = game.updateWaiting;
	game.updateWaiting = function (...args) {
		const result = update.apply(this, args);
		publish();
		return result;
	};
	const close = lib.element.Client.prototype.close;
	lib.element.Client.prototype.close = function () {
		recorder?.disconnect(this);
		const result = close.call(this);
		if (pending.has(this)) fail("客机在确认结算前断开");
		publish();
		return result;
	};
	lib.hooks.checkDie.push(publish);

	function auto() {
		if (mapped && !status.over && !status.auto && !status.paused2) ui.click.auto("forced");
	}
	lib.announce.subscribe("Noname.Game.Event.Changed", () => {
		if (mapped && !status.auto) queueMicrotask(auto);
	});
	const shuffle = game.randomMapOL;
	game.randomMapOL = function (...args) {
		if (!frozen || mapped) return fail("非法重复分座");
		// randomMapOL assigns clients synchronously before returning the draft event.
		// A close between gameStart and the draft removes a Client from the live list.
		// Keep its original (now closed) binding for the shuffle, never add it back online.
		const live = lib.node.clients;
		let draft;
		try {
			lib.node.clients = frozen.map(s => s.client);
			draft = shuffle.apply(this, args);
		} finally {
			lib.node.clients = live;
		}
		const seats = game.players;
		if (seats.length !== 8 || new Set(seats.map(p => p.playerid)).size !== 8 ||
			seats.some(p => !p.playerid || lib.playerOL[p.playerid] !== p) ||
			!seats.includes(game.me) || game.me.ws || seats.filter(p => p.ws).length !== humans) {
			return fail("八席映射异常");
		}
		for (const seat of frozen) {
			seat.player = lib.playerOL[seat.id];
			if (seat.player?.ws !== seat.client || seat.client.id !== seat.id) return fail("真人分座丢失");
		}
		game.me.guozhanSeatOwner = "bot";
		mapped = true;
		auto();
		if (!status.auto) return fail("主机托管失败");
		recorder?.begin(frozen);
		publish();
		started.resolve(true);
		return draft;
	};

	// Only this owner changes the per-recipient result. Follow the normal game.over
	// message on the same ordered connection with a one-shot dialog receipt.
	game.checkOnlineResult = player => lib.playerOL[game.winner_id]?.isFriendOf(player);
	server.dsResultSeen = function (nonce, ok) {
		if (!pending.has(this) || pending.get(this) !== nonce) return;
		if (ok !== true) return fail("客机结算显示不符");
		pending.delete(this);
		if (!pending.size) delivery.resolve(true);
	};
	lib.onover.push(() => {
		if (!mapped || !status.over || over) return;
		over = true;
		for (const { client, player } of frozen) {
			if (client.closed) continue;
			const nonce = crypto.randomUUID();
			pending.set(client, nonce);
			client.send(function (nonce, won) {
				const content = ui.dialog?.content;
				const label = content?.firstElementChild?.textContent.trim();
				const correct = won == null ? !!label : label === (won ? "战斗胜利" : "战斗失败");
				game.send("dsResultSeen", nonce, !!(_status.over && content?.isConnected && correct));
			}, nonce, game.checkOnlineResult(player));
		}
		if (!pending.size) delivery.resolve(true);
		publish();
	});

	async function wait(deferred, message, ms) {
		const timer = setTimeout(() => fail(message), ms);
		try {
			const result = await deferred.promise;
			if (failure) throw failure;
			return result;
		} finally {
			clearTimeout(timer);
		}
	}
	publish();
	return {
		async read() {
			const next = await reader.read();
			consumed = next.value;
			return next;
		},
		configMismatch,
		canApply,
		connectSettings() {
			connected = true;
			refreshSettings();
		},
		async nextSettings() {
			return (await inbox.read()).value;
		},
		sendSettings({ seatId, packet, projection }) {
			const seats = online();
			const client = seats.find(p => p.seatId === seatId)?.client;
			// Aliases follow join order, not the waiting slots reused after departures.
			if (packet.snapshot?.phase === "waiting" && !frozen) {
				packet.snapshot.target = humans;
				packet.snapshot.slots = Object.fromEntries(seats.map(p => [p.slot, p.seatId]));
			}
			if (!client) return;
			if (!announced.has(client)) {
				announced.add(client);
				packet.projection = projection;
			}
			if (packet.snapshot?.rejoinRequired) {
				const receipt = Promise.withResolvers();
				packet.nonce = crypto.randomUUID();
				receipts.set(client, { ...receipt, nonce: packet.nonce });
			}
			client.send("dsSettings", JSON.stringify(packet));
		},
		async flushSettings() {
			await Promise.race([
				Promise.all(Array.from(receipts.values(), r => r.promise)),
				new Promise(resolve => setTimeout(resolve, 3000)),
			]);
		},
		controlMembers() {
			if (failure) throw failure;
			const list = online();
			return {
				phase: over ? "over" : mapped ? "playing" : frozen ? "starting" : "waiting",
				// Waiting slots can be reused after a leave. Aliases retain join order.
				seatIds: list.toSorted((a, b) => aliases.get(a.client) - aliases.get(b.client)).map(({ seatId }) => seatId),
			};
		},
		setStartControl(next) {
			if (!controlled || next.epoch <= startControl.epoch) return;
			startControl = next;
			publish();
		},
		applyConfig(config) {
			if (!canApply()) return { stale: true };
			expectedConfig = config;
			Object.assign(lib.configOL, globalThis.structuredClone(config));
			const mismatch = configMismatch();
			if (mismatch) return { mismatch };
			game.broadcast(function (config) {
				Object.assign(lib.configOL, config);
			}, config);
			game.send("server", "config", lib.configOL);
			return {};
		},
		start(permit) {
			if (failure) throw failure;
			if (frozen) return false;
			if (controlled && (!permit || permit.generation !== generation || permit.roomId !== roomId ||
				!consumed || consumed.control?.epoch !== permit.epoch ||
				permit.epoch !== startControl.epoch || permit.revision !== startControl.revision ||
				permit.appliedRevision !== startControl.appliedRevision || !startControl.confirmed ||
				startControl.editing || startControl.saving || startControl.rejoinRequired ||
				startControl.revision !== startControl.appliedRevision)) return false;
			const mismatch = configMismatch();
			if (mismatch) return { mismatch };
			const seats = roster();
			const changed = consumed && (consumed.humans.length !== seats.length ||
				consumed.humans.some((s, i) => s.seatId !== seats[i].seatId));
			if (changed || seats.length !== humans || !status.waitingForPlayer || !ui.connectStartButton ||
				game.connectPlayers[0] !== owner || owner.playerid !== game.onlinezhu) {
				publish();
				return false;
			}
			// The count check, lock and click run without yielding to another socket event.
			frozen = seats;
			if (expectedConfig) game.broadcast(function (combined) {
				_status.mountCombined = combined;
			}, expectedConfig.mount_combine);
			ui.connectStartButton.click();
			return wait(started, "等待主机分座超时", 45000);
		},
		delivered() {
			if (!over) throw Error("尚未确认结算");
			return wait(delivery, "等待客机结算回执超时", 15000);
		},
	};
}
