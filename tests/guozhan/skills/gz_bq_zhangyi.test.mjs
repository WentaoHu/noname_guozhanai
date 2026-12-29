export const scenarios = [
	{
		name: "弩·张嶷：满体力选择零张，原有闪不能响应",
		seed: 421,
		players: [
			{ main: "gz_bq_zhangyi", vice: "gz_liubei", hp: 3, maxHp: 4, hand: ["sha:spade"] },
			{ main: "gz_bq_caochun", vice: "gz_zhangliao", hp: 4, maxHp: 4, hand: ["shan:club"] },
		],
		deck: ["tao:heart", "jiu:spade", "shan:club", "sha:diamond"],
		action: { type: "useCard", player: 1, card: "sha", target: 2 },
		decisions: [
			{ player: 1, skill: "gz_bq_yuexian", type: "chooseControl", result: 2 },
		],
		expect: { hp: 3, hand: ["shan:club"] },
		expectPlayer: 2,
	},
	{
		name: "弩·越险：取消仍可用原有的闪",
		seed: 422,
		players: [
			{ main: "gz_bq_zhangyi", vice: "gz_liubei", hand: ["sha:spade"] },
			{ main: "gz_bq_caochun", vice: "gz_zhangliao", hp: 4, maxHp: 4, hand: ["shan:club"] },
		],
		deck: ["tao:heart", "jiu:spade"],
		action: { type: "useCard", player: 1, card: "sha", target: 2 },
		decisions: [
			{ player: 1, skill: "gz_bq_yuexian", type: "chooseControl", result: 3 },
			{ player: 2, skill: "sha", type: "chooseToUse", result: { card: "shan" } },
		],
		expect: { hp: 4, hand: [] },
		expectPlayer: 2,
		expectSeats: { 1: { skills: { gz_bq_yuexian: 0 } } },
	},
];
