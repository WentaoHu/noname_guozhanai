const from = { main: "gz_caocao", vice: "gz_zhangliao" };
const owner = { main: "gz_bq_guyong", vice: "gz_zhouyu", hp: 3, hand: ["sha:club", "sha:heart", "sha:spade"] };
export const scenarios = [3, 2].map(amount => ({
	name: "矢·密重：体力三，手牌" + amount + "，受到两点伤害",
	seed: 182,
	players: [from, { ...owner, hand: owner.hand.slice(0, amount) }],
	deck: ["shan:heart"],
	action: { type: "damage", player: 1, target: 2, amount: 2 },
	decisions: [],
	expectPlayer: 2,
	expect: { hp: amount === 3 ? 2 : 1 },
}));

scenarios.push({
	name: "矢·秉壹：弃置装备后手牌同色，选择一名角色摸一张",
	seed: 42,
	players: [{ ...owner, hand: ["shan:heart", "tao:diamond"], equip: ["bagua:spade"] }, from],
	deck: ["sha:club", "jiu:spade"],
	action: { type: "discardEquip", player: 1 },
	decisions: [
		{ player: 1, skill: "gz_bq_bingyi", type: "chooseBool", result: true },
		{ player: 1, skill: "gz_bq_bingyi", type: "chooseTarget", result: [2] },
	],
	expectPlayer: 2, expect: { hand: ["sha:club"], discard: ["bagua:spade"] },
});
