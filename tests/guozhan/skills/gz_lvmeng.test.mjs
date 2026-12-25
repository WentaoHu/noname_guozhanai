const lvmeng = { main: "gz_lvmeng", vice: "gz_ganning", skills: ["gz_shelie"] };
const opponent = { main: "gz_caocao", vice: "gz_zhangliao" };

export const scenarios = [
	{
		name: "吕蒙发动涉猎，取两张异花色牌并放弃其余牌",
		seed: 12345,
		players: [lvmeng, opponent],
		deck: ["sha:spade", "shan:spade", "tao:heart", "jiu:club", "wuzhong:diamond", "sha:club"],
		decisions: [
			{ player: 1, skill: "gz_shelie", type: "chooseBool", result: true },
			{ player: 1, skill: "gz_shelie", type: "chooseButton", result: [1, 2] },
		],
		action: { type: "phaseDraw", player: 1 },
		expect: { hand: ["shan:spade", "tao:heart"], deck: ["sha:club"], discard: ["sha:spade", "jiu:club", "wuzhong:diamond"], skills: { gz_shelie: 1 } },
	},
	{
		name: "吕蒙放弃涉猎，正常摸两张",
		seed: 12345,
		players: [lvmeng, opponent],
		deck: ["sha:heart", "tao:spade", "shan:club", "tao:club", "jiu:heart"],
		decisions: [{ player: 1, skill: "gz_shelie", type: "chooseBool", result: false }],
		action: { type: "phaseDraw", player: 1 },
		expect: { hand: ["sha:heart", "tao:spade"], deck: ["shan:club", "tao:club", "jiu:heart"], skills: { gz_shelie: 0 } },
	},
];
