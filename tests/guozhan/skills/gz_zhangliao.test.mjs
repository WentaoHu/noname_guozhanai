const players = [
	{ main: "gz_zhangliao", vice: "gz_caocao" },
	{ main: "gz_sunquan", vice: "gz_ganning", hand: ["tao:heart"] },
];
const decisions = [
	{ player: 1, skill: "gz_tuxi", type: "chooseTarget", result: [2] },
	{ player: 1, skill: "gz_tuxi", type: "chooseBool", result: true },
];

export const scenarios = [
	{
		name: "张辽突袭展示桃，本回合当杀，正常摸的闪保留原名",
		seed: 12345,
		players,
		deck: ["shan:club", "jiu:spade"],
		decisions,
		action: { type: "phaseDraw", player: 1 },
		expect: { hand: ["tao:heart", "shan:club"], handNames: ["sha", "shan"], handTags: ["gz_tuxi_sha"] },
	},
	{
		name: "张辽回合结束，突袭展示的桃恢复原名并清除标记",
		seed: 12345,
		players,
		deck: ["shan:club", "jiu:spade"],
		decisions,
		action: { type: "turn", player: 1, phases: ["phaseDraw"] },
		expect: { hand: ["tao:heart", "shan:club"], handNames: ["tao", "shan"], handTags: [], skills: { gz_tuxi: 1 } },
	},
];
