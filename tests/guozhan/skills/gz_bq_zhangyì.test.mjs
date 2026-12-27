export const scenarios = [
	{
		name: "弩·张翼：当前回合首次扣减体力后选择回复",
		seed: 421,
		players: [
			{ main: "gz_bq_zhangyì", vice: "gz_liubei", hp: 3, maxHp: 4 },
			{ main: "gz_caocao", vice: "gz_zhangliao", hp: 3, maxHp: 4 },
		],
		deck: ["tao:heart", "jiu:spade", "shan:club", "sha:diamond"],
		action: { type: "damage", player: 2, turn: 1, target: 1 },
		decisions: [
			{ player: 1, skill: "gz_bq_kangrui", type: "chooseControl", result: 0 },
		],
		expect: { hp: 3 },
	},
];
