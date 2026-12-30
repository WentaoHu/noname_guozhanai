export const scenarios = [
	{
		name: "发·司马衷：受伤时能将杀当桃，本回合用桃后恢复正常",
		seed: 632,
		players: [
			{ main: "gz_bq_simazhong", vice: "gz_bq_lixiu", hp: 3, maxHp: 4, hand: ["sha:club", "sha:heart"] },
			{ main: "gz_bq_caochun", vice: "gz_zhangliao", hp: 3, maxHp: 4 },
		],
		deck: ["tao:heart", "sha:club", "shan:diamond", "jiu:club"],
		action: { type: "phaseUse", player: 1 },
		decisions: [
			{ player: 1, skill: "phaseUse", type: "chooseToUse", result: { skill: "gz_bq_chunzhi", cards: [0], target: 1 }, skillOptions: { gz_bq_chunzhi: true } },
			{ player: 1, skill: "phaseUse", type: "chooseToUse", result: false, skillOptions: { gz_bq_chunzhi: false } },
		],
		expect: { hp: 4, hand: ["sha:heart"] },
	},
	{
		name: "发·司马衷：同势力出牌阶段先造成伤害才可以交换司马衷",
		seed: 632,
		players: [
			{ main: "gz_bq_simazhong", vice: "gz_hanjin_jin_zhangchunhua", hp: 3, maxHp: 4 },
			{ main: "gz_bq_mengguan", vice: "gz_bq_lixiu", hp: 4, maxHp: 4, hand: ["sha:club"] },
			{ main: "gz_bq_caochun", vice: "gz_zhangliao" },
		],
		deck: ["tao:heart", "sha:club", "shan:diamond", "jiu:club"],
		action: { type: "phaseUse", player: 2 },
		decisions: [
			{ player: 2, skill: "phaseUse", type: "chooseToUse", result: { card: "sha", target: 3 }, skillOptions: { gz_bq_lingduo_swap: false } },
			{ player: 2, skill: "gz_bq_shizhong", type: "chooseBool", result: false },
			{ player: 3, skill: "sha", type: "chooseToUse", result: false },
			{ player: 2, skill: "phaseUse", type: "chooseToUse", result: { skill: "gz_bq_lingduo_swap", cards: [], target: 1 }, skillOptions: { gz_bq_lingduo_swap: true } },
			{ player: 2, skill: "gz_bq_lingduo_swap", type: "chooseControl", result: 0 },
			{ player: 2, skill: "phaseUse", type: "chooseToUse", result: false },
		],
		expect: { main: "gz_bq_mengguan" },
		expectPlayer: 1,
	},
	{
		name: "发·司马衷：同回合已使用桃后再次受伤也不重复转化",
		seed: 632,
		players: [
			{ main: "gz_bq_simazhong", vice: "gz_bq_lixiu", hp: 3, maxHp: 4, hand: ["sha:club", "sha:heart"] },
			{ main: "gz_bq_caochun", vice: "gz_zhangliao", hp: 3, maxHp: 4 },
		],
		deck: ["tao:heart", "sha:club", "shan:diamond", "jiu:club"],
		action: { type: "sequence", player: 1, plays: [{"type": "phaseUse"}, {"type": "damage", "player": 2, "turn": 1, "target": 1}, {"type": "phaseUse"}] },
		decisions: [
			{ player: 1, skill: "phaseUse", type: "chooseToUse", result: { skill: "gz_bq_chunzhi", cards: [0], target: 1 } },
			{ player: 1, skill: "phaseUse", type: "chooseToUse", result: false },
			{ player: 1, skill: "phaseUse", type: "chooseToUse", result: false, skillOptions: { gz_bq_chunzhi: false } },
		],
		expect: { hp: 3, hand: ["sha:heart"] },
	},
];
