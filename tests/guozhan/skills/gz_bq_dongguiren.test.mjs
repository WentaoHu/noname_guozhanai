export const scenarios = [
	{
		name: "发·董贵人：只观看相邻拼点牌，胜者令董贵人摸一张",
		seed: 627,
		players: [
			{ main: "gz_bq_dongguiren", vice: "gz_han_hejin", hp: 3, maxHp: 4, hand: ["sha:club:10", "jiu:spade"] },
			{ main: "gz_bq_caochun", vice: "gz_zhangliao", hand: ["shan:diamond:12"] },
		],
		deck: ["tao:heart", "sha:club", "shan:diamond", "jiu:club"],
		action: { type: "compare", player: 1, target: 2 },
		decisions: [
			{ player: 1, skill: "game", type: "chooseToCompare", result: [0, 0] },
			{ player: 1, skill: "gz_bq_jinchong", type: "chooseBool", result: true },
			{ player: 1, skill: "gz_bq_jinchong", type: "chooseCard", result: false },
		],
		expect: { hand: ["jiu:spade", "tao:heart"] },
	},
	{
		name: "发·董贵人：替换对方拼点牌后原牌归董贵人，败者不补牌",
		seed: 627,
		players: [
			{ main: "gz_bq_dongguiren", vice: "gz_han_hejin", hp: 3, maxHp: 4, hand: ["sha:club:10", "jiu:spade:3"] },
			{ main: "gz_bq_caochun", vice: "gz_zhangliao", hand: ["shan:diamond:12"] },
		],
		deck: ["tao:heart", "sha:club", "shan:diamond", "jiu:club"],
		action: { type: "compare", player: 1, target: 2 },
		decisions: [
			{ player: 1, skill: "game", type: "chooseToCompare", result: [0, 0] },
			{ player: 1, skill: "gz_bq_jinchong", type: "chooseBool", result: true },
			{ player: 1, skill: "gz_bq_jinchong", type: "chooseCard", result: { card: "jiu" } },
		],
		expect: { hand: ["shan:diamond"], discard: ["sha:club", "jiu:spade"] },
	},
	{
		name: "发·董贵人：伤怜令受伤的董贵人与伤害来源拼点，获胜后弃其一张牌",
		seed: 627,
		players: [
			{ main: "gz_bq_dongguiren", vice: "gz_han_hejin", hp: 3, maxHp: 4, hand: ["tao:heart:13"] },
			{ main: "gz_bq_caochun", vice: "gz_zhangliao", hand: ["sha:spade:6", "shan:diamond:2", "jiu:club:7"] },
		],
		deck: ["tao:heart", "sha:club", "shan:diamond", "jiu:club"],
		action: { type: "useCard", player: 2, card: "sha", target: 1 },
		decisions: [
			{ player: 1, skill: "gz_bq_shanglian", type: "chooseTarget", result: [1] },
			{ player: 1, skill: "gz_bq_shanglian", type: "chooseToCompare", result: [0, 0] },
			{ player: 1, skill: "gz_bq_jinchong", type: "chooseBool", result: false },
			{ player: 1, skill: "sha", type: "chooseToUse", result: false },
		],
		expectPlayer: 1,
		expect: { hp: 2, discard: ["jiu:club", "sha:spade", "shan:diamond", "tao:heart"] },
	},
];
