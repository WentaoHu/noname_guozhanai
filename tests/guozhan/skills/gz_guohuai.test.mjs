const skill = "gz_hj_pigong";
const players = [
	{ main: "gz_guohuai", vice: "gz_zhangliao", hand: ["jiu:club"] },
	{ main: "gz_han_luzhi", vice: "gz_han_fuhuanghou", hand: ["guohe:spade", "tao:heart", "sha:club", "wuzhong:heart", "shan:diamond"] },
	{ main: "gz_han_wuqiongzhongji", vice: "gz_han_dongcheng" },
	{ main: "gz_han_caojie", vice: "gz_han_wangrong" },
	{ main: "gz_han_tangji", vice: "gz_han_liubian", hidden: ["vice"] },
	{ main: "gz_han_zhujun", vice: "gz_han_hejin", identity: "unknown", hidden: ["main", "vice"] },
];
const game = {
	seed: 12345,
	players,
	deck: ["sha:diamond", "tao:heart"],
	action: { type: "useCard", player: 1, card: "jiu", target: 1 },
	decisions: [
		{ player: 1, skill, type: "chooseTarget", result: [2] },
		...["guohe", "tao", "sha"].map(card => ({ player: 2, skill, type: "chooseToGive", result: { card } })),
	],
};

export const scenarios = [
	{ ...game, name: "疲攻：卢植有五张手牌，分给三位汉势力队友后剩两张", expectPlayer: 2, expect: { hand: ["wuzhong:heart", "shan:diamond"] } },
	{ ...game, name: "疲攻：只明置唐姬的空手队友也能收到一张牌", expectPlayer: 5, expect: { hand: ["sha:club"] } },
];
