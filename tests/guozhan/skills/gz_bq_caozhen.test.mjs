export const scenarios = [
	{
		name: "弩·曹真：放弃响应不追加杀",
		seed: 421,
		players: [
			{ main: "gz_bq_caozhen", vice: "gz_bq_caochun", hp: 3, maxHp: 4, hand: ["shan:club"] },
			{ main: "gz_liubei", vice: "gz_zhangfei", hand: ["sha:spade"] },
		],
		deck: ["tao:heart", "jiu:club"],
		action: { type: "useCard", player: 2, card: "sha", target: 1 },
		decisions: [{ player: 1, skill: "sha", type: "chooseToUse", result: false }],
		expectPlayer: 1,
		expect: { hp: 2, hand: ["shan:club"], skills: { gz_bq_sizhen: 0 } },
	},
];
