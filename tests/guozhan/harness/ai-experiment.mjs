import { pairedTrace } from "./paired-trace.mjs";
// Test-only AI adapters. The shipped engine never imports this module.
// A policy receives the engine's score and decision kind, NOT a game snapshot.
export function createPolicyRegistry() {
	const policies = new Map();
	return {
		registerPolicy(id, version, decide) {
			if (!id || !version || typeof decide !== "function" || policies.has(id)) throw Error("Invalid or duplicate policy: " + id);
			policies.set(id, Object.freeze({ id, version, decide }));
		},
		resolvePolicy(id) {
			const policy = policies.get(id);
			if (!policy) throw Error("Unregistered policy: " + id);
			return policy;
		},
		versions() { return Object.fromEntries([...policies].map(([id, policy]) => [id, policy.version])); },
	};
}

export function testPolicies() {
	const registry = createPolicyRegistry();
	registry.registerPolicy("baseline", "1", (_kind, score) => score);
	// A deliberately simple test adapter, NOT a strategy improvement.
	// Keeps negative/zero values and engine legality/fallback; reverses positive target ranking.
	registry.registerPolicy("low-positive", "1", (kind, score) =>
		kind === "chooseTarget" && score > 0 ? 1 / (1 + score) : score);
	return registry;
}
export const strategies = Object.freeze(testPolicies().versions());

// Per-game seed + purpose/seat/decision sequence. Scope is synchronous; never
// hold an RNG override across await. Deck creation and wash share deck RNG.
export function createRandomStreams(seed, fallback = Math.random, trace) {
	const states = new Map();
	let current = "world";
	function random() {
		if (seed == null) return fallback();
		const key = current === "world" && trace ? trace.world() : current;
		if (!states.has(key)) {
			let hash = seed >>> 0;
			for (const char of key) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
			states.set(key, hash >>> 0);
		}
		const state = (states.get(key) + 0x6d2b79f5) >>> 0;
		states.set(key, state);
		trace?.draw(key, state);
		let t = Math.imul(state ^ (state >>> 15), state | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	}
	function scope(name, fn, temporary = false) {
		const previous = current;
		current = name;
		try { return fn(); }
		finally {
			current = previous;
			if (temporary) states.delete(name);
		}
	}
	return { random, scope };
}

export function isolatedScore(policy, kind, score, view, seed) {
	const previous = Math.random;
	const random = createRandomStreams(seed).random;
	Math.random = random;
	try {
		const value = policy.decide(kind, score, structuredClone(view), random);
		if (!Number.isFinite(value)) throw Error("non-finite policy score");
		return value;
	} finally {
		Math.random = previous;
	}
}

export function compareScore(primary, shadow, kind, score, view, seed) {
	const value = isolatedScore(primary, kind, score, view, seed);
	if (!shadow) return { value };
	const start = performance.now();
	const result = { id: shadow.id, version: shadow.version };
	try {
		result.score = isolatedScore(shadow, kind, score, view, seed);
	} catch (error) {
		result.error = String(error?.message ?? error);
	}
	result.ms = performance.now() - start;
	return { value, shadow: result };
}

function hashPart(hash, value) {
	for (const char of JSON.stringify(value)) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
	return Math.imul(hash ^ 255, 16777619);
}
const hex = hash => (hash >>> 0).toString(16).padStart(8, "0");

// Stable lightweight checksum, not a security hash. Order and card tags matter.
export function pileDigest(cards, tags = []) {
	let hash = 2166136261;
	for (const card of cards) {
		hash = hashPart(hash, [card.name, card.suit, card.number, card.nature ?? null,
			tags.filter(tag => card.hasTag?.(tag)).sort()]);
	}
	return { count: cards.length, digest: hex(hash) };
}

export function strategyFor(options, seat, versions = strategies) {
	if (options.assignments) {
		const id = options.assignments[seat - 1];
		if (!Object.hasOwn(versions, id)) throw Error("Invalid seat policy: " + seat);
		return { id, version: versions[id] };
	}
	const candidate = options.focus != null ? seat === options.focus && options.leg === 1 : (seat + options.leg) % 2 !== 0;
	const id = candidate && options.compare ? options.compare : options.strategy;
	if (!Object.hasOwn(versions, id)) throw Error("Unregistered policy: " + id);
	return { id, version: versions[id] };
}

const scoreValue = value => Number.isFinite(value) ? value : null;

// Only describe candidates supplied by the engine. Never read another player's
// hand or general definitions for scoring. Unknown button links are opaque IDs.
function candidateName(kind, item, actor, get, seatOf) {
	if (item == null) return { type: "none" };
	if (kind === "chooseTarget") return { type: "target", seat: seatOf(item) };
	if (typeof item === "string") return { type: "option", value: item };
	if (kind === "chooseCard" && actor && get.owner?.(item) === actor) {
		return { type: "ownCard", name: item.name, suit: item.suit, number: item.number, nature: item.nature ?? null };
	}
	if (kind === "chooseButton" && Array.isArray(item.link) && item.link[0] === "军令") return { type: "order", value: item.link[2] };
	if (kind === "chooseButton" && typeof item.link === "string") return { type: "option", value: item.link };
	return { type: kind === "chooseButton" ? "button" : "card" };
}

export function installAIExperiment({ ai, game, ui, get, lib, _status, eventIndex = () => null }, options, registry = testPolicies()) {
	// Fail before patching if a configured version has no implementation.
	registry.resolvePolicy("baseline");
	registry.resolvePolicy(options.strategy);
	if (options.compare) registry.resolvePolicy(options.compare);
	const versions = registry.versions();
	const originalRandom = Math.random;
	const trace = options.diagnostics && pairedTrace({ game, ui, lib, eventIndex, seatOf: p => seatOf(p) });
	const streams = createRandomStreams(options.seed, originalRandom, trace);
	if (options.seed != null) Math.random = streams.random;
	if (trace) {
		// onfree runs this menu at a wall-clock dependent game event. Its
		// virtual cards and visual choices cannot consume gameplay RNG.
		const menu = ui.create.menu;
		ui.create.menu = function (...args) {
			return streams.scope("menu", () => menu.apply(this, args));
		};
	}
	const limit = options.traceLimit ?? 50000;
	const decisions = [], draftOffers = new Map(), counters = new Map(), sequences = new Map();
	const seats = new Map();
	let omitted = 0, initial = null, pile = null, ending = null, activeDecision = null;
	let actionHash = 2166136261, actionCount = 0, currentDecision = 0, lastDecision = null;
	const seatOf = player => seats.get(player) ?? (game.players.includes(player) ? game.players.indexOf(player) + 1 : null);
	// Keep only the acting seat's public projection during the actual callback.
	if (options.trace) get.guozhanRecordFocus = (from, target, result) => {
		if (activeDecision?.subject === target && activeDecision.seat === seatOf(from)) {
			activeDecision.focus = { version: "AI-07", ...result };
		}
	};
	if (options.trace) get.guozhanRecordPlan = (actor, result, ms) => {
		if (trace) trace.plan(activeDecision, actor, result, ms);
		if (activeDecision?.seat === seatOf(actor)) activeDecision.plan = { version: "AI-10", ...result, ms };
	};
	const assigned = (seat, draft = false) => seat && (draft ? options.stage === "draft" : initial && options.stage !== "draft") ? strategyFor(options, seat, versions) : { id: "baseline", version: versions.baseline };
	const engineVersion = lib.version ?? null;
	const tags = () => Object.keys(_status.cardtag || {});
	function meter(entry, fn) {
		if (!entry) return fn();
		const start = performance.now();
		try { return fn(); }
		finally { entry.recordingMs += performance.now() - start; }
	}
	function recordCall(seat, policy, kind, fallback = false) {
		const stage = initial ? "in-game" : "draft";
		const key = JSON.stringify([seat, policy.id, policy.version, kind, stage]);
		if (!counters.has(key)) counters.set(key, { seat, policy: { id: policy.id, version: policy.version }, kind, stage, calls: 0, effectiveCalls: 0, fallbacks: 0 });
		const record = counters.get(key);
		record.calls++;
		if (fallback) record.fallbacks++;
		else record.effectiveCalls++;
	}
	function nextDecision(seat, fn) {
		const purpose = (initial ? "ai:" : "draft-ai:") + (seat ?? "unknown");
		const sequence = (sequences.get(purpose) ?? 0) + 1;
		sequences.set(purpose, sequence);
		const previous = activeDecision;
		const context = { seat, sequence, id: ++currentDecision, stream: purpose + ":" + sequence };
		activeDecision = context;
		if (registry.router) registry.active = context;
		try { return streams.scope(context.stream, () => fn(context), true); }
		finally {
			activeDecision = previous;
			if (registry.router) registry.active = previous;
		}
	}

	// Reuse real engine deck creation and reshuffling. No extra random draw.
	const createCards = ui.create.cards;
	ui.create.cards = function (...args) {
		const result = streams.scope("deck", () => createCards.apply(this, args));
		if (!pile && ui.cardPile?.childNodes.length) pile = pileDigest(Array.from(ui.cardPile.childNodes), tags());
		return result;
	};
	const wash = game.washCard;
	game.washCard = function (...args) {
		return streams.scope("deck", () => wash.apply(this, args));
	};

	function captureOpening(first) {
		if (initial) return;
		const players = game.players.slice();
		if (!players.length || players.some(p => !p.name1 || !p.name2)) return;
		registry.router?.start(players);
		players.forEach((player, i) => seats.set(player, i + 1));
		if (!pile && ui.cardPile?.childNodes.length) pile = pileDigest(Array.from(ui.cardPile.childNodes), tags());
		initial = {
			seats: players.map((player, i) => ({
				seat: i + 1, main: player.name1, deputy: player.name2,
				...(options.paired ? { hp: player.hp, maxHp: player.maxHp, identityChoice: player.trueIdentity ?? null } : {}),
				candidates: draftOffers.get(player) ?? null,
				strategy: strategyFor(options, i + 1, versions), hand: null,
			})),
			firstSeat: seatOf(first),
			activeFactions: typeof get.guozhanActiveFactions === "function" ? [...get.guozhanActiveFactions()].sort() : null,
		};
	}
	function captureHands(preset = false) {
		if (!initial) return;
		for (const [player, seat] of seats) {
			const cards = preset ? player.getCards?.("h") : player._start_cards;
			if (cards && !initial.seats[seat - 1].hand) initial.seats[seat - 1].hand = pileDigest(Array.from(cards), tags());
		}
	}

	function begin(kind, event, context, effective) {
		const seat = context.seat;
		const metadata = {
			index: context.id, decisionSequence: context.sequence, seat, assignedPolicy: assigned(seat, kind === "chooseCharacter"),
			policy: { id: effective.id, version: effective.version },
			kind, event: event?.name ?? null, eventIndex: eventIndex(), skill: event?.skill ?? null,
			parent: event?.parent?.name ?? null, parentSkill: event?.parent?.skill ?? null,
			round: game.roundNumber ?? null, phase: game.phaseNumber ?? null,
		};
		lastDecision = metadata;
		if (!options.trace) return { metadata, entry: null };
		if (decisions.length >= limit) { omitted++; return { metadata, entry: null }; }
		const entry = {
			...metadata, candidates: [], selected: [], recordingMs: 0,
			scoreComponents: "engine-total-only",
		};
		if (trace) trace.begin(entry, event, context);
		decisions.push(entry);
		return { metadata, entry };
	}
	function finish(metadata, accepted, selected) {
		actionHash = hashPart(actionHash, [metadata.seat, metadata.kind, metadata.event, metadata.skill, accepted, selected]);
		actionCount++;
		lastDecision = { ...metadata, accepted, selected };
	}

	const selectedKeys = { chooseCard: "cards", chooseTarget: "targets", chooseButton: "buttons" };
	for (const [kind, key] of Object.entries(selectedKeys)) {
		const original = ai.basic[kind];
		ai.basic[kind] = function (check, ...args) {
			const event = _status.event, actor = event?.player, seat = seatOf(actor);
			return nextDecision(seat, context => {
				const policy = registry.resolvePolicy(assigned(seat).id);
				const started = options.trace ? performance.now() : 0;
				const { metadata, entry } = begin(kind, event, context, policy);
				const identifiers = new Map();
				const identify = item => {
					if (!identifiers.has(item)) identifiers.set(item, identifiers.size + 1);
					return identifiers.get(item);
				};
				const describe = item => ({ id: identify(item), ...candidateName(kind, item, actor, get, seatOf) });
				const wrapped = typeof check !== "function" ? check : function (...scoringArgs) {
					// Run the existing engine callback exactly once, even on fallback.
					if (entry && kind === "chooseTarget") {
						context.subject = scoringArgs[0];
						context.focus = null;
					}
					const originalScore = check.apply(this, scoringArgs);
					let score = originalScore, fallback = null, effective = policy, shadow;
					try {
						if (options.paired && !Number.isFinite(originalScore)) {
							if (entry) entry.candidates.push({
								...describe(scoringArgs[0]), pass: scoringArgs.length > 1 ? "rank" : "check",
								components: { engineTotal: null, policyTotal: null }, excluded: "non-numeric-or-veto",
							});
							return originalScore;
						}
						if (typeof originalScore === "number" && !Number.isFinite(originalScore)) throw Error("non-finite engine score; preserve original");
						if (!options.common && options.shadow !== undefined && options.stage !== "draft" && Number.isFinite(originalScore)) {
							const other = options.shadow ? registry.resolvePolicy(policy.id === options.strategy ? options.compare : options.strategy) : null;
							context.calls = (context.calls ?? 0) + 1;
							const seed = hashPart(options.seed, [seat, context.sequence, context.calls]);
							// Only replace an exact projection. Skill-specific overrides and
							// planner bonuses must survive unchanged.
							const focus = context.focus;
							const view = { ...describe(scoringArgs[0]), skill: event.skill };
							if (focus?.action && focus.goal && focus.score === originalScore) {
								view.focus = { goal: focus.goal, action: focus.action };
								if (entry) entry.projections = (entry.projections ?? 0) + 1;
							}
							const result = compareScore(policy, other, kind, originalScore, view, seed);
							score = result.value;
							shadow = result.shadow;
						} else {
							const value = options.focus === seat && seat != null
								? policy.decide(kind, originalScore, { ...describe(scoringArgs[0]), skill: event.skill })
								: policy.decide(kind, originalScore);
							if (Number.isFinite(originalScore) && !Number.isFinite(value)) throw Error("non-finite policy score");
							score = value;
						}
					} catch (error) {
						fallback = String(error.message ?? error);
						effective = registry.resolvePolicy("baseline");
						score = effective.id === policy.id ? originalScore : effective.decide(kind, originalScore);
					}
					recordCall(seat, policy, kind, Boolean(fallback));
					// Keep actual effective version distinct from assigned version.
					if (fallback && effective.id !== policy.id) recordCall(seat, effective, kind);
					identify(scoringArgs[0]);
					if (entry) meter(entry, () => entry.candidates.push({
						...describe(scoringArgs[0]), ...(shadow && { shadow }), pass: scoringArgs.length > 1 ? "rank" : "check",
						components: { engineTotal: scoreValue(originalScore), policyTotal: scoreValue(score),
							...(context.focus ? { focus: context.focus } : {}) },
						effectivePolicy: { id: effective.id, version: effective.version }, fallback,
					}));
					return score;
				};
				let accepted = null;
				try {
					const result = original.call(this, wrapped, ...args);
					accepted = typeof result === "boolean" ? result : null;
					return result;
				} finally {
					const selected = meter(entry, () => Array.from(ui.selected[key] ?? [], describe));
					finish(metadata, accepted, selected);
					if (entry) {
						if (entry.candidates.some(c => c.components.focus)) {
							entry.scoreComponents = "engine-and-focus";
							entry.ranking = entry.candidates.filter(c => c.pass === "rank" && c.components.policyTotal != null)
								.sort((a, b) => b.components.policyTotal - a.components.policyTotal).map(c => c.seat);
						}
						if (context.common) entry.common = context.common;
						if (trace) trace.end(entry);
						if (context.plan) entry.plan = context.plan;
						entry.accepted = accepted;
						entry.selected = selected;
						entry.elapsedMs = performance.now() - started;
					}
				}
			});
		};
	}

	const seen = new WeakSet();
	lib.announce.subscribe("Noname.Game.Event.Changed", ([event]) => {
		if (!event || seen.has(event)) return;
		seen.add(event);
		if (event.name === "gameDraw") captureOpening(event.player);
		if (event.name === "phaseLoop") captureHands();
		if (!event.name?.startsWith("choose")) return;
		for (const key of ["ai", "ai1", "ai2"]) {
			const original = event[key];
			if (typeof original !== "function") continue;
			const draft = event.name === "chooseCharacter" && key === "ai";
			const direct = key === "ai" && ["chooseBool", "chooseControl"].includes(event.name);
			event[key] = function (...args) {
				const actor = draft ? args[0] : event.player, seat = seatOf(actor);
				// Don't replace the decision's stream for a score callback invoked by Basic.
				if (activeDecision && !direct && !draft) return original.apply(this, args);
				return nextDecision(seat, context => {
					const pairedDraft = draft && options.stage === "draft";
					const policy = registry.resolvePolicy(pairedDraft ? strategyFor(options, seat, versions).id : options.common && !draft ? assigned(seat).id : "baseline");
					if (draft && Array.isArray(args[1])) draftOffers.set(actor, args[1].slice());
					const tracked = direct || draft;
					const started = tracked && options.trace ? performance.now() : 0;
					const row = tracked ? begin(event.name, event, context, policy) : null;
					recordCall(seat, policy, event.name);
					try {
						const result = pairedDraft
							? registry.draft(policy, seat, row.entry, () => original.apply(this, args))
							: original.apply(this, args);
						if (row) {
							const selected = draft ? [actor?.name1 ?? null, actor?.name2 ?? null] :
								[typeof result === "number" && event.name === "chooseControl" ? event.controls?.[result] ?? null :
									["boolean", "string", "number"].includes(typeof result) ? result : null];
							finish(row.metadata, null, selected);
							if (row.entry) meter(row.entry, () => {
								row.entry.candidates = draft ? draftOffers.get(actor) ?? [] : event.name === "chooseBool" ? [false, true] : (event.controls ?? []).slice();
								if (context.common) row.entry.common = context.common;
								if (trace) trace.end(row.entry);
								row.entry.selected = selected;
								row.entry.scoreComponents = "unavailable";
							});
						}
						return result;
					} finally {
						if (row?.entry) row.entry.elapsedMs = performance.now() - started;
					}
				});
			};
		}
	});

	const over = game.over;
	game.over = function (result, ...args) {
		const ret = over.call(this, result, ...args);
		if (!ending && initial) {
			const winner = game.playerMap?.[game.winner_id];
			const local = game.me?._trueMe ?? game.me;
			const draw = result === "平局";
			ending = {
				winnerSeat: seats.get(winner) ?? null, localSeat: seats.get(local) ?? null,
				localResult: typeof result === "boolean" ? result : null, draw,
				seats: [...seats].map(([player, seat]) => ({
					seat, identity: player.identity ?? null,
					outcome: draw ? "draw" : typeof result !== "boolean" ? "unknown" :
						!winner || !seats.has(winner) ? (player === local ? (result ? "win" : "loss") : "unknown") :
							player === winner ? "win" : !player.identity || player.identity === "unknown" ? "unknown" :
								winner.isFriendOf(player) ? "win" : "loss",
				})),
			};
		}
		return ret;
	};

	return {
		captureOpening, captureHands, // Also used by fixed scenarios.
		scopeOpening: (purpose, fn) => streams.scope("opening:" + purpose, fn),
		failureContext() { return { eventIndex: eventIndex(), lastDecision, recentDecisions: decisions.slice(-5) }; },
		snapshot(since = 0) {
			return { ...(trace && { trace: trace.snapshot() }), ...(registry.router && { common: registry.router.snapshot() }), engineVersion: lib.version ?? engineVersion, packs: options.packs ?? null, pool: options.pool ?? null,
				opening: initial && { ...initial, pile }, ending, calls: [...counters.values()],
				actionSequence: { count: actionCount, digest: hex(actionHash) },
				decisions: decisions.slice(since), decisionCount: decisions.length, omitted };
		},
	};
}

