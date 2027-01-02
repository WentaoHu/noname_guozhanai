export const scenarios = [
	{
		name: "英魂 只损失一点体力时记录摸1弃1",
		seed: 12345,
		players: [
			{ main: "gz_sunjian", vice: "gz_ganning", identity: "wu", hp: 3, maxHp: 4 },
			{ main: "gz_caocao", vice: "gz_zhangliao", identity: "wei" },
		],
		deck: ["sha:spade", "shan:heart"],
		action: { type: "phaseZhunbei", player: 1 },
		decisions: [
			{ player: 1, skill: "yinghun", type: "chooseTarget", result: [2] },
			{ player: 2, skill: "yinghun", type: "chooseToDiscard", result: [0] },
		],
		expect: { discard: ["sha:spade"] },
		expectLogs: ["孙坚／甘宁对曹操／张辽发动了【英魂】（摸1弃1）"],
	},
];
