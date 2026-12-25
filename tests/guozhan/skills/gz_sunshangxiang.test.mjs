const sun = { main: "gz_sunshangxiang", vice: "gz_ganning", equip: ["bagua:club"] };
const opponent = { main: "gz_caocao", vice: "gz_zhangliao" };

export const scenarios = [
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
		name: "孙尚香在自己的回合发动枭姬，只摸一张",
		seed: 12345,
		players: [sun, opponent],
		deck: ["sha:spade", "tao:heart", "shan:diamond"],
		decisions: [{ player: 1, skill: "gz_xiaoji", type: "chooseBool", result: true }],
		action: { type: "discardEquip", player: 1, turn: 1 },
		expect: { hand: ["sha:spade"], equip: [], deck: ["tao:heart", "shan:diamond"], skills: { gz_xiaoji: 1 } },
	},
];
