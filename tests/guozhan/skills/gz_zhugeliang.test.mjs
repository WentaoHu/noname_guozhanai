const opponent = { main: "gz_caocao", vice: "gz_zhangliao" };

export const scenarios = [true, false].map(last => ({
	name: last ? "诸葛亮使用最后一张手牌后自动发动空城" : "诸葛亮使用装备后仍有手牌，不发动空城",
	seed: 12345,
	players: [
		{ main: "gz_zhugeliang", vice: "gz_huangyueying", hand: last ? ["bagua:club"] : ["bagua:club", "shan:heart"] },
		opponent,
	],
	deck: ["sha:spade"],
	decisions: [],
	action: { type: "useCard", player: 1, card: "bagua", target: 1 },
	expect: { hand: last ? [] : ["shan:heart"], equip: ["bagua:club"], skills: { gz_kongcheng: last ? 1 : 0 } },
}));
