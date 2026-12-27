export const scenarios = [
	{
		name: "弩·陶谦：结束阶段摸牌不足三张，失去体力并摸两张",
		seed: 412,
		players: [
			{
				main: "gz_bq_taoqian",
				vice: "gz_han_luzhi",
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
			type: "phaseJieshu",
			player: 1
		},
		decisions: [],
		expect: {
			hp: 2,
			hand: ["tao:heart", "jiu:spade"]
		}
	},
];
