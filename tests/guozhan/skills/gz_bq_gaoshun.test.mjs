export const scenarios = [
	{
		name: "弩·高顺：发动陷阵营弃置酒增加杀伤害",
		seed: 421,
		players: [
			{ main: "gz_bq_gaoshun", vice: "gz_lvbu", hp: 3, maxHp: 4, hand: ["sha:spade", "jiu:heart"], skills: ["gz_bq_xianzhen"] },
			{ main: "gz_bq_caochun", vice: "gz_zhangliao", hp: 3, maxHp: 4 },
		],
		deck: ["tao:heart", "jiu:spade", "shan:club", "sha:diamond"],
		action: { type: "useCard", player: 1, card: "sha", target: 2 },
		decisions: [
			{ player: 2, skill: "sha", type: "chooseToUse", result: false },
			{ player: 1, skill: "gz_bq_xianzhen", type: "chooseToDiscard", result: [0] },
		],
		expect: { hp: 1 },
		expectPlayer: 2,
	},
];
