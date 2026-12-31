import assert from "node:assert/strict";
import { test } from "node:test";
import { createRandomStreams, createPolicyRegistry, testPolicies, installAIExperiment, pileDigest, strategyFor } from "./harness/ai-experiment.mjs";
import { parseExperiment, gameExperiment, summarizeExperiment, firstDivergence } from "./ai-report.mjs";

test("AI-02 optional flags, uint32 seed, paired index and scheduling independence", async () => {
	assert.equal(parseExperiment({}, 5), null);
	assert.throws(() => parseExperiment({ seed: "-1" }, 2));
	assert.throws(() => parseExperiment({ seed: "4294967296" }, 2));
	assert.throws(() => parseExperiment({ strategy: "unknown" }, 2));
	assert.throws(() => parseExperiment({ compare: "low-positive" }, 3));
	assert.throws(() => parseExperiment({ compare: "baseline" }, 2));
	const options = parseExperiment({ seed: "0", compare: "low-positive" }, 4);
	assert.equal(options.trace, true);
	const serial = [1, 2, 3, 4].map(i => gameExperiment(options, i));
	const parallel = await Promise.all([4, 3, 1, 2].map(async i => [i, gameExperiment(options, i)]));
	assert.deepEqual(parallel.sort((a, b) => a[0] - b[0]).map(([, value]) => value), serial);
	assert.equal(serial[0].seed, serial[1].seed);
	assert.notEqual(serial[0].seed, serial[2].seed);
	for (let seat = 1; seat <= 8; seat++) assert.notEqual(strategyFor(serial[0], seat).id, strategyFor(serial[1], seat).id);
});

test("AI-02 random streams are independent and nested scopes restore after exceptions", () => {
	function sample(seed, extraAI = false) {
		const streams = createRandomStreams(seed);
		const deck = () => streams.scope("deck", () => [streams.random(), streams.random()]);
		const opening = deck();
		const ai = streams.scope("ai:1", () => streams.random());
		if (extraAI) streams.scope("ai:1", () => streams.random());
		assert.throws(() => streams.scope("ai:2", () => { throw Error("test"); }));
		return { opening, ai, world: streams.random(), nextDeck: deck() };
	}
	const first = sample(7);
	assert.deepEqual(sample(7), first);
	assert.deepEqual(sample(7, true), first);
	assert.notDeepEqual(sample(8), first);
});

function fixture(options, { extraRandom = false, noWinner = false, registry } = {}) {
	const originalRandom = Math.random;
	const listeners = [];
	const players = Array.from({ length: 8 }, (_, i) => ({
		name1: "main" + i, name2: "deputy" + i, identity: i < 4 ? "wei" : "shu",
		isFriendOf(other) { return this.identity === other.identity; },
	}));
	const _status = { event: { name: "chooseTarget", player: players[0] }, cardtag: { yingbian_draw: [] } };
	const ui = { cardPile: { childNodes: [] }, selected: { targets: [], cards: [], buttons: [] } };
	const game = {
		players, me: players[0], playerMap: { a: players[0] }, winner_id: noWinner ? null : "a", roundNumber: 2, phaseNumber: 4,
		over() {},
		washCard() { return Math.random(); },
	};
	let evaluations = 0;
	ui.create = { cards() {
		ui.cardPile.childNodes = Array.from({ length: 30 }, () => ({
			name: "sha", suit: "spade", number: Math.ceil(Math.random() * 13),
			hasTag: tag => tag === "yingbian_draw",
		}));
	} };
	const ai = { basic: {
		chooseCard() { return false; },
		chooseButton() { return false; },
		chooseTarget(check) {
			const candidates = players.slice(1, 3);
			let best = candidates[0], score = check(best, candidates);
			for (const candidate of candidates.slice(1)) {
				const candidateScore = check(candidate, candidates);
				if (candidateScore > score) { score = candidateScore; best = candidate; }
			}
			if (check(best) <= 0) return false;
			ui.selected.targets.push(best);
			return true;
		},
	} };
	const lib = { version: "test", announce: { subscribe(_topic, callback) { listeners.push(callback); } } };
	const get = { guozhanActiveFactions: () => ["shu", "wei"] };
	try {
		const recorder = installAIExperiment({ ai, game, ui, lib, get, _status, eventIndex: () => 82 }, options, registry);
		ui.create.cards();
		const draft = { name: "chooseCharacter", ai: (_player, list) => list.pop() };
		for (const notify of listeners) notify([draft]);
		for (const [i, player] of players.entries()) {
			draft.ai(player, [player.name1, player.name2, "alternative" + i]);
			player._start_cards = ui.cardPile.childNodes.slice(i, i + 4);
		}
		for (const notify of listeners) notify([{ name: "gameDraw", player: players[0] }]);
		for (const notify of listeners) notify([{ name: "phaseLoop", player: players[0] }]);
		const accepted = ai.basic.chooseTarget(target => {
			evaluations++;
			if (extraRandom) Math.random();
			return (target === players[2] ? 5 : 1) + Math.random() / 10;
		});
		const selected = players.indexOf(ui.selected.targets[0]) + 1;
		const nextWash = game.washCard();
		const control = { name: "chooseControl", player: players[0], controls: ["a", "b"], ai: () => Math.random() < 0.5 ? 0 : 1 };
		for (const notify of listeners) notify([control]);
		const chosenControl = control.ai();
		game.over(true);
		return { accepted, selected, evaluations, nextWash, chosenControl, sample: recorder.snapshot() };
	} finally { Math.random = originalRandom; }
}

test("AI-02 same opening and decision three times; trace on/off never rescoring", () => {
	const opts = { seed: 42, strategy: "baseline", leg: 0, trace: true };
	const one = fixture(opts), two = fixture(opts), three = fixture(opts);
	const deterministic = ({ sample, ...result }) => ({
		...result, ...sample,
		decisions: sample.decisions.map(({ elapsedMs, recordingMs, ...entry }) => entry),
	});
	assert.deepEqual(deterministic(two), deterministic(one));
	assert.deepEqual(deterministic(three), deterministic(one));
	const off = fixture({ ...opts, trace: false });
	assert.deepEqual(deterministic(off), { ...deterministic(one), decisions: [], decisionCount: 0 });
	const extra = fixture(opts, { extraRandom: true });
	assert.equal(extra.nextWash, one.nextWash);
	assert.deepEqual(extra.sample.actionSequence, one.sample.actionSequence);
	assert.equal(one.evaluations, 3);
	assert.equal(one.selected, 3);
	assert.notDeepEqual(fixture({ ...opts, seed: 43 }).sample.opening.pile, one.sample.opening.pile);
	assert.equal(one.sample.decisions.find(entry => entry.kind === "chooseTarget").candidates[1].components.engineTotal > 5, true);
	assert.equal(one.sample.decisions.find(entry => entry.kind === "chooseControl").scoreComponents, "unavailable");
	assert.equal(one.sample.ending.seats[0].outcome, "win");
	assert.equal(one.sample.ending.seats[7].outcome, "loss");
	const alternative = fixture({ ...opts, strategy: "low-positive" });
	assert.equal(alternative.selected, 2);
	assert.equal(alternative.evaluations, one.evaluations);
	assert.deepEqual(alternative.sample.opening.pile, one.sample.opening.pile);
	assert.equal(alternative.nextWash, one.nextWash);
	assert.notEqual(pileDigest([{ name: "sha", number: 1 }]).digest, pileDigest([{ name: "sha", number: 2 }]).digest);
});

test("AI-02 pair aggregation, first actual decision difference, unknown or missing results", () => {
	const options = parseExperiment({ seed: "90", compare: "low-positive" }, 4);
	const games = [1, 2, 3, 4].map(index => ({
		index, status: "finished", errors: [], experiment: fixture(gameExperiment(options, index)).sample,
	}));
	games[3].experiment.ending = null;
	const output = summarizeExperiment(options, {}, {}, games.slice().reverse());
	assert.deepEqual(output.games.map(g => g.index), [1, 2, 3, 4]);
	assert.equal(output.pairs.length, 2);
	assert.equal(output.pairs[0].comparable, true);
	assert.equal(output.pairs[0].firstDivergence.status, "decision");
	assert.equal(output.pairs[0].firstDivergence.a.eventIndex, 82);
	assert.equal(output.pairs[0].firstDivergence.a.seat, 1);
	assert.equal(output.pairs[0].firstDivergence.a.kind, "chooseTarget");
	assert.ok(output.pairs[0].firstDivergence.a.candidates.length);
	assert.equal(output.metrics.openings.matched, 2);
	assert.equal(output.metrics.divergences.localized, 2);
	assert.equal(Object.hasOwn(output, "totals"), false, "AI-02 must not aggregate victory rates");
	assert.ok(output.games[3].seats.every(seat => seat.outcome === "unknown"));
	for (const game of output.games) {
		const first = game.seats[0];
		assert.ok(first.calls.some(call => call.kind === "chooseTarget" && call.policy.id === first.strategy.id && call.effectiveCalls > 0));
	}
	const [a, b] = output.games;
	assert.equal(firstDivergence(a, { ...b, opening: null }).status, "unknown-opening");
	assert.equal(firstDivergence(a, { ...b, opening: { ...b.opening, pile: { count: 9, digest: "different" } } }).status, "opening-mismatch");
	assert.equal(firstDivergence(a, { ...a, clean: false, decisions: [] }).status, "partial");
	assert.equal(firstDivergence(a, { ...a, decisions: a.decisions.map(entry => ({ ...entry, elapsedMs: 1234 })) }).status, "no-recorded-difference");
	const missing = summarizeExperiment(options, {}, {}, [games[0], games[2], games[3]]);
	assert.equal(missing.pairs[0].firstDivergence.status, "missing-leg");
	assert.equal(missing.pairs[1].comparable, true);
	const failed = summarizeExperiment(options, {}, {}, [games[0], { index: 2, status: "failed", errors: [{ count: 1 }] }]);
	assert.equal(failed.pairs[0].comparable, false);
	assert.ok(failed.games[1].seats.every(seat => seat.outcome === "unknown"));
	const diagnosticOnly = summarizeExperiment(options, {}, {}, [games[0], { ...games[1], exceptionCount: 1 }]);
	assert.equal(diagnosticOnly.games[1].clean, false);
	assert.equal(diagnosticOnly.games[1].exceptionCount, 1);
	assert.equal(diagnosticOnly.pairs[0].comparable, false);
	assert.ok(diagnosticOnly.games[1].seats.every(seat => seat.outcome === "unknown"));
	const localOnly = fixture(gameExperiment(options, 1), { noWinner: true }).sample.ending;
	assert.equal(localOnly.seats[0].outcome, "win");
	assert.ok(localOnly.seats.slice(1).every(seat => seat.outcome === "unknown"));
});



test("AI-02 registration fails explicitly, policy failure preserves original score and logs actual version", () => {
	const registry = createPolicyRegistry();
	registry.registerPolicy("baseline", "1", (_kind, score) => score);
	assert.throws(() => registry.resolvePolicy("missing"), /Unregistered/);
	registry.registerPolicy("low-positive", "broken-test", () => NaN);
	assert.throws(() => registry.registerPolicy("low-positive", "duplicate", () => 1), /duplicate/);
	const options = { seed: 2, strategy: "low-positive", trace: true, leg: 0 };
	const { sample, selected, evaluations } = fixture(options, { registry });
	assert.equal(selected, 3);
	assert.equal(evaluations, 3, "do not evaluate the engine check twice");
	const row = sample.decisions.find(entry => entry.kind === "chooseTarget");
	assert.ok(row.candidates.every(candidate => candidate.fallback && candidate.effectivePolicy.id === "baseline"));
	assert.equal(row.assignedPolicy.version, "broken-test");
	assert.equal(sample.calls.find(call => call.kind === "chooseTarget" && call.policy.id === "low-positive").fallbacks, 3);
	assert.equal(sample.calls.find(call => call.kind === "chooseTarget" && call.policy.id === "baseline").effectiveCalls, 3);
	assert.throws(() => fixture({ ...options, strategy: "missing" }, { registry: testPolicies() }), /Unregistered/);
});

//
// Real Basic.chooseTarget algorithm (cache/DOM are stubbed; the actual
// browser-level integration is the AI-02 rule scenario).
test("AI-02 real Basic chooser uses adapter exactly once per score and retains legal fallback", async () => {
	const { registerHooks } = await import("node:module");
	const originalRandom = Math.random;
	const players = [1, 2, 3].map(seat => ({ name1: "m" + seat, name2: "d" + seat,
		classList: { add() {} }, identity: "wei" }));
	const targets = [];
	targets.add = function (value) { this.push(value); };
	const ui = { selected: { targets, cards: [], buttons: [] }, create: { cards() {} }, cardPile: { childNodes: [] } };
	const _status = { event: { name: "chooseTarget", player: players[0], selectTarget: 1, filterTarget() {}, forced: true } };
	const game = { players, check() {}, washCard() {}, over() {} };
	const lib = { announce: { subscribe() {} } };
	const get = { select: () => [1, 1], selectableTargets: () => players.slice(1) };
	globalThis.__ai02TestEngine = { ui, game, get, _status, lib };
	const engine = "data:text/javascript," + encodeURIComponent("export const {ui,game,get,_status,lib}=globalThis.__ai02TestEngine;");
	const cache = "data:text/javascript," + encodeURIComponent("export class CacheContext {static setCacheContext(){} static setInCacheEnvironment(){} static removeCacheContext(){}}");
	const source = new URL("../../apps/core/noname/ai/basic.js", import.meta.url).href;
	const hook = registerHooks({ resolve(specifier, context, next) {
		if (context.parentURL === source && specifier === "noname") return { url: engine, shortCircuit: true };
		if (context.parentURL === source && specifier === "@/library/cache/cacheContext.js") return { url: cache, shortCircuit: true };
		return next(specifier, context);
	} });
	try {
		const { Basic } = await import(source);
		for (const [strategy, target] of [["baseline", players[2]], ["low-positive", players[1]]]) {
			targets.length = 0;
			let checkCount = 0;
			const ai = { basic: new Basic() };
			const observer = installAIExperiment({ ai, game, ui, get, lib, _status },
				{ seed: 10, strategy, trace: true, leg: 0 });
			observer.captureOpening(players[0]);
			assert.equal(ai.basic.chooseTarget(candidate => { checkCount++; return candidate === players[2] ? 5 : 1; }), true);
			assert.equal(targets[0], target);
			assert.equal(checkCount, 3);
			assert.equal(observer.snapshot().decisions[0].selected[0].seat, players.indexOf(target) + 1);
		}
	} finally {
		hook.deregister();
		delete globalThis.__ai02TestEngine;
		Math.random = originalRandom;
	}
});


test("AI-02 isolates opening draws from unrelated world/UI random consumption", async () => {
	const { readFile } = await import("node:fs/promises");
	const { scopeOpeningSource } = await import("./harness/opening-hooks.mjs");
	for (const [path, expected] of [
		["/mode/guozhan/src/main.js", ['ai02OpeningScope("factions"', 'ai02OpeningScope("first-seat"']],
		["/mode/guozhan/src/patch/content.js", ['ai02OpeningScope("draft"']],
	]) {
		const source = await readFile(new URL("../../apps/core" + path, import.meta.url), "utf8");
		const transformed = scopeOpeningSource(path, source);
		for (const hook of expected) assert.ok(transformed.includes(hook));
		if (path.endsWith("/main.js")) {
			const firstSeat = 'window.ai02OpeningScope("first-seat", () => game.players.randomGet())';
			assert.ok(transformed.includes(`playerFirst = ${firstSeat};`));
			assert.ok(transformed.includes(`playerFirst ??= ${firstSeat};`));
		}
		assert.throws(() => scopeOpeningSource(path, "unrecognized upstream content"), /opening hook mismatch/);
	}
	function sample(worldNoise) {
		const streams = createRandomStreams(521);
		const opening = purpose => streams.scope("opening:" + purpose, () => Array.from({ length: 5 }, streams.random));
		for (let i = 0; i < worldNoise; i++) streams.random();
		const factions = opening("factions");
		for (let i = 0; i < worldNoise; i++) streams.random();
		const draft = opening("draft");
		for (let i = 0; i < worldNoise; i++) streams.random();
		return { factions, draft, first: opening("first-seat"), deck: streams.scope("deck", () => streams.random()) };
	}
	assert.deepEqual(sample(0), sample(17));
});
