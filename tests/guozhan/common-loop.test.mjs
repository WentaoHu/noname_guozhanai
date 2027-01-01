import test from "node:test";
import assert from "node:assert/strict";
import { bank, panels } from "./loop/bank.mjs";
import { keys, defaults, features, scores } from "./loop/policy.mjs";
import { grade } from "./loop/grade.mjs";
import { compare, improves, propose, sensitivity, verifyRows } from "./loop/search.mjs";
import { digest } from "./loop/collect.mjs";
import { unpackAndCheck } from "./loop/portable.mjs";

test("100 directed tasks, 2 disjoint cross-checks, no reseeded copies or answer fields in page input", () => {
	const cases = [...bank, ...panels.flat()];
	assert.equal(bank.length, 100);
	assert.deepEqual(panels.map(a => a.length), [10, 10]);
	assert.equal(new Set(cases.map(q => q.id)).size, 120);
	const canonical = cases.map(q => q.card + q.spec.split(" ").map(s => [...s].sort().join("")).sort().join("/"));
	assert.equal(new Set(canonical).size, 120);
	for (const { scenario, card } of cases) {
		assert.deepEqual(Object.keys(scenario).sort(), ["commanders","deck","inpile","players","seed"]);
		assert.equal(new Set(scenario.players.flatMap(p => [p.main, p.vice])).size, 6);
		assert.equal(scenario.players[0].hand[0].split(":")[0], card);
		assert.ok(scenario.players.every(p => p.shown === 1 && p.hp > 0 && p.hp <= 4));
		if (["guohe","shunshou"].includes(card)) {
			assert.ok(scenario.players.slice(1).every(p => p.equip.length + p.hand.length === 1));
		}
	}
});

test("default leaves real scores intact and rejects invalid dimensions", () => {
	const rows = [1,2].map(base => ({ base, f: defaults }));
	assert.equal(keys.length, 10);
	assert.deepEqual(scores(rows, defaults), [1,2]);
	for (const overrides of [{ weapon: 5 }, { dodge: NaN }, { foo: 1 }, { tempo: 0.2 }]) {
		assert.throws(() => scores(rows, { ...defaults, ...overrides }));
	}
	assert.equal(features("sha", { hp: 1, known: [], count: 1 }).dodge, 0);
	assert.equal(features("sha", { hp: 2, known: ["jiu"], count: 1 }).wine, 0);
});

const single = (q, old, now, own = []) => ({ selected: q.answer, before: [old, old], after: [now, now], own });
const find = id => bank.find(q => q.id === id);
test("selection needs settlement, including multi-answer HP loss vs spending a dodge", () => {
	const q = find("Q137"), dodge = find("Q107"), kill = find("Q108");
	const a = { hp: 3, cards: [] }, b = { hp: 2, cards: [] };
	const result = single(q,a,b);
	assert.ok(grade(q,result));
	assert.ok(grade(q,{ ...result, selected: 1 - q.answer }));
	assert.ok(!grade(q,single(q,a,a)));
	assert.ok(grade(dodge,single(dodge,{ hp: 2, cards: ["shan"] },b)));
	assert.ok(!grade(kill,single(kill,a,b)));
	const steal = find("Q192"), weapon = { cards: ["zhuge"] };
	assert.ok(!grade(steal,single(steal,weapon,b)));
	assert.ok(grade(steal,single(steal,weapon,b,["zhuge"])));
});

test("a lost guaranteed kill blocks promotion even with a net gain", () => {
	const qs = [find("Q108"),find("Q141"),find("Q142")];
	const fixtures = qs.map(q => single(q, { delay: false }, { dead: true, delay: true }));
	const miss = r => ({ ...r, selected: 1 - r.selected });
	const diff = compare(qs, [fixtures[0],...fixtures.slice(1).map(miss)], [miss(fixtures[0]),...fixtures.slice(1)]);
	assert.deepEqual(diff.unsafe, ["Q108"]);
	assert.equal(diff.end - diff.start, 1);
	assert.ok(!improves(diff));
});

test("ranking is reproducible, stable cases do not trigger fake progress, drift blocks replay", () => {
	const view = { hp: 3, known: [], count: 0 };
	const make = base => ({ view, base, f: features("sha", view) });
	const rows = [{ choices: [make(4), make(1)], selected: 0, after: [{},{}], probes: {} }];
	const cases = [bank[0]];
	assert.deepEqual(propose(cases,rows,defaults).path, []);
	verifyRows(cases,rows,defaults);
	assert.throws(() => sensitivity(cases,rows), /No confirmed/);
	const altered = structuredClone(rows);
	altered[0].choices[0].base++;
	assert.throws(() => verifyRows(cases,altered,defaults,rows), /drift/);
});

test("portable verifier refuses changed bytes and non-result paths", () => {
	const files = { "../escape": "" };
	assert.throws(() => unpackAndCheck({ files, checksum: "" }), /checksum/);
	assert.throws(() => unpackAndCheck({ files, checksum: digest(files) }), /Invalid result/);
});

test("first difference is a real choice, not a score change, and an unchanged optimum stops", () => {
	const q = { id: "target", answer: 1, rule: "target" };
	const choices = [
		{ base: 3, f: { ...defaults, dodge: -1 } },
		{ base: 2, f: defaults },
	];
	const rows = [{ choices, selected: 0 }];
	const plan = propose([q], rows, defaults);
	assert.equal(plan.path.length, 1);
	assert.equal(plan.path[0].key, "dodge");
	assert.equal(plan.weights.dodge, 2);
	assert.deepEqual(propose([q], rows, plan.weights).path, []);
	assert.deepEqual(propose([{ ...q, rule: "=" }], rows, defaults).path, []);
});

test("an apparent gain cannot trade away a forced kill", () => {
	const cases = [1,2,3].map(i => ({ id: String(i), answer: Number(i < 3), rule: i < 3 ? "target" : "!" }));
	const rows = cases.map(() => ({ selected: 0, choices: [
		{ base: 3, f: { ...defaults, dodge: -1 } }, { base: 2, f: defaults },
	] }));
	const plan = propose(cases, rows, defaults);
	assert.ok(plan.trials[0].some(t => t.net > 0 && t.unsafe.length));
	assert.deepEqual(plan.path, []);
});
