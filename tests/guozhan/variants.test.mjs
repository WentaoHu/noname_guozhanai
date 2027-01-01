import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { generate, validate, visible, judgeOpportunity } from "./variant-cases.mjs";
import { blind, summarize } from "./variant-scorecard.mjs";

const windows = (await readFile(new URL("../../docs/ai/skill-audit/windows.jsonl", import.meta.url), "utf8"))
	.trim()
	.split("\n")
	.map(JSON.parse);
const fixture = id => structuredClone(windows.find(r => r.game === id));
test("families frozen before answers, no duplicate or hidden identity", () => {
	const items = generate();
	assert.equal(validate(items), validate(generate()));
	assert.throws(() => validate([...items, items[0]]), /duplicate/);
	const split = structuredClone(items);
	split[0].partition = "practice";
	assert.throws(() => validate(split), /cross-partition/);
	const bad = structuredClone(items);
	bad[0].scenario.players.push(bad[0].scenario.players[0]);
	assert.throws(() => validate(bad), /illegal/);
	const input = fixture("Y2");
	input.board[0].visible[0] = "secret";
	assert.throws(() => visible(input), /hidden/);
	for (const id of ["Y", "G"]) {
		const rows = items.filter(r => r.id[0] === id && r.partition !== "known");
		assert.equal(new Set(rows.map(r => r.family)).size, 4);
		assert.equal(rows.filter(r => r.partition === "practice").length, 2);
	}
});
test("opening, refusal, waste, single movement, conflicts and forced choices", () => {
	const y = fixture("Y2");
	assert.equal(judgeOpportunity("Yopen", y).status, "pass");
	assert.equal(judgeOpportunity("Yfriend", fixture("Y1")).status, "pass");
	assert.equal(judgeOpportunity("Ysave", fixture("Y1")).reason, "missed-use");
	assert.equal(judgeOpportunity("Yopen", { ...y, forced: true }).reason, "forced");
	const [s, t] = y.steps;
	assert.equal(judgeOpportunity("Yopen", { ...y, steps: [{ declined: true }], after: s.before }).reason, "wasted-limit");
	const one = { ...y, seat: s.to, steps: [s], after: t.before };
	assert.equal(judgeOpportunity("Yslot", one).status, "pass");
	assert.equal(judgeOpportunity("Yslot", { ...one, after: s.before }).reason, "settlement-conflict");
});
test("known order reversal fails, multiple legal orders and extra draws are not errors", () => {
	const g = fixture("G2");
	assert.equal(judgeOpportunity("Gorder", g).status, "pass");
	const [a, b] = g.consumption;
	[g.top[0], g.top[1]] = [g.top[1], g.top[0]];
	g.pile = g.top.slice();
	a.top = a.selection.card = g.top[0];
	b.top = b.selection.card = g.top[1];
	b.selection.judge = -2;
	assert.equal(judgeOpportunity("Gorder", g).reason, "known-order");
	assert.equal(judgeOpportunity("Gextra", fixture("G8")).status, "unknown");
	const x = fixture("G3");
	assert.equal(judgeOpportunity("Gorder", x).status, "pass");
	const draw = x.consumption.find(e => e.name === "draw");
	draw.selection.cards.reverse();
	x.top.splice(2, 2, ...draw.selection.cards);
	x.pile.splice(2, 2, ...draw.selection.cards);
	assert.equal(judgeOpportunity("Gorder", x).status, "pass");
});
test("blind export contains neither arms nor verdicts, family is the independent unit", () => {
	const input = [{ id: "Y1", skill: "yongjin", input: {}, choices: ["move", "hold"] }];
	const a = blind(input, "abc");
	assert.deepEqual(a, blind(input, "abc"));
	assert.equal(a.tasks[0].verdict, null);
	assert.ok(!JSON.stringify(a.tasks).includes("Y1"));
	const arm = status => ({ verdict: { status } });
	const m = summarize(
		["pass", "unknown", "error"].map((s, id) => ({ id, skill: "x", partition: "dev", family: "y", arms: [arm("pass"), arm(s)] })),
		"source"
	);
	assert.equal(m.independent, 1);
	assert.equal(m.opportunities, 2);
	assert.equal(m.legal, 3);
});
