const general = name => "gz_hanjin_jin_" + name;

function scene(label, main, action, expect, decisions = [], hand = []) {
	return {
		name: "晋标准 " + label,
		seed: 716,
		players: [
			{ main: general(main), vice: general("zhanghua"), identity: "jin", hp: 4, maxHp: 4, hand },
			{ main: "gz_guanyu", vice: "gz_zhangfei", identity: "shu", hp: 4, maxHp: 4 },
		],
		deck: ["sha:heart", "shan:diamond", "tao:heart", "jiu:club", "sha:spade", "sha:club"],
		action, decisions, expect, expectPlayer: main === "simashi" && action.type !== "turn" ? 2 : 1,
	};
}

export const scenarios = [
	scene("张华：复礼令同势力角色额外摸牌", "simayan", { type: "phaseDraw", player: 1 },
		{ hand: ["sha:heart", "shan:diamond", "tao:heart"] }, [
			{ player: 1, skill: "gz_hanjin_jin_fuli", type: "chooseBool", result: true },
			{ player: 1, skill: "player_when", type: "chooseCard", result: { card: "sha" } },
		]),
	scene("司马师：拒绝限定技时伤害不增加", "simashi", { type: "damage", player: 1, target: 2 },
		{ hp: 3 }, [{ player: 1, skill: "gz_hanjin_jin_yimie", type: "chooseBool", result: false }]),
	scene("张春华：空手失去伤逝增伤", "zhangchunhua", { type: "damage", player: 1, target: 2 },
		{ hasSkills: { gz_hanjin_jin_shangshi: false } }, [
			{ player: 1, skill: "gz_hanjin_jin_ejue", type: "chooseBool", result: true },
			{ player: 1, skill: "gz_hanjin_jin_ejue", type: "chooseControl", result: 0 },
		]),
	scene("司马师：泰然回合末回复", "simashi", { type: "turn", player: 1, phases: ["phaseUse"] },
		{ hp: 4 }, [
			{ player: 1, skill: "gz_hanjin_jin_tairan", type: "chooseBool", result: true },
			{ player: 1, skill: "gz_hanjin_jin_tairan", type: "chooseControl", result: 1 },
			{ player: 1, skill: "gz_hanjin_jin_tairan", type: "chooseToDiscard", result: false },
			{ player: 1, skill: "phaseUse", type: "chooseToUse", result: false },
		]),
	scene("司马师：夷灭只能翻倍一次", "simashi", { type: "sequence", player: 1, plays: [
		{ type: "damage", target: 2 }, { type: "damage", target: 2 },
	] }, { hp: 1 }, [{ player: 1, skill: "gz_hanjin_jin_yimie", type: "chooseBool", result: true }]),
	scene("文鸯：造成伤害后补足手牌", "wenyang", { type: "damage", player: 1, target: 2 },
		{ hand: ["sha:heart", "shan:diamond", "tao:heart", "jiu:club"] },
		[{ player: 1, skill: "gz_hanjin_jin_lvli", type: "chooseBool", result: true }]),
	scene("羊祜：横置角色增加手牌上限", "yanghu", { type: "link", player: 1 },
		{ linked: true, hp: 4, handLimit: 5 }),
	scene("文鸯：受伤后不触发膂力", "wenyang", { type: "damage", player: 2, target: 1 },
		{ hp: 3, skills: { gz_hanjin_jin_lvli: 0 } }),
	scene("司马炎：普通回合不触发兴图", "simayan", { type: "phaseEnd", player: 1 },
		{ hp: 4, skills: { gz_hanjin_jin_xingtu: 0 } }),
	scene("羊徽瑜：横置时重置并摸牌", "yanghuiyu", { type: "sequence", player: 1, plays: [{ type: "link" }, { type: "phaseJieshu" }] },
		{ hand: ["sha:heart"], linked: false }),
	scene("司马师：限定技夷灭伤害翻倍", "simashi", { type: "damage", player: 1, target: 2 },
		{ hp: 2 },
		[{ player: 1, skill: "gz_hanjin_jin_yimie", type: "chooseBool", result: true }]),
	scene("司马懿：空过阶段不触发权变", "simayi", { type: "phaseUse", player: 1 }, { skills: { gz_hanjin_jin_quanbian: 0 } }, [
		{ player: 1, skill: "phaseUse", type: "chooseToUse", result: false },
	]),
];
