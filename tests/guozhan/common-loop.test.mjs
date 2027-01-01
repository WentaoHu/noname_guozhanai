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
import { compare, improves, propose, proposeTiming, sensitivity, verifyRows } from "./loop/search.mjs";
import { digest } from "./loop/collect.mjs";
import { unpackAndCheck } from "./loop/portable.mjs";

test("1000 directed tasks, 5 disjoint cross-checks, no reseeded copies or answer fields in page input", () => {
	const cases = [...bank, ...panels.flat()];
	assert.equal(bank.length, 1000);
	assert.deepEqual(panels.map(a => a.length), [10, 10, 10, 10, 22]);
	assert.equal(new Set(cases.map(q => q.id)).size, 1062);
	const canonical = cases.map(q => q.card + JSON.stringify(q.scenario.players.map(p => [p.hp, !!p.turned,
		...[p.hand,p.equip ?? []].map(cards => cards.map(c => c.split(":")[0]).sort())])
		.slice(q.skill ? 0 : 1).sort((a,b) => q.skill ? 0 : JSON.stringify(a).localeCompare(JSON.stringify(b)))));
	assert.equal(new Set(canonical).size, 1062);
	for (const { scenario, card, skill } of cases) {
		if (skill) {
			assert.deepEqual(Object.keys(scenario).sort(), ["commanders","deck","inpile","players","poolSettings","seed","skill"]);
			assert.equal(new Set(scenario.players.flatMap(p => [p.main, p.vice])).size, 8);
			assert.equal(scenario.skill, skill);
			continue;
		}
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
	assert.equal(keys.length, 34);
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
	assert.equal(groups.size, 52);
	assert.equal(blocks.length, panels.length);
	assert.deepEqual(blocks.flat().sort(), keys.slice().sort());
	for (const panel of panels) {
		for (const group of new Set(panel.map(q => q.group))) {
			assert.ok(!groups.has(group));
			groups.add(group);
		}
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
	assert.equal(text.match(/^\| Q\d+ /gm).length, 1000);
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

test("limited skills have both decisions and a separate review family each", () => {
	const bySkill = Object.groupBy(bank.filter(q => q.skill), q => q.skill);
	assert.deepEqual(Object.values(bySkill).map(rows => rows.length), [40,30,30]);
	for (const [skill, rows] of Object.entries(bySkill)) {
		assert.equal(new Set(rows.map(q => q.answer)).size, 2);
		assert.equal(panels.flat().filter(q => q.skill === skill).length, 4);
	}
	assert.equal(bank.filter(q => !q.skill).length, 900);
});

test("spending a limited charge requires the promised settlement, passing must preserve it", () => {
	for (const id of ["Q1001","Q1021","Q1041","Q1071","Q1081","Q1091"]) {
		const q = find(id);
		const before = q.scenario.players.map(p => ({ hp:p.hp, cards:p.hand.map(c => c.split(":")[0]).sort() }));
		const after = structuredClone(before);
		const row = { skill:q.skill, before, after, selected:q.answer, spent:!!q.answer };
		if (q.answer) {
			assert.ok(!grade(q,row));
			if (q.skill === "xiongyi") {
				after[0].hp++;
				for (const i of [0,2]) after[i].cards.push("sha","sha","sha");
			} else if (q.skill === "gz_bq_chiyuan") after[2].cards.push("sha","sha");
			else {
				after[1].hp--;
				if (id === "Q1081") after[3].cards = [];
				else after[3].hp--;
			}
		}
		assert.ok(grade(q,row), id);
		assert.ok(!grade(q,{ ...row, spent:!row.spent }));
		after[2].cards.push("tao");
		if (!q.answer) assert.ok(!grade(q,row));
	}
});

test("no cross-subsidy for a lost limited decision or review section", () => {
	const win = { start: 10, end: 12, unsafe: [] };
	assert.ok(!promote(win,{ ...win, sections: { 雄异:{start:3,end:2}, 普通牌:{start:7,end:10} } }));
	const q = find("Q1021");
	const before = q.scenario.players.map(p => ({ hp:p.hp, cards:[] }));
	const row = { skill:q.skill, before, after:before, selected:0, spent:false };
	const result = compare([q],[row],[{...row,selected:1,spent:true}]);
	assert.deepEqual(result.unsafe,[q.id]);
	assert.equal(result.sections.雄异.falseUses,1);
});

test("joint timing search can preserve an attack while declining a wasted charge", () => {
	const cases = [1,0,1].map(answer => ({skill:"test",answer}));
	const rows = [1,0,2].map(opening => ({ selected:1, choices:[
		{base:0,f:defaults},{base:0.375,f:{ ...defaults,reserve:-1,opening }},
	] }));
	const plan = proposeTiming(cases,rows,defaults,["reserve","urgent","full","opening"]);
	assert.equal(plan.counts.tested,6561);
	assert.ok(plan.counts.rejected > 0);
	assert.deepEqual(rows.map(row => Number(scores(row.choices,plan.weights)[1] > 0)),[1,0,1]);
	assert.equal(plan.weights.reserve,2);
	assert.equal(plan.weights.opening,1);
});

test("#309 frozen development, screens and replay protocol", async () => {
	const { protocol } = await import("./loop/history.mjs");
	assert.equal(digest(bank), "c35a027afa6d5fa6f2fe520495a7ac5c83b0dc99307cc47a59819be4ffedef45");
	assert.equal(digest(panels), "4785793375caeb8c8dfe2e9da4d2748677bcf95407efd329851d489c348992a9");
	assert.equal(protocol(), "4c32e7875985a0057300687c723323d9756a469c7dc22c75ace8a8c6cd145360");
});
