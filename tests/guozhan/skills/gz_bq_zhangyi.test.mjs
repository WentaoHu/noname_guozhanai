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
			{ player: 1, skill: "gz_bq_yuexian", type: "chooseBool", result: true },
			{ player: 1, skill: "gz_bq_yuexian", type: "chooseControl", result: 2 },
		],
		expect: { hp: 3, hand: ["shan:club"] },
		expectPlayer: 2,
	},
];
