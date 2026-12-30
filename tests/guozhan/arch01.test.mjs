import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

const stub = "data:text/javascript," + encodeURIComponent(
	"export class Game {} export const get={}, game={}, lib={filter:{},element:{Player:class{},Character:class{constructor(info){Object.assign(this,info)}}}}, ui={selected:{cards:[],targets:[]}}, _status={}, ai={}");
const hooks = registerHooks({
	resolve(specifier, context, next) {
		return specifier === "noname" ? { url: stub, shortCircuit: true } : next(specifier, context);
	},
});
const { get, game, _status } = await import(stub);
const load = name => import(`../../apps/core/mode/guozhan/src/skill/character/${name}.js`);
const [bian, quan, arrows, bow, launch, upper, middle] = await Promise.all(
	["bianAI", "quanAI", "bingqingShiAI", "nuAI", "faAI", "buchenShangAI", "buchenZhongAI"].map(load)
);
const { default: normal } = await load("normal");
const [{ default: extra }, { default: formation }, { default: momentum }, { default: power }, wall, lower] = await Promise.all([
	"hanExpansions", "hanjinZhen", "hanjinShi", "hanjinQuan", "fenbiAI", "buchenXiaAI",
].map(load));
const { default: legacy } = await load("rest");
hooks.deregister();

function seat(playerid, identity, hp, hand = []) {
	return {
		playerid, identity, hp, hand,
		sameIdentityAs(other) { return this.isFriendOf(other); },
		isFriendOf(other) {
			return this === other || this.identity !== "unknown" && this.identity === other.identity;
		},
		countCards(zone, name) {
			return zone.includes("h") ? this.hand.filter(c => !name || c.name === name).length : 0;
		},
		getCards(zone) { return zone.includes("h") ? this.hand : []; },
		getKnownCards(viewer) { return this.hand.filter(c => c.viewer === viewer.playerid); },
	};
}
Object.assign(get, {
	player: () => game.players[0],
	guozhanPublicGroup: (_viewer, target) => target.identity,
	name: c => c.name,
	number: c => c.number,
	suit: c => c.suit,
	type: () => "basic",
	color: () => "black",
	value: c => c.value,
	attitude: (p, t) => p.isFriendOf(t) ? 4 : -2,
});
game.hasPlayer = fn => game.players.some(fn);

const peach = { name: "tao", value: 4 };
const dodge = { name: "shan", value: 5 };
const p = seat("1", "wei", 2, [peach, dodge]);
const ally = seat("2", "wei", 1, []);
const stranger = seat("3", "unknown", 3, []);
game.players = [p, ally, stranger];
get.effect = () => 3;
get.guozhanAttackScore = (actor, target) => get.effect(target, { name: "sha" }, actor, actor);
get.damageEffect = () => 2;

p.isPhaseUsing = () => false;
ally.isDamaged = () => true;
ally.getDamagedHp = () => 3;
ally.isUnseen = () => false;
ally.hasSkill = () => false;
ally.awakenedSkills = [];
ally.storage = {};
ally.hasSkillTag = () => false;
get.character = () => ({ skills: [] });

test("低血线与队友体力变化后立即重算桃和闪的保留代价", () => {
	assert.equal(bian.reservePeach(p), true);
	assert.deepEqual(p.hand.map(c => quan.keepCost(c, p)), [20, 10]);
	ally.hp = 2;
	p.hand.push({ ...dodge });
	try {
		assert.equal(bian.reservePeach(p), false);
		assert.deepEqual(p.hand.map(c => quan.keepCost(c, p)), [4, 5, 5]);
	} finally {
		ally.hp = 1;
		p.hand.pop();
	}
});

test("正负态度分别影响移牌、援助和恢复的分值", () => {
	assert.deepEqual([ally, stranger].map(t => arrows.leaveScore(t)), [0, 2]);
	assert.deepEqual([ally, stranger].map(t => bow.aidNeed(p, t)), [9, 0]);
	assert.deepEqual([ally, stranger].map(t => launch.recoveryTarget(p, t)), [12, 0]);
});

test("区分公开队友、未知暗将与公开敌人", () => {
	assert.equal(upper.mijiaoTarget(p, ally), 2);
	assert.equal(middle.attack(p, ally), -1);
	assert.equal(middle.attack(p, stranger), -1);
	try {
		stranger.identity = "shu";
		assert.equal(middle.attack(p, stranger), 3);
		stranger.identity = "wei";
		assert.equal(middle.attack(p, stranger), -1);
	} finally {
		stranger.identity = "unknown";
	}
	assert.deepEqual(p.hand.map(c => middle.material(p, c)), [-20, -20]);
});

test("同一张已知闪按观察者隔离，后续决策读取新的公开信息", () => {
	const score = normal.gz_weikui.ai.result.player;
	const other = seat("4", "wei", 3);
	const viewer = seat("5", "wei", 3);
	ally.hp = 2;
	ally.hand = [{ ...dodge, viewer: other.playerid }];
	try {
		assert.deepEqual([other, viewer].map(v => score(v, ally)), [0.5, 0]);
		ally.hand[0].viewer = viewer.playerid;
		assert.deepEqual([other, viewer].map(v => score(v, ally)), [0, 0.5]);
	} finally {
		ally.hp = 1;
		ally.hand = [];
	}
});


test("队友受伤时发动，负态度暗将回退", () => {
	const check = extra.gz_han_lieyi.check;
	assert.equal(check({ player: ally }, p), true);
	assert.equal(check({ player: stranger }, p), false);
});

test("双方按各自视角计数，响应时按伤害来源判断", () => {
	const score = formation.gz_hj_shangyi.ai.result.target;
	const canRespond = momentum.gz_hj_chuanxin.check;
	p.storage = {};
	stranger.isUnseen = () => false;
	stranger.hand = [{ ...peach, suit: "club", viewer: p.playerid }, { ...dodge, suit: "heart" }];
	try {
		assert.equal(score(p, stranger), -(1 + 1 - 2 * 0.4));
		p.hand[0].viewer = stranger.playerid;
		assert.equal(score(p, stranger), -(1 + 1 - 0.4));
		assert.equal(canRespond({ player: stranger }, p), false);
		stranger.identity = "shu";
		assert.equal(canRespond({ player: stranger }, p), true);
		assert.equal(canRespond({ player: ally }, p), false);
	} finally {
		stranger.identity = "unknown";
		delete p.hand[0].viewer;
		stranger.hand = [];
	}
});

test("换装后重算，只有观察者可见的救命牌才计入", () => {
	const target = seat("8", "shu", 1, [{ ...peach, viewer: p.playerid }]);
	const equipment = { name: "baiyin" };
	target.getCards = zone => zone === "e" ? [equipment] : target.hand;
	target.countCards = zone => target.hand.length + Number(zone.includes("e"));
	assert.equal(middle.recastTarget(p, target), 1);
	equipment.name = "jiu";
	assert.equal(middle.recastTarget(p, target), -1);
	target.hand[0].viewer = ally.playerid;
	assert.equal(middle.recastTarget(p, target), 1);
});

test("试点继续保留最后一张闪", () => {
	assert.equal(wall.minzeCard(dodge), 0);
	assert.equal(lower.bloodCost(p, dodge), -7);
});

test("同一暗将从不同来源受到伤害时保留原有态度阈值", () => {
	const check = power.gz_wudang.check;
	assert.equal(check({ player: stranger }, p), true);
	assert.equal(check({ player: stranger }, stranger), false);
	assert.equal(check({ player: ally }, p), false);
});

test("StepCompiler 的军令回调在响应时读取执行者的自身态度", () => {
	const skill = legacy.gzduwu;
	// Compiled steps retain lib.skill, but lose lexical imports.
	assert.match(String(skill.content), /lib\.skill\.gzduwu\.respondOrder/);
	const order = { current: ally, player: p, targets: [stranger] };
	_status.event = { getParent: depth => depth === 2 && order };
	get.junlingEffect = () => 3.5;
	get.damageEffect = () => 2;
	get.effect = () => 3;
	const choose = skill.respondOrder;
	assert.equal(choose(), 1);
	get.junlingEffect = () => 4;
	assert.equal(choose(), 0);
});
