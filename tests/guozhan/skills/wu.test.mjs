const lvmeng = { main: "gz_lvmeng", vice: "gz_ganning", skills: ["gz_shelie"] };
const sun = { main: "gz_sunshangxiang", vice: "gz_ganning", equip: ["bagua:club"] };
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
		name: "孙尚香在他人回合失去装备，发动枭姬摸三张牌",
		seed: 12345,
		players: [sun, opponent],
		deck: ["sha:spade", "tao:heart", "shan:diamond", "jiu:club"],
		decisions: [{ player: 1, skill: "gz_xiaoji", type: "chooseBool", result: true }],
		action: { type: "discardEquip", player: 1, turn: 2 },
		expect: { hand: ["sha:spade", "tao:heart", "shan:diamond"], equip: [], deck: ["jiu:club"], discard: ["bagua:club"], skills: { gz_xiaoji: 1 } },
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
	{
		name: "孙尚香在自己的回合发动枭姬，只摸一张",
		seed: 12345,
		players: [sun, opponent],
		deck: ["sha:spade", "tao:heart", "shan:diamond"],
		decisions: [{ player: 1, skill: "gz_xiaoji", type: "chooseBool", result: true }],
		action: { type: "discardEquip", player: 1, turn: 1 },
		expect: { hand: ["sha:spade"], equip: [], deck: ["tao:heart", "shan:diamond"], skills: { gz_xiaoji: 1 } },
	},
];
