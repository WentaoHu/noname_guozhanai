const feiyi = { main: "gz_feiyi", vice: "gz_liubei" };
const troop = { main: "gz_shibing_wudang", vice: "gz_zhaoyun", identity: "shu", hand: ["shan:heart"] };
const enemy = { main: "gz_caocao", vice: "gz_zhangliao" };

export const scenarios = [
	{
		name: "守成：无当飞军死亡清理最后一张手牌，不触发费祎守成",
		seed: 1934,
		players: [enemy, { ...troop, hp: 1 }, feiyi, { main: "gz_ganning", vice: "gz_zhouyu" }],
		deck: ["sha:club", "shan:spade", "sha:spade"],
		action: { type: "damage", player: 1, target: 2 },
		decisions: [],
		expectPlayer: 2,
		expect: { inGame: false, skills: { gz_hj_shoucheng: 0 } },
	},
	{
		name: "守成：队友回合外被拆掉最后一张闪，费祎可使其摸二弃一",
		seed: 1934,
		players: [{ ...enemy, hand: ["guohe:diamond"] }, troop, feiyi],
		deck: ["sha:club", "shan:spade"],
		action: { type: "useCard", player: 1, card: "guohe", target: 2 },
		decisions: [
			{ player: 3, skill: "_wuxie", type: "chooseToUse", result: false },
			{ player: 3, skill: "gz_hj_shoucheng", type: "chooseBool", result: true },
			{ player: 2, skill: "gz_hj_shoucheng", type: "chooseToDiscard", result: [0] },
		],
		expectPlayer: 2,
		expect: { skills: { gz_hj_shoucheng: 1 }, hand: ["shan:spade"] },
	},
];
