import test from "node:test";
import { readFileSync } from "node:fs";
import { promote } from "./loop/history.mjs";
import assert from "node:assert/strict";
import { blocks } from "./loop/schedule.mjs";
import { guide } from "./loop/guide.mjs";
import { inspect, scan } from "./loop/scan.mjs";
import { normal } from "../../apps/core/mode/guozhan/src/info/pile.js";
import { bank, panels } from "./loop/bank.mjs";
import { keys, defaults, features, scores } from "./loop/policy.mjs";
import { grade } from "./loop/grade.mjs";
import { compare, improves, propose, sensitivity, verifyRows } from "./loop/search.mjs";
import { digest } from "./loop/collect.mjs";
import { unpackAndCheck } from "./loop/portable.mjs";

test("300 directed tasks, 5 disjoint cross-checks, no reseeded copies or answer fields in page input", () => {
	const cases = [...bank, ...panels.flat()];
	assert.equal(bank.length, 300);
	assert.deepEqual(panels.map(a => a.length), [10, 10, 10, 10, 10]);
	assert.equal(new Set(cases.map(q => q.id)).size, 350);
	const canonical = cases.map(q => q.card + q.spec.split(" ").map(s => [...s].sort().join("")).sort().join("/"));
	assert.equal(new Set(canonical).size, 350);
	for (const { scenario, card } of cases) {
		assert.deepEqual(Object.keys(scenario).sort(), ["commanders","deck","inpile","players","seed"]);
		assert.equal(new Set(scenario.players.flatMap(p => [p.main, p.vice])).size, 6);
		const [key,,,nature] = scenario.players[0].hand[0].split(":");
		assert.equal(nature === "fire" ? "fire" : key, card);
		assert.ok(scenario.players.every(p => p.shown === 1 && p.hp > 0 && p.hp <= 4));
		if (["guohe","shunshou"].includes(card)) {
			assert.ok(scenario.players.slice(1).every(p => p.equip.length + p.hand.length === 1));
		}
	}
});

test("default leaves real scores intact and rejects invalid dimensions", () => {
	const rows = [1,2].map(base => ({ base, f: defaults }));
	assert.equal(keys.length, 30);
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
	const cases = [{ card: "sha", answer: 1, id: "stable" }];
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

test("disjoint families, complete schedule and physical normal deck across all windows", () => {
	const groups = new Set(bank.map(q => q.group));
	assert.equal(groups.size, 30);
	assert.equal(blocks.length, panels.length);
	assert.deepEqual(blocks.flat().sort(), keys.slice().sort());
	for (const panel of panels) {
		assert.equal(new Set(panel.map(q => q.group)).size, 1);
		assert.ok(!groups.has(panel[0].group));
		groups.add(panel[0].group);
	}
	const pile = normal.map(([s,n,c,t]) => [c,s,n,t].filter(Boolean).join(":")).sort();
	for (const { scenario } of [...bank, ...panels.flat()]) {
		const cards = scenario.players.flatMap(p => [...p.hand, ...(p.equip ?? [])]);
		assert.deepEqual([...scenario.deck, ...cards].sort(), pile);
	}
});

test("guide lists every development case and all parameters, keeps review panels out", () => {
	const text = guide();
	assert.equal(readFileSync(new URL("../../docs/test/common-loop-bank.md", import.meta.url), "utf8").replaceAll("\r\n", "\n"), text + "\n");
	assert.equal(text.match(/^\| Q\d+ /gm).length, 300);
	assert.doesNotMatch(text, /\| V\d+ |undefined/);
	for (const key of keys) assert.ok(text.includes("| " + key + " |"));
});

test("fire needs two damage for the armor contract, duel protects actual death", () => {
	const fire = find("Q201"), duel = find("Q261");
	assert.ok(!grade(fire,single(fire,{ hp: 4 },{ hp: 3 })));
	assert.ok(grade(fire,single(fire,{ hp: 4 },{ hp: 2 })));
	assert.ok(!grade(duel,single(duel,{ hp: 1 },{ hp: 1, dead: false })));
	assert.ok(grade(duel,single(duel,{ hp: 1 },{ hp: 0, dead: true })));
});

test("scan classifies literals without trusting comments, strings, indices or JSON as weights", () => {
	const source = 'function score(x) { /* x * 33 */ const s = "x < 22"; return x.hp < 2 ? x.v * 0.8 : x.a[7]; }';
	const found = inspect("probe.js", source);
	assert.deepEqual(found.map(e => [e.owner, e.value, e.category]), [
		["score",2,"阈值线索"],["score",0.8,"倍率线索"],["score",7,"其他常量"],
	]);
	const data = scan();
	assert.ok(data.entries.some(e => e.owner === "scoreTarget" && e.value === 5 && e.category === "倍率线索"));
	assert.ok(data.files.includes("patch/get.js"));
	assert.ok(!data.files.some(f => f.startsWith("skill/")));
});

test("unknown cards and face down timing never expose a private name", () => {
	const view = { hp: 1, known: [], equip: [], count: 3, turned: true, bow: true };
	assert.equal(features("lebu", view).tempo, -1);
	assert.equal(features("lebu", view).volume, 0.75);
	assert.equal(features("lebu", view).burst, 0);
	assert.equal(features("fire", view).vine, 0);
	assert.equal(features("fire", { ...view, equip: ["tengjia"] }).vine, 1);
	assert.equal(features("juedou", view).duelAnswer, 0);
	assert.equal(features("juedou", { ...view, known: ["sha"] }).duelAnswer, -1);
	assert.equal(features("guohe", { ...view, known: ["tao"] }).medicine, 0);
	assert.throws(() => features("foo", view));
});

test("only scheduled parameters can win an optimization step", () => {
	const q = { id: "dodge-case", answer: 1, rule: "target" };
	const rows = [{ selected: 0, choices: [
		{ base: 3, f: { ...defaults, dodge: -1 } }, { base: 2, f: defaults },
	] }];
	for (const block of blocks) {
		const plan = propose([q],rows,defaults,block);
		assert.equal(plan.path.length, Number(block.includes("dodge")));
		assert.equal(plan.trials[0].length, 8 * block.length);
		assert.ok(plan.trials.flat().every(t => block.includes(t.key)));
	}
});

test("only a safe development gain with a non-decreasing fresh screen may carry forward", () => {
	const gain = { start: 5, end: 6, unsafe: [] };
	const flat = { ...gain, end: 5 };
	const unsafe = { ...gain, unsafe: ["protected"] };
	assert.ok(promote(gain, flat));
	assert.ok(!promote(gain, null));
	assert.ok(!promote(flat, gain));
	assert.ok(!promote(unsafe, gain));
	assert.ok(!promote(gain, unsafe));
	assert.ok(!promote(gain, { ...gain, end: 4 }));
});
