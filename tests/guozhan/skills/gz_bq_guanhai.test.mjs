export const scenarios = [
	{
		name: "弩·管亥：新轮开始不查询出牌事件的 filterCard",
		seed: 422,
		players: [
			{ main: "gz_bq_guanhai", vice: "gz_lvbu", hp: 3, maxHp: 4, hand: ["shan:heart"] },
			{ main: "gz_caocao", vice: "gz_zhangliao", hp: 3, maxHp: 4 },
		],
		deck: ["tao:heart", "jiu:spade", "shan:club", "sha:diamond"],
		action: { type: "turn", player: 1, phases: ["phaseZhunbei"], roundStart: true },
		decisions: [],
		expect: { hand: ["shan:heart"] },
	},
	{
		name: "弩·管亥：无饵时不可发动拼点",
		seed: 421,
		players: [
			{ main: "gz_bq_guanhai", vice: "gz_lvbu", hp: 3, maxHp: 4, hand: ["shan:heart"] },
			{ main: "gz_caocao", vice: "gz_zhangliao", hp: 3, maxHp: 4 },
		],
		deck: ["tao:heart", "jiu:spade", "shan:club", "sha:diamond"],
		action: { type: "phaseUse", player: 1 },
		decisions: [
			{ player: 1, skill: "phaseUse", type: "chooseToUse", result: false, skillOptions: { gz_bq_youque: false, gz_bq_xiewei: true } },
		],
		expect: { hand: ["shan:heart"] },
	},
];
