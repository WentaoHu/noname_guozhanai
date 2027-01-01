import assert from "node:assert/strict";
import test from "node:test";
import { plan } from "../../apps/core/mode/guozhan/src/ai/planner/search.js";

const enemy = { hp: 4, weight: 2, counter: 0, rescue: 0, hand: 5, dodge: 0, bare: 0, again: 0, againBare: 0 };
const view = { rows: [enemy], quota: 1, wine: 0, range: 1, counter: 0, again: 0 };
const slash = { kind: "sha", targets: [0], material: 0, distance: 1, cost: 0.45 };
const fire = { ...slash, nature: "fire" };
const wine = { kind: "jiu", material: 1, cost: 0.65 };
const remove = { kind: "guohe", material: 2, cost: 0.45, targets: [0], armor: true };
const chain = { kind: "tiesuo", material: 3, cost: 0.45, targets: [0, 1] };
const best = (rows, actions, extra) => plan({ ...view, rows, ...extra }, actions, { now: () => 0 }).first;

test("AI-10-1 fire amplification, overkill, a known dodge and a costly last wine", () => {
	const vine = { ...enemy, armor: "tengjia", hp: 3 };
	const cards = [remove, wine, fire];
	assert.equal(best([vine], cards), wine);
	assert.equal(best([{ ...vine, hp: 2 }], cards), fire);
	assert.equal(best([{ ...enemy, bare: 1 }], [wine, fire]).kind, "stop");
	assert.equal(best([enemy], [{ ...wine, cost: 6 }, slash]), slash);
});

test("AI-10-2 no projected attack beyond range or quota, no material reused", () => {
	const armor = { ...enemy, armor: "renwang" };
	const black = { ...slash, black: true };
	const actions = [black, { ...remove, cost: 1.3 }];
	assert.equal(best([armor], actions).kind, "guohe");
	assert.equal(best([armor], actions, { quota: 0 }).kind, "stop");
	assert.equal(best([armor], actions, { range: 0 }).kind, "stop");
	assert.equal(best([enemy], [wine, { ...slash, material: 1 }]).kind, "sha");
});

test("AI-10-3 two enemies vs linked ally, including self damage", () => {
	assert.equal(best([enemy, enemy], [fire, chain]), chain);
	const friend = { ...enemy, hp: 1, weight: -2, linked: true };
	assert.equal(best([{ ...enemy, linked: true }, friend], [fire]).kind, "stop");
	assert.equal(best([{ ...enemy, linked: true }, friend], [fire, slash]), slash);
});

test("AI-10-4 bait a likely single counter only if the second trick is valuable", () => {
	const delay = { ...remove, kind: "lebu", material: 4, armor: false };
	const bait = { ...remove, armor: false, cost: 0.9 };
	assert.equal(best([enemy], [bait, delay]), delay);
	assert.equal(best([enemy], [bait, delay], { counter: 0.95 }), bait);
	assert.equal(best([enemy], [bait, delay], { counter: 1, again: 1 }).kind, "stop");
	assert.equal(best([enemy], [bait], { counter: 0.95 }).kind, "stop");
});

test("AI-10-5 redraw, target gone, dodge spent, conversion with extra quota", () => {
	const second = { ...slash, material: 4, cost: 0.6, skill: "gz_longdan_sha" };
	const defender = { ...enemy, bare: 1 };
	assert.equal(best([defender], [slash]).kind, "stop");
	assert.equal(best([defender], [slash, second], { quota: 2 }), slash);
	assert.equal(best([enemy], [second]), second);
	assert.equal(best([], [second]).kind, "stop");
	assert.equal(best([enemy], [second], { quota: 0 }).kind, "stop");
	assert.equal(best([enemy], [second, wine]), wine);
});

test("AI-10-6 deadline, malformed input, unsupported, immutable and bounded", () => {
	const actions = [slash, wine, chain, remove];
	const snapshot = structuredClone({ actions, view });
	let tick = 0;
	const result = plan(view, actions, { now: () => tick++, ms: 4 });
	assert.equal(result.fallback, "timeout");
	assert.equal(result.first, null);
	assert.equal(plan(view, []).fallback, "unsupported");
	assert.equal(plan(view, [{ ...slash, cost: NaN }]).fallback, "invalid");
	assert.ok(plan(view, actions).nodes <= 9 * actions.length);
	assert.deepEqual({ actions, view }, snapshot);
});

test("PERF-01: exact elapsed deadline, default vs historical, and a frozen clock still bounds the beam", () => {
	const options = { start: 10, now: () => 30 };
	assert.equal(plan(view, [slash], options).first, slash);
	assert.equal(plan(view, [slash], { ...options, ms: 20 }).fallback, "timeout");
	assert.equal(plan(view, [slash], { ...options, now: () => 109.99 }).first, slash);
	assert.equal(plan(view, [slash], { ...options, now: () => 110 }).fallback, "timeout");
	for (const length of [400, 769]) {
		const result = plan(view, Array(length).fill(slash), { now: () => 0 });
		assert.deepEqual([result.nodes, result.first, result.fallback], [768, null, "node-limit"]);
	}
});
