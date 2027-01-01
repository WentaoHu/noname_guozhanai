import { pairedPolicies } from "./paired-policies.mjs";
import { compareScore, pileDigest } from "./ai-experiment.mjs";

// Executed in the benchmark page only. The selector returns one legal pair
// to the original chooseCharacter event, which still owns init and allegiance.
export async function installPaired({ game, get, lib, _status, ui }, options) {
	const registry = pairedPolicies();
	if (options.common) {
		const { commonRouter } = await import("./common-router.mjs");
		for (const { id, version } of Object.values(options.policies)) {
			if (!registry.versions()[id]) registry.registerPolicy(id, version, (_kind, total) => total);
		}
		registry.router = commonRouter(options.assignments, () => registry.active, options.policies.A.disabled ? get : undefined);
	}
	if (options.policies.B.weights) {
		const { registerCandidate } = await import("./tuning-policy.mjs");
		const { scoreTarget } = await import("/mode/guozhan/src/ai/strategy/focus.js");
		registerCandidate(registry, options.stage, options.policies.B, scoreTarget);
	}
	for (const { id, version, commit } of Object.values(options.policies)) {
		if (!commit || registry.versions()[id]) continue;
		const { scoreTarget } = await import("/tests/" + id + ".mjs");
		registry.registerPolicy(id, version, (kind, score, view) =>
			kind === "chooseTarget" && view.focus ? scoreTarget(view.focus.goal, view.focus.action).score : score);
	}
	const { sampleDraftPair } = await import("/mode/guozhan/src/ai/draft/selection.js");
	registry.draft = (policy, seat, entry, run) => {
		const original = get.guozhanSelectDraftPair;
		get.guozhanSelectDraftPair = list => {
			const other = options.shadow ? registry.resolvePolicy(policy.id === options.strategy ? options.compare : options.strategy) : null;
			const pairs = get.guozhanDraftOptions(list, () => { throw Error("Invalid draft score"); });
			if (!pairs.length) throw Error("Missing legal draft pair");
			entry.scores = pairs.map(({ pair, total, position, synergy, parts }, i) => {
				const { value, shadow } = compareScore(policy, other, "chooseCharacter", total,
					{ pair, position, synergy, parts }, options.seed + seat * 10000 + i);
				return { pair, total: value, engine: total, parts, synergy, shadow };
			});
			// Same single softmax roll as production, shared read-only by the copy.
			const roll = pairs.length === 1 ? null : Math.random();
			const pick = scores => sampleDraftPair(scores, () => roll);
			if (other && entry.scores.every(s => !s.shadow.error)) {
				entry.shadowChoice = pick(entry.scores.map(s => ({ pair: s.pair, total: s.shadow.score })));
			}
			return pick(entry.scores);
		};
		try { return run(); }
		finally { get.guozhanSelectDraftPair = original; }
	};

	const seen = new WeakSet(), relation = new WeakMap(), pending = new Map();
	let seats, index = 0;
	const rescues = [], reveals = [], phases = [];
	const seat = player => seats.indexOf(player) + 1;
	lib.announce.subscribe("Noname.Game.Event.Changed", ([event, previous]) => {
		if (pending.has(previous) && previous.parent === event) {
			const row = pending.get(previous);
			pending.delete(previous);
			if (previous.name === "phase") {
				if (previous._phaseEndTriggered) phases.push(row);
			} else if (previous.player.hp > 0) rescues.push(row);
		}
		if (!event || seen.has(event)) return;
		seen.add(event);
		index++;
		if (event.name === "gameDraw") {
			seats = game.players.slice();
			// The mode replaces game.addVideo on load. Observe after that
			// boundary, when the actual $showCharacter has checked hidden slots.
			const addVideo = game.addVideo;
			game.addVideo = function (name, player, value, ...args) {
				if (name === "showCharacter" && !_status.overing && !_status.over) {
					reveals.push({ index, seat: seat(player), slot: value, round: game.roundNumber });
				}
				return addVideo.call(this, name, player, value, ...args);
			};
		}
		if (!seats) return;
		const { player, source } = event;
		if (event.name === "phase") pending.set(event, seat(player));
		if (event.name === "damage" && source && player !== source) {
			// Freeze public relations at damage time, never infer from the winner.
			const known = [source, player].every(p => p.identity && p.identity !== "unknown");
			relation.set(event, { index, target: seat(player), round: game.roundNumber,
				side: !known ? "unknown" : source.isFriendOf(player) ? "friendly" : "enemy" });
		}
		if (event.name === "recover" && player.hp <= 0 && source && source !== player) {
			pending.set(event, { index, seat: seat(source), target: seat(player), round: game.roundNumber });
		}
	});
	window.readPaired = () => ({
		difficulty: get.difficulty(),
		rescues, reveals, remaining: pileDigest(Array.from(ui.cardPile.childNodes), Object.keys(_status.cardtag || {})),
		metrics: seats.map((player, i) => {
			const hits = player.getAllHistory("sourceDamage").filter(e => !e.unreal && e.player !== player)
				.map(e => ({ side: "unknown", ...relation.get(e), amount: e.num, card: e.card?.name }));
			let spent = 0, discarded = 0;
			for (const loss of player.getAllHistory("lose")) {
				const count = new Set(loss.cards2).size;
				if (loss.type === "discard") discarded += count;
				else if (["useCard", "respond"].includes(loss.getParent()?.name)) spent += count;
			}
			const count = entries => entries.filter(r => r.seat === i + 1).length;
			const damage = side => hits.filter(h => h.side === side).reduce((n, h) => n + h.amount, 0);
			return { seat: i + 1, hits, spent, discarded, damage: damage("enemy"), friendlyReview: damage("friendly"),
				unknownDamage: damage("unknown"), alive: player.isAlive(), turns: phases.filter(s => s === i + 1).length,
				kills: player.stat.reduce((n, s) => n + (s.kill ?? 0), 0), rescues: count(rescues), reveals: count(reveals) };
		}),
	});
	return registry;
}
