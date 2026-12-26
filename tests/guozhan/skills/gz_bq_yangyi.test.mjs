const actor = { main: "gz_bq_yangyi", vice: "gz_weiyan" };
const other = { main: "gz_sunquan", vice: "gz_ganning" };
export const scenarios = [
	{
		name: "矢·孤忿：手牌中只有方片锦囊改为酒",
		players: [{ ...actor, hand: ["wuzhong:diamond", "sha:diamond", "guohe:club", "lebu:diamond"] }, other],
		seed: 319, deck: ["sha:spade"],
		action: { type: "phaseZhunbei", player: 1 }, decisions: [],
		expect: { handNames: ["jiu", "jiu", "sha", "guohe"] },
	},
	{
		name: "矢·度断：需要闪时禁闪摸二，即使摸到闪也无法打出",
		seed: 953,
		players: [{ ...other, hand: ["sha:heart"] }, { ...actor, hp: 3, hand: ["shan:heart"] }],
		deck: ["shan:diamond", "tao:heart", "sha:spade"],
		action: { type: "useCard", player: 1, target: 2, card: "sha" },
		decisions: [
			{ player: 2, skill: "gz_bq_duduan", type: "chooseControl", result: 0 },
			{ player: 2, skill: "sha", type: "chooseToUse", result: false },
		],
		expectPlayer: 2, expect: { hp: 2, hand: ["shan:heart", "shan:diamond", "tao:heart"], skills: { gz_bq_duduan: 1 } },
	},
	{
		name: "矢·孤忿：非桃回复，队友暗副将与杨仪交换",
		seed: 192,
		players: [{ ...actor, hp: 1, maxHp: 3 }, { main: "gz_zhangfei", vice: "gz_zhaoyun", hidden: ["vice"] }, other],
		deck: ["tao:diamond", "shan:heart"],
		action: { type: "recover", player: 1 },
		decisions: [
			{ player: 1, skill: "gz_bq_gufen", type: "chooseTarget", result: [2] },
			{ player: 1, skill: "gz_bq_gufen", type: "chooseControl", result: 1 },
		],
		expect: { hp: 2, main: "gz_zhaoyun", hasSkills: { gz_bq_gufen: false, gz_bq_duduan: false } },
	},
];
