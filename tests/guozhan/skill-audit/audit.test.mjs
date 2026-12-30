import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { evaluate, opportunities } from "./audit.mjs";
import { cases } from "./cases.mjs";
import { loadPublicRoster } from "../public-roster.mjs";

async function rows(name) {
	const path = new URL("../../../docs/ai/skill-audit/" + name + ".jsonl", import.meta.url);
	return (await readFile(path, "utf8")).trim().split("\n").map(JSON.parse);
}
const windows = await rows("windows");
const copy = id => structuredClone(windows.find(r => r.game === id));
const check = (row, status, reason) => {
	const result = evaluate(row);
	assert.equal(result.status, status, row.game + " " + result.reason);
	if (reason) assert.equal(result.reason, reason);
	if (status === "error") assert.ok(result.at);
};

test("registry, pool, unique skill definitions and scene references", async () => {
	const [generals, skills, packs, scenes] = await Promise.all(["generals", "skills", "packs", "scenes"].map(rows));
	const roster = await loadPublicRoster();
	assert.equal(generals.length, 238);
	assert.equal(generals.filter(g => g.factions.includes("jin")).length, 48);
	assert.deepEqual(generals.map(g => [g.id, g.pack, g.skills.map(s => s.id)]),
		roster.map(g => [g.id, g.pack, g.skills.map(s => s.id)]));
	assert.equal(packs.reduce((sum, p) => sum + p.windows, 0), windows.length);
	const index = new Map(skills.map(s => [s.id, s]));
	assert.equal(index.size, skills.length);
	for (const g of generals) for (const s of g.skills) assert.ok(index.get(s.id).owners.includes(g.id));
	for (const s of skills) {
		for (const child of [...s.children, ...s.derived ?? []]) assert.ok(index.has(child));
		if (s.inherit) assert.ok(index.has(s.inherit));
		for (const n of [...s.assertions ?? [], ...s.references ?? []]) assert.equal(scenes[n - 1].ref, n);
	}
	assert.deepEqual(skills.filter(s => s.gap === "unregistered").map(s => s.id), ["niaoxiang_sha"]);
	assert.equal(index.get("gz_mashu").owners.length, 2);
});

test("real fixtures retain independent outcomes and coverage", async () => {
	const unknown = { G4: "missing-consumption", G8: "inserted-draw", H1: "prevented" };
	const unique = new Set();
	for (const row of windows) {
		const { game, seat, skill, parent, ordinal } = row;
		unique.add([game, seat, skill, parent, ordinal].join("/"));
		assert.deepEqual(evaluate(row), row.verdict);
		const reason = game === "G5" && row.timing === "phaseJieshuBegin" ? "missing-consumption" : unknown[game];
		check(row, reason ? "unknown" : "pass", reason);
	}
	assert.equal(unique.size, 17);
	assert.equal(windows.length, unique.size);
	const noWindow = await rows("no-window");
	assert.deepEqual(noWindow.map(r => r.game), ["H3"]);
	assert.deepEqual(new Set([...windows, ...noWindow].map(r => r.game)), new Set(cases.keys()));
	assert.deepEqual(windows.filter(r => !r.accepted).map(r => r.game).sort(), ["H2", "Y1", "Y3", "Y4"]);
	const y = copy("Y2");
	assert.equal(y.steps.length, 3);
	assert.ok(y.cost.spent && y.steps.every(s => s.forcedCard));
	assert.deepEqual(y.board[0].visible, [null, null]);
	assert.equal(y.board[0].group, "unknown");
	assert.equal(y.board[0].equip.length, 3);
	assert.equal(y.after[0].length, 0);
	assert.equal(copy("G6").skipped, true);
	assert.deepEqual(copy("H4").discard.legal, [2]);
	assert.equal(copy("H4").discard.pile.length, 1);
});

test("callbacks alone, duplicate notifications, repeated legal windows and incomplete parents", () => {
	const phase = { id: 1, name: "phaseUse" };
	const prompt = { id: 2, parent: 1, seat: 1, name: "chooseToUse", selection: { bool: false } };
	const read = events => opportunities("test", "yongjin", events);
	assert.deepEqual(read([phase, { ...prompt, accepted: true, selected: ["yongjin"] }]), []);
	const y = copy("Y1");
	const window = { ...prompt, window: { board: y.board, legal: y.candidates }, after: y.after, spent: false };
	assert.deepEqual(read([phase, window, window, { ...window, id: 3 }]).map(r => r.ordinal), [1, 2]);
	assert.equal(read([window])[0].verdict.reason, "missing-window");
});

test("limited cost, independent benefits, one useful move and slot conflicts", () => {
	const y = copy("Y2");
	const [one, two] = y.steps;
	y.after = two.before;
	y.steps = [one];
	check(y, "pass");
	y.steps = [{ at: one.at, declined: true }];
	y.after = one.before;
	check(y, "unknown", "benefit-unverified");
	y.otherBenefit = false;
	check(y, "error", "wasted-limit");
	y.otherBenefit = true;
	check(y, "pass");
	const clash = copy("Y2");
	const second = clash.steps[1];
	second.legal.find(m => m.to === second.to && m.card === second.card).slot = "equip3";
	check(clash, "error", "reuse");
	check({ ...clash, interruption: "interrupted" }, "unknown");
});

test("impossible first delay still leaves a solvable second delay", () => {
	const g = copy("G2");
	check(g, "pass");
	const [first, second] = g.consumption;
	[g.top[0], g.top[1]] = [g.top[1], g.top[0]];
	g.pile = g.top.slice();
	first.top = first.selection.card = g.top[0];
	second.top = second.selection.card = g.top[1];
	second.selection.judge = -2;
	second.selection.bool = false;
	check(g, "error", "known-order");
	assert.equal(evaluate(g).at, second.id);
	second.selection.card = "sha:heart#99";
	check(g, "unknown", "rejudged");
});

test("consume actual draw count and stop at interruptions", () => {
	const g = copy("G7");
	const [draw, judge] = g.consumption;
	draw.selection.cards.push(g.top[2]);
	judge.top = judge.selection.card = g.top[3];
	check(g, "pass");
	g.consumption.unshift({ id: 20, name: "cardsGotoPile", wash: true });
	check(g, "unknown", "wash");
	check({ ...g, forced: true }, "unknown", "forced");
	check({ ...g, legal: false }, "unknown", "missing-window");
});

test("equipment followed by optional discard uses post-equip candidates", () => {
	const h = copy("H4");
	check({ ...h, discard: { declined: true } }, "pass");
	check({ ...h, after: undefined }, "unknown", "missing-settlement");
	h.discard.target = 3;
	check(h, "error", "conflicting-target");
	check(copy("H1"), "unknown", "prevented");
});
