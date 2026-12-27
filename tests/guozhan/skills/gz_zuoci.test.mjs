const owner = { main: "gz_zuoci", vice: "gz_jiaxu", hp: 4, maxHp: 4 };
const actor = { main: "gz_xiahouyuan", vice: "gz_zhangliao" };
const pool = ["gz_sunquan", "gz_ganning", "gz_zhouyu"];
const setup = {
	seed: 685,
	players: [actor, owner],
	deck: ["sha:heart", "shan:spade"],
	characterPool: pool,
	action: { type: "damage", player: 1, target: 2 },
	expectPlayer: 2,
};
const ask = (type, result) => ({ player: 2, skill: "gz_hj_huaxing", type, result });
const remove = [ask("chooseBool", true), ask("chooseControl", 0), ask("chooseButton", [0])];
const replace = [ask("chooseBool", true), ask("chooseControl", 1), ask("chooseButton", [0])];

export const scenarios = [
	{
		...setup,
		name: "化形：首次自动取得三张，移去一张后剩两魂",
		decisions: remove,
		expect: { hp: 3, souls: ["gz_ganning", "gz_sunquan"], characterPool: ["gz_zhouyu"], skills: { gz_hj_huaxing: 1 }, vice: owner.vice },
	},
	{
		...setup,
		name: "化形：移去的魂回到公池，下一次不重新抽中",
		action: { type: "sequence", player: 1, plays: [setup.action, setup.action] },
		decisions: [...remove, ...remove],
		expect: { hp: 2, souls: ["gz_sunquan"], characterPool: ["gz_ganning", "gz_zhouyu"], skills: { gz_hj_huaxing: 2 } },
	},
	{
		...setup,
		players: [actor, { ...owner, vice: "gz_bq_chenqun" }],
		name: "化形：变更副将后再次更换，曾任副将的魂不再抽中",
		action: { type: "sequence", player: 1, plays: [setup.action, setup.action, setup.action] },
		decisions: [...replace, ...replace, ...remove.slice(0, 2)],
		expect: { hp: 1, souls: [], vice: "gz_ganning", skills: { gz_hj_huaxing: 3 } },
	},
	{
		...setup,
		name: "化形：出牌阶段只能主动发动一次",
		action: { type: "phaseUse", player: 2 },
		decisions: [
			{ player: 2, skill: "phaseUse", type: "chooseToUse", result: { skill: "gz_hj_huaxing", cards: [], targets: [] } },
			...remove.slice(1),
			{ player: 2, skill: "phaseUse", type: "chooseToUse", skillOptions: { gz_hj_huaxing: false }, result: false },
		],
		expect: { souls: ["gz_ganning", "gz_sunquan"], skills: { gz_hj_huaxing: 1 } },
	},
	{
		...setup,
		name: "化形：候选不足三张时排除在场、士兵、重复和关闭分包，单魂无需选将",
		characterPool: ["gz_zuoci", "gz_jiaxu", "gz_shibing1qun", "gz_bq_hufen", "gz_ganning", "gz_ganning"],
		decisions: remove.slice(0, 2),
		expect: { hp: 3, souls: [], vice: owner.vice, skills: { gz_hj_huaxing: 1 } },
	},
	{
		...setup,
		name: "化形：将池为空且没有魂，不弹出选将或处理菜单",
		characterPool: [],
		decisions: [ask("chooseBool", true)],
		expect: { hp: 3, souls: [], characterPool: [], vice: owner.vice },
	},
	{
		...setup,
		name: "化形：首次剩余四名随机取三名，第二次只补一名",
		characterPool: [...pool, "gz_lvmeng"],
		action: { type: "sequence", player: 1, plays: [setup.action, setup.action] },
		decisions: [...remove, ...remove],
		expect: { hp: 2, soulCount: 2, skills: { gz_hj_huaxing: 2 }, vice: owner.vice },
	},
];
