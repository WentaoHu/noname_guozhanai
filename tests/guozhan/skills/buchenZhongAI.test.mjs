// 一号位也托管。序列仅设定来牌、阶段、座次和铁索，所有技能选择交给引擎。
const sha = "sha:club:6", tao = "tao:heart:4", shan = "shan:diamond:3", duel = "juedou:spade:1", armor = "bagua:club:2";
const deck = [sha, tao, shan, "sha:heart:10", "jiu:spade:9", "shan:heart:11", sha, shan, "sha:heart:10", tao, "shan:heart:11", sha];
const phase = { type: "phaseUse", player: 1 };
const prepare = player => ({ type: "phaseZhunbei", player, turn: player });
const play = (player, card, target) => ({ type: "useCard", player, card, target, turn: player });
const sequence = (...plays) => ({ type: "sequence", player: 1, plays });
const link = player => ({ type: "link", player });
const fire = target => ({ type: "damage", player: 2, nature: "fire", target });
const turn = player => ({ type: "turn", player, turn: player, phases: ["phaseUse"] });
const discard = { type: "discardFrom", player: 3, target: 2, card: "sha" };
const show = { type: "showCharacter", player: 1 };
function unit(identity, main, vice, hp = 4, hand = [], maxHp = 4) {
	return { identity, main: "gz_" + main, vice: "gz_" + vice, shown: 1, hp, maxHp, hand };
}
const wei = unit("wei", "zhanghe", "xuzhu");
const partner = unit("wei", "dianwei", "zhangliao");
const shu = unit("shu", "zhangfei", "huangyueying");
const ally = unit("shu", "huangzhong", "weiyan");
const wu = unit("wu", "lvmeng", "sunshangxiang");
const qun = unit("qun", "pangde", "mateng");
const yuan = unit("qun", "re_yuanshao", "jiling", 1);
const han = unit("han", "han_tangji", "han_fuwan", 1);
const armed = { ...wei, hand: [sha] };
const raid = unit("qun", "bc_gongsunzan", "mateng", 4, [sha]);
const zu = unit("qun", "bc_zulang", "mateng");
const yan = unit("wei", "yanrou", "xuzhu");
const liu = unit("han", "bc_liuji", "han_wangrong", 3, ["sha:spade:13"], 3);
const duan = { ...unit("han", "bc_duangui", "han_wangrong", 3, [], 3), hidden: ["main"] };
const huang = unit("shu", "bc_huanghao", "zhangfei", 3, [tao], 3);
const li = unit("shu", "bc_liyan", "huangyueying");
const zhuge = { ...unit("wei", "bc_zhugedan", "xuzhu"), hidden: ["main"] };
const cen = unit("wu", "bc_cenhun", "sunshangxiang", 3, [], 3);
const gan = unit("wu", "ganning", "luxun");
const quan = unit("shu", "xf_huangquan", "huangyueying", 3, [], 3);
const petitions = { deck: [tao, sha, shan, ...deck], characterPool: ["gz_guanyu", "gz_liubei", "gz_machao"] };
function scene(label, seed, players, action, expectPlayer, expect, options = {}) {
	return { name: "不臣中复核 " + label, seed, players, action, expectPlayer, expect, bots: "all", decisions: [], deck, ...options };
}

export const scenarios = [
	scene("逐塞 不追杀一血队友", 837, [raid, wei, yuan, wu], phase, 1, { useTargets: [["sha", 2]] }),
	scene("逐塞 唯一邻座是友方时不赌对手交桃", 837, [raid, { ...wei, hand: [tao] }, yuan, wu], phase, 2, { hp: 3, handNames: ["tao"] }),
	scene("逐塞 追击敌人并保住友方", 851, [raid, wei, wu, yuan], play(1, "sha", 2), 2, { inGame: false }),
	scene("逐塞 受伤者借杀敌人并保桃", 851, [raid, { ...wei, hand: [tao] }, { ...wu, hp: 1 }, yuan],
		play(1, "sha", 2), 2, { handNames: ["tao"], skills: { gz_bc_zhusai: 1 } }),
	scene("扰袭 放过队友", 800, [zu, { ...wei, hp: 1 }, yuan, wu], { type: "phaseJieshu", player: 3 }, 3, { hp: 1 }),
	scene("扰袭 击杀敌人", 801, [zu, { ...wei, hp: 1 }, yuan, wu], { type: "phaseJieshu", player: 2 }, 2, { inGame: false }),
	scene("诡法 有敌人可雷击时不选队友", 834, [unit("qun", "bc_zhangbaozhangliang", "mateng", 4, ["sha:heart:10"]),
		{ ...wei, hand: [shan] }, yuan, { ...wu, hand: ["shan:heart:11"] }], phase, 4, { hp: 3, skills: { gz_bc_guifa_after: 1 } }),
	scene("摄诏 无荐则选敌失血", 849, [unit("wei", "bc_sunziliufang", "xuzhu", 3, [sha, "shan:heart:11", shan, "sha:heart:10"], 3),
		{ ...shu, hp: 1 }, unit("wei", "caoren", "guojia", 1), wu], { type: "phaseDiscard", player: 1 }, 2, { inGame: false }),
	scene("地载 不致死代挡", 800, [{ ...yan, hp: 1 }, partner, shu, wu], { type: "damage", player: 4, target: 2 }, 1, { hp: 1 }),
	scene("地载 满血代挡", 801, [yan, { ...partner, hp: 1 }, shu, wu], { type: "damage", player: 4, target: 2 }, 1, { hp: 3 }),
	scene("逐流 先出伤害牌回血", 835, [unit("wei", "bc_caimaozhangyun", "xuzhu", 1, [armor, "qinglong:spade:5", "dilu:diamond:5", duel, sha]),
		shu, partner, wu], phase, 1, { hp: 2, skills: { gz_bc_zhuliu: 4 } }),
	scene("劫君 不救敌人", 835, [duan, { ...wei, hp: 1 }, unit("han", "han_hejin", "han_fuwan", 4, [duel]), { ...wu, hp: 1 }],
		turn(3), 2, { inGame: false, skills: { gz_bc_jiejun: 0 } }, { deck: [shan, "shan:heart:11", shan, ...deck] }),
	scene("诫言 不阻止队友击杀", 830, [liu, { ...han, hp: 4, hand: [sha, shan] }, { ...wu, hp: 1 }, wei],
		play(2, "sha", 3), 3, { inGame: false, skills: { gz_bc_jieyan: 0 } }),
	scene("居丧 救命拼点保留K", 802, [liu, { ...wei, hand: [sha, "shan:heart:11"] }, han, wu],
		play(2, "sha", 3), 3, { hp: 1, skills: { gz_bc_jieyan: 1, gz_bc_jusang: 0 } }),
	scene("寝情 一血队友仅一牌", 801, [{ ...huang, hp: 1, hand: [] }, armed, { ...ally, hp: 1, hand: [tao] }, wu], discard, 3, { handNames: ["tao"] }),
	scene("寝情 重铸后保留涅槃", 863, [{ ...huang, hp: 1, vice: "gz_pangtong", hand: [shan, sha] }, armed, ally, wu],
		discard, 1, { vice: "gz_pangtong", skills: { gz_bc_qinqing: 1 } }, { characterPool: ["gz_jiangwei"] }),
	scene("督运 末端不送敌桃", 800, [{ ...li, hand: [tao] }, { ...ally, hand: [tao] }, wei, wu], phase, 1, { handNames: ["tao"], skills: { gz_bc_duyun: 0 } }),
	scene("督运 逆向取敌牌", 800, [li, { ...wei, hand: [tao] }, qun, wu], phase, 1, { handNames: ["tao"], skills: { gz_bc_duyun: 1 } }),
	scene("横恣 拆开藤甲屏障才能打到后座低血敌人", 892,
		[{ ...li, hand: [armor, sha] }, { ...wei, equip: ["tengjia:club"], hp: 2, hand: [shan, shan, shan] }, { ...wu, hp: 2 }, { ...qun, equip: ["tengjia:spade"], hp: 2 }], phase,
		1, { skills: { gz_bc_hengzi: 1 }, useTargets: [["bagua", 1], ["sha", 3]] }),
	scene("横恣 等血也要绕藤甲抢击杀", 894,
		[{ ...li, hand: [armor, sha] }, { ...wei, equip: ["tengjia:club"], hp: 1 }, { ...wu, hp: 1 }, { ...qun, equip: ["tengjia:spade"], hp: 1 }], phase,
		1, { skills: { gz_bc_hengzi: 1 }, useTargets: [["bagua", 1], ["sha", 3]] }),
	scene("横恣 移人后仍隔着防御马就保留前座", 896,
		[{ ...li, hand: [armor, sha] }, { ...wei, hp: 3 }, { ...wu, hp: 1, equip: ["dilu:club"] }, { ...qun, hp: 1 }], phase,
		1, { skills: { gz_bc_hengzi: 0 } }),
	scene("横恣 前座藤甲挡不住火杀就直接打", 897,
		[{ ...li, hand: [armor, "sha:heart:4:fire"] }, { ...wei, equip: ["tengjia:club"], hp: 2 }, { ...wu, hp: 2 }, { ...qun, hp: 1 }], phase,
		1, { skills: { gz_bc_hengzi: 0 }, useTargets: [["bagua", 1], ["sha", 2]] }),
	scene("横恣 等血能直接用杀不移人", 895,
		[{ ...li, hand: [armor, sha] }, { ...wei, hp: 3 }, { ...wu, hp: 3 }, { ...qun, hp: 1 }], phase,
		1, { skills: { gz_bc_hengzi: 0 } }),
	scene("横恣 后座是队友时不为此移人", 893,
		[{ ...li, hand: [armor, sha] }, { ...wei, equip: ["tengjia:club"], hp: 2 }, { ...ally, hp: 1 }, wu], phase,
		1, { skills: { gz_bc_hengzi: 0 } }),
	scene("横恣 没有后续用途", 890, [{ ...li, hand: [armor] }, { ...wei, hp: 1 }, ally, wu], phase, 1, { equip: ["bagua:club"], skills: { gz_bc_hengzi: 0 } }),
	scene("维谷 弃杀后仍能闪", 880, [unit("shu", "bc_haopu", "huangyueying", 1, [shan, sha]), armed, ally, wu],
		play(2, "sha", 1), 1, { hp: 1, handNames: [] }, { deck: ["dilu:diamond:5", ...deck] }),
	scene("举义 全明仍保留队友", 800, [zhuge, shu, partner, wu], show, 1, { identity: "wei", handNames: [] }),
	scene("举义 仍有未定势力可以摸牌", 801, [zhuge, shu, { ...partner, identity: "unknown", hidden: ["main", "vice"], shown: 0 }, wu],
		show, 1, { identity: "wei", handNames: ["sha", "shan", "jiu"] }),
	scene("贿生 致命时仍可交桃保命", 880, [{ ...huang, hp: 1 }, armed, ally, wu], play(2, "sha", 1), 1,
		{ hp: 1, handNames: [], skills: { gz_bc_huisheng: 1 } }),
	scene("贿生 满血不送桃", 880, [huang, armed, ally, wu], play(2, "sha", 1), 1, { hp: 2, handNames: ["tao"] }),
	scene("贿生 交杀留桃", 881, [{ ...huang, hand: [sha, tao] }, armed, ally, wu], play(2, "sha", 1), 1, { hp: 3, handNames: ["tao"] }),
	scene("兴筑 低血保甲", 835, [{ ...cen, vice: "gz_lvmeng", hp: 1, equip: [armor] }, qun, gan, wei], phase, 1, { equip: ["bagua:club"] }),
	scene("兴筑 枭姬联动", 840, [{ ...cen, hp: 1, hand: [armor] }, wei, gan, qun], phase, 1, { equip: [], hp: 2 }),
	// 只固定转化和终点，方向、是否取消仍由技能持有者决定。
	scene("许名 走上家避开两敌", 800, [unit("shu", "bc_xujing", "huangyueying", 3, ["wuxie:spade:11"], 3), wei, qun, wu],
		{ type: "yuanjiao", player: 1, target: 4, card: "wuxie" }, 2, { handNames: [], skills: { gz_bc_xuming_path: 1 } }),
	scene("归信 放行队友远交", 832, [yan, { ...partner, hand: [sha] }, shu, wu],
		{ type: "yuanjiao", player: 2, target: 4, card: "sha" }, 2, { handNames: ["sha", "shan", "tao"] }),
	scene("归信 取消敌人远交", 832, [yan, { ...shu, hand: [sha] }, partner, wu],
		{ type: "yuanjiao", player: 2, target: 4, card: "sha" }, 2, { skills: { gz_bc_guixin: 1 } }),
	scene("劫君 首张锦囊不取消下次暗置", 800, [duan, { ...wei, hand: [duel] }, han, wu],
		sequence(turn(2), prepare(3)), 1, { hidden: ["main"], skills: { gz_bc_jiejun: 1, hideCharacter: 1 } }),
	scene("劫君 再次成为锦囊目标则保持明置", 800, [duan, { ...wei, hand: [duel] }, { ...han, hand: [tao] }, { ...wu, hand: ["guohe:spade:3"] }],
		sequence(turn(2), play(4, "guohe", 3), prepare(3)), 1, { hidden: [], skills: { gz_bc_jiejun: 1, hideCharacter: 0 } }),
	scene("众矢 独自横置也加伤", 800, [cen, wei, gan, qun], sequence(link(1), fire(1)), 1, { hp: 1 }),
	scene("众矢 未横置不加伤", 800, [cen, wei, gan, qun], sequence(link(3), fire(1)), 1, { hp: 2 }),
	scene("众矢 未横置时不解除队友铁索", 800, [cen, wei, gan, qun], sequence(link(3), fire(1)), 3, { linked: true }),
	scene("众矢 队友先解链免于传导", 800, [cen, wei, gan, qun], sequence(link(1), link(3), fire(1)), 3, { hp: 4, linked: false }),
	scene("众矢 他人传来的火伤不加伤", 800, [cen, wei, gan, qun], sequence(link(1), link(3), fire(3)), 1, { hp: 2, skills: { gz_bc_zhongshi: 0 } }),
	scene("谏疏 交换其他槽位不带走疏", 809, [{ ...quan, hand: [sha] }, wei, ally, wu],
		sequence({ type: "addToExpansion", player: 1, card: "sha", slots: ["gz_bc_jianshu"] },
			{ type: "swapGenerals", player: 1, target: 3, slots: [1, 1] }), 1, { expansions: ["sha:club"] }),
	scene("谏疏 拒换高价值武将时疏随变更弃置", 800, [quan, wei, ally, wu], prepare(1), 1,
		{ expansions: [], hasSkills: { gz_bc_jianshu: false } }, petitions),
	scene("谏疏 留低价值牌并随将转移", 809, [quan, wei, { ...ally, hp: 1 }, wu], prepare(1), 3, { expansions: ["sha:club"] }, petitions),
	scene("谏疏 换将后忠勤实际救命", 809, [quan, { ...wei, hand: [duel] }, { ...ally, hp: 1 }, wu],
		sequence(prepare(1), play(2, "juedou", 3)), 3, { hp: 1, expansions: [], useTargets: [["wuxie"]] }, petitions),
	scene("谏疏 魏身份队友也能获得忠勤", 811, [unit("wei", "xf_huangquan", "xuzhu", 3, [], 3),
		{ ...shu, hand: [duel] }, { ...partner, hp: 1 }, wu], sequence(prepare(1), play(2, "juedou", 3)), 3,
		{ hp: 1, expansions: [], useTargets: [["wuxie"]] }, petitions),
	scene("谏疏 两次换将疏归同席", 809, [{ ...quan, hp: 1 }, wei, { ...ally, hp: 1 }, wu],
		sequence(prepare(1), prepare(3)), 1, { expansions: ["sha:club", "sha:club"] }, petitions),
];
