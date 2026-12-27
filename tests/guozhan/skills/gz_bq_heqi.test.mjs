export const scenarios = [
	{
		name: "弩·贺齐：丹阳青巾装备数增加手牌上限",
		seed: 412,
		players: [
			{
				main: "gz_bq_heqi",
				vice: "gz_sunquan",
				hp: 3,
				maxHp: 4,
				skills: ["gz_bq_danyang"],
				equip: ["zhuge:club"]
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
			type: "phaseZhunbei",
			player: 1
		},
		decisions: [],
		expect: {
			handLimit: 4
		}
	},
];
