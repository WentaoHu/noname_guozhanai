export const scenarios = [
	{
		name: "弩·孟观：连续两次黑色判定时可摸一张",
		seed: 412,
		players: [
			{
				main: "gz_bq_mengguan",
				vice: "gz_hanjin_jin_simayi",
				hp: 3,
				maxHp: 4,
				judge: ["lebu:spade", "bingliang:club"]
			},
			{
				main: "gz_caocao",
				vice: "gz_zhangliao",
				hp: 3,
				maxHp: 4
			}
		],
		deck: ["tao:club", "jiu:spade", "shan:club", "sha:diamond"],
		action: {
			type: "phaseJudge",
			player: 1
		},
		decisions: [
			{
				player: 1,
				skill: "gz_bq_tianshu",
				type: "chooseBool",
				result: true
			}
		],
		expect: {
			hand: ["shan:club"]
		}
	},
];
