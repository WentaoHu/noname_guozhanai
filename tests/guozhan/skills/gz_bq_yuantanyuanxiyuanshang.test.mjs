export const scenarios = [
	{
		name: "发·袁谭&袁尚&袁熙：弃基本牌后攻击范围加一",
		seed: 631,
		players: [
			{ main: "gz_bq_yuantanyuanxiyuanshang", vice: "gz_lvbu", hp: 3, maxHp: 4, hand: ["shan:diamond"] },
			{ main: "gz_bq_caochun", vice: "gz_zhangliao", hp: 3, maxHp: 4 },
		],
		deck: ["tao:heart", "sha:club", "shan:diamond", "jiu:club"],
		action: { type: "phaseUse", player: 1 },
		decisions: [
			{ player: 1, skill: "gz_bq_neifa", type: "chooseBool", result: true },
			{ player: 1, skill: "gz_bq_neifa", type: "chooseToDiscard", result: [1] },
			{ player: 1, skill: "phaseUse", type: "chooseToUse", result: false },
		],
		expect: { range: 2, hand: ["tao:heart"] },
	},
	{
		name: "发·袁谭&袁尚&袁熙：弃非基本牌后使用装备摸两张牌",
		seed: 631,
		players: [
			{ main: "gz_bq_yuantanyuanxiyuanshang", vice: "gz_lvbu", hp: 3, maxHp: 4, hand: ["zhuge:club", "bagua:spade"] },
			{ main: "gz_bq_caochun", vice: "gz_zhangliao", hp: 3, maxHp: 4 },
		],
		deck: ["tao:heart", "sha:club", "shan:diamond", "jiu:club"],
		action: { type: "phaseUse", player: 1 },
		decisions: [
			{ player: 1, skill: "gz_bq_neifa", type: "chooseBool", result: true },
			{ player: 1, skill: "gz_bq_neifa", type: "chooseToDiscard", result: [2] },
			{ player: 1, skill: "phaseUse", type: "chooseToUse", result: { card: "zhuge", target: 1 } },
			{ player: 1, skill: "phaseUse", type: "chooseToUse", result: false },
		],
		expect: { hand: ["tao:heart", "sha:club", "shan:diamond"], equip: ["zhuge:club"] },
	},
	{
		name: "发·袁谭&袁尚&袁熙：非基本牌分支前两张群体锦囊只保留两个目标",
		seed: 631,
		players: [
			{ main: "gz_bq_yuantanyuanxiyuanshang", vice: "gz_lvbu", hp: 3, maxHp: 4, hand: ["nanman:spade", "tiesuo:club"] },
			{ main: "gz_bq_caochun", vice: "gz_zhangliao", hp: 3, maxHp: 4 },
			{ main: "gz_zhangliao", vice: "gz_xuhuang", hp: 3, maxHp: 4 },
			{ main: "gz_bq_heqi", vice: "gz_bq_handang", hp: 3, maxHp: 4 },
		],
		deck: ["tao:heart", "sha:club", "shan:diamond", "jiu:club"],
		action: { type: "phaseUse", player: 1 },
		decisions: [
			{ player: 1, skill: "gz_bq_neifa", type: "chooseBool", result: true },
			{ player: 1, skill: "gz_bq_neifa", type: "chooseToDiscard", result: [2] },
			{ player: 1, skill: "phaseUse", type: "chooseToUse", result: { card: "nanman", target: 2 } },
			{ player: 1, skill: "gz_bq_neifa_other", type: "chooseTarget", result: [2, 3] },
			{ player: 2, skill: "nanman", type: "chooseToRespond", result: false },
			{ player: 3, skill: "nanman", type: "chooseToRespond", result: false },
			{ player: 1, skill: "phaseUse", type: "chooseToUse", result: false },
		],
		expect: { hp: 3 },
		expectPlayer: 4,
	},
];
