const owner = { main: "gz_han_wuqiongzhongji", vice: "gz_han_zhujun", hp: 3, maxHp: 4 };
const ally = { main: "gz_han_fuhuanghou", vice: "gz_han_fuwan" };
const enemy = { main: "gz_sunquan", vice: "gz_ganning" };

function phase(name, target, hand, activate) {
	return {
		name: "除奸：" + name,
		seed: 12345,
		players: [owner, { ...target, shown: 1, hp: 4, maxHp: 4, hand }, { main: "gz_caocao", vice: "gz_zhangliao", hp: 3 }],
		deck: ["shan:club", "tao:heart"],
		action: { type: "phaseUse", player: 2 },
		decisions: [
			{ player: 1, skill: "gz_han_chujian", type: "chooseBool", result: "ai" },
			{ player: 2, skill: "phaseUse", type: "chooseToUse", result: false },
		],
		expect: { hp: activate ? 3 : 4, skills: { gz_han_chujian: Number(activate) } },
	};
}

export const scenarios = [
	phase("伏皇后仅一张手牌，队友不发动", ally, ["shan:heart"], false),
	phase("敌人两张手牌，出牌阶段结束时造成伤害", enemy, ["shan:heart", "tao:club"], true),
	phase("敌人三张手牌，放弃发动", enemy, ["shan:heart", "tao:club", "sha:diamond"], false),
	phase("未明势力时不发动", { ...enemy, identity: "unknown" }, ["shan:heart"], false),
];
