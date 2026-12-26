const actor = { main: "gz_han_liuyu", vice: "gz_han_hejin" };
const target = { main: "gz_sunquan", vice: "gz_ganning", hp: 4, hand: ["shan:heart"] };
const owner = { main: "gz_bq_tianchou", vice: "gz_han_luzhi" };
export const scenarios = [false, true].map(fire => ({
	name: fire ? "矢·锋引：属性杀仍询问是否出闪" : "矢·锋引：相邻角色不能响应队友的普通杀",
	seed: 314,
	players: [{ ...actor, hand: [fire ? "sha:heart:4:fire" : "sha:spade"] }, target, owner],
	deck: ["tao:heart"],
	action: { type: "useCard", card: "sha", player: 1, target: 2 },
	decisions: fire ? [{ player: 2, type: "chooseToUse", skill: "sha", result: false }] : [],
	expectPlayer: 2,
	expect: { hp: 3, hand: target.hand, skills: { gz_bq_fengyin: Number(!fire) } },
}));

scenarios.push({
	name: "矢·径出：移出第三人，摸二给剩余角色一张，回合结束恢复在场",
	seed: 511,
	players: [{ ...owner, hand: ["sha:club"] }, { ...target, hand: [] }, { ...actor, identity: "wei" }],
	deck: ["jiu:heart", "shan:spade", "tao:heart"],
	action: { type: "turn", player: 1, phases: ["phaseUse"] },
	decisions: [
		{ player: 1, skill: "phaseUse", type: "chooseToUse", result: { card: "sha", target: 2 } },
		{ player: 1, skill: "gz_bq_jingchu", type: "chooseTarget", result: [3] },
		{ player: 1, skill: "gz_bq_jingchu", type: "chooseToGive", result: { card: "jiu" } },
		{ player: 1, skill: "phaseUse", type: "chooseToUse", result: false },
	],
	expectPlayer: 3,
	expect: { inGame: true, deck: ["tao:heart"], skills: { gz_bq_jingchu: 1 } },
});
