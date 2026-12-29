const source = { main: "gz_sunquan", vice: "gz_ganning", hand: Array(7).fill("sha:spade") };
const player = { main: "gz_bq_chengyu", vice: "gz_zhangliao", hp: 3, maxHp: 3, hand: ["shan:club"] };
const setup = { seed: 112, players: [source, player], deck: ["sha:spade", "jiu:club", "tao:heart", "shan:heart", "sha:club", "jiu:diamond"],
	action: { type: "damage", player: 1, target: 2 }, expectPlayer: 2 };
export const scenarios = [
	{
		...setup,
		name: "矢·胆戾：手牌差六张也只摸五张",
		decisions: [{ player: 2, skill: "gz_bq_danli", type: "chooseControl", result: 0 }],
		expect: { hp: 2, deck: ["jiu:diamond"], handNames: ["shan", "sha", "sha", "shan", "tao", "jiu"] },
	},
	{
		...setup,
		name: "矢·胆戾：移除副将后回复，伤害来源弃至等量",
		decisions: [
			{ player: 2, skill: "gz_bq_danli", type: "chooseControl", result: 1 },
			{ player: 1, skill: "gz_bq_danli", type: "chooseToDiscard", result: [0, 1, 2, 3, 4, 5] },
		],
		expect: { hp: 3, vice: "gz_shibing1wei", discard: Array(6).fill("sha:spade") },
	},
];

scenarios.push({
	name: "矢·脱先：濒死武将换出，濒死角色在交换后继续求桃",
	seed: 83,
	players: [
		{ main: "gz_bq_chengyu", vice: "gz_bq_chenqun" },
		{ main: "gz_xiahouyuan", vice: "gz_zhangliao", hp: 1, maxHp: 4, hand: ["tao:heart"] },
		{ main: "gz_sunquan", vice: "gz_ganning" },
	],
	deck: ["shan:club", "tao:diamond"],
	action: { type: "damage", player: 3, target: 2 },
	decisions: [
		{ player: 1, skill: "gz_bq_tuoxian", type: "chooseBool", promptIncludes: "夏侯渊", result: true },
		{ player: 1, skill: "gz_bq_tuoxian", type: "chooseControl", result: 1 },
		{ player: 1, skill: "gz_bq_tuoxian", type: "chooseControl", result: 0 },
		{ player: 2, skill: "_save", type: "chooseToUse", result: { card: "tao" } },
		{ player: 2, skill: "gz_bq_danli", type: "chooseControl", result: 1 },
	],
	expectPlayer: 2,
	expect: { hp: 1, main: "gz_xiahouyuan", vice: "gz_bq_chengyu", hand: [], skills: { gz_bq_tuoxian: 1 } },
});

scenarios.push({
	name: "矢·脱先：周泰酒杀一血曹操，典韦直接换将后原座位仍需两桃",
	seed: 83,
	players: [
		{ main: "gz_dianwei", vice: "gz_bq_chengyu" },
		{ main: "gz_caocao", vice: "gz_zhangliao", hp: 1, maxHp: 4, hand: ["tao:heart", "tao:diamond"] },
		{ main: "gz_zhoutai", vice: "gz_ganning", hand: ["jiu:spade", "sha:diamond"] },
	],
	deck: ["shan:club", "sha:heart"],
	action: { type: "useCards", player: 3, plays: [{ card: "jiu", target: 3 }, { card: "sha", target: 2 }] },
	decisions: [
		{ player: 2, skill: "sha", type: "chooseToUse", result: false },
		{ player: 1, skill: "gz_bq_tuoxian", type: "chooseBool", promptIncludes: "曹操", result: true },
		{ player: 1, skill: "gz_bq_tuoxian", type: "chooseControl", result: 0 },
		{ player: 1, skill: "gz_bq_tuoxian", type: "chooseControl", result: 0 },
		{ player: 2, skill: "_save", type: "chooseToUse", result: { card: "tao" } },
		{ player: 2, skill: "_save", type: "chooseToUse", result: { card: "tao" } },
	],
	expectPlayer: 2,
	expect: { hp: 1, main: "gz_dianwei", vice: "gz_zhangliao", hand: [], skills: { gz_bq_tuoxian: 1 } },
});

scenarios.push({
	name: "矢·脱先：有第三名同势力角色时，程昱可交由队友决定是否交换",
	seed: 84,
	players: [
		{ main: "gz_dianwei", vice: "gz_bq_chengyu" },
		{ main: "gz_caocao", vice: "gz_zhangliao", hp: 1, hand: ["tao:heart"] },
		{ main: "gz_xiahouyuan", vice: "gz_bq_chenqun" },
		{ main: "gz_sunquan", vice: "gz_ganning" },
	],
	deck: ["shan:club", "sha:heart"],
	action: { type: "damage", player: 4, target: 2 },
	decisions: [
		{ player: 1, skill: "gz_bq_tuoxian", type: "chooseTarget", promptIncludes: "曹操", result: [3] },
		{ player: 3, skill: "gz_bq_tuoxian", type: "chooseBool", result: false },
		{ player: 2, skill: "_save", type: "chooseToUse", result: { card: "tao" } },
		{ player: 2, skill: "gz_jianxiong", type: "chooseBool", result: false },
	],
	expectPlayer: 2,
	expect: { hp: 1, main: "gz_caocao", vice: "gz_zhangliao", hand: [], skills: { gz_bq_tuoxian: 1 } },
});
