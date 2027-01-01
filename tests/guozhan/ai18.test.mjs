import test from "node:test";
import assert from "node:assert/strict";
import { plan } from "../../apps/core/mode/guozhan/src/ai/planner/search.js";

const row = { hp: 3, max: 4, weight: 2, dodge: 0, bare: 0, rescue: 0, hand: 0, counter: 0 };
const view = { burst: true, rows: [row,row], wine: 0, range: 1, quota: 1, counter: 0, again: 0 };
const actions = [
	{ kind: "sha", nature: "fire", targets: [0], material: 0, distance: 1, cost: 0.45 },
	{ kind: "jiu", material: 1, cost: 0.65 },
	{ kind: "tiesuo", targets: [0,1], material: 2, cost: 0.45 },
	{ kind: "guohe", targets: [0], material: 3, armor: true, cost: 0.45 },
];
const read = (state, cards = actions) => plan(state, cards, { now: () => 0 });

test("AI-18A: extension prices a fourth action and cannot reuse a physical card", () => {
	const board = { ...view, rows: [{ ...row, armor: "renwang" },row] };
	const cards = [{ ...actions[0], black: true }, ...actions.slice(1)];
	const line = read(board,cards);
	assert.equal(line.depth,4);
	assert.ok(line.score > read({ ...board, burst: false },cards).score);
	assert.ok(line.score > read(board, cards.map(a => a.kind === "jiu" ? { ...a,material: 3 } : a)).score);
	assert.equal(read({ ...board, rows: [{ ...row, hp: 0 },row] }, cards).first.kind,"stop");
	assert.notEqual(read({ ...board, wine: 1 },cards).first.kind,"jiu");
	let tick = 0;
	const timed = plan(board,cards,{ now: () => tick++, ms: 20 });
	assert.equal(timed.fallback,"timeout");
	assert.equal(timed.first,null);
});

test("AI-18A: keep a wounded Lion in place, remove a blocking Vine", () => {
	const cards = [{ ...actions[0], nature: null },actions[3]];
	for (const [armor, first] of [["baiyin","sha"],["tengjia","guohe"]]) {
		assert.equal(read({ ...view, rows: [{ ...row,hp: 1,armor }] },cards).first.kind, first);
	}
});

test("AI-18B: the first hit can remove a later rescuer, and friendly lethal interrupts the line", () => {
	const first = { ...row, hp: 1, linked: true };
	const second = { ...first, rescue: 1, saviors: [[0,1]] };
	const fire = [actions[0]];
	const result = read({ ...view, order: [1,0], rows: [first,second] }, fire);
	assert.ok(Math.abs(result.score - read({ ...view, rows: [first,second] }, fire).score - 4) < 1e-9);
	const ally = { ...first, ally: true, weight: -2.5 };
	const line = read({ ...view, order: [0,1,2,3], rows: [first,first,first,ally] },fire);
	assert.equal(line.first.kind,"stop");
});
