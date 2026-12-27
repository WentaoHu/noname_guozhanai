export const scenarios = [
	{
		name: "弩·李秀：单目标杀也能摸一张",
		seed: 412,
		players: [
			{
				main: "gz_bq_lixiu",
				vice: "gz_zhangliao",
				hp: 3,
				maxHp: 4,
				hand: ["sha:spade"]
			},
			{
				main: "gz_bq_caochun",
				vice: "gz_zhangliao",
				hp: 3,
				maxHp: 4
			}
		],
		deck: ["tao:heart", "jiu:spade", "shan:club", "sha:diamond"],
		action: {
			type: "useCard",
			player: 1,
			card: "sha",
			target: 2
		},
		decisions: [
			{
				player: 1,
				skill: "gz_bq_shizhong",
				type: "chooseBool",
				result: true
			},
			{ player: 2, skill: "sha", type: "chooseToUse", result: false }
		],
		expect: {
			hand: ["tao:heart"]
		}
	},
];
