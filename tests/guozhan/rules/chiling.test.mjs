const source = { main: "gz_han_luzhi", vice: "gz_bq_tianchou" };
const hidden = { main: "gz_lukang", vice: "gz_lvmeng", identity: "unknown", hidden: ["main", "vice"], hp: 3 };
const otherSeats = [
	{ main: "gz_zhangliao", vice: "gz_xuzhu" },
	{ main: "gz_guanyu", vice: "gz_zhangfei" },
];
const wuxie = (player, result) => ({ player, skill: "_wuxie", type: "chooseToUse", result });
const jingchu = result => ({ player: 1, skill: "gz_bq_jingchu", type: "chooseTarget", result });
const edict = {
	seed: 345,
	hanjin: true,
	inpile: true,
	commanders: false,
	deck: ["shan:heart", "tao:heart"],
	action: { type: "useCard", player: 1, target: 2, card: "chiling" },
	expectPlayer: 2,
};

export const scenarios = [
	{
		...edict,
		name: "hanjin-deck 敕令：反无懈后径出移出目标，跳过该目标的结算",
		players: [
			{ ...source, hand: ["shan:diamond", "wuxie:spade"] },
			{ ...hidden, hand: ["wuxie:club"] },
			...otherSeats,
		],
		action: { type: "phaseUse", player: 1 },
		decisions: [
			{ player: 1, skill: "phaseUse", type: "chooseToUse", result: { skill: "gz_han_yongliang", cards: ["shan"], target: 2 } },
			wuxie(1, false),
			wuxie(2, { card: "wuxie" }),
			wuxie(1, { card: "wuxie" }),
			wuxie(2, false),
			jingchu([2]),
			jingchu(false),
			{ player: 1, skill: "phaseUse", type: "chooseToUse", result: false },
		],
		expect: { inGame: false, hp: hidden.hp, identity: "unknown", hidden: ["main", "vice"], hand: [], skills: { gz_bq_jingchu: 1 } },
	},
	{
		...edict,
		name: "hanjin-deck 敕令：在场目标选择失去体力",
		players: [{ ...source, hand: ["chiling:club"] }, hidden, ...otherSeats],
		decisions: [wuxie(2, false), { player: 2, skill: "chiling", type: "chooseControl", result: 1 }, jingchu(false)],
		expect: { inGame: true, hp: hidden.hp - 1, identity: "unknown", hand: [] },
	},
	{
		...edict,
		name: "hanjin-deck 敕令：在场目标选择弃置装备牌",
		players: [{ ...source, hand: ["chiling:club"] }, { ...hidden, equip: ["bagua:spade"] }, ...otherSeats],
		decisions: [
			wuxie(2, false),
			{ player: 2, skill: "chiling", type: "chooseControl", result: 2 },
			{ player: 2, skill: "chiling", type: "chooseToDiscard", result: [0] },
			jingchu(false),
		],
		expect: { inGame: true, hp: hidden.hp, identity: "unknown", equip: [], hand: [] },
	},
];
