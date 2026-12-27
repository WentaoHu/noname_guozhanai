const owner = { main: "gz_bq_chengpu", vice: "gz_sunquan", marks: { yinyang_mark: 1 } };
const enemy = { main: "gz_caocao", vice: "gz_zhangliao" };
export const scenarios = [false, true].map(friendly => ({
	name: "矢·醇义：持有阴阳鱼的" + (friendly ? "同势力可使用酒" : "敌方不能用此标记当酒"),
	seed: 887,
	players: [owner, { ...enemy, identity: friendly ? "wu" : "wei", marks: { yinyang_mark: 1 } }],
	deck: ["shan:heart"],
	action: { type: "phaseUse", player: 2 },
	decisions: [{ player: 2, skill: "phaseUse", type: "chooseToUse", skillOptions: { gz_bq_chunyi_use: friendly }, result: false }],
	expect: { marks: { yinyang_mark: 1 } },
}));

scenarios.push({
	name: "矢·铁脊：两张牌作火杀指定两人，累计伤害二，已有鱼不叠加",
	seed: 729,
	players: [
		{ ...owner, hand: ["sha:club", "shan:heart"], vice: "gz_ganning" },
		{ ...enemy, hp: 4 },
		{ main: "gz_sunquan", vice: "gz_zhouyu" },
		{ main: "gz_xiahouyuan", vice: "gz_zhangliao", hp: 4 },
	],
	deck: ["shan:diamond"],
	action: { type: "phaseUse", player: 1 },
	decisions: [
		{ player: 1, skill: "phaseUse", type: "chooseToUse", result: { skill: "gz_bq_tieji", cards: [0, 1], targets: [2, 4] } },
		{ player: 2, skill: "sha", type: "chooseToUse", result: false },
		{ player: 2, skill: "gz_jianxiong", type: "chooseBool", result: false },
		{ player: 4, skill: "sha", type: "chooseToUse", result: false },
		{ player: 1, skill: "gz_bq_tieji_finish", type: "chooseTarget", result: [3] },
		{ player: 1, skill: "phaseUse", type: "chooseToUse", result: false },
	],
	expectPlayer: 3, expect: { marks: { yinyang_mark: 1 }, discard: ["sha:club", "shan:heart"] },
});

scenarios.push({
	name: "矢·醇义：孙策选第二枚阴阳鱼当酒，保留先驱",
	seed: 887,
	players: [
		{ ...owner, vice: "gz_ganning", marks: {} },
		{ main: "gz_sunce", vice: "gz_sunquan", marks: { xianqu_mark: 1, yinyang_mark: 1 } },
		enemy,
	],
	deck: ["shan:heart"],
	action: { type: "phaseUse", player: 2 },
	decisions: [
		{ player: 2, skill: "phaseUse", type: "chooseToUse", result: { buttonSkill: "gz_bq_chunyi_use", target: 2 } },
		{ player: 2, skill: "chooseToUse", type: "chooseButton", result: [1] },
		{ player: 2, skill: "phaseUse", type: "chooseToUse", result: { buttonSkill: "gz_bq_chunyi_use", target: 2 } },
		{ player: 2, skill: "phaseUse", type: "chooseToUse", result: false },
	],
	expect: { marks: { xianqu_mark: 1 }, skills: { jiu: 1 } },
});
