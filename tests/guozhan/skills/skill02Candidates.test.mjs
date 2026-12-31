const hero = (identity, main, vice, extra = {}) => ({ main, vice, identity, shown: 1, hp: 4, maxHp: 4, ...extra });
const han = hero("han", "gz_han_fuwan", "gz_han_huangfusong");
const wu = hero("wu", "gz_lvmeng", "gz_sunquan");
const shu = hero("shu", "gz_zhangfei", "gz_huangzhong");
const qun = hero("qun", "gz_huatuo", "gz_jiaxu");
const wei = hero("wei", "gz_caocao", "gz_dianwei");
const yueying = hero("shu", "gz_huangyueying", "gz_zhangfei");
const sha = "sha:club", shan = "shan:diamond", peach = "tao:heart", lightning = "shandian:spade";
const feast = "wugu:heart", chain = "tiesuo:club", armor = "bagua:spade", lion = "baiyin:club", sword = "qinggang:spade";

function scene(name, players, action, expect, expectSeats = {}, deck = [lightning, feast, chain, shan]) {
	return {
		name: "SKILL-02 第二批 " + name, seed: 521, hanjin: true, commanders: false, bots: "all", decisions: [],
		players, action: { player: 1, ...action }, expect, expectSeats, deck,
	};
}

function attack(direct) {
	return scene(
		direct ? "谋溃 已生效的直击可同时摸牌拆剑" : "谋溃 明闪能响应时只摸以保防具",
		[{ ...han, hand: [sha], equip: [armor] }, { ...wu, hand: [shan], equip: [sword] }, shu, wei],
		direct ? { type: "skill02Candidates", card: "directHit" } : {
			type: "sequence", plays: [{ type: "showCards", player: 2, card: "shan" }, { type: "useCard", card: "sha", target: 2 }],
		},
		{ hand: [lightning], equip: [armor], skills: { gz_han_moukui: 1, gz_han_moukui_miss: 0 } },
		{ 2: direct ? { hp: 3, hand: [shan], equip: [] } : { hp: 4, hand: [], equip: [sword] } },
	);
}

function exchange(intercepted) {
	return scene(
		intercepted ? "奸雄 桃已截走时留牌" : "奸雄 低价首牌后仍有桃时换取整组",
		[{ ...wei, hand: [chain] }, { ...wu, hand: [lightning, peach] }, shu, qun],
		{ type: "skill02Candidates", card: intercepted ? "intercepted" : "exchange" },
		{ hp: 3, hand: intercepted ? [chain, feast] : [chain, lightning, peach], skills: { gz_jianxiong: 1 } },
		{ 4: { hand: intercepted ? [peach] : [] } }, [feast, chain, sha, shan],
	);
}

export const scenarios = [
	attack(true), attack(false),
	scene("藏机 同批弃两件时保八卦阵", [{ ...yueying, hp: 2, equip: ["cixiong:spade", armor] }, wu, wei, qun],
		{ type: "discardEquip" }, { equip: [armor], discard: ["cixiong:spade"] }),
	scene("藏机 一血让白银狮子离场回血", [{ ...yueying, hp: 1, equip: [lion] }, wu, wei, qun],
		{ type: "discardEquip" }, { hp: 2, equip: [], discard: [lion], skills: { gz_cangji: 0 } }),
	exchange(false), exchange(true),
];

export async function exercise(card) {
	const { game, get, lib } = await import("noname");
	const [owner, enemy, , interceptor] = game.players;
	if (card === "directHit") {
		// 固定奋钺胜出后留下的公开标记，由真实用牌事件消耗。
		owner.addTempSkill("gz_han_fenyue_direct");
		owner.markAuto("gz_han_fenyue_direct", [enemy]);
		const use = owner.useCard(owner.getCards("h")[0], enemy);
		await use;
		if (!use.directHit.includes(enemy)) throw Error("奋钺直击没有进入本次杀");
		return;
	}
	const materials = enemy.getCards("h");
	const sha = { name: "sha", isCard: true };
	if (!enemy.canUse(sha, owner)) throw Error("非法的多实体杀");
	const use = enemy.useCard(sha, materials, [owner]);
	if (card === "intercepted") {
		// 定向复现公开材料被前序事件取走。实际用牌、伤害和移牌均走引擎。
		const name = "skill02_intercept_public_card";
		lib.skill[name] = {
			trigger: { global: "damageBegin1" }, forced: true, charlotte: true,
			filter: event => event.getParent("useCard") === use && get.position(materials[1], true) === "o",
			async content(_event, _trigger, player) { await player.gain(materials[1], "gain2"); },
		};
		interceptor.addSkill(name);
	}
	await use;
}
