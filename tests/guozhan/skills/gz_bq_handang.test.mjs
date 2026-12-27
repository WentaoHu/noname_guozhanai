export const scenarios = [
	{
		name: "弩·韩当：弃置手牌发动弓骑，本回合攻击范围加四",
		seed: 421,
		players: [
			{ main: "gz_bq_handang", vice: "gz_sunquan", hp: 3, maxHp: 4, hand: ["shan:club"] },
			{ main: "gz_caocao", vice: "gz_zhangliao", hp: 3, maxHp: 4 },
		],
		deck: ["tao:heart", "jiu:spade", "shan:club", "sha:diamond"],
		action: { type: "phaseUse", player: 1 },
		decisions: [
			{ player: 1, skill: "phaseUse", type: "chooseToUse", result: { skill: "gz_bq_gongqi", cards: [0], targets: [] } },
			{ player: 1, skill: "phaseUse", type: "chooseToUse", result: false },
		],
		expect: { range: 5, hand: [] },
	},
];
