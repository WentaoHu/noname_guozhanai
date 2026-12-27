export const scenarios = [
	{
		name: "弩·曹纯：同势力造成不足两点伤害时不发动",
		seed: 412,
		players: [
			{
				main: "gz_bq_caochun",
				vice: "gz_caocao",
				hp: 3,
				maxHp: 4
			},
			{
				main: "gz_caocao",
				vice: "gz_zhangliao",
				hp: 3,
				maxHp: 4
			}
		],
		deck: ["tao:heart", "jiu:spade", "shan:club", "sha:diamond"],
		action: {
			type: "turn",
			player: 2,
			phases: []
		},
		decisions: [],
		expect: {
			skills: {
				gz_bq_durui: 0
			}
		}
	},
];
