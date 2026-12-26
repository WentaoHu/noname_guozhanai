const owner = { main: "gz_bq_hufen", vice: "gz_bq_chengjichengcui", hp: 2, maxHp: 4, hand: ["tao:heart"] };
const other = { main: "gz_caocao", vice: "gz_zhangliao", hand: ["shan:club"] };
const shared = { seed: 391, deck: ["sha:spade", "shan:heart"], decisions: [] };

export const scenarios = [
	{
		...shared,
		name: "矢·交换：胡奋主副互换，保留体力和手牌，主将上限改为副将范围",
		players: [owner, other],
		action: { type: "swapGenerals", player: 1, target: 1, slots: [0, 1] },
		decisions: [{ player: 1, skill: "gz_bq_lianzhan", type: "chooseBool", result: false }],
		expect: { hp: 2, main: owner.vice, vice: owner.main, hand: owner.hand, range: 2, handLimit: 2 },
	},
	{
		...shared,
		name: "矢·交换：跨角色主副将交换，获得主将技能并在提交后摸一张",
		players: [{ ...owner, main: owner.vice, vice: owner.main }, other],
		action: { type: "swapGenerals", player: 1, target: 2, slots: [1, 0] },
		decisions: [{ player: 2, skill: "gz_bq_weihui", type: "chooseBool", result: true }],
		expectPlayer: 2,
		expect: { main: owner.main, vice: other.vice, hand: ["shan:club", "sha:spade"], range: 1, hasSkills: { gz_bq_weihui: true } },
	},
	{
		...shared,
		name: "矢·转征：完整结束阶段选择自己，交换后只问一次练战",
		players: [owner, other],
		action: { type: "phaseJieshu", player: 1 },
		decisions: [
			{ player: 1, skill: "gz_bq_zhuanzheng", type: "chooseTarget", result: [1] },
			{ player: 1, skill: "gz_bq_lianzhan", type: "chooseBool", result: false },
		],
		expect: { main: owner.vice, vice: owner.main, hp: 2, range: 2, handLimit: 2 },
	},
	{
		...shared,
		name: "矢·转征：同势力拒绝交换副将，双方原位",
		players: [owner, { ...other, identity: "jin" }],
		action: { type: "phaseJieshu", player: 1 },
		decisions: [
			{ player: 1, skill: "gz_bq_zhuanzheng", type: "chooseTarget", result: [2] },
			{ player: 2, skill: "gz_bq_zhuanzheng", type: "chooseBool", result: false },
		],
		expect: { main: owner.main, vice: owner.vice, hp: 2, handLimit: 3, range: 1 },
	},
	{
		...shared,
		name: "矢·暗将交换：先明置再交换，先询问原槽位，再询问新槽位",
		players: [{ ...owner, hidden: ["main"] }, other],
		action: { type: "swapGenerals", player: 1, target: 1, slots: [0, 1] },
		decisions: [
			{ player: 1, skill: "gz_bq_weihui", type: "chooseBool", result: false },
			{ player: 1, skill: "gz_bq_lianzhan", type: "chooseBool", result: false },
		],
		expect: { main: owner.vice, vice: owner.main, hand: owner.hand, range: 2 },
	},
];
