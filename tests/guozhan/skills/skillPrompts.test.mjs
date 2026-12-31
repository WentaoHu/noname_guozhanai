const shu = { main: "gz_guanyu", vice: "gz_zhangfei", identity: "shu", shown: 1 };
const wei = { main: "gz_xuzhu", vice: "gz_dianwei", identity: "wei", shown: 1 };
const wu = { main: "gz_ganning", vice: "gz_lvmeng", identity: "wu", shown: 1 };
const deck = ["tao:heart", "sha:club", "shan:diamond", "jiu:spade"];
const damage = { type: "damage", player: 2, target: 1 };
const hit = { type: "useCard", player: 1, card: "sha", target: 2 };
const attack = { ...wu, hand: ["sha:spade"] };
const liuzhu = [{ ...shu, main: "gz_jiangwan", vice: "gz_weiyan" }, { ...wei, hand: ["tiesuo:club"], equip: ["bagua:club"] }];
const endAfterTarget = { type: "sequence", player: 2, plays: [{ type: "useCard", card: "tiesuo", target: 1 }, { type: "phaseJieshu" }] };

export const scenarios = [
	{
		name: "简化询问 留驻 多来源仅选移出角色",
		players: [
			liuzhu[0], { ...liuzhu[1], equip: [] },
			{ ...wu, main: "gz_sunquan", vice: "gz_zhouyu", equip: ["bagua:club"] },
			{ main: "gz_lvbu", vice: "gz_jiling", equip: ["qinglong:spade"] },
		],
		deck, action: endAfterTarget,
		decisions: [{ player: 1, skill: "gz_hj_liuzhu", type: "chooseTarget", forced: false, result: [3] }],
		expectPlayer: 1, expect: { equip: ["bagua:club"] },
		expectSeats: { 3: { equip: [] }, 4: { equip: ["qinglong:spade"] } },
	},
	{
		name: "简化询问 定军 一次确认，由魏延对相邻于禁出杀",
		players: [
			{ ...shu, main: "gz_fazheng", vice: "gz_huangyueying" },
			{ ...shu, main: "gz_weiyan", vice: "gz_liubei" },
			{ ...wei, main: "gz_yujin", hand: ["shan:spade"] },
			wu,
		],
		deck, inpile: true, action: { type: "phaseDraw", player: 1 },
		decisions: [
			{ player: 1, skill: "gz_hj_dingjun", type: "chooseCardTarget", result: { cards: [0, 1], targets: [2, 3], excluded: [4] } },
			{ player: 2, skill: "gz_hj_dingjun", type: "chooseButton", result: [0] },
			{ player: 3, skill: "gz_hj_dingjun", type: "chooseToUse", result: { card: "shan" } },
		],
		expect: { hand: [], skills: { gz_hj_dingjun: 1 } },
		expectSeats: { 2: { hand: ["sha:club", "tao:heart"] }, 3: { hand: [], hp: 4 } },
	},
	{
		name: "简化询问 定军 取消不送牌",
		players: [{ ...shu, main: "gz_fazheng", vice: "gz_huangyueying" }, wu, wei],
		deck, inpile: true, action: { type: "phaseDraw", player: 1 },
		decisions: [{ player: 1, skill: "gz_hj_dingjun", type: "chooseCardTarget", forced: false, result: false }],
		expect: { hand: ["sha:club", "tao:heart"], skills: { gz_hj_dingjun: 0 } },
	},
	{
		name: "简化询问 留驻 固定两端直接移动装备",
		players: liuzhu, deck, action: endAfterTarget,
		decisions: [{ player: 1, skill: "gz_hj_liuzhu", type: "chooseButton", forced: false, result: [0] }],
		expectPlayer: 1, expect: { equip: ["bagua:club"] },
		expectSeats: { 2: { equip: [] } },
	},
	{
		name: "简化询问 尚义 确认后直接互看",
		players: [{ ...wu, main: "gz_jiangqing", hand: ["shan:heart", "tao:club"] }, { ...wei, hand: ["sha:spade"] }],
		deck, bots: true, action: { ...hit, player: 2, target: 1 },
		decisions: [
			{ player: 1, skill: "sha", type: "chooseToUse", result: { card: "shan" } },
			{ player: 1, skill: "gz_hj_shangyi_respond", type: "chooseBool", promptIncludes: "观看你的手牌", result: true },
		],
		expectPlayer: 1, expect: { hand: ["tao:club"], skills: { gz_hj_shangyi_respond: 1 } },
	},
	{
		name: "简化询问 固政 先选交还的牌再取得余牌",
		players: [{ ...wu, main: "gz_zhangzhang" }, { ...wei, equip: ["bagua:club", "qinglong:spade"] }],
		deck, action: { type: "discardEquip", player: 2 },
		decisions: [
			{ player: 1, skill: "gz_guzheng", type: "chooseButton", forced: false, result: [0] },
			{ player: 1, skill: "gz_guzheng", type: "chooseButton", result: [0] },
		],
		expectPlayer: 1, expect: { handNames: ["bagua"], skills: { gz_guzheng: 1 } },
		expectSeats: { 2: { handNames: ["qinglong"] } },
	},
	{
		name: "简化询问 设变 直接进入移牌界面并可取消",
		players: [{ ...wei, main: "gz_xiahouyuan" }, { ...shu, equip: ["bagua:club"] }, wu],
		deck, action: { type: "loseHp", player: 1 },
		decisions: [{ player: 1, skill: "gz_shebian", type: "chooseTarget", forced: false, result: false }],
		expect: { hp: 3 },
		expectSeats: { 2: { equip: ["bagua:club"] }, 3: { equip: [] } },
	},
	{
		name: "简化询问 再起 直接选择受益角色",
		players: [{ main: "gz_menghuo", vice: "gz_machao", hp: 1, hand: ["sha:heart", "shan:club"] }, wu],
		deck, action: { type: "phaseDiscard", player: 1 },
		decisions: [
			{ player: 1, skill: "phaseDiscard", type: "chooseToDiscard", result: [0] },
			{ player: 1, skill: "gz_zaiqi", type: "chooseTarget", result: [2] },
			{ player: 2, skill: "gz_zaiqi", type: "chooseControl", result: 1 },
		],
		expect: { hp: 2, skills: { gz_zaiqi: 1 } },
	},
	{
		name: "简化询问 劲弩 出完杀直接选目标",
		players: [{ main: "gz_han_liuchong", vice: "gz_han_luzhi", hand: ["sha:spade"] }, { ...wei, hp: 4, maxHp: 4 }],
		deck, action: { type: "phaseUse", player: 1 },
		decisions: [
			{ player: 1, skill: "phaseUse", type: "chooseToUse", result: { card: "sha", target: 2 } },
			{ player: 2, skill: "sha", type: "chooseToUse", result: false },
			{ player: 1, skill: "phaseUse", type: "chooseToUse", result: false },
			{ player: 1, skill: "gz_han_jinnu", type: "chooseTarget", forced: false, result: [2] },
			{ player: 2, skill: "gz_han_jinnu", type: "chooseToUse", result: false },
		],
		expectPlayer: 2, expect: { hp: 2 },
	},
	{
		name: "简化询问 破军 直接扣置目标的装备",
		players: [{ ...attack, main: "gz_xusheng" }, { ...wei, equip: ["qinglong:spade"] }],
		deck, action: hit,
		decisions: [
			{ player: 1, skill: "gz_hj_pojun", type: "choosePlayerCard", forced: false, result: 0 },
			{ player: 2, skill: "sha", type: "chooseToUse", result: false },
		],
		expectPlayer: 2, expect: { hp: 3, equip: [], expansions: ["qinglong:spade"] },
	},
	{
		name: "简化询问 千幻 直接放牌再移去取消杀",
		players: [
			{ main: "gz_yuji", vice: "gz_jiaxu", hand: ["tao:diamond"], identity: "qun", shown: 1 },
			attack,
		],
		deck, action: { type: "sequence", player: 2, plays: [damage, { ...hit, player: 2, target: 1 }] },
		decisions: [
			{ player: 1, skill: "gz_hj_qianhuan_add", type: "chooseCard", result: { card: "tao" } },
			{ player: 1, skill: "gz_hj_qianhuan_use", type: "chooseButton", result: [0] },
		],
		expectPlayer: 1, expect: { hand: [], expansions: [], skills: { gz_hj_qianhuan_add: 1, gz_hj_qianhuan_use: 1 } },
	},
	{
		name: "简化询问 决堰 一次选判定牌和使用者",
		players: [{ ...wu, main: "gz_lukang", hp: 3, maxHp: 3, judge: ["lebu:club"] }, wei],
		deck, action: { type: "phaseZhunbei", player: 1 },
		decisions: [
			{ player: 1, skill: "gz_hj_jueyan", type: "chooseButtonTarget", result: { button: 0, target: 2 } },
			{ player: 1, skill: "gz_hj_jueyan", type: "chooseToUse", result: false },
		],
		expect: { hp: 2, judge: [], skills: { gz_hj_jueyan: 1 } },
	},
	{
		name: "简化询问 调度 取消选人不移动装备",
		players: [{ ...wu, main: "gz_lvfan" }, { ...wu, main: "gz_sunquan", vice: "gz_zhouyu", equip: ["bagua:club"] }, shu],
		deck, action: { type: "phaseZhunbei", player: 1 },
		decisions: [{ player: 1, skill: "gz_hj_diaodu", type: "chooseTarget", result: false }],
		expect: { skills: { gz_hj_diaodu: 0 } },
		expectSeats: { 2: { equip: ["bagua:club"] } },
	},
	{
		name: "简化询问 留驻 唯一来源直接选牌并可取消",
		players: liuzhu, deck, action: endAfterTarget,
		decisions: [{ player: 1, skill: "gz_hj_liuzhu", type: "chooseButton", forced: false, result: false }],
		expectPlayer: 1, expect: { equip: [] },
		expectSeats: { 2: { equip: ["bagua:club"] } },
	},
	{
		name: "简化询问 烈节 伤害来源直接弃牌",
		players: [{ main: "gz_bc_weizi", vice: "gz_zhangliao", hand: ["sha:heart"] }, { ...shu, hand: ["shan:club"] }],
		deck, action: damage,
		decisions: [
			{ player: 1, skill: "gz_bc_liejie", type: "chooseToDiscard", result: [0] },
			{ player: 2, skill: "gz_bc_liejie", type: "chooseToDiscard", forced: false, result: [0] },
		],
		expectPlayer: 1, expect: { hand: ["tao:heart"] },
		expectSeats: { 2: { hand: [] } },
	},
	{
		name: "简化询问 烈节 伤害来源取消弃牌令卫兹摸牌",
		players: [{ main: "gz_bc_weizi", vice: "gz_zhangliao", hand: ["sha:heart"] }, { ...shu, hand: ["shan:club"] }],
		deck, action: damage,
		decisions: [
			{ player: 1, skill: "gz_bc_liejie", type: "chooseToDiscard", result: [0] },
			{ player: 2, skill: "gz_bc_liejie", type: "chooseToDiscard", forced: false, result: false },
		],
		expectPlayer: 1, expect: { hand: ["sha:club", "tao:heart"] },
		expectSeats: { 2: { hand: ["shan:club"] } },
	},
];
