const opponent = { main: "gz_caocao", vice: "gz_zhangliao" };
const zhugeliang = { main: "gz_zhugeliang", vice: "gz_ganfuren", hand: ["jiedao:club"], hp: 2 };
const steal = { type: "useCard", player: 2, card: "shunshou", target: 1 };
const activate = { hasSkills: { gz_kongcheng_active: true }, skills: { gz_kongcheng: 1 } };
const inactive = { hasSkills: { gz_kongcheng_active: false }, skills: { gz_kongcheng: 0 } };

function scene(name, owner, other, plays, expect) {
	return {
		name: "诸葛亮空城 " + name,
		seed: 12345,
		players: [owner, { ...opponent, ...other }],
		deck: ["tao:heart", "sha:spade"],
		bots: "all",
		decisions: [],
		action: { type: "sequence", player: 2, plays },
		expectPlayer: 1,
		expect,
	};
}

const useLast = [true, false].map(last => ({
	name: last ? "诸葛亮使用最后一张手牌后自动发动空城" : "诸葛亮使用装备后仍有手牌，不发动空城",
	seed: 12345,
	players: [
		{ main: "gz_zhugeliang", vice: "gz_huangyueying", hand: last ? ["bagua:club"] : ["bagua:club", "shan:heart"] },
		opponent,
	],
	deck: ["sha:spade"],
	decisions: [],
	action: { type: "useCard", player: 1, card: "bagua", target: 1 },
	expect: { hand: last ? [] : ["shan:heart"], equip: ["bagua:club"], skills: { gz_kongcheng: last ? 1 : 0 } },
}));

const stolenLast = ["sha", "juedou"].map(card => ({
	...scene(`末张手牌被顺走后令 ${card} 无效`, zhugeliang, { hand: ["shunshou:diamond:3", card + ":spade"] },
		[steal, { type: "useCard", card, target: 1 }], { ...activate, hand: [], hp: 2, skills: { gz_kongcheng: 1, gz_kongcheng_active: 1 } }),
	shibei: true,
	expectLogs: ["诸葛亮／甘夫人发动了【空城】"],
	expectSeats: { 2: { hand: ["jiedao:club"] } },
}));

const discardLast = { type: "discardFrom", player: 2, target: 1, card: "jiedao" };

export const scenarios = [
	...useLast,
	...stolenLast,
	scene("被顺走一张后还有手牌，不发动", { ...zhugeliang, hand: ["tao:heart:6", "tao:heart:8"] }, { hand: ["shunshou:diamond:3"] },
		[steal], { ...inactive, hand: ["tao:heart"] }),
	scene("其他角色发起的批量弃置令手牌归零", zhugeliang, { hand: ["sha:spade"] },
		[{ type: "discardBatch", plays: [{ player: 1, card: "jiedao" }, { player: 2, card: "sha" }] }], { ...activate, hand: [] }),
	scene("末张手牌被置于武将牌上", zhugeliang, {},
		[{ type: "addToExpansion", player: 1, card: "jiedao", slots: ["gz_bq_xiansi"] }], { ...activate, hand: [], expansions: ["jiedao:club"] }),
	{
		...scene("末张手牌直接进入其他角色的装备区", { ...zhugeliang, hand: ["bagua:club"] }, {},
			[{ type: "equipFromHand", target: 1, card: "bagua" }], { ...activate, hand: [] }),
		expectSeats: { 2: { equip: ["bagua:club"] } },
	},
	{
		...scene("末张手牌直接进入其他角色的判定区", { ...zhugeliang, hand: ["bingliang:club"] }, {},
			[{ type: "addJudgeFromHand", target: 1, card: "bingliang" }], { ...activate, hand: [] }),
		expectSeats: { 2: { judge: ["bingliang:club"] } },
	},
	scene("打出末张手牌后发动", { ...zhugeliang, hand: ["shan:heart"] }, {},
		[{ type: "respond", player: 1, card: "shan" }], { ...activate, hand: [] }),
	scene("空手时只失去装备，不发动", { ...zhugeliang, hand: [], equip: ["bagua:club"] }, { hand: ["shunshou:diamond:3"] },
		[steal], { ...inactive, hand: [], equip: [] }),
	scene("获得赠牌后仍生效，重新空手时不重复发动", zhugeliang, { hand: ["tao:heart", "sha:spade"] },
		[discardLast, { type: "gainFrom", player: 1, target: 2, card: "tao" }, { type: "useCard", card: "sha", target: 1 },
			{ type: "discardFrom", target: 1, card: "tao" }], { ...activate, hand: [], hp: 2, skills: { gz_kongcheng: 1, gz_kongcheng_active: 1 } }),
	scene("真正摸牌后解除，随后可再次发动", zhugeliang, { hand: ["sha:spade"] },
		[discardLast, { type: "draw", player: 1 }, { type: "useCard", card: "sha", target: 1 }, { type: "discardFrom", target: 1, card: "tao" }],
		{ ...activate, hand: [], hp: 1, skills: { gz_kongcheng: 2 } }),
	scene("诸葛亮在副将位时不发动", { ...zhugeliang, main: "gz_ganfuren", vice: "gz_zhugeliang" }, {},
		[discardLast], { ...inactive, hand: [] }),
];
