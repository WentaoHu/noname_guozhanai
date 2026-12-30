const wei = { main: "gz_xuzhu", vice: "gz_dianwei", identity: "wei", shown: 1, hp: 4, maxHp: 4 };
const shu = { ...wei, main: "gz_guanyu", vice: "gz_zhangfei", identity: "shu" };
const wu = { ...wei, main: "gz_ganning", vice: "gz_lvmeng", identity: "wu" };
const qun = { ...wei, main: "gz_lvbu", vice: "gz_jiling", identity: "qun" };
const han = { ...wei, main: "gz_han_luzhi", vice: "gz_han_fuhuanghou", identity: "han" };

const deck = ["sha:club", "sha:heart", "sha:heart", "sha:diamond", "tao:diamond", "shan:club", "sha:heart", "jiu:spade", "sha:spade", "shan:diamond", "sha:diamond", "tao:heart", "jiu:club"];
const observer = { ...wei, main: "gz_zhangliao", vice: "gz_xiahouyuan" };
const jiping = { ...han, main: "gz_han_jiping" };
const liuyu = { ...han, main: "gz_han_liuyu", vice: "gz_han_hejin" };
const assistant = { ...wei, main: "gz_zhanghe", vice: "gz_caoren" };
const ally = { ...han, main: "gz_han_dongcheng" };
const defender = { ...wei, vice: "gz_guojia", maxHp: 4 };
const weiAlly = { ...wei, main: "gz_caocao", vice: "gz_simayi" };
const zhangren = { ...qun, main: "gz_zhangren", hand: ["sha:diamond"] };
// 1 号位只响应来牌。技能是否发动、选哪种翼从、是否换将及五谷起点均由 AI 决定。
const sequence = (...plays) => ({ type: "sequence", player: 2, plays });
const reveal = (player, card) => ({ type: "showCards", player, card });

function scene(name, group, action, expectPlayer, expect, seed = 12345, first = observer) {
	return { name: "势包决策 " + name, seed, bots: true, players: [first, ...group], deck, action, decisions: [], expectPlayer, expect };
}

const save = (name, helper = {}, victim = {}, before = [], count = 1, turn = 3) =>
	scene("蛊毒 " + name, [jiping, { ...wei, hp: 1, ...victim }, { ...assistant, ...helper }, qun], sequence(...before, { type: "damage", player: 5, target: 3, turn }), 2, {
		skills: { gz_han_gudu: count },
	});
// 固定候选，避免武将注册或发牌消耗的随机数改变穿心的决策条件。
const usual = ["gz_shibing_qingzhou", "gz_shibing_feixiong", "gz_shibing_huwei"];
const rescue = ["gz_shibing_jinfan", "gz_shibing_bingzhou", "gz_shibing_lujiang"];
const revealed = ["gz_shibing_feixiong", "gz_shibing_xiliang", "gz_shibing_xiangbing"];
const strike = { type: "useCard", player: 2, target: 3, card: "sha" };
const attack = (name, target, expected, seat = 3, helper = weiAlly) => ({
	...scene("穿心 " + name, [zhangren, target, helper, wu], strike, seat, expected),
	chuanxinFollowers: usual,
});

const tribute = ["nanman:club", "shan:heart", "shan:club", "shan:diamond", "shan:spade"];
const enemyOwner = { ...wei, main: "gz_zhanghe", vice: "gz_yujin" };
const feast = (name, active, expectPlayer, expect, others = [wu, qun], hand = tribute) => ({
	...scene("绥抚 " + name, [liuyu, { ...active, hand }, ...others], { type: "turn", player: 3, phases: ["phaseUse", "phaseDiscard", "phaseJieshu"] }, expectPlayer, expect, 3, {
		...shu,
		main: "gz_liubei",
		vice: "gz_machao",
	}),
	decisions: [{ player: 1, skill: "nanman", type: "chooseToRespond", result: false }],
});
const dying = { hand: ["tao:heart"] };
const pangtong = { ...shu, main: "gz_zhaoyun", vice: "gz_pangtong" };
const markedGuojia = { ...defender, hp: 2 };

const quietTurns = Array.from({ length: 4 }, () => ({ type: "turn", player: 5, turn: 5, phases: ["phaseZhunbei", "phaseJieshu"] }));
const eat = (name, hand, extra = [], count = 1) =>
	scene("蛊毒 " + name, [jiping, { ...wei, hp: 1, hand: ["tao:heart", ...hand] }, assistant, qun], sequence(...extra, { type: "phaseUse", player: 3, turn: 3 }), 2, {
		skills: { gz_han_gudu: count },
	});

export const scenarios = [
	save("暗闪", { hand: ["shan:diamond"] }, dying),
	save("暗桃", { hand: ["tao:diamond"] }, dying),
	save("已轮过的队友无法再救", { hand: ["tao:diamond"] }, dying, [reveal(4, "tao")], 1, 4),
	save("暗置五张", { hand: ["sha:club", "shan:club", "shan:diamond", "sha:heart", "jiu:spade"] }, dying, [], 0),
	save("禁救下的已知桃", { hand: ["tao:diamond"] }, { ...dying, skills: ["gz_han_dushi"] }, [reveal(4, "tao")]),
	save("五张都展示为普通牌", { hand: Array(5).fill("shan:diamond") }, dying, [reveal(4, "shan")]),
	save("已知桃", { hand: ["tao:diamond"] }, dying, [reveal(4, "tao")], 0),
	{
		...save("火攻公开桃后仍可追踪", { hand: ["tao:diamond"] }, dying, [{ type: "useCard", player: 5, target: 4, card: "huogong" }], 0),
		players: [observer, jiping, { ...wei, hp: 1, ...dying }, { ...assistant, hand: ["tao:diamond"] }, { ...qun, hand: ["huogong:club"] }],
		decisions: [{ player: 1, skill: "_wuxie", type: "chooseToUse", result: false }],
	},
	save("自己有公开酒", {}, { hand: ["tao:heart", "jiu:club"] }, [reveal(3, "jiu")], 0),
	save("公开酒只救自己", { hand: ["jiu:diamond"] }, dying, [reveal(4, "jiu")]),
	...[false, true].map(hidden =>
		scene(
			"蛊毒 " + (hidden ? "未明置" : "已明置") + "涅槃",
			[jiping, { ...pangtong, hp: 1, hidden: hidden ? ["vice"] : [], ...dying }, assistant, qun],
			{ type: "phaseUse", player: 3 },
			2,
			{ skills: { gz_han_gudu: Number(hidden) } }
		)
	),
	scene(
		"蛊毒 涅槃已用过再拦桃",
		[jiping, { ...pangtong, hp: 1, ...dying }, assistant, qun],
		sequence({ type: "awakenSkill", player: 3, slots: ["gz_niepan"] }, { type: "phaseUse", player: 3, turn: 3 }),
		2,
		{ skills: { gz_han_gudu: 1 } }
	),
	eat("回合末换牌后弱化囤牌", [], [...quietTurns, { type: "draw", player: 3, amount: 1 }]),
	eat("仅剩一张未知牌时拦截自用桃", ["shan:club"]),
	eat("回合末囤牌", ["shan:club"], quietTurns, 0),

	attack("满血郭嘉", defender, { hp: 2, vice: "gz_guojia" }),
	{ ...attack("一血仅一桃时换将减少求桃数", { ...defender, hp: 1, hand: ["tao:heart"] }, { hp: 1, vice: "gz_shibing_bingzhou" }), chuanxinFollowers: rescue },
	attack("两血郭嘉", markedGuojia, { hp: 1, vice: "gz_shibing_feixiong" }),
	attack("郭嘉拒绝时张任取青州", defender, { hasSkills: { gz_qingzhou: true } }, 2),
	{ ...attack("同队列共享青州", defender, { hasSkills: { gz_qingzhou: true } }, 1), players: [{ ...qun, vice: "gz_zhangjiao" }, zhangren, defender, weiAlly, wu] },
	attack("暗置副将甲", { ...defender, hidden: ["vice"] }, { hasSkills: { gz_qingzhou: true } }, 2),
	// 两名暗副得到同一青州选项。郭嘉拒换，典韦由五档降至三档，本人接受。
	{ ...attack("暗置副将乙", { ...defender, vice: "gz_dianwei", hidden: ["vice"] }, { hp: 3, vice: "gz_shibing_qingzhou" }),
		expectSeats: { 2: { hasSkills: { gz_qingzhou: false } } } },
	attack("有自救桃时保留郭嘉", { ...defender, hp: 2, hand: ["tao:diamond"] }, { hp: 1, vice: "gz_guojia" }),
	{ ...attack("暗牌队友杀时仍以自救为先", markedGuojia, { hp: 1, vice: "gz_shibing_jinfan" }, 3, { ...weiAlly, hand: ["sha:heart"] }), chuanxinFollowers: rescue },
	{ ...attack("暗牌队友桃时仍以自救为先", markedGuojia, { hp: 1, vice: "gz_shibing_jinfan" }, 3, { ...weiAlly, hand: ["tao:heart"] }), chuanxinFollowers: rescue },
	{ ...attack("明桃队友可救时保郭嘉", markedGuojia, { hp: 1, vice: "gz_guojia" }, 3, { ...weiAlly, hand: ["tao:heart"] }), chuanxinFollowers: revealed, action: sequence(reveal(4, "tao"), strike) },
	// 许褚 32 分映射为 1.7，低于虎卫 2。暗副时张任按未知成本出青州。
	attack("细分后明许褚换虎卫", { ...defender, main: "gz_zhanghe", vice: "gz_xuzhu" }, { hp: 3, vice: "gz_shibing_huwei" }),
	attack("低收益副将换取有用翼从", { ...defender, main: "gz_zhanghe", vice: "gz_xuzhu", hidden: ["vice"] }, { hp: 3, vice: "gz_shibing_qingzhou" }),
	attack("同势力不发动", { ...qun, main: "gz_huatuo", vice: "gz_jiaxu" }, { hp: 3, vice: "gz_jiaxu", skills: { gz_hj_chuanxin: 0 } }),
	attack("连携有收益时保留副将", { ...defender, main: "gz_zhenji", vice: "gz_simayi" }, { hp: 2, vice: "gz_simayi" }, 3, { ...weiAlly, vice: "gz_caoren" }),
	attack("保命涅槃", { ...pangtong, hp: 2 }, { hp: 3, vice: "gz_pangtong" }),

	feast("敌方四牌", enemyOwner, 3, { hand: ["shan:club"] }, [ally, qun]),
	feast("敌方仅留一牌时放弃", enemyOwner, 3, { skills: { gz_han_suifu: 0 }, hand: ["shan:heart"] }, [wu, qun], tribute.slice(0, 2)),
	feast("友方四牌", ally, 3, { hand: tribute.slice(1), skills: { gz_han_suifu: 0 } }),
	feast("队友在四号位", enemyOwner, 2, { hand: ["shan:heart"], useTargets: [["wugu", 2, 3, 4, 5, 1]], skills: { gz_han_suifu: 1 } }, [ally, qun]),
	{
		...feast("队友在五号位", enemyOwner, 2, { useTargets: [["wugu", 5, 1, 2, 3, 4]], hand: ["shan:diamond"], skills: { gz_han_suifu: 1 } }, [qun, ally]),
		decisions: [
			{ player: 1, skill: "nanman", type: "chooseToRespond", result: false },
			{ player: 1, skill: "gz_han_suifu", type: "chooseButton", result: [0] },
		],
	},
];
