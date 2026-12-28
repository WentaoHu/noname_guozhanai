// 托管在点击实体牌前就会评估它，此时 ui.selected.cards 为空。
export const scenarios = [
	["单张", ["diaohulishan:heart"]],
	["两张同名牌与杀", ["diaohulishan:heart", "diaohulishan:diamond", "sha:spade"]],
].map(([label, hand]) => ({
	name: "调虎离山 AI " + label,
	seed: 125,
	players: [
		{ main: "gz_bc_zhugedan", vice: "gz_bc_weizi", identity: "wei", hand },
		{ main: "gz_zhangjiao", vice: "gz_diaochan", identity: "qun" },
		{ main: "gz_yanwen", vice: "gz_shixie", identity: "qun" },
	],
	deck: ["tao:heart"],
	action: { type: "getUseValue", player: 1, card: "diaohulishan" },
	decisions: [],
	expect: { hand: hand.slice(), deck: ["tao:heart"] },
}));
