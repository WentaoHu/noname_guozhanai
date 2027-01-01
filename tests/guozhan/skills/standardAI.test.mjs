// 固定公开座次和牌堆。除伪溃的中途救援结算外，所有选择均由引擎托管。
function seat(main, vice, identity, hp, maxHp, cards = {}) {
	return { main, vice, identity, hp, maxHp, shown: 1, ...cards };
}

const phaseUse = { type: "phaseUse", player: 1 };
const slash = { type: "useCard", player: 1, card: "sha", target: 2 };
const damage = { type: "damage", player: 1, target: 2 };
const prepare = { type: "phaseZhunbei", player: 1 };
const drawPlay = { type: "turn", player: 1, phases: ["phaseDraw", "phaseUse"] };
const deck = ["sha:club:6", "tao:heart:4", "shan:diamond:3", "sha:heart:10", "jiu:spade:9", "shan:heart:11", "tao:heart:4", "sha:club:6"];

function scene(label, players, action, expectPlayer, expect, options = {}) {
	return {
		name: "标准包AI " + label,
		players, action, expectPlayer, expect,
		bots: "all", inpile: true, commanders: true, seed: 800, decisions: [], deck,
		...options,
	};
}

// 这里只预设曹仁发动，由目标自行出桃，随后不应再产生弃牌事件。
const weikui = {
	bots: true,
	decisions: [
		{ player: 1, type: "chooseToUse", skill: "phaseUse", result: { skill: "gz_weikui", cards: [], target: 2 } },
		{ player: 1, type: "chooseToUse", skill: "phaseUse", result: false },
	],
};

export const scenarios = [
	scene("01 度势两红由受令者烧实际下家及同行", [
		seat("gz_luxun", "gz_lvmeng", "wu", 3, 3, { equip: ["bagua:club:2", "qinglong:spade:5", "dilu:diamond:5"], hand: ["sha:heart:10"] }),
		seat("gz_han_dongcheng", "gz_han_wangrong", "han", 4, 4, { hand: ["shan:heart:11", "shan:diamond:3"] }),
		seat("gz_xuzhu", "gz_zhanghe", "wei", 4, 4),
		seat("gz_zhangliao", "gz_xiahouyuan", "wei", 4, 4),
		seat("gz_zhangfei", "gz_huangyueying", "shu", 4, 4),
	], { type: "sequence", player: 1, plays: [{ type: "discardEquip", player: 1 }, { type: "phaseUse", player: 1 }] }, 2, { useTargets: [["huoshaolianying", 3, 4]], handNames: [] }, { deck: ["shan:heart:11", "shan:diamond:3", "tao:heart:4", "sha:heart:10"] }),
	scene("01 度势换暗牌后不能支付", [
		seat("gz_luxun", "gz_lvmeng", "wu", 3, 3, { equip: ["bagua:club:2", "qinglong:spade:5", "dilu:diamond:5"], hand: ["sha:heart:10"] }),
		seat("gz_han_dongcheng", "gz_han_wangrong", "han", 4, 4, { hand: ["sha:club:6", "guohe:spade:3"] }),
		seat("gz_xuzhu", "gz_zhanghe", "wei", 4, 4),
		seat("gz_zhangliao", "gz_xiahouyuan", "wei", 4, 4),
		seat("gz_zhangfei", "gz_huangyueying", "shu", 4, 4),
	], { type: "sequence", player: 1, plays: [{ type: "discardEquip", player: 1 }, { type: "phaseUse", player: 1 }] }, 2, { useTargets: [], handNames: ["sha", "guohe"] }, { expectPopup: "拒绝火烧", deck: ["shan:heart:11", "shan:diamond:3", "tao:heart:4", "sha:heart:10"] }),
	scene("02 伪溃不在一血自杀", [
		seat("gz_caoren", "gz_xuzhu", "wei", 1, 4),
		seat("gz_lvmeng", "gz_sunshangxiang", "wu", 4, 4),
		seat("gz_dianwei", "gz_xunyu", "wei", 5, 5, { hand: ["shan:diamond:3"] }),
		seat("gz_lvbu", "gz_mateng", "qun", 5, 5),
	], phaseUse, 1, { hp: 1, skills: { gz_weikui: 0 } }, { seed: 835 }),
	scene("02 伪溃不拆明友的桃", [
		seat("gz_caoren", "gz_dianwei", "wei", 4, 4),
		seat("gz_zhanghe", "gz_xunyu", "wei", 4, 4, { hand: ["tao:heart:4"] }),
		seat("gz_zhangfei", "gz_huangyueying", "shu", 4, 4),
		seat("gz_lvmeng", "gz_sunshangxiang", "wu", 4, 4),
	], phaseUse, 2, { handNames: ["tao"] }),
	scene("02 伪溃能拆敌牌", [
		seat("gz_caoren", "gz_dianwei", "wei", 4, 4),
		seat("gz_zhangfei", "gz_huangyueying", "shu", 4, 4, { hand: ["tao:heart:4"] }),
		seat("gz_lvmeng", "gz_sunshangxiang", "wu", 4, 4),
		seat("gz_lvbu", "gz_mateng", "qun", 5, 5),
	], phaseUse, 2, { handNames: [], skills: { gz_weikui: 1 } }),
	scene("03 并州空手保命", [
		seat("gz_zhanghe", "gz_shibing_bingzhou", "wei", 1, 4),
		seat("gz_zhangliao", "gz_caopi", "wei", 4, 4),
		seat("gz_zhangfei", "gz_huangyueying", "shu", 4, 4),
		seat("gz_lvmeng", "gz_sunshangxiang", "wu", 4, 4),
	], phaseUse, 1, { hp: 1, skills: { gz_bingzhou: 0 } }),
	scene("03 并州一杀不挑战六手牌", [
		seat("gz_yanwen", "gz_shibing_bingzhou", "qun", 4, 4, { hand: ["sha:club:6"] }),
		seat("gz_lvmeng", "gz_sunshangxiang", "wu", 4, 4, { hand: ["sha:heart:10", "sha:heart:10", "sha:heart:10", "sha:heart:10", "sha:heart:10", "sha:heart:10"] }),
		seat("gz_xuzhu", "gz_zhanghe", "wei", 4, 4, { hand: ["sha:heart:10", "sha:heart:10", "sha:heart:10", "sha:heart:10", "sha:heart:10", "sha:heart:10"] }),
		seat("gz_zhangfei", "gz_huangyueying", "shu", 4, 4, { hand: ["sha:heart:10", "sha:heart:10", "sha:heart:10", "sha:heart:10", "sha:heart:10", "sha:heart:10"] }),
	], phaseUse, 1, { skills: { gz_bingzhou: 0 } }, { seed: 835 }),
	scene("03 并州换六张暗闪仍不挑战", [
		seat("gz_yanwen", "gz_shibing_bingzhou", "qun", 4, 4, { hand: ["sha:club:6"] }),
		seat("gz_lvmeng", "gz_sunshangxiang", "wu", 4, 4, { hand: ["shan:heart:11", "shan:heart:11", "shan:heart:11", "shan:heart:11", "shan:heart:11", "shan:heart:11"] }),
		seat("gz_xuzhu", "gz_zhanghe", "wei", 4, 4, { hand: ["shan:heart:11", "shan:heart:11", "shan:heart:11", "shan:heart:11", "shan:heart:11", "shan:heart:11"] }),
		seat("gz_zhangfei", "gz_huangyueying", "shu", 4, 4, { hand: ["shan:heart:11", "shan:heart:11", "shan:heart:11", "shan:heart:11", "shan:heart:11", "shan:heart:11"] }),
	], phaseUse, 1, { skills: { gz_bingzhou: 0 } }, { seed: 835 }),
	scene("03 张辽突袭转杀先应决斗再用杀", [
		seat("gz_zhangliao", "gz_shibing_bingzhou", "wei", 1, 4),
		seat("gz_zhangfei", "gz_huangyueying", "shu", 4, 4, { hand: ["shan:diamond:3"] }),
		seat("gz_xuzhu", "gz_zhanghe", "wei", 4, 4, { hand: ["shan:diamond:3"] }),
		seat("gz_lvmeng", "gz_sunshangxiang", "wu", 4, 4, { hand: ["shan:diamond:3"] }),
	], drawPlay, 1, { hp: 1, handNames: [], skills: { gz_bingzhou: 1, respond: 1, damage: 2 } }),
	scene("03 吕布有杀时利用无双", [
		seat("gz_lvbu", "gz_shibing_bingzhou", "qun", 4, 4, { hand: ["sha:club:6", "sha:club:6"] }),
		seat("gz_lvmeng", "gz_sunshangxiang", "wu", 4, 4),
		seat("gz_xuzhu", "gz_zhanghe", "wei", 4, 4),
		seat("gz_zhangfei", "gz_huangyueying", "shu", 4, 4),
	], phaseUse, 1, { hp: 4, handNames: [], skills: { gz_bingzhou: 1, wushuang2: 1, damage: 2 } }, { seed: 835 }),
	scene("04 铁骑无法应闪保桃自救", [
		seat("gz_machao", "gz_huangyueying", "shu", 4, 4, { hand: ["sha:club:6"] }),
		seat("gz_xuzhu", "gz_zhanghe", "wei", 1, 4, { hand: ["tao:heart:4"] }),
		seat("gz_lvmeng", "gz_sunshangxiang", "wu", 4, 4),
		seat("gz_lvbu", "gz_mateng", "qun", 5, 5),
	], slash, 2, { hp: 1, useTargets: [["tao", 2]] }, { deck: ["shan:heart:11", "shan:diamond:3", "sha:club:6"] }),
	scene("04 铁骑支付后可用异色闪", [
		seat("gz_machao", "gz_huangyueying", "shu", 4, 4, { hand: ["sha:club:6"] }),
		seat("gz_xuzhu", "gz_zhanghe", "wei", 4, 4, { hand: ["tao:heart:4", "shan:diamond:3"] }),
		seat("gz_lvmeng", "gz_sunshangxiang", "wu", 4, 4),
		seat("gz_lvbu", "gz_mateng", "qun", 5, 5),
	], slash, 2, { hp: 4, handNames: [] }, { deck: ["shan:heart:11", "shan:diamond:3", "sha:club:6"] }),
	scene("05 天命有闪留桃", [
		seat("gz_zhangfei", "gz_huangyueying", "shu", 4, 4, { hand: ["sha:heart:10"] }),
		seat("gz_han_liuxie", "gz_han_dongcheng", "han", 1, 3, { hand: ["shan:diamond:3", "tao:heart:4"] }),
		seat("gz_han_fuwan", "gz_han_wangrong", "han", 4, 4),
		seat("gz_xuzhu", "gz_zhanghe", "wei", 4, 4),
	], slash, 2, { hp: 1, handNames: ["tao"] }, { seed: 835, commanders: false, deck: ["sha:heart:10", "sha:club:6", "shan:diamond:3", "tao:heart:4"] }),
	scene("05 天命空手仍换牌", [
		seat("gz_xuzhu", "gz_zhanghe", "wei", 4, 4, { hand: ["sha:club:6"] }),
		seat("gz_han_liuxie", "gz_han_dongcheng", "han", 1, 3),
		seat("gz_han_fuwan", "gz_han_wangrong", "han", 4, 4),
		seat("gz_lvmeng", "gz_sunshangxiang", "wu", 4, 4),
	], slash, 2, { hp: 1, handNames: ["sha"] }, { commanders: false, deck: ["shan:diamond:3", "sha:heart:10", "tao:heart:4"] }),
	scene("06 铸典保留最后一闪", [
		seat("gz_xuzhu", "gz_zhanghe", "wei", 4, 4, { hand: ["sha:club:6"] }),
		seat("gz_han_caiyong", "gz_han_dongcheng", "han", 1, 3, { hand: ["shan:diamond:3"] }),
		seat("gz_han_fuwan", "gz_han_wangrong", "han", 4, 4),
		seat("gz_lvmeng", "gz_sunshangxiang", "wu", 4, 4),
	], slash, 2, { hp: 1, skills: { gz_han_zhudian: 0 } }, { commanders: false, deck: ["sha:heart:10", "sha:club:6", "shan:diamond:3"] }),
	scene("06 铸典重铸黑牌追加摸牌", [
		seat("gz_xuzhu", "gz_zhanghe", "wei", 4, 4, { hand: ["sha:club:6"] }),
		seat("gz_han_caiyong", "gz_han_dongcheng", "han", 3, 3, { hand: ["sha:heart:10"] }),
		seat("gz_han_fuwan", "gz_han_wangrong", "han", 4, 4),
		seat("gz_lvmeng", "gz_sunshangxiang", "wu", 4, 4),
	], slash, 2, { hp: 3, handNames: ["sha"], skills: { gz_han_zhudian: 1 } }, { deck: ["sha:club:6", "shan:diamond:3", "tao:heart:4"] }),
	scene("06 蔡邕满血留闪承伤后博通回血", [
		seat("gz_xuzhu", "gz_zhanghe", "wei", 4, 4, { hand: ["sha:heart:10"] }),
		seat("gz_han_caiyong", "gz_han_dongcheng", "han", 3, 3, { hand: ["sha:club:6", "guohe:spade:3", "qinglong:spade:5", "shan:diamond:3", "shan:heart:11"] }),
		seat("gz_han_fuwan", "gz_han_wangrong", "han", 4, 4),
		seat("gz_lvmeng", "gz_sunshangxiang", "wu", 4, 4),
	], { type: "sequence", player: 1, plays: [{ type: "useCard", player: 1, card: "sha", target: 2 }, { type: "phaseUse", player: 2, turn: 2 }] }, 2, { hp: 3, handNames: ["shan", "shan"], skills: { gz_han_botong_give: 1 } }, { commanders: false }),
	scene("06 蔡邕不打散唯一三类别", [
		seat("gz_xuzhu", "gz_zhanghe", "wei", 4, 4, { hand: ["sha:heart:10"] }),
		seat("gz_han_caiyong", "gz_han_dongcheng", "han", 3, 3, { hand: ["sha:club:6", "guohe:spade:3", "qinglong:spade:5"] }),
		seat("gz_han_fuwan", "gz_han_wangrong", "han", 4, 4),
		seat("gz_lvmeng", "gz_sunshangxiang", "wu", 4, 4),
	], { type: "phaseUse", player: 2 }, 2, { handNames: ["sha", "guohe"], equip: ["qinglong:spade"] }, { commanders: false }),
	scene("06 蔡邕受伤后仍正常闪", [
		seat("gz_xuzhu", "gz_zhanghe", "wei", 4, 4, { hand: ["sha:heart:10"] }),
		seat("gz_han_caiyong", "gz_han_dongcheng", "han", 2, 3, { hand: ["sha:club:6", "guohe:spade:3", "qinglong:spade:5", "shan:diamond:3", "shan:heart:11"] }),
		seat("gz_han_fuwan", "gz_han_wangrong", "han", 4, 4),
		seat("gz_lvmeng", "gz_sunshangxiang", "wu", 4, 4),
	], slash, 2, { hp: 2, handNames: ["sha", "guohe", "qinglong", "shan"] }, { commanders: false }),
	scene("07 集兵无输出保命", [
		seat("gz_han_jianshuo", "gz_han_dongcheng", "han", 1, 4),
		seat("gz_xuzhu", "gz_zhanghe", "wei", 4, 4),
		seat("gz_han_fuwan", "gz_han_wangrong", "han", 4, 4),
		seat("gz_lvmeng", "gz_sunshangxiang", "wu", 4, 4),
	], { type: "turn", player: 1, phases: ["phaseDraw", "phaseUse", "phaseDiscard", "phaseJieshu"] }, 1, { hp: 1, skills: { gz_han_jibing: 0 } }, { deck: ["shan:diamond:3", "shan:diamond:3", "shan:heart:11", "shan:diamond:3", "shan:heart:11", "shan:diamond:3", "shan:heart:11", "shan:diamond:3"] }),
	scene("07 集兵有两伤仍发动", [
		seat("gz_han_jianshuo", "gz_han_dongcheng", "han", 1, 4, { hand: ["juedou:spade:1", "sha:club:6"] }),
		seat("gz_xuzhu", "gz_zhanghe", "wei", 4, 4),
		seat("gz_han_fuwan", "gz_han_wangrong", "han", 4, 4),
		seat("gz_lvmeng", "gz_sunshangxiang", "wu", 4, 4),
	], drawPlay, 2, { hp: 2, skills: { gz_han_jibing: 1 } }, { deck: ["shan:diamond:3", "shan:diamond:3", "shan:heart:11", "shan:diamond:3", "shan:heart:11", "shan:diamond:3", "shan:heart:11", "shan:diamond:3"] }),
	scene("08 惴恐不拼最后一桃", [
		seat("gz_xuzhu", "gz_zhanghe", "wei", 4, 4, { hand: ["sha:spade:13"] }),
		seat("gz_han_fuhuanghou", "gz_han_wangrong", "han", 1, 3, { hand: ["tao:heart:4"] }),
		seat("gz_lvmeng", "gz_sunshangxiang", "wu", 4, 4),
		seat("gz_zhangfei", "gz_huangyueying", "shu", 4, 4),
	], prepare, 2, { hp: 1, handNames: ["tao"] }, { commanders: false }),
	scene("08 惴恐高点拼赢防伤", [
		seat("gz_lvmeng", "gz_sunshangxiang", "wu", 4, 4, { hand: ["shan:diamond:3"] }),
		seat("gz_han_fuhuanghou", "gz_han_wangrong", "han", 1, 3, { hand: ["sha:spade:13"] }),
		seat("gz_zhangfei", "gz_huangyueying", "shu", 4, 4),
		seat("gz_xuzhu", "gz_zhanghe", "wei", 4, 4),
	], { type: "sequence", player: 1, plays: [{ type: "phaseZhunbei", player: 1 }, { type: "damage", player: 1, target: 2 }] }, 2, { hp: 1, skills: { gz_han_zhukong: 1 } }, { commanders: false }),
	scene("09 结姻不弃桃奶敌", [
		seat("gz_sunshangxiang", "gz_lvmeng", "wu", 3, 3, { hand: ["tao:heart:4"] }),
		seat("gz_xuzhu", "gz_zhanghe", "wei", 1, 4),
		seat("gz_zhangfei", "gz_huangyueying", "shu", 4, 4),
		seat("gz_lvbu", "gz_mateng", "qun", 5, 5),
	], phaseUse, 1, { handNames: ["tao"] }, { deck: ["shan:diamond:3", "shan:diamond:3", "shan:heart:11", "shan:diamond:3", "shan:heart:11", "shan:diamond:3", "shan:heart:11", "shan:diamond:3"] }),
	scene("09 结姻回复队友", [
		seat("gz_sunshangxiang", "gz_lvmeng", "wu", 3, 3, { hand: ["shan:diamond:3"] }),
		seat("gz_ganning", "gz_sunjian", "wu", 1, 4),
		seat("gz_xuzhu", "gz_zhanghe", "wei", 4, 4),
		seat("gz_zhangfei", "gz_huangyueying", "shu", 4, 4),
	], phaseUse, 2, { hp: 2, skills: { gz_jieyin: 1 } }, { deck: ["shan:diamond:3", "shan:diamond:3", "shan:heart:11", "shan:diamond:3", "shan:heart:11", "shan:diamond:3", "shan:heart:11", "shan:diamond:3"] }),
	scene("10 反间不送自救桃", [
		seat("gz_zhouyu", "gz_lvmeng", "wu", 4, 4, { hand: ["tao:heart:4"] }),
		seat("gz_xuzhu", "gz_zhanghe", "wei", 1, 4),
		seat("gz_ganning", "gz_luxun", "wu", 4, 4),
		seat("gz_zhangfei", "gz_huangyueying", "shu", 1, 4),
	], phaseUse, 1, { handNames: ["tao"] }, { deck: ["shan:diamond:3", "shan:diamond:3", "shan:heart:11", "shan:diamond:3", "shan:heart:11", "shan:diamond:3", "shan:heart:11", "shan:diamond:3"] }),
	// 两名敌人都只有一血，反间击杀其中任意一人都符合预期。
	scene("10 反间送闪完成击杀", [
		seat("gz_zhouyu", "gz_lvmeng", "wu", 4, 4, { hand: ["shan:diamond:3"] }),
		seat("gz_xuzhu", "gz_zhanghe", "wei", 1, 4),
		seat("gz_ganning", "gz_luxun", "wu", 4, 4),
		seat("gz_zhangfei", "gz_huangyueying", "shu", 1, 4),
	], phaseUse, 1, { inGame: true, skills: { gz_fanjian: 1, die: 1 } }, { deck: ["shan:diamond:3", "shan:diamond:3", "shan:heart:11", "shan:diamond:3", "shan:heart:11", "shan:diamond:3", "shan:heart:11", "shan:diamond:3"] }),
	scene("11 突袭保留桃和无中", [
		seat("gz_zhangliao", "gz_caopi", "wei", 1, 4),
		seat("gz_zhangfei", "gz_huangyueying", "shu", 4, 4, { hand: ["tao:heart:4"] }),
		seat("gz_xuzhu", "gz_zhanghe", "wei", 4, 4),
		seat("gz_lvmeng", "gz_sunshangxiang", "wu", 4, 4, { hand: ["wuzhong:heart:7"] }),
	], drawPlay, 1, { hp: 3, handNames: [] }),
	scene("12 轻辎不拆已有神速的甲", [
		seat("gz_guojia", "gz_xuzhu", "wei", 3, 3),
		seat("gz_xiahouyuan", "gz_yuejin", "wei", 1, 4, { equip: ["bagua:club:2"] }),
		seat("gz_zhangfei", "gz_huangyueying", "shu", 4, 4),
		seat("gz_lvmeng", "gz_sunshangxiang", "wu", 4, 4),
	], prepare, 2, { equip: ["bagua:club"] }),
	scene("12 轻辎拆白银狮子回复", [
		seat("gz_guojia", "gz_xuzhu", "wei", 3, 3),
		seat("gz_zhangliao", "gz_xiahouyuan", "wei", 3, 4, { equip: ["baiyin:club"] }),
		seat("gz_lvmeng", "gz_sunshangxiang", "wu", 4, 4),
		seat("gz_zhangfei", "gz_huangyueying", "shu", 4, 4),
	], prepare, 2, { hp: 4, equip: [] }),
	scene("13 狼顾保留队友防具", [
		seat("gz_zhangliao", "gz_xiahouyuan", "wei", 1, 4, { equip: ["bagua:club:2"] }),
		seat("gz_simayi", "gz_xuzhu", "wei", 3, 3),
		seat("gz_zhangfei", "gz_huangyueying", "shu", 4, 4),
		seat("gz_lvmeng", "gz_sunshangxiang", "wu", 4, 4),
	], damage, 1, { equip: ["bagua:club"] }),
	scene("13 狼顾拿敌装备", [
		seat("gz_zhangfei", "gz_huangyueying", "shu", 1, 4, { equip: ["bagua:club:2"] }),
		seat("gz_simayi", "gz_xuzhu", "wei", 3, 3),
		seat("gz_zhangliao", "gz_xiahouyuan", "wei", 4, 4),
		seat("gz_lvmeng", "gz_sunshangxiang", "wu", 4, 4),
	], damage, 1, { equip: [] }),
	scene("14 奋迅缩距击杀远敌", [
		seat("gz_dingfeng", "gz_lvmeng", "wu", 4, 4, { hand: ["sha:club:6", "sha:club:6"] }),
		seat("gz_ganning", "gz_luxun", "wu", 4, 4),
		seat("gz_xuzhu", "gz_zhanghe", "wei", 1, 4),
		seat("gz_zhangfei", "gz_huangyueying", "shu", 4, 4),
		seat("gz_sunjian", "gz_sunshangxiang", "wu", 5, 5),
	], phaseUse, 3, { inGame: false, skills: { fenxun: 1 } }),
	// 二号位仍可拼点，防御马让唯一的杀只能打到四号位。
	scene("15 双刃不拼唯一小点杀", [
		seat("gz_jiling", "gz_yanwen", "qun", 4, 4, { hand: ["sha:spade:1"] }),
		seat("gz_xuzhu", "gz_zhanghe", "wei", 4, 4, { hand: ["sha:spade:13"], equip: ["dilu:diamond:5"] }),
		seat("gz_lvmeng", "gz_sunshangxiang", "wu", 4, 4),
		seat("gz_zhangfei", "gz_huangyueying", "shu", 4, 4),
	], phaseUse, 4, { hp: 3, skills: { gz_qun_shuangren: 0 } }),
	scene("15 双刃高点获胜", [
		seat("gz_jiling", "gz_yanwen", "qun", 4, 4, { hand: ["sha:spade:13"] }),
		seat("gz_xuzhu", "gz_zhanghe", "wei", 4, 4, { hand: ["tao:heart:4"] }),
		seat("gz_lvmeng", "gz_sunshangxiang", "wu", 4, 4),
		seat("gz_zhangfei", "gz_huangyueying", "shu", 4, 4),
	], phaseUse, 2, { hp: 3, skills: { gz_qun_shuangren: 1 } }),
	scene("16 双雄同色不弃", [
		seat("gz_yanwen", "gz_mateng", "qun", 4, 4, { hand: ["shan:diamond:3", "shan:diamond:3"] }),
		seat("gz_xuzhu", "gz_zhanghe", "wei", 4, 4),
		seat("gz_panfeng", "gz_pangde", "qun", 4, 4),
		seat("gz_zhangfei", "gz_huangyueying", "shu", 4, 4),
	], drawPlay, 1, { handNames: ["shan", "shan", "shan", "shan"] }, { deck: ["shan:diamond:3", "shan:heart:11", "tao:heart:4", "sha:club:6", "shan:diamond:3"] }),
	scene("16 双雄混色转决斗", [
		seat("gz_yanwen", "gz_mateng", "qun", 4, 4, { hand: ["shan:diamond:3", "sha:heart:10"] }),
		seat("gz_xuzhu", "gz_zhanghe", "wei", 4, 4),
		seat("gz_panfeng", "gz_pangde", "qun", 4, 4),
		seat("gz_zhangfei", "gz_huangyueying", "shu", 4, 4),
	], drawPlay, 2, { hp: 3, skills: { gz_qun_shuangxiong: 1 } }),
	scene("17 短兵两暗闪", [
		seat("gz_dingfeng", "gz_lvmeng", "wu", 4, 4, { hand: ["sha:club:6", "jiu:spade:9"] }),
		seat("gz_xuzhu", "gz_zhanghe", "wei", 4, 4, { hand: ["shan:diamond:3", "shan:diamond:3"] }),
		seat("gz_ganning", "gz_luxun", "wu", 4, 4),
		seat("gz_zhangfei", "gz_huangyueying", "shu", 4, 4),
	], phaseUse, 1, { useTargets: [["jiu", 1], ["sha", 2, 4]] }),
	scene("17 短兵换暗牌不改变选人", [
		seat("gz_dingfeng", "gz_lvmeng", "wu", 4, 4, { hand: ["sha:club:6", "jiu:spade:9"] }),
		seat("gz_xuzhu", "gz_zhanghe", "wei", 4, 4, { hand: ["shan:diamond:3", "tao:heart:4"] }),
		seat("gz_ganning", "gz_luxun", "wu", 4, 4),
		seat("gz_zhangfei", "gz_huangyueying", "shu", 4, 4),
	], phaseUse, 1, { useTargets: [["jiu", 1], ["sha", 2, 4]] }),
	scene("18 何进谋诛获得桃后保将", [
		seat("gz_han_hejin", "gz_han_dongcheng", "han", 1, 4),
		seat("gz_xuzhu", "gz_zhanghe", "wei", 4, 4, { hand: ["tao:heart:4"] }),
		seat("gz_han_fuwan", "gz_han_wangrong", "han", 4, 4),
		seat("gz_lvmeng", "gz_sunshangxiang", "wu", 4, 4),
	], phaseUse, 1, { hp: 1, main: "gz_han_hejin", vice: "gz_han_dongcheng", handNames: [] }),
	scene("18 有酒先自救", [
		seat("gz_han_hejin", "gz_han_dongcheng", "han", 1, 4, { hand: ["jiu:spade:9"] }),
		seat("gz_xuzhu", "gz_zhanghe", "wei", 4, 4, { hand: ["sha:club:6"] }),
		seat("gz_han_fuwan", "gz_han_wangrong", "han", 4, 4),
		seat("gz_lvmeng", "gz_sunshangxiang", "wu", 4, 4),
	], { type: "useCard", player: 2, target: 1, card: "sha" }, 1, { hp: 1, main: "gz_han_hejin", handNames: [] }),
	scene("18 有闪先用实体闪", [
		seat("gz_han_hejin", "gz_han_dongcheng", "han", 1, 4, { hand: ["shan:heart:11"] }),
		seat("gz_xuzhu", "gz_zhanghe", "wei", 4, 4, { hand: ["sha:club:6"] }),
		seat("gz_han_fuwan", "gz_han_wangrong", "han", 4, 4),
		seat("gz_lvmeng", "gz_sunshangxiang", "wu", 4, 4),
	], { type: "useCard", player: 2, target: 1, card: "sha" }, 1, { hp: 1, main: "gz_han_hejin", handNames: [] }),
	scene("18 无救援仍印闪", [
		seat("gz_han_hejin", "gz_han_dongcheng", "han", 1, 4, { hand: [] }),
		seat("gz_xuzhu", "gz_zhanghe", "wei", 4, 4, { hand: ["sha:club:6"] }),
		seat("gz_han_fuwan", "gz_han_wangrong", "han", 4, 4),
		seat("gz_lvmeng", "gz_sunshangxiang", "wu", 4, 4),
	], { type: "useCard", player: 2, target: 1, card: "sha" }, 1, { hp: 1, skills: { removeCharacter: 1 } }),
	scene("18 借姜维印闪前先用酒", [
		seat("gz_huangyueying", "gz_zhangfei", "shu", 1, 4, { hand: ["jiu:spade:9"] }),
		seat("gz_xuzhu", "gz_zhanghe", "wei", 4, 4, { hand: ["sha:club:6"] }),
		seat("gz_jiangwei", "gz_weiyan", "shu", 4, 4),
		seat("gz_lvmeng", "gz_sunshangxiang", "wu", 4, 4),
	], { type: "useCard", player: 2, target: 1, card: "sha" }, 1, { hp: 1, main: "gz_huangyueying", vice: "gz_zhangfei", handNames: [] }),
	scene("18 借姜维印闪前先用闪", [
		seat("gz_huangyueying", "gz_zhangfei", "shu", 1, 4, { hand: ["shan:heart:11"] }),
		seat("gz_xuzhu", "gz_zhanghe", "wei", 4, 4, { hand: ["sha:club:6"] }),
		seat("gz_jiangwei", "gz_weiyan", "shu", 4, 4),
		seat("gz_lvmeng", "gz_sunshangxiang", "wu", 4, 4),
	], { type: "useCard", player: 2, target: 1, card: "sha" }, 1, { hp: 1, main: "gz_huangyueying", vice: "gz_zhangfei", handNames: [] }),
	scene("18 致死无救仍借姜维印闪", [
		seat("gz_huangyueying", "gz_zhangfei", "shu", 1, 4, { hand: [] }),
		seat("gz_xuzhu", "gz_zhanghe", "wei", 4, 4, { hand: ["sha:club:6"] }),
		seat("gz_jiangwei", "gz_weiyan", "shu", 4, 4),
		seat("gz_lvmeng", "gz_sunshangxiang", "wu", 4, 4),
	], { type: "useCard", player: 2, target: 1, card: "sha" }, 1, { hp: 1, skills: { removeCharacter: 1 } }),
	scene("19 骁果保留唯一桃", [
		seat("gz_zhangfei", "gz_huangyueying", "shu", 4, 4),
		seat("gz_yuejin", "gz_xuzhu", "wei", 1, 4, { hand: ["tao:heart:4"] }),
		seat("gz_zhangliao", "gz_xiahouyuan", "wei", 4, 4),
		seat("gz_lvmeng", "gz_sunshangxiang", "wu", 4, 4),
	], prepare, 2, { handNames: ["tao"] }),
	scene("19 骁果能击杀时放宽", [
		seat("gz_zhangfei", "gz_huangyueying", "shu", 1, 4),
		seat("gz_yuejin", "gz_xuzhu", "wei", 4, 4, { hand: ["tao:heart:4"] }),
		seat("gz_zhangliao", "gz_xiahouyuan", "wei", 4, 4),
		seat("gz_lvmeng", "gz_sunshangxiang", "wu", 4, 4),
	], prepare, 1, { inGame: false }),
	scene("20 倾城等量保桃", [
		seat("gz_zoushi", "gz_yanwen", "qun", 3, 3, { hand: ["tao:heart:4"] }),
		seat("gz_xuzhu", "gz_zhanghe", "wei", 4, 4, { hand: ["shan:diamond:3"] }),
		seat("gz_lvmeng", "gz_sunshangxiang", "wu", 4, 4),
		seat("gz_zhangfei", "gz_huangyueying", "shu", 4, 4),
	], phaseUse, 1, { handNames: ["tao"] }),
	scene("21 狂斧保留一血队友甲", [
		seat("gz_panfeng", "gz_lvbu", "qun", 4, 4),
		seat("gz_mateng", "gz_yanwen", "qun", 1, 4, { equip: ["bagua:club:2"] }),
		seat("gz_xuzhu", "gz_zhanghe", "wei", 4, 4),
		seat("gz_zhangfei", "gz_huangyueying", "shu", 4, 4),
	], phaseUse, 2, { equip: ["bagua:club"] }, { seed: 835 }),
	scene("21 狂斧改拆敌装再杀", [
		seat("gz_panfeng", "gz_lvbu", "qun", 4, 4),
		seat("gz_mateng", "gz_yanwen", "qun", 1, 4, { equip: ["bagua:club:2"] }),
		seat("gz_xuzhu", "gz_zhanghe", "wei", 4, 4, { equip: ["qinglong:spade:5"] }),
		seat("gz_zhangfei", "gz_huangyueying", "shu", 4, 4),
	], phaseUse, 3, { equip: [], hp: 3 }),
	scene("22 直谏低血保甲", [
		seat("gz_zhangzhang", "gz_lvmeng", "wu", 1, 3, { equip: ["bagua:club:2"] }),
		seat("gz_xuzhu", "gz_zhanghe", "wei", 4, 4),
		seat("gz_ganning", "gz_luxun", "wu", 4, 4),
		seat("gz_zhangfei", "gz_huangyueying", "shu", 4, 4),
	], phaseUse, 1, { equip: ["bagua:club"] }),
	scene("22 直谏从手牌直接转让", [
		seat("gz_zhangzhang", "gz_lvmeng", "wu", 3, 3, { hand: ["bagua:club:2"] }),
		seat("gz_xuzhu", "gz_zhanghe", "wei", 4, 4),
		seat("gz_ganning", "gz_luxun", "wu", 4, 4),
		seat("gz_zhangfei", "gz_huangyueying", "shu", 4, 4),
	], phaseUse, 3, { equip: ["bagua:club"], handNames: [] }),
	scene("23 国色先解下家队友的乐", [
		seat("gz_daqiao", "gz_lvmeng", "wu", 3, 3, { hand: ["shan:diamond:3"] }),
		seat("gz_ganning", "gz_luxun", "wu", 4, 4, { judge: ["lebu:heart:6"] }),
		seat("gz_zhangfei", "gz_huangyueying", "shu", 4, 4),
		seat("gz_xuzhu", "gz_zhanghe", "wei", 4, 4),
	], phaseUse, 2, { judge: [] }),
	scene("23 国色先解手牌多的队友的乐", [
		seat("gz_daqiao", "gz_lvmeng", "wu", 3, 3, { hand: ["shan:diamond:3"] }),
		seat("gz_xuzhu", "gz_zhanghe", "wei", 4, 4),
		seat("gz_ganning", "gz_luxun", "wu", 4, 4, { judge: ["lebu:heart:6"], hand: ["sha:heart:10", "sha:heart:10", "sha:heart:10", "sha:heart:10"] }),
		seat("gz_zhangfei", "gz_huangyueying", "shu", 4, 4),
	], phaseUse, 3, { judge: [] }, { seed: 835 }),
	scene("24 承诏不浪费低点桃", [
		seat("gz_han_dongcheng", "gz_han_hejin", "han", 4, 4, { hand: ["tao:heart:4"] }),
		seat("gz_xuzhu", "gz_zhanghe", "wei", 4, 4, { hand: ["sha:spade:13"] }),
		seat("gz_han_fuwan", "gz_han_wangrong", "han", 4, 4),
		seat("gz_lvmeng", "gz_sunshangxiang", "wu", 4, 4),
	], { type: "sequence", player: 1, plays: [{ type: "draw", player: 1, amount: 2 }, { type: "phaseEnd", player: 1 }] }, 1, { handNames: ["sha", "sha", "tao"] }, { deck: ["sha:heart:2", "sha:heart:2", "shan:diamond:3"] }),
	scene("24 承诏高点拼赢出杀", [
		seat("gz_han_dongcheng", "gz_han_wangrong", "han", 4, 4),
		seat("gz_xuzhu", "gz_zhanghe", "wei", 4, 4, { hand: ["shan:diamond:3"] }),
		seat("gz_han_liuxie", "gz_han_hejin", "han", 3, 3),
		seat("gz_lvmeng", "gz_sunshangxiang", "wu", 4, 4),
	], { type: "sequence", player: 1, plays: [{ type: "draw", player: 1, amount: 2 }, { type: "phaseEnd", player: 1 }] }, 2, { hp: 3 }, { deck: ["sha:spade:13", "sha:club:6", "shan:diamond:3", "tao:heart:4"] }),
	scene("25 驱虎保留安全节命补牌", [
		seat("gz_xunyu", "gz_xuzhu", "wei", 3, 3, { hand: ["shan:diamond:13"] }),
		seat("gz_zhangfei", "gz_huangyueying", "shu", 4, 4, { hand: ["shan:diamond:3"] }),
		seat("gz_lvmeng", "gz_sunshangxiang", "wu", 4, 4),
		seat("gz_lvbu", "gz_mateng", "qun", 5, 5),
	], phaseUse, 1, { hp: 2, handNames: ["tao", "shan"] }),
	scene("26 白马保留一血友方桃", [
		seat("gz_zhangfei", "gz_huangyueying", "shu", 1, 4, { hand: ["sha:club:6", "tao:heart:4"] }),
		seat("gz_huangzhong", "gz_shibing_baima", "shu", 4, 4, { hand: ["shan:diamond:3"] }),
		seat("gz_xuzhu", "gz_zhanghe", "wei", 4, 4),
		seat("gz_lvmeng", "gz_sunshangxiang", "wu", 4, 4),
	], slash, 1, { handNames: ["tao"] }, { seed: 835 }),
	scene("26 白马仍拿敌牌", [
		seat("gz_xuzhu", "gz_zhanghe", "wei", 1, 4, { hand: ["sha:club:6", "tao:heart:4"] }),
		seat("gz_huangzhong", "gz_shibing_baima", "shu", 4, 4, { hand: ["shan:diamond:3"] }),
		seat("gz_zhangfei", "gz_huangyueying", "shu", 4, 4),
		seat("gz_lvmeng", "gz_sunshangxiang", "wu", 4, 4),
	], slash, 2, { handNames: ["tao"] }),
	scene("27 不屈首创后回一血", [
		seat("gz_xuzhu", "gz_zhanghe", "wei", 4, 4),
		seat("gz_zhoutai", "gz_lvmeng", "wu", 1, 4),
		seat("gz_ganning", "gz_luxun", "wu", 4, 4),
		seat("gz_zhangfei", "gz_huangyueying", "shu", 4, 4),
	], damage, 2, { hp: 1, expansions: ["sha:club"] }),
	scene("27 不屈重复花色不能再回", [
		seat("gz_xuzhu", "gz_zhanghe", "wei", 4, 4),
		seat("gz_zhoutai", "gz_lvmeng", "wu", 1, 4),
		seat("gz_ganning", "gz_luxun", "wu", 4, 4),
		seat("gz_zhangfei", "gz_huangyueying", "shu", 4, 4),
	], { type: "sequence", player: 1, plays: [{ type: "damage", player: 1, target: 2 }, { type: "damage", player: 1, target: 2 }] }, 2, { inGame: false, skills: { gz_buqu: 2 } }, { deck: ["sha:club:6", "sha:club:6", "sha:club:6", "sha:club:6", "sha:club:6", "sha:club:6", "sha:club:6", "sha:club:6"] }),
	scene("28 突阵红杀被闪伤第三人", [
		seat("gz_zhaoyun", "gz_huangyueying", "shu", 4, 4, { hand: ["sha:heart:10"] }),
		seat("gz_xuzhu", "gz_zhanghe", "wei", 4, 4, { hand: ["shan:diamond:3"] }),
		seat("gz_lvmeng", "gz_sunshangxiang", "wu", 4, 4),
		seat("gz_zhangfei", "gz_pangtong", "shu", 4, 4),
	], slash, 3, { hp: 3, skills: { gz_tuzhen: 1 } }),
	scene("28 突阵红锦囊被本人无懈", [
		seat("gz_zhaoyun", "gz_huangyueying", "shu", 4, 4, { hand: ["guohe:heart"] }),
		seat("gz_xuzhu", "gz_zhanghe", "wei", 4, 4, { equip: ["bagua:club:2"], hand: ["wuxie:spade:11", "tao:heart:4"] }),
		seat("gz_lvmeng", "gz_sunshangxiang", "wu", 4, 4),
		seat("gz_zhangfei", "gz_pangtong", "shu", 4, 4),
	], { type: "useCard", player: 1, card: "guohe", target: 2 }, 3, { hp: 3, skills: { gz_tuzhen: 1 } }),
	// 大点非杀让天义先于普通杀；对手只有一张杀，给酣战提供确定的回收对象。
	scene("29 酣战拼点取杀继续出牌", [
		seat("gz_re_taishici", "gz_lvmeng", "wu", 4, 4, { hand: ["shan:diamond:13", "sha:heart:10", "sha:club:6"] }),
		seat("gz_xuzhu", "gz_zhanghe", "wei", 4, 4, { hand: ["sha:spade:3"] }),
		seat("gz_ganning", "gz_luxun", "wu", 4, 4),
		seat("gz_zhangfei", "gz_huangyueying", "shu", 4, 4),
	], phaseUse, 1, { skills: { gz_hanzhan: 1 }, handNames: ["sha"] }),
	scene("30 博通三类救友并交牌", [
		seat("gz_xuzhu", "gz_zhanghe", "wei", 4, 4),
		seat("gz_han_fuwan", "gz_han_wangrong", "han", 1, 4),
		seat("gz_han_caiyong", "gz_han_dongcheng", "han", 3, 3, { hand: ["sha:heart:10", "guohe:spade:3", "qinglong:spade:5"] }),
		seat("gz_lvmeng", "gz_sunshangxiang", "wu", 4, 4),
	], damage, 2, { hp: 1, handNames: ["sha", "guohe", "qinglong"] }, { commanders: false }),
	scene("30 博通四色救友并交牌", [
		seat("gz_xuzhu", "gz_zhanghe", "wei", 4, 4),
		seat("gz_han_fuwan", "gz_han_wangrong", "han", 1, 4),
		seat("gz_han_caiyong", "gz_han_dongcheng", "han", 3, 3, { hand: ["shan:diamond:3", "sha:club:6", "sha:heart:10", "qinglong:spade:5"] }),
		seat("gz_lvmeng", "gz_sunshangxiang", "wu", 4, 4),
	], damage, 2, { hp: 1, handNames: ["shan", "sha", "sha", "qinglong"] }, { commanders: false }),
	scene("30 博通濒死自救", [
		seat("gz_lvmeng", "gz_sunshangxiang", "wu", 4, 4),
		seat("gz_han_caiyong", "gz_han_dongcheng", "han", 1, 3, { hand: ["sha:club:6", "guohe:spade:3", "qinglong:spade:5"] }),
		seat("gz_han_fuwan", "gz_han_wangrong", "han", 4, 4),
		seat("gz_xuzhu", "gz_zhanghe", "wei", 4, 4),
	], damage, 2, { hp: 1, handNames: [] }, { commanders: false }),
	scene("30 博通使用木牛流马凑三类并交牌", [
		seat("gz_menghuo", "gz_zhangfei", "shu", 4, 4),
		seat("gz_han_dongcheng", "gz_han_wangrong", "han", 1, 4),
		seat("gz_han_fuwan", "gz_han_caiyong", "han", 3, 3, { hand: ["sha:club:4", "shan:heart:11", "guohe:club:12"], equip: ["muniu:diamond:5"] }),
		seat("gz_lvmeng", "gz_sunshangxiang", "wu", 4, 4),
	], damage, 2, { hp: 1, hand: ["sha:club", "guohe:club", "muniu:diamond"] }, {
		commanders: false,
		expectSeats: { 3: { equip: [], hand: ["shan:heart"], skills: { gz_han_botong_give: 1 } } },
	}),
	scene("30 博通使用两件装备凑四色并交牌", [
		seat("gz_menghuo", "gz_zhangfei", "shu", 4, 4),
		seat("gz_han_dongcheng", "gz_han_wangrong", "han", 1, 4),
		seat("gz_han_fuwan", "gz_han_caiyong", "han", 3, 3, { hand: ["sha:club:4", "shan:heart:11"], equip: ["muniu:diamond:5", "qinglong:spade:5"] }),
		seat("gz_lvmeng", "gz_sunshangxiang", "wu", 4, 4),
	], damage, 2, { hp: 1, hand: ["sha:club", "shan:heart", "muniu:diamond", "qinglong:spade"] }, {
		commanders: false,
		expectSeats: { 3: { equip: [], skills: { gz_han_botong_give: 1 } } },
	}),
	scene("30 博通花色和类别不足时退出", [
		seat("gz_menghuo", "gz_zhangfei", "shu", 4, 4),
		seat("gz_han_dongcheng", "gz_han_wangrong", "han", 1, 4),
		seat("gz_han_fuwan", "gz_han_caiyong", "han", 3, 3, { hand: ["sha:heart:4", "shan:heart:11"], equip: ["muniu:heart:5", "qinglong:heart:5"] }),
		seat("gz_lvmeng", "gz_sunshangxiang", "wu", 4, 4),
	], damage, 2, { inGame: false }, {
		commanders: false,
		expectSeats: { 3: { equip: ["muniu:heart", "qinglong:heart"], hand: ["sha:heart", "shan:heart"], skills: { gz_han_botong_give: 0 } } },
	}),
	scene("30 博通在鏖战出牌阶段消耗木牛流马", [
		seat("gz_han_fuwan", "gz_han_caiyong", "han", 1, 3, {
			skills: ["aozhan"],
			hand: ["tao:heart:4", "wuxie:club:4", "wuxie:club:6", "wuxie:club:8", "wuxie:club:10"],
			equip: ["muniu:diamond:5"],
		}),
		seat("gz_han_dongcheng", "gz_han_wangrong", "han", 4, 4),
		seat("gz_menghuo", "gz_zhangfei", "shu", 4, 4),
	], phaseUse, 1, { hp: 2, handNames: ["wuxie", "wuxie", "wuxie"], equip: [], skills: { gz_han_botong_give: 1 } }, {
		commanders: false,
		expectSeats: { 2: { hand: ["tao:heart", "wuxie:club", "muniu:diamond"] } },
	}),
	scene("30 博通持牌者在鏖战仍能将单张桃当闪", [
		seat("gz_menghuo", "gz_zhangfei", "shu", 4, 4, { hand: ["sha:heart:10"] }),
		seat("gz_han_fuwan", "gz_han_caiyong", "han", 3, 3, { skills: ["aozhan"], hand: ["tao:heart:4"] }),
		seat("gz_lvmeng", "gz_sunshangxiang", "wu", 4, 4),
	], slash, 2, { hp: 3, hand: [], skills: { gz_han_botong_give: 0 } }, { commanders: false }),
	scene("鏖战 单张桃在出牌阶段当杀", [
		seat("gz_caocao", "gz_dianwei", "wei", 2, 4, { skills: ["aozhan"], hand: ["tao:heart:4"] }),
		seat("gz_guanyu", "gz_zhangfei", "shu", 4, 4),
		seat("gz_xuzhu", "gz_zhanghe", "wei", 4, 4),
	], phaseUse, 1, { hp: 2, hand: [], useTargets: [["sha", 2]] }, { commanders: false, expectSeats: { 2: { hp: 3 } } }),
	scene("31 伪溃失血后不再弃救援桃", [
		seat("gz_caoren", "gz_dianwei", "wei", 1, 4),
		seat("gz_zhanghe", "gz_xunyu", "wei", 4, 4, { hand: ["tao:heart:4"] }),
		seat("gz_zhangfei", "gz_huangyueying", "shu", 4, 4),
		seat("gz_lvmeng", "gz_sunshangxiang", "wu", 4, 4),
	], phaseUse, 1, { hp: 1, skills: { gz_weikui: 1, discard: 0 } }, weikui),
	scene("32 周仓交红杀后受赠者再出杀", [
		seat("gz_zhangfei", "gz_shibing_zhoucang", "shu", 4, 4, { hand: ["sha:heart:10"] }),
		seat("gz_xuzhu", "gz_zhanghe", "wei", 4, 4),
		seat("gz_guanyu", "gz_weiyan", "shu", 5, 5),
		seat("gz_lvmeng", "gz_sunshangxiang", "wu", 4, 4),
	], slash, 2, { hp: 2, skills: { gz_piganlidan: 1 } }),
	// 受赠者先尝试无目标的陷嗣选牌，再由备份技能指定刘封。
	scene("32 披肝沥胆受赠后用陷嗣出杀", [
		seat("gz_zhangfei", "gz_shibing_zhoucang", "shu", 4, 4, { hand: ["sha:heart:10"] }),
		seat("gz_bq_liufeng", "gz_liubei", "ye", 4, 4, { hand: ["sha:club:6", "shan:spade:2"] }),
		seat("gz_wangping", "gz_weiyan", "shu", 4, 4),
		seat("gz_lvmeng", "gz_sunshangxiang", "wu", 4, 4),
	], { type: "sequence", player: 1, plays: [
		{ type: "addToExpansion", player: 2, card: "sha", slots: ["gz_bq_xiansi"] },
		{ type: "addToExpansion", player: 2, card: "shan", slots: ["gz_bq_xiansi"] },
		slash,
	] }, 2, { hp: 2, expansions: [] }),
	scene("32 周仓取得实际使用的闪", [
		seat("gz_huangyueying", "gz_shibing_zhoucang", "shu", 3, 3, { hand: ["sha:heart:10"] }),
		seat("gz_lvmeng", "gz_sunshangxiang", "wu", 4, 4, { hand: ["shan:heart:11"] }),
		seat("gz_zhangfei", "gz_huangzhong", "shu", 4, 4),
		seat("gz_xuzhu", "gz_zhanghe", "wei", 4, 4),
	], slash, 3, { handNames: ["shan"] }, { seed: 835 }),
	scene("AI-09 SR-019 伪溃看完敌方手牌再选桃", [
		seat("gz_caoren", "gz_dianwei", "wei", 4, 4),
		seat("gz_zhangfei", "gz_huangyueying", "shu", 2, 4, { hand: ["shandian:spade:1", "tao:heart:4"] }),
		seat("gz_lvmeng", "gz_sunshangxiang", "wu", 4, 4),
		seat("gz_lvbu", "gz_mateng", "qun", 5, 5),
	], phaseUse, 2, { handNames: ["shandian"], skills: { gz_weikui: 1 } }),
];
