import test from "node:test";
import assert from "node:assert/strict";
import { followerGain, printAttackValue, printValue, skillValue } from "../../apps/core/mode/guozhan/src/ai/commanderValue.js";

const base = Object.freeze({
	attacks: 0, dodges: 0, hand: 3, equipment: 1, hp: 4,
	reachable: true, threat: true, healing: false,
});
const score = (key, changes) => skillValue(key, { ...base, ...changes });

test("AI-05-1 射程、杀与阻止回复缺一时分别减分", () => {
	const ready = { attacks: 2, healing: true };
	const value = score("gz_wudang", ready);
	for (const change of [{ attacks: 0 }, { reachable: false }, { healing: false }]) {
		assert.ok(value > score("gz_wudang", { ...ready, ...change }));
	}
});

test("AI-05-2 白马需要实际的闪、威胁和可获得的牌", () => {
	const weak = score("gz_baima", { hp: 1, dodges: 1 });
	assert.ok(weak > score("gz_baima", { dodges: 1 }));
	assert.equal(score("gz_baima", { dodges: 1, threat: false }), score("gz_baima", {}));
	assert.equal(score("gz_baima", { hp: 1 }), score("gz_baima", {}));
});

test("AI-05-3 庐江补手牌与多杀按不同条件触发", () => {
	const idle = score("gz_lujiang", {});
	assert.ok(score("gz_lujiang", { equipment: 3, hand: 1 }) > idle);
	assert.ok(score("gz_lujiang", { attacks: 2 }) > idle);
	assert.equal(score("gz_lujiang", { attacks: 2, reachable: false }), idle);
	assert.equal(score("gz_lujiang", { attacks: 2, hand: 2 }), idle);
});

test("AI-05-5 重复或已耗技能过滤后没有增益，负值仍由规则层决定是否强制", () => {
	assert.equal(followerGain([], base), 0);
	assert.equal(printValue(2, 0, 4, true), -3);
});

test("AI-05-6 即时使用与保命、空士兵、已耗限定、唯一配额", () => {
	assert.equal(printValue(9, 2, 4, true), 6);
	assert.equal(printValue(1, 1, 7, true), -6);
	assert.ok(printValue(2, 0, 0, false) > 0);
	assert.ok(printValue(3, 4, 0, false) > printValue(3, 4, 10, false));
	assert.equal(printValue(3, 2, 1, false) - printValue(3, 2, 1, true), 1);
});

test("AI-05 印决斗前检查自己能否继续应杀，保留虎卫军独立换将价值", () => {
	const gain = score("gz_huwei", { attacks: 0, equipmentOnTable: false });
	assert.equal(gain, 2);
	assert.ok(printValue(printAttackValue("juedou", false), gain, 5.1, false) < 0);
	assert.ok(printValue(printAttackValue("juedou", true), gain, 5.1, false) > 0);
	assert.ok(printValue(printAttackValue("juedou", false), gain, 1.7, false) > 0);
});
