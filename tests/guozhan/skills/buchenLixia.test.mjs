const skill = "gz_bc_lixia";
const turn = { type: "turn", player: 1, phases: ["phaseZhunbei"] };
const deck = ["sha:heart", "shan:club", "jiu:heart", "sha:club"];
const discard = result => ({ type: "discardPlayerCard", player: 1, skill, result });
const draw = (result, player = 2) => ({ type: "chooseBool", player, skill: "player_when", result });
const declineXiaoji = { type: "chooseBool", player: 2, skill: "gz_xiaoji", result: false };
const wounded = { hp: 1, hand: ["sha:spade"] };
function scene(name, decisions, expect, { active = {}, equipment = true, action = turn, expectPlayer = 1 } = {}) {
	return {
		name: "不臣礼下 " + name,
		seed: 806,
		players: [
			{ main: "gz_liubei", vice: "gz_mengda", identity: "shu", hp: 3, maxHp: 4, ...active },
			{ main: "gz_sunshangxiang", vice: "gz_shixie", identity: "wu", equip: equipment ? ["zhuge:club"] : [], hp: 3, maxHp: 3 },
			{ main: "gz_zhangfei", vice: "gz_guanyu", identity: "shu" },
			{ main: "gz_lvmeng", vice: "gz_huanggai", identity: "wu" },
		],
		deck, decisions, action, expectPlayer, expect,
	};
}
const noSave = { player: 1, skill: "gz_bc_liangfan", type: "chooseToUse", result: false };
const nextTurn = { type: "turn", player: 3, turn: 3, phases: [] };
// 原回归的刘备、孟达在准备阶段先结算量反，礼下已入队，结算时回合角色已阵亡。
const death = scene("量反失去最后体力后中止弃装备", [noSave], {
	equip: ["zhuge:club"], hand: [], deck, skills: { gz_bc_liangfan: 1, gz_bc_lixia: 1 },
}, {
	active: wounded,
	action: { type: "sequence", player: 1, plays: [{ type: "addToExpansion", slots: ["qiuan"], card: "sha" }, turn, nextTurn] },
	expectPlayer: 2,
});
// 没有避乱的装备加距时，士燮位于对座才能满足攻击范围外的条件。
const unavailable = scene("装备区为空时回合结束仍可摸牌", [draw(true, 3)], { hand: ["sha:heart"], deck: deck.slice(2) }, {
	equipment: false, expectPlayer: 3,
});
[unavailable.players[1], unavailable.players[2]] = [unavailable.players[2], unavailable.players[1]];

export const scenarios = [
	unavailable,
	death,
	scene("弃置装备扣体力", [discard(0), declineXiaoji], { hp: 2, discard: ["zhuge:club"], deck }),
	scene("放弃弃置双方摸牌", [discard(false), draw(true)], { hp: 3, hand: ["shan:club"], deck: deck.slice(2) }),
	scene("拒绝摸牌", [discard(false), draw(false)], { hp: 3, hand: [], deck }),
	scene("弃牌事件无结果不顺延至下一人", [discard(null)], { hp: 3, hand: [], deck }, {
		action: { type: "sequence", player: 1, plays: [turn, nextTurn] },
	}),
	scene("弃装备后的体力流失可致死", [
		discard(0), declineXiaoji, { player: 1, skill, type: "chooseToUse", result: false },
	], { inGame: false }, { active: { hp: 1 } }),
];
