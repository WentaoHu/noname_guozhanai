import assert from "node:assert/strict";
import { test } from "node:test";
import { registerHooks } from "node:module";
import { draftHealth, sampleDraftPair, scoreDraftPairs, selectDraftPair } from "../../apps/core/mode/guozhan/src/ai/draft/selection.js";

// Load the real draft/rank/legality/health-bonus code without a browser. The
// adapter provides only the small subset of engine state used at draft time.
const core = new URL("../../apps/core/", import.meta.url);
const mode = new URL("mode/guozhan/src/", core);
const characterClass = new URL("noname/library/element/character.js", core).href;
const adapter = "data:text/javascript," + encodeURIComponent(`
	import { Character } from ${JSON.stringify(characterClass)};
	export class Get {}
	export class Game {}
	export const lib = { element: { Character, Player: class {} }, character: {}, selectGroup: [], configOL: { zhulian: true }, perfectPair: {} };
	export const get = { config: key => key === "double_hp" ? "pingjun" : true, character: name => lib.character[name],
		is: { object: value => value !== null && typeof value === "object", jun: name => name.startsWith("gz_jun_"),
			double: name => lib.character[name].doubleGroup.length > 1 ? [...lib.character[name].doubleGroup] : false } };
	export const game = { createEvent: () => ({ set(key, value) { this[key] = value; }, setContent() {} }) }, ui = {}, ai = {};
	export const _status = { guozhanActiveFactions: ["wei", "shu", "wu", "qun", "han"] };
`);
const hook = registerHooks({ resolve(specifier, context, next) {
	// The browser bundler exposes this CommonJS member as a named export.
	// Node needs the default export. Resolve from core so pnpm finds its dependency.
	if (specifier === "crypto-js" && context.parentURL === new URL("noname/library/cache/cacheContext.js", core).href) {
		const { url } = next(specifier, context);
		const source = `import crypto from ${JSON.stringify(url)}; export const MD5 = crypto.MD5;`;
		return { url: "data:text/javascript," + encodeURIComponent(source), shortCircuit: true };
	}
	if (specifier === "noname" && (context.parentURL?.startsWith(mode.href) || context.parentURL === characterClass)) return { url: adapter, shortCircuit: true };
	return next(specifier, context);
} });
const { lib, get, game, _status } = await import(adapter);
const { GetGuozhan } = await import(new URL("patch/get.js", mode));
const { PlayerGuozhan } = await import(new URL("patch/player.js", mode));
const { GameGuozhan } = await import(new URL("patch/game.js", mode));
const { chooseCharacterOLContent } = await import(new URL("patch/content.js", mode));
const { default: quan } = await import(new URL("character/quan.js", mode));
const { default: bian } = await import(new URL("character/bian.js", mode));
const { default: normal } = await import(new URL("character/normal.js", mode));
const { guozhan } = await import(new URL("info/rank.js", mode));
const { default: buchen } = await import(new URL("character/buchen.js", mode));
hook.deregister();
for (const name of Object.getOwnPropertyNames(GetGuozhan.prototype).filter(name => name !== "constructor")) get[name] = GetGuozhan.prototype[name];
lib.element.player = PlayerGuozhan.prototype;
lib.character = { ...normal, gz_lukang: quan.gz_lukang, gz_lingtong: bian.gz_lingtong, gz_mengda: buchen.gz_mengda, gz_test_dual: new lib.element.Character({ group: "shu", doubleGroup: ["wei", "shu"], hp: 4, maxHp: 4 }) };
lib.guozhanRank = guozhan;
const guan = "gz_guanyu", zhang = "gz_zhangfei", huang = "gz_huangzhong", liu = "gz_liubei";
const list = [guan, zhang, huang];
const key = pair => [...pair].sort().join("|");

test("AI-01 actual rank, synergy and perfect-pair score; no doubled odds", () => {
	const options = get.guozhanDraftOptions(list);
	assert.equal(options.length, 3);
	const strong = options.find(option => key(option.pair) === key([guan, zhang]));
	assert.equal(strong.synergy, 7);
	assert.equal(strong.mainRank + strong.deputyRank, get.guozhanBaseRank(guan) + get.guozhanBaseRank(zhang));
	assert.equal(strong.perfectPair, 1.25);
	assert.equal(new Set(strong.parts.map(part => part.effectKey)).size, strong.parts.length);
	assert.equal(strong.total, strong.mainRank + strong.deputyRank + strong.synergy + strong.healthScore + strong.perfectPair);
	assert.equal(strong.total, Math.max(...options.map(option => option.total)));
});

test("AI-01 empty, one legal pair, human choice, legacy and score fallback", () => {
	assert.equal(get.guozhanSelectDraftPair([]), undefined);
	assert.equal(get.guozhanSelectDraftPair([guan, guan]), undefined);
	assert.deepEqual(get.guozhanSelectDraftPair([guan, liu]), [liu, guan]);
	assert.deepEqual(get.guozhanSelectDraftPair([guan, liu], { selected: [guan, liu] }), [guan, liu]);
	assert.deepEqual(get.guozhanSelectDraftPair(list, { selected: [huang, guan] }), [huang, guan]);
	const random = () => 0.4;
	const fallback = get.guozhanRandomChoice(list, random);
	assert.deepEqual(get.guozhanSelectDraftPair(list, { selected: ["missing", guan], mode: "fallback", random }), fallback);
	const invalid = [];
	assert.deepEqual(selectDraftPair(list, { ...get.guozhanDraftRules(), rank: () => NaN }, { random, onInvalid: item => invalid.push(item) }), fallback);
	assert.equal(invalid.length, 6);
	assert.ok(invalid.every(item => item.reason === "non-finite-score"));
});

test("AI-01 sample 1000 seeded draws and same offline/online selection", () => {
	let state = 42;
	const random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
	const counts = new Map(get.guozhanDraftOptions(list).map(option => [key(option.pair), 0]));
	for (let i = 0; i < 1000; i++) {
		const pair = key(get.guozhanSelectDraftPair(list, { random }));
		assert.ok(counts.has(pair));
		counts.set(pair, counts.get(pair) + 1);
	}
	assert.ok([...counts.values()].every(count => count > 0));
	assert.equal(counts.get(key([guan, zhang])), Math.max(...counts.values()));
	console.log("AI-01 sample counts:", Object.fromEntries(counts));
	const fixed = () => 0.51;
	const offline = get.guozhanSelectDraftPair(list, { random: fixed });
	// Exercise the actual single-player check callback, not merely the sampler.
	const check = GameGuozhan.prototype.chooseCharacter().ai;
	let chosen;
	const originalRandom = Math.random;
	try {
		Math.random = fixed;
		check({ init: (...args) => { chosen = args.slice(0, 2); } }, list);
		assert.deepEqual(chosen, offline);
	} finally { Math.random = originalRandom; }
	_status.connectMode = true;
	try { assert.deepEqual(get.guozhanSelectDraftPair(list, { random: fixed }), offline); }
	finally { _status.connectMode = false; }
});

test("AI-01 actual HP, half HP and legal order scoring", () => {
	assert.deepEqual(draftHealth({ hp: 3, maxHp: 3 }, { hp: 4, maxHp: 4 }, "pingjun", 2), { hp: 3, maxHp: 5, singleHp: true });
	const options = get.guozhanDraftOptions(["gz_simayi", "gz_test_dual"]);
	assert.equal(options.length, 1);
	assert.equal(options[0].health.maxHp, Math.floor((lib.character.gz_simayi.maxHp + 4) / 2) + 2);
	const rules = { ...get.guozhanDraftRules(), health: main => ({ hp: main === guan ? 5 : 3, maxHp: 5 }) };
	assert.deepEqual(scoreDraftPairs([liu, guan], rules)[0].pair, [guan, liu]);
	assert.deepEqual(scoreDraftPairs([liu, guan], { ...rules, canChoose: main => main === liu })[0].pair, [liu, guan]);
});

test("AI-01 disabled faction side, original dual group and Jin exclusion", () => {
	const original = lib.character.gz_test_dual;
	_status.guozhanActiveFactions = ["shu", "wu"];
	try {
		assert.equal(get.guozhanSelectDraftPair(["gz_test_dual", "gz_caocao"]), undefined);
		assert.ok(get.guozhanSelectDraftPair(["gz_test_dual", guan]));
		assert.deepEqual(original.doubleGroup, ["wei", "shu"]);
		lib.character.gz_test_dual = new lib.element.Character({ ...original, doubleGroup: ["shu", "jin"] });
		assert.equal(get.guozhanSelectDraftPair(["gz_test_dual", guan]), undefined);
		assert.equal(get.guozhanSelectDraftPair(["gz_test_dual", guan], { selected: ["gz_test_dual", guan], mode: "fallback" }), undefined);
	} finally {
		_status.guozhanActiveFactions = ["wei", "shu", "wu", "qun", "han"];
		lib.character.gz_test_dual = original;
	}
});

test("AI-01-2 equal unordered pairs get equal probability despite unequal legal orders", () => {
	const names = ["a", "b", "c"];
	const rules = {
		eligible: () => true,
		canChoose: (a, b) => (a === "a" && b === "b") || (a === "b" && b === "a") || (a === "a" && b === "c"),
		preferredOrder: (a, b) => a === "a" ? [a, b] : null,
		rank: () => 5, synergy: () => 0, health: () => ({ hp: 3, maxHp: 3 }), perfectPair: () => false,
	};
	const options = scoreDraftPairs(names, rules);
	assert.equal(options.length, 2);
	const samples = Array.from({ length: 1000 }, (_, index) => sampleDraftPair(options, () => (index + 0.5) / 1000, 1));
	assert.equal(samples.filter(pair => key(pair) === "a|b").length, 500);
	assert.equal(samples.filter(pair => key(pair) === "a|c").length, 500);
	assert.deepEqual(sampleDraftPair(options, () => 0.9, 0), ["a", "c"]);
});

test("AI-01-3 actual Meng Da with only Wei active cannot pair with Shu", () => {
	const original = lib.character.gz_mengda;
	_status.guozhanActiveFactions = ["wei", "wu"];
	try {
		assert.deepEqual(original.doubleGroup, ["wei", "shu"]);
		assert.equal(get.guozhanSelectDraftPair(["gz_mengda", guan]), undefined);
		assert.ok(get.guozhanSelectDraftPair(["gz_mengda", "gz_caocao"]));
		assert.deepEqual(original.doubleGroup, ["wei", "shu"]);
	} finally { _status.guozhanActiveFactions = ["wei", "shu", "wu", "qun", "han"]; }
});

test("AI-01-4 stratified 16 vs 15, T=1, T=0, invalid score isolation", () => {
	const options = [{ pair: [guan, zhang], total: 16 }, { pair: [zhang, "gz_zhaoyun"], total: 15 }];
	const samples = Array.from({ length: 1000 }, (_, index) => sampleDraftPair(options, () => (index + 0.5) / 1000, 1));
	const count = samples.filter(pair => pair === options[0].pair).length;
	assert.ok(Math.abs(count - 731) <= 1);
	assert.equal(sampleDraftPair(options, () => 0.999, 0), options[0].pair);
	console.log("AI-01 stratified T=1:", count, 1000 - count);
	const invalid = [];
	const rules = { ...get.guozhanDraftRules(), rank: name => name === huang ? NaN : get.guozhanRank(name) };
	assert.deepEqual(selectDraftPair(list, rules, { random: () => 0.99, onInvalid: item => invalid.push(item) }), [guan, zhang]);
	assert.equal(invalid.length, 4);
	const throwing = { ...get.guozhanDraftRules(), health: (main, deputy) => {
		if ([main, deputy].includes(huang)) throw Error("fixture");
		return get.guozhanDraftRules().health(main, deputy);
	} };
	assert.deepEqual(selectDraftPair(list, throwing, { random: () => 0.99 }), [guan, zhang]);
});

test("AI-01-6 actual online processAI, host fallback, player choice and hidden-seat independence", async () => {
	const originalRandom = Math.random;
	const originalGame = { ...game };
	const originalGet = { ...get };
	const originalStatus = { ..._status };
	const rand = () => 0.9;
	const own = { playerid: "self", init: (...args) => { own.initialized = args.slice(0, 2); } };
	const other = { playerid: "other", name1: "gz_caocao", name2: "gz_zhangliao" };
	const offers = [list, ["gz_caocao", "gz_zhangliao"]];
	let index, settled, choose;
	try {
		Math.random = rand;
		const offline = get.guozhanSelectDraftPair(list, { random: rand });
		_status.connectMode = true;
		get.guozhanEnabledCharacters = () => offers.flat();
		get.guozhanPrepareChoicePool = pool => Object.assign(pool, { randomSort() {} });
		get.guozhanChoiceHint = () => [];
		get.event = () => _status.event;
		game.players = [own, other];
		game.me = own;
		game.getCharacterChoice = () => offers[index++];
		game.broadcastAll = (_fn, result) => { if (result) settled = result; };
		own.chooseButtonOL = (_args, callback) => (choose = { callback, set(key, value) { this[key] = value; return this; }, async forResult() {
			_status.event = { dialog: { buttons: list.map(link => ({ link })) } };
			this.switchToAuto();
			assert.equal(_status.event.result, "ai");
			assert.deepEqual(this.processAI().links, offline);
			other.name1 = "gz_simayi";
			other.name2 = "gz_guojia";
			assert.deepEqual(this.processAI().links, offline);
			this.callback(own, { links: [huang, guan] });
			assert.deepEqual(own.initialized, [huang, guan]);
			this.callback(own, undefined);
			return { self: { links: [huang, guan] }, other: { links: ["missing", "missing"] } };
		} });
		// Legacy randomGet: actual engine supplies this array helper; inject only in this adapter.
		const legacy = get.guozhanRandomChoice;
		get.guozhanRandomChoice = (names, random) => legacy(names, random ?? rand);
		index = 0;
		await chooseCharacterOLContent();
		assert.equal(typeof choose.processAI, "function");
		assert.deepEqual(settled.self, [huang, guan]);
		assert.deepEqual(settled.other, get.guozhanRandomChoice(offers[1], rand));
	} finally {
		Math.random = originalRandom;
		for (const [target, original] of [[game, originalGame], [get, originalGet], [_status, originalStatus]]) {
			for (const key of Object.keys(target)) if (!(key in original)) delete target[key];
			Object.assign(target, original);
		}
	}
});

test("AI-01 frozen candidate fixture: baseline distribution, independent acceptance and draft cost", () => {
	// Same visible input and independent PRNG streams. The acceptable combination
	// is fixed by the scenario's skill complement (not by inspecting scores).
	const accepted = key([guan, zhang]);
	const rng = () => { let state = 42; return () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296; };
	const compare = pick => {
		const random = rng(), counts = {};
		for (let i = 0; i < 1000; i++) {
			const choice = key(pick(random));
			counts[choice] = (counts[choice] ?? 0) + 1;
		}
		return { counts, accepted: counts[accepted] ?? 0 };
	};
	const baseline = compare(random => get.guozhanRandomChoice(list, random));
	const candidate = compare(random => get.guozhanSelectDraftPair(list, { random }));
	assert.ok(candidate.accepted > baseline.accepted);
	console.log("AI-01 frozen fixture:", JSON.stringify({ baseline, candidate }));
	const seven = [...list, liu, "gz_zhaoyun", "gz_machao", "gz_huangyueying"];
	const rules = get.guozhanDraftRules();
	let fallbacks = 0;
	const measure = pick => {
		for (let i = 0; i < 100; i++) pick();
		const times = [];
		for (let i = 0; i < 1000; i++) {
			const start = performance.now(); pick(); times.push(performance.now() - start);
		}
		times.sort((a, b) => a - b);
		return { samples: times.length, p50: times[499], p95: times[949], max: times.at(-1) };
	};
	const fixed = () => 0.5;
	const old = measure(() => get.guozhanRandomChoice(seven, fixed));
	const next = measure(() => selectDraftPair(seven, { ...rules, randomFallback: (...args) => {
		fallbacks++; return rules.randomFallback(...args);
	} }, { random: fixed }));
	assert.equal(fallbacks, 0);
	// Timing is diagnostic, not a machine-dependent unit-test gate.
	console.log("AI-01 Node draft timing (ms):", JSON.stringify({ baseline: old, candidate: next, fallbacks }));
});

test("AI-01 brawl-specific picker retains priority and may explicitly delegate", () => {
	const check = GameGuozhan.prototype.chooseCharacter().ai;
	let chosen, calls = 0;
	const player = { init: (...args) => { chosen = args.slice(0, 2); } };
	const previous = _status.brawl;
	const previousRandom = Math.random;
	try {
		_status.brawl = { chooseCharacterAi(target) { calls++; target.init(huang, guan); } };
		check(player, list);
		assert.equal(calls, 1);
		assert.deepEqual(chosen, [huang, guan]);
		_status.brawl.chooseCharacterAi = () => false;
		Math.random = () => 0.01;
		check(player, list);
		assert.deepEqual(chosen, [guan, zhang]);
	} finally { _status.brawl = previous; Math.random = previousRandom; }
});

// Frozen before AI-04. Each row offers two legal combinations, with the
// preferred one first. Ties are misses. No score-derived acceptance threshold.
test("AI-04 paired choices and removal order", () => {
	const pairs = [
		// Attack supply, active equipment loss, retrial, extra draws for a discard.
		[[guan, zhang], [huang, zhang]],
		[["gz_lingtong", "gz_sunshangxiang"], ["gz_lingtong", "gz_lvmeng"]],
		[["gz_simayi", "gz_zhenji"], ["gz_guojia", "gz_zhenji"]],
		[["gz_zhouyu", "gz_sunshangxiang"], ["gz_zhouyu", "gz_xiaoqiao"]],
		// Preserve the draw phase for Tuxi. Avoid competing for red cards.
		[["gz_zhangliao", "gz_xuhuang"], ["gz_zhangliao", "gz_zhanghe"]],
		[["gz_machao", "gz_sp_zhugeliang"], [guan, "gz_sp_zhugeliang"]],
		// Put the main-only skill in the correct slot.
		[["gz_zhouyu", "gz_ganning"], ["gz_ganning", "gz_zhouyu"]],
		[["gz_zhugeliang", "gz_zhaoyun"], ["gz_zhaoyun", "gz_zhugeliang"]],
	];
	const rules = get.guozhanDraftRules();
	const score = pair => {
		assert.ok(rules.canChoose(...pair));
		return scoreDraftPairs(pair, { ...rules, canChoose: (a, b) => a === pair[0] && b === pair[1] })[0].total;
	};
	lib.skill = { gz_niepan: { limited: true } };
	const cost = (name1, name2, awakenedSkills = [], disabledSkills = {}) => {
		for (const id of [name1, name2]) for (const skill of lib.character[id].skills) lib.skill[skill] ??= {};
		const p = { name1, name2, awakenedSkills, disabledSkills, isUnseen: () => false };
		return get.guozhanRemovalCost ? get.guozhanRemovalCost(p, 1, p) : get.guozhanRank(name2, p);
	};
	const pt = "gz_pangtong", spent = ["gz_niepan"];
	const removal = [
		[cost(liu, pt), cost(liu, pt, spent)],
		[cost(liu, pt, spent), cost(liu, pt, spent, { gz_lianhuan: ["disabled"] })],
		[cost(guan, zhang), cost(huang, zhang)],
		[cost("gz_simayi", "gz_zhenji"), cost("gz_guojia", "gz_zhenji")],
		[cost("gz_lingtong", "gz_sunshangxiang"), cost("gz_lvmeng", "gz_sunshangxiang")],
	];
	const draft = pairs.map(row => row.map(score));
	console.log("AI-04 paired scores:", JSON.stringify({ draft, removal }));
	assert.ok([...draft, ...removal].flat().every(Number.isFinite));
	assert.ok(removal.every(([preferred, alternative]) => preferred > alternative));
	assert.ok(draft.every(([preferred, alternative]) => preferred > alternative));
});

test("AI-04 same-faction 61 and 69 with equal health, position, synergy and reveal reward", () => {
	const [a, b] = ["gz_zhoutai", "gz_lukang"].map(id => get.guozhanDraftOptions([id, "gz_ganning"])[0]);
	assert.equal(get.guozhanRank("gz_zhoutai"), get.guozhanRank("gz_lukang"));
	assert.equal(get.guozhanBaseScore("gz_zhoutai"), 61);
	assert.equal(get.guozhanBaseScore("gz_lukang"), 69);
	for (const key of ["healthScore", "position", "synergy", "perfectPair"]) assert.equal(a[key], b[key]);
	assert.ok(b.total > a.total);
});

test("AI-04 a public estimate must not even read the hidden ID", () => {
	const target = {
		name1: guan, isUnseen: i => i === 1,
		get name2() { throw Error("hidden ID accessed"); },
	};
	assert.equal(get.guozhanVisibleRank(target), 4.4);
	assert.equal(get.guozhanRemovalCost(target, 0, {}), 4.4);
	assert.equal(get.guozhanRemovalCost(target, 1, {}), 5);
	assert.equal(get.guozhanReplacementValue(target, 0, huang, {}), get.guozhanBaseRank(huang));
});
