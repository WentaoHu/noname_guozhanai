export const scenarios = [false, true].map(accept => ({
	name: accept ? "庞德与张任穿心，目标改换副将，仅受一点伤害" : "庞德与张任穿心，目标拒换副将，伤害加一",
	seed: 6,
	chuanxinFollowers: ["gz_shibing_huche", "gz_shibing_xiangbing", "gz_shibing_wudang"],
	players: [
		{ main: "gz_caocao", vice: "gz_zhangliao" },
		{ main: "gz_sunquan", vice: "gz_ganning", hp: 4, maxHp: 4, hand: ["shan:heart:7"] },
		{ main: "gz_pangde", vice: "gz_zhangren", hand: ["dinglanyemingzhu:diamond:6", "sha:diamond:5:fire"] },
	],
	deck: ["shan:club", "tao:heart"],
	action: { type: "useCards", player: 3, plays: [{ card: "dinglanyemingzhu", target: 3 }, { card: "sha", target: 2 }] },
	decisions: [
		{ player: 3, skill: "gz_qun_menghan", type: "chooseBool", result: true },
		{ player: 2, skill: "sha", type: "chooseToUse", result: false },
		{ player: 3, skill: "gz_hj_chuanxin", type: "chooseBool", result: true },
		// 选第三张，验证按钮返回的武将 ID 能直接用于换将。
		{ player: 3, skill: "gz_hj_chuanxin", type: "chooseButton", result: [2] },
		{ player: 2, skill: "gz_hj_chuanxin", type: "chooseBool", result: accept },
		// 目标拒绝换将后，张任自己获得无当飞军；本次伤害即可选择发动。
		...(accept ? [] : [{ player: 3, skill: "gz_wudang", type: "chooseBool", result: false }]),
	],
	expectPlayer: 2,
	expect: {
		hp: accept ? 3 : 2,
		vice: accept ? "gz_shibing_wudang" : "gz_ganning",
		hand: ["sha:diamond"],
		skills: { gz_qun_menghan: 1, gz_hj_chuanxin: 1 },
	},
}));
