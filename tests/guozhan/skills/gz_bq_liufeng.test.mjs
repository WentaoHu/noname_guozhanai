export const scenarios = [
	{
		name: "发·刘封：准备阶段将另一角色的武器收为逆",
		seed: 629,
		players: [
			{ main: "gz_bq_liufeng", vice: "gz_liubei", hp: 3, maxHp: 4 },
			{ main: "gz_caocao", vice: "gz_zhangliao", equip: ["zhuge:club"] },
		],
		deck: ["tao:heart", "sha:club", "shan:diamond", "jiu:club"],
		action: { type: "phaseZhunbei", player: 1 },
		decisions: [
			{ player: 1, skill: "gz_bq_xiansi", type: "chooseTarget", result: [2] },
			{ player: 1, skill: "gz_bq_xiansi", type: "choosePlayerCard", result: 0 },
		],
		expect: { expansions: ["zhuge:club"] },
	},
	{
		name: "发·刘封：两张同色逆允许其他角色对刘封使用杀",
		seed: 629,
		players: [
			{ main: "gz_bq_liufeng", vice: "gz_liubei", hp: 3, maxHp: 4, hand: ["sha:club"] },
			{ main: "gz_xuhuang", vice: "gz_zhangliao", equip: ["zhuge:club"] },
		],
		deck: ["tao:heart", "sha:club", "shan:diamond", "jiu:club"],
		action: { type: "sequence", player: 1, plays: [{"type": "phaseZhunbei"}, {"type": "phaseUse", "player": 2, "turn": 2}] },
		decisions: [
			{ player: 1, skill: "gz_bq_xiansi", type: "chooseTarget", result: [1, 2] },
			{ player: 1, skill: "gz_bq_xiansi", type: "choosePlayerCard", result: 0 },
			{ player: 1, skill: "gz_bq_xiansi", type: "choosePlayerCard", result: 0 },
			{ player: 2, skill: "phaseUse", type: "chooseToUse", result: false, skillOptions: { gz_bq_xiansi_use: true } },
		],
		expect: { expansions: ["sha:club", "zhuge:club"] },
	},
];
