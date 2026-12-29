const actor = { main: "gz_fazheng", vice: "gz_machao", hp: 3, maxHp: 4 };
const owner = { main: "gz_zhangxiu", vice: "gz_jiaxu", hp: 3, maxHp: 4, hand: ["sha:club"] };
const ally = { main: "gz_ganfuren", vice: "gz_zhaoyun", hp: 3, maxHp: 4 };
const outsider = { main: "gz_sunquan", vice: "gz_ganning", hp: 4 };
const give = { player: 2, skill: "gz_hj_fudi", type: "chooseCard", result: { card: "sha" } };
const revenge = { gz_hj_fudi: 1, gz_hj_congjian: 1 };
const setup = {
	seed: 812,
	players: [actor, owner, ally, outsider],
	deck: ["shan:heart", "tao:diamond"],
	action: { type: "damage", player: 1, target: 2 },
};

export const scenarios = [
	{
		...setup,
		name: "附敌：法正和甘夫人同为三血，交牌后张绣必须二选一，选甘夫人受两点伤害",
		decisions: [give, { player: 2, skill: "gz_hj_fudi", type: "chooseTarget", forced: true, result: [3] }],
		expectPlayer: 3, expect: { hp: 1, skills: revenge },
	},
	{
		...setup,
		name: "附敌：法正唯一最高，自动受两点伤害，其他势力四血不参与",
		players: [actor, owner, { ...ally, hp: 2 }, outsider],
		decisions: [give, { player: 2, skill: "gz_hj_enyuan", type: "chooseCard", result: false }],
		expectPlayer: 1, expect: { hp: 1, hand: ["sha:club"], skills: revenge },
	},
	{
		...setup,
		name: "附敌：来源手牌已收，来源体力不足，队友等于受伤后的张绣仍可受伤",
		players: [{ ...actor, hp: 2 }, { ...owner, hp: 4 }, ally, outsider],
		decisions: [give],
		expectPlayer: 3, expect: { hp: 1, skills: revenge },
	},
	{
		...setup,
		name: "附敌：来源与队友都低于张绣，交牌后无伤害",
		players: [{ ...actor, hp: 2 }, { ...owner, hp: 4 }, { ...ally, hp: 2 }, outsider],
		decisions: [give],
		expectPlayer: 1, expect: { hp: 2, hand: ["sha:club"], skills: { ...revenge, gz_hj_congjian: 0 } },
	},
	{
		...setup,
		name: "附敌：可放弃交牌，手牌保留",
		decisions: [{ ...give, result: false }],
		expectPlayer: 2, expect: { hp: 2, hand: ["sha:club"], skills: { gz_hj_fudi: 0, gz_hj_congjian: 0 } },
	},
	{
		...setup,
		name: "附敌：张绣回合内其他人伤害加一，附敌反伤仅一点",
		action: { ...setup.action, turn: 2 },
		decisions: [give, { player: 2, skill: "gz_hj_fudi", type: "chooseTarget", forced: true, result: [3] }],
		expectPlayer: 3, expect: { hp: 2, skills: revenge },
	},
	{
		...setup,
		name: "附敌：AI给牌后，黄忠孟获档位和为十且多一牌，优先于黄月英姜维",
		players: [
			{ main: "gz_huangzhong", vice: "gz_menghuo", hp: 3, shown: 1 },
			{ ...owner, shown: 1 },
			{ main: "gz_huangyueying", vice: "gz_jiangwei", hp: 3, shown: 1 },
			outsider,
		],
		decisions: [{ ...give, result: "ai" }, { player: 2, skill: "gz_hj_fudi", type: "chooseTarget", result: "ai" }],
		expectPlayer: 1, expect: { hp: 1, skills: revenge },
	},
	{
		...setup,
		name: "附敌：AI给牌后，同体力优先高威胁敌人，不选先进入列表的低威胁敌人",
		players: [
			{ main: "gz_huangzhong", vice: "gz_menghuo", hp: 3, shown: 1 },
			{ ...owner, shown: 1 },
			{ main: "gz_liubei", vice: "gz_zhaoyun", hp: 3, shown: 1 },
			outsider,
		],
		decisions: [{ ...give, result: "ai" }, { player: 2, skill: "gz_hj_fudi", type: "chooseTarget", result: "ai" }],
		expectPlayer: 3, expect: { hp: 1, skills: revenge },
	},
	{
		...setup,
		name: "附敌：AI没有合格伤害目标时保留手牌",
		players: [{ ...actor, hp: 1 }, owner, { ...ally, hp: 1 }, outsider],
		decisions: [{ ...give, result: "ai" }],
		expectPlayer: 2, expect: { hp: 2, hand: owner.hand, skills: { gz_hj_fudi: 0 } },
	},
	{
		...setup,
		name: "附敌：AI不为打击唯一符合的队友而交牌",
		players: [{ ...actor, shown: 1 }, { ...owner, identity: "shu", shown: 1 }, { ...ally, hp: 1 }, outsider],
		decisions: [{ ...give, result: "ai" }],
		expectPlayer: 2, expect: { hp: 2, hand: owner.hand, skills: { gz_hj_fudi: 0 } },
	},
];
