import assert from "node:assert/strict";
import test from "node:test";
import { checkArchitecture, inspect, readArchitectureSources } from "./ai-architecture.mjs";

const mode = "mode/guozhan/src/";
const ai = mode + "ai/";
const skill = mode + "skill/character/example.js";
const draft = ai + "draft/selection.js";
const selection = "../../ai/draft/selection.js";
const scan = (sources, exceptions = [], hasTest = () => false) => inspect(new Map(sources), exceptions, hasTest);

test("当前国战源码没有废弃入口或未登记的反向依赖", () => {
	assert.deepEqual(checkArchitecture(readArchitectureSources()), []);
});

test("按模块定位废弃命名导入、重导出、命名空间和动态导入", () => {
	for (const source of [
		`import { scoreDraftPair as rank } from "${selection}"; rank(pair, rules);`,
		`export { scoreDraftPair as rank } from "${selection}";`,
		`import * as scores from "${selection}"; scores["scoreDraftPair"](pair, rules);`,
		`const { scoreDraftPair: rank } = await import("${selection}");`,
		`const scores = await import("${selection}"); scores.scoreDraftPair(pair, rules);`,
	]) {
		const errors = scan([[skill, source]]);
		assert.equal(errors.length, 1, source);
		assert.match(errors[0], /example\.js:1:\d+ 已废弃 scoreDraftPair.*draftRank/);
	}
	assert.match(scan([[draft, "export { draftRank as scoreDraftPair };"]])[0], /已废弃 scoreDraftPair/);
});

test("注释、同名局部绑定与技能自身的收益不触发废弃规则", () => {
	const source = `
		import * as scores from "${selection}";
		import { draftRank as scoreDraftPair } from "${selection}";
		// scores.scoreDraftPair was removed.
		const description = "scoreDraftPair";
		function reward(scores, target) {
			const { scoreDraftPair } = scores;
			return scoreDraftPair + (target.isLinked() ? 2 : 0);
		}
		export const skill = { check: reward };
	`;
	assert.deepEqual(scan([[skill, source]]), []);
});

test("资源读取不能通过静态或动态导入反向调用综合评分", () => {
	for (const source of [
		"import { evaluate } from '../strategy/board.js';",
		"const score = await import('../strategy/board.js');",
		"export { evaluate } from '../strategy/board.js';",
	]) {
		const errors = scan([[ai + "knowledge/index.js", source]]);
		assert.equal(errors.length, 1);
		assert.match(errors[0], /禁止的依赖.*knowledge\/index\.js.*strategy\/board\.js/);
	}
});

test("检查态度调用链上的引擎综合评分，并保留专用态度入口", () => {
	const knowledge = `
		import { get as engine } from "noname";
		export const ready = target => engine["effect"](target);
		function skill(get) { return get.effect(); }
	`;
	const context = `
		export function createDecisionContext(observer, engine) {
			return { attitude: target => engine.attitude(observer, target),
				ownHand: () => engine.guozhanAttackScore(observer, observer) };
		}
	`;
	const board = `
		import * as engine from "noname";
		const read = (viewer, target) => engine.get.attitude(viewer, target);
		export function board(viewer, target) { return read(viewer, target); }
		export function evaluate(viewer, target) { return engine.get.effect(target, {}, viewer, viewer); }
	`;
	const errors = scan([[ai + "knowledge/index.js", knowledge], [ai + "context.js", context], [ai + "strategy/board.js", board]]);
	assert.equal(errors.length, 3);
	assert.ok(errors.some(error => /底层读取 effect.*重入/.test(error)));
	assert.ok(errors.some(error => /底层读取 guozhanAttackScore.*重入/.test(error)));
	assert.ok(errors.some(error => /底层读取 attitude.*重入/.test(error)));
});

test("检出公共策略的同语法复制，保留技能特有的修正", () => {
	const canonical = "export function keepBasic(view) { const hp = view.hp(); return hp < 2; }";
	const copy = "const renamed = view => { const hp=view.hp(); /* same */ return hp < 2; }";
	const sources = [[ai + "tactical.js", canonical], [skill, copy]];
	assert.match(scan(sources)[0], /重复实现 keepBasic/);
	sources[1][1] = copy.replace("hp < 2", "hp < 2 && view.hasArmor()");
	assert.deepEqual(scan(sources), []);
});

test("例外只适用实际存在的导入，要求原因、测试和复查条件", () => {
	const from = ai + "strategy/example.js";
	const entry = { from, to: skill, names: ["query"], reason: "调用现有技能语义",
		test: "tests/guozhan/example.test.mjs", review: "查询迁入公共模块后移除" };
	const sources = [[from, "import { query as shared } from '../../skill/character/example.js';"]];
	assert.deepEqual(scan(sources, [entry], name => name === entry.test), []);
	for (const key of ["reason", "test", "review"]) {
		assert.ok(scan(sources, [{ ...entry, [key]: "" }], () => true).some(error => /缺少/.test(error)));
	}
	assert.ok(scan(sources, [entry]).some(error => /缺少/.test(error)));
	assert.match(scan([], [entry], () => true)[0], /失效例外/);
	const errors = scan([[from, sources[0][1].replace("query as shared", "query, other")]], [entry], () => true);
	assert.ok(errors.some(error => /禁止的依赖/.test(error)));
	assert.ok(errors.some(error => /失效例外/.test(error)));
});
