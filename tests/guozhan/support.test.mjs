import { registerHooks } from "node:module";
import test from "node:test";
import assert from "node:assert/strict";

const stub = "data:text/javascript," + encodeURIComponent("export const get={}, game={}, lib={filter:{}}, _status={};");
const hooks = registerHooks({ resolve: (name, ctx, next) => name === "noname" ? { url: stub, shortCircuit: true } : next(name, ctx) });
const { get, game, lib, _status } = await import(stub);
const { hasActionWindow, ownOverflow, savablePeach, rescueOrder } = await import("../../apps/core/mode/guozhan/src/ai/queries.js");
const { aidNeed, cardSupport } = await import("../../apps/core/mode/guozhan/src/ai/support.js");
hooks.deregister();

test("支援时机按本次翻面、跳阶段和乐重算，濒危防御独立", () => {
	const viewer = {};
	const target = {
		hp: 3, countCards: () => 0, isTurnedOver: () => false, hasJudge: () => false, hasSkillTag: () => false,
		getCards() { throw Error("读取受援者暗手"); },
		needsToDiscard() { throw Error("借用受援者的手牌豁免"); },
	};
	get.attitude = () => 4;
	assert.equal(cardSupport(viewer, target, 1), 4);
	for (const change of [{ isTurnedOver: () => true }, { skipList: ["phaseUse"] }, { hasJudge: name => name === "lebu" }]) {
		const delayed = { ...target, ...change };
		assert.equal(hasActionWindow(delayed), false);
		assert.equal(cardSupport(viewer, delayed, 1), 2);
		assert.equal(cardSupport(viewer, { ...delayed, hp: 1 }, 1), 9);
	}
	assert.equal(cardSupport(viewer, { ...target, hasSkillTag: tag => tag === "nogain" }, 2), 0);
	get.attitude = () => -4;
	assert.equal(aidNeed(viewer, target), 0);
});

test("只有本人按预计摸数和有效上限扣溢出，跳弃牌不扣", () => {
	const owner = { hp: 3, countCards: () => 2, hasSkillTag: () => false, needsToDiscard: extra => extra - 1 };
	assert.equal(ownOverflow(owner), 0);
	assert.equal(ownOverflow(owner, 1.65), 1);
	assert.equal(cardSupport(owner, owner, 2), 3.2);
	owner.skipList = ["phaseDiscard"];
	assert.equal(cardSupport(owner, owner, 2), 4);
});

test("求桃顺序保留本席、排除已轮过席，伤害来源与当前回合分开", () => {
	const order = [1, 2, 3];
	game.filterPlayer = () => ({ sortBySeat: start => order.slice(start - 1).concat(order.slice(0, start - 1)) });
	_status.currentPhase = 3;
	assert.deepEqual(rescueOrder(1, 2, 1), [1, 2]);
	assert.deepEqual(rescueOrder(1, 2, 4), []);
	delete _status.currentPhase;
	assert.deepEqual(rescueOrder(1, 2), [2, 3, 1]);
	assert.deepEqual(rescueOrder(1), order);
});

test("实体救援须按持有者牌名和实际目标检查禁救", () => {
	get.name = (c, p) => p.name ?? c.name;
	lib.filter.cardSavable = (_card, _player, target) => target.allowed;
	const tao = { name: "tao" };
	assert.equal(savablePeach({}, { allowed: true }, tao), true);
	assert.equal(savablePeach({}, { allowed: false }, tao), false);
	assert.equal(savablePeach({ name: "sha" }, { allowed: true }, tao), false);
});
