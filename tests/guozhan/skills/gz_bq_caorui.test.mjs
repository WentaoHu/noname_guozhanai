export const scenarios = [
	{
		name: "发·曹叡：同势力队友横置后双方各摸一张",
		seed: 628,
		players: [
			{ main: "gz_bq_caorui", vice: "gz_bq_caochun", hp: 3, maxHp: 4 },
			{ main: "gz_bq_caochun", vice: "gz_zhangliao", hp: 3, maxHp: 4 },
		],
		deck: ["tao:heart", "sha:club", "shan:diamond", "jiu:club"],
		action: { type: "phaseUse", player: 1 },
		decisions: [
			{ player: 1, skill: "phaseUse", type: "chooseToUse", result: { skill: "gz_bq_xinggong", cards: [], targets: [] } },
			{ player: 1, skill: "gz_bq_xinggong", type: "chooseBool", result: false },
			{ player: 2, skill: "gz_bq_xinggong", type: "chooseBool", result: true },
			{ player: 1, skill: "phaseUse", type: "chooseToUse", result: false },
		],
		expectPlayer: 2,
		expect: { hand: ["tao:heart"], linked: true },
	},
	{
		name: "发·曹叡：同势力单回合受两点伤害，红色判定回复一点",
		seed: 628,
		players: [
			{ main: "gz_bq_caorui", vice: "gz_xiahouyuan", hp: 3, maxHp: 4 },
			{ main: "gz_xuhuang", vice: "gz_zhangliao", hand: ["juedou:club", "sha:heart"] },
		],
		deck: ["tao:heart", "sha:club", "shan:diamond", "jiu:club"],
		action: { type: "turn", player: 2, phases: ["phaseUse"] },
		decisions: [
			{ player: 2, skill: "phaseUse", type: "chooseToUse", result: { card: "juedou", target: 1 } },
			{ player: 1, skill: "juedou", type: "chooseToRespond", result: false },
			{ player: 2, skill: "phaseUse", type: "chooseToUse", result: { card: "sha", target: 1 } },
			{ player: 1, skill: "sha", type: "chooseToUse", result: false },
			{ player: 2, skill: "phaseUse", type: "chooseToUse", result: false },
			{ player: 1, skill: "gz_bq_huikuo", type: "chooseTarget", result: [1] },
		],
		expect: { hp: 2 },
		expectPlayer: 1,
	},
];
