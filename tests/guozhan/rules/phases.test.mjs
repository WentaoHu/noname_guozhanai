const players = [
	{ main: "gz_sunquan", vice: "gz_ganning", hp: 2, hand: ["sha:club", "shan:heart", "tao:diamond"] },
	{ main: "gz_caocao", vice: "gz_zhangliao" },
];

export const scenarios = [
	{
		name: "战报记录已明置的主副将，并隐藏暗置副将",
		seed: 12345,
		players: [
			{ main: "gz_han_liubian", vice: "gz_han_luojun", identity: "han" },
			{ ...players[1], hidden: ["vice"] },
		],
		deck: ["sha:spade"],
		action: { type: "sequence", player: 1, plays: [{ type: "phaseZhunbei" }, { type: "phaseZhunbei", player: 2, turn: 2 }] },
		decisions: [],
		expect: { main: "gz_han_liubian" },
		expectLogs: ["刘辩／骆俊进入了准备阶段", "曹操进入了准备阶段"],
	},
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
		expectLogs: [
			"孙权／甘宁的回合开始",
			...["准备", "判定", "摸牌", "出牌", "弃牌", "结束"].map(phase => `孙权／甘宁进入了${phase}阶段`),
		],
		expect: {
			hand: ["sha:club", "shan:heart"],
			phases: ["phaseZhunbei", "phaseJudge", "phaseDraw", "phaseUse", "phaseDiscard", "phaseJieshu"],
		},
	},
];
