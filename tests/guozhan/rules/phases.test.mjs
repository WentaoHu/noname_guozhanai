const players = [
	{ main: "gz_sunquan", vice: "gz_ganning", hp: 2, hand: ["sha:club", "shan:heart", "tao:diamond"] },
	{ main: "gz_caocao", vice: "gz_zhangliao" },
];

export const scenarios = [
	{
		name: "弃牌阶段按手牌上限弃一张指定牌",
		seed: 12345,
		players,
		deck: ["sha:spade"],
		action: { type: "phaseDiscard", player: 1 },
		decisions: [{ player: 1, skill: "phaseDiscard", type: "chooseToDiscard", result: [1] }],
		expect: { hand: ["sha:club", "tao:diamond"], discard: ["shan:heart"] },
	},
	{
		name: "判定阶段乐不思蜀判红桃，移入弃牌堆",
		seed: 12345,
		players: [{ ...players[0], judge: ["lebu:club"] }, players[1]],
		deck: ["sha:heart", "shan:club"],
		action: { type: "phaseJudge", player: 1 },
		decisions: [
			{ player: 1, skill: "_wuxie", type: "chooseToUse", result: false },
		],
		expect: { judge: [], deck: ["shan:club"], discard: ["sha:heart", "lebu:club"] },
	},
	{
		name: "完整回合依次进入六个阶段并主动结束出牌",
		seed: 12345,
		players: [{ ...players[0], hp: 4, hand: [] }, players[1]],
		deck: ["sha:club", "shan:heart", "tao:heart"],
		action: { type: "turn", player: 1 },
		decisions: [{ player: 1, skill: "phaseUse", type: "chooseToUse", result: false }],
		expect: {
			hand: ["sha:club", "shan:heart"],
			phases: ["phaseZhunbei", "phaseJudge", "phaseDraw", "phaseUse", "phaseDiscard", "phaseJieshu"],
		},
	},
];
