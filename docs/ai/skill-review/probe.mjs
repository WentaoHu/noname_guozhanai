// Frozen callback diagnostics. No browser, game RNG, hidden-card inference or CI entry.
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

const adapter = "data:text/javascript," + encodeURIComponent(`
	export const lib = { filter: { all: () => true } }, game = { filterPlayer: () => [] };
	export const ui = { selected: { cards: [] } }, _status = {}, ai = {};
	export class PlayerGuozhan {}
	export const broadcastAll = () => { throw Error("unexpected network path"); };
	export const get = { type2: c => c.type, suit: c => c.suit, owner: c => c.owner,
		value: c => c.value, event: () => _status.event };
`);
const hook = registerHooks({
	resolve(name, context, next) {
		if (context.parentURL?.endsWith("/skill/character/normal.js") &&
			["../../patch/game.js", "../../patch/player.js"].includes(name)) return { url: adapter, shortCircuit: true };
		if (name === "noname") return { url: adapter, shortCircuit: true };
		return next(name, context);
	},
});
const base = "../../../apps/core/mode/guozhan/src/skill/character/";
const { default: xia } = await import(base + "buchenXia.js");
const { default: array } = await import(base + "zhen.js");
const { default: zhen } = await import(base + "hanjinZhen.js");
const { default: standard } = await import("../../../apps/core/character/standard/skill.js");
const { default: normal } = await import(base + "normal.js");
const { _status } = await import(adapter);
hook.deregister();

// Synthetic material scores only. No claim that a previous replay used these values.
const owner = { hp: 4, maxHp: 4, storage: {}, countCards: () => 2 };
const slash = { name: "sha", owner, value: 4 };
assert.equal(normal.gz_rende.check(slash), -1);
owner.hp = 3;
assert.equal(normal.gz_rende.check(slash), 6);
_status.event = { name: "chooseToUse" };
const dodge = { name: "shan", color: "red", value: 6 };
assert.equal(normal.gz_wusheng.check(dodge), -1);
_status.event = { name: "chooseToRespond" };
assert.ok(normal.gz_wusheng.check(dodge) > 0);


// Only explicit numeric callbacks. Do not assume a default if no callback runs.
function chooseControl(...options) {
	let score;
	return {
		set(key, value) {
			if (key === "ai") score = value;
			return this;
		},
		forResult(field) {
			const index = score();
			assert.ok(options[index]);
			return field === "control" ? options[index] : index;
		},
	};
}

async function phase(useful, suit = "spade") {
	const parent = { num: 0, phaseList: ["phaseUse"] };
	const trigger = { getParent: () => parent };
	trigger.player = {
		getHistory: (key, filter) => [1, 2].map(() => ({
			getParent: () => trigger, card: { suit: "heart" },
		})).filter(filter),
		countCards: () => 3,
		hasCard: test => [useful, false, false].some(test),
		hasValueTarget: c => c,
	};
	await xia.gz_bc_guanwei.content({ cards: [{ suit }] }, trigger, { chooseControl });
	return parent.phaseList.slice(1).map(item => item.split("|")[0]);
}
assert.deepEqual(await phase(false), ["phaseDraw"]);
assert.deepEqual(await phase(true), ["phaseUse"]);
assert.deepEqual(await phase(true, "heart"), ["phaseDraw", "phaseUse"]);

function tag(name, count) {
	const owner = { countCards: () => 0 };
	const target = { countCards: (zone, key) => {
		assert.equal(zone, "h");
		assert.equal(key, name === "sha" ? "shan" : "sha");
		return count;
	} };
	const skill = name === "sha" ? standard.wushuang1 : standard.wushuang2;
	return skill.ai.skillTagFilter(owner, "directHit_ai", { card: { name }, target });
}
for (const name of ["sha", "juedou"]) {
	assert.equal(tag(name, 1), undefined);
	assert.equal(tag(name, 2), false);
}

// Isolate the choice after a legal three-type discard. A human reset is the positive control.
async function cycle(reset) {
	const draws = [];
	const stat = { gz_hj_sanchen: 1 };
	const player = { storage: {}, markAuto() {}, addTempSkill() {}, getStat: () => stat };
	const target = {
		draw: n => draws.push(n ?? 1), countCards: () => 3,
		chooseToDiscard: () => ({ forResult: () => ({ cards: ["basic", "trick", "equip"].map(type => ({ type })) }) }),
		chooseControl(...options) {
			if (!reset) return chooseControl(...options);
			return { set() { return this; }, forResult: () => options[1] };
		},
	};
	await zhen.gz_hj_sanchen.content({ target }, null, player);
	return [draws, stat.gz_hj_sanchen, player.storage.gz_hj_pozhu_x ?? 0];
}
assert.deepEqual(await cycle(false), [[3, 1], 1, 0]);
assert.deepEqual(await cycle(true), [[3], 0, 1]);

const args = extra => ({ target: { playerid: "seat" }, getParent: () => ({ customArgs: { seat: extra } }) });
for (const [before, after] of [[undefined, 2], [2, 3]]) {
	const extra = { shanRequired: before };
	await array.niaoxiang.content({}, args(extra));
	assert.equal(extra.shanRequired, after);
}
console.log("仁德、武圣、观微、无双（杀与决斗）、三陈与破竹、鸟翔回调对照通过");
