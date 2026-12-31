const wei = { main: "gz_xuzhu", vice: "gz_dianwei", identity: "wei", shown: 1, hp: 4, maxHp: 4 };
const shu = { ...wei, main: "gz_guanyu", vice: "gz_zhangfei", identity: "shu" };
const wu = { ...wei, main: "gz_ganning", vice: "gz_lvmeng", identity: "wu" };
const qun = { ...wei, main: "gz_lvbu", vice: "gz_jiling", identity: "qun" };
const han = { ...wei, main: "gz_han_luzhi", vice: "gz_han_fuhuanghou", identity: "han" };
const deck = ["sha:club", "tao:heart", "sha:heart", "sha:diamond", "tao:diamond", "shan:club", "sha:heart", "jiu:spade", "sha:spade", "shan:diamond", "sha:diamond", "tao:heart", "jiu:club"];

const watch = { ...qun, main: "gz_mateng", vice: "gz_pangde" };
const officer = { ...wei, main: "gz_zhanghe", vice: "gz_caoren" };
const ally = { ...wu, main: "gz_sunquan", vice: "gz_zhouyu" };
const weiWatch = { ...wei, main: "gz_caocao", vice: "gz_simayi" };
const hanWatch = { ...han, main: "gz_han_tangji", vice: "gz_han_liubian" };
const mao = { ...wei, main: "gz_maojie", vice: "gz_dianwei", hp: 3, maxHp: 3 };
const lu = { ...wu, main: "gz_lukang", hp: 3, maxHp: 3 };
const fa = { ...shu, main: "gz_fazheng", vice: "gz_huangyueying", hp: 3, maxHp: 3 };
const cao = { ...han, main: "gz_han_caojie", vice: "gz_han_tangji", hp: 3, maxHp: 3 };
const ling = { ...han, main: "gz_han_liuhong" };
const yujin = { ...wei, main: "gz_yujin", vice: "gz_caoren" };
const use = { type: "phaseUse", player: 2 };
const prep = { type: "phaseZhunbei", player: 2 };
const attack = { type: "useCard", player: 3, card: "sha", target: 2 };
const seq = (...plays) => ({ type: "sequence", player: 3, plays });
const pass = [{ player: 1, type: "chooseToUse", skill: "_wuxie", result: false }];
const hand = (actor, ...hand) => ({ ...actor, hand });
const stocked = hand(weiWatch, "shan:club", "shan:heart", "shan:diamond", "shan:spade");
// 隔离征辟的实际收支，避免同一出牌阶段再被奉迎换掉整手牌。
const usedMao = { ...mao, marks: { gz_fengying: 1 } };
const guard = { ...officer, hp: 1 };
const injured = { ...wu, hp: 1, hand: ["tao:heart"] };
const general = { ...wu, main: "gz_wuguotai" };
const rations = Array(8).fill("shan:club");
const steal = { type: "useCard", player: 4, card: "shunshou", target: 3 };
const thief = hand(wei, "shunshou:diamond");
const armor = { ...han, vice: "gz_han_hejin", equip: ["zhuge:club"] };
const arrows = hand(officer, "sha:heart");
const end = seq(attack, { type: "phaseEnd" });

// 1 号位只旁观、放弃无懈或指定军令，执行军令及回交由引擎自行选择。
function scene(name, actor, rest, action, expectPlayer, expect, observer = watch, seed = 33, extra = {}) {
	return { name: "权包AI " + name, players: [observer, actor, ...rest], action, expectPlayer, expect,
		bots: true, seed, deck: deck.concat(deck), decisions: [], ...extra };
}

export const scenarios = [
	scene("决堰 一血无救", hand({ ...lu, hp: 1 }, "sha:spade"), [wei, shu, ally], prep, 2, { hp: 1, handNames: ["sha"], inGame: true }),
	scene("决堰 避开吕布的无双并选队友", { ...lu, judge: ["lebu:club"], hand: ["shan:club"] }, [qun, shu, ally], prep, 2,
		{ judge: [], hp: 3, hand: [], skills: { gz_hj_jueyan: 1 } }, watch, 33, { expectSeats: { 3: { useTargets: [] }, 5: { useTargets: [["sha", 2]] } } }),
	scene("决堰 只有吕布且仅一闪时放弃", { ...lu, judge: ["lebu:club"], hand: ["shan:club"] }, [], prep, 2,
		{ judge: ["lebu:club"], hp: 3, handNames: ["shan"], skills: { gz_hj_jueyan: 0 } }, qun),
	scene("决堰 两闪可应对吕布的无双", { ...lu, judge: ["lebu:club"], hand: ["shan:club", "shan:heart"] }, [], prep, 2,
		{ judge: [], hp: 3, hand: [], skills: { gz_hj_jueyan: 1 } }, qun),
	scene("决堰 先拆乐", { ...lu, judge: ["lebu:club"], hand: ["shan:club"] }, [wei, shu, ally], prep, 2, { judge: [], hp: 3, hand: [] }),
	scene("决堰 只剩桃不发动", hand({ ...lu, hp: 1 }, "tao:heart"), [wei, shu, ally], prep, 2, { hp: 1, handNames: ["tao"] }),
	scene("补益 拒绝致命军令", general, [injured, guard, shu], { type: "damage", player: 4, target: 3 }, 4, { hp: 1, inGame: true, skills: { gzbuyi: 1 } }, watch, 99),
	// 种子 22 给出军令四、六，吴国太指定六，空手无装备的伤害来源自行决策。
	scene("补益 执行无损军令", watch, [injured, guard, shu], { type: "damage", player: 4, target: 3 }, 3, { hp: 1, inGame: true, skills: { carryOutJunling: 1 } }, general, 22, { decisions: [
		{ player: 1, type: "chooseBool", skill: "gzbuyi", result: true },
		{ player: 1, type: "chooseButton", skill: "gzbuyi", result: [1] },
	] }),
	// 此种子提供三、四。袁术主动发令，对手可以无损拒绝。
	scene("庸肆 拒令原样收回", { ...qun, main: "gz_yuanshu" }, [guard, wu, shu], seq({ type: "draw", amount: 2 }, { ...use, turn: 2 }), 3,
		{ hp: 1, handNames: ["shan", "shan"], inGame: true, skills: { gz_hj_yongsi: 1, carryOutJunling: 0 } }, { ...qun, main: "gz_huatuo", vice: "gz_jiaxu" }, 6, { deck: rations.concat(deck) }),
	scene("定军 队友出杀收掉残敌", fa, [shu, guard, wu], { type: "phaseDraw", player: 2 }, 4,
		{ inGame: false }, watch, 33, { deck: rations.concat(deck), inpile: true }),
	scene("奉迎 队友空手", hand(mao, "shan:club", "shan:diamond"), [officer, shu, qun], use, 2, { awakened: ["gz_fengying"] }, stocked, 33, { decisions: pass }),
	scene("奉迎 队友满手", hand(mao, "shan:club", "shan:diamond"), [{ ...officer, hand: rations.slice(0, 4) }, shu, qun], use, 2, { awakened: [] }, stocked, 33),
	scene("征辟 空手跳过", hand(usedMao, "shan:club"), [shu, wu, qun], use, 2, { handNames: ["shan"], skills: { gz_hj_zhengbi: 0 } }, stocked),
	scene("征辟 两张基本", hand(usedMao, "shan:club"), [hand(shu, "shan:heart"), wu, qun], use, 2, { handNames: ["shan", "shan"] }, stocked),
	scene("征辟 普通模式回交桃和闪", hand(usedMao, "shan:club"), [hand(shu, "tao:heart"), wu, qun], use, 2,
		{ hand: ["tao:heart", "shan:club"], skills: { gz_hj_zhengbi: 1 } }, stocked, 33, { expectSeats: { 3: { hand: [] } } }),
	scene("征辟 鏖战回交桃和闪", hand(usedMao, "shan:club"), [hand({ ...shu, skills: ["aozhan"] }, "tao:heart"), wu, qun], use, 2,
		{ hand: ["tao:heart", "shan:club"], skills: { gz_hj_zhengbi: 1 } }, stocked, 33, { expectSeats: { 3: { hand: [] } } }),
	scene("征辟 一张非基本", hand(usedMao, "shan:club"), [hand(shu, "wuxie:heart"), wu, qun], use, 3, { handNames: ["shan"] }, stocked),
	scene("征辟 空手有装备", hand(usedMao, "shan:club"), [{ ...shu, equip: ["zhuge:club"] }, wu, qun], use, 3, { handNames: ["shan"], equip: [] }, stocked),
	scene("征辟 两种都合法保留桃", hand(usedMao, "shan:club"), [hand(shu, "tao:heart", "wuxie:club"), wu, qun], use, 3,
		{ handNames: ["shan", "tao"], skills: { gz_hj_zhengbi: 1 } }, stocked),
	scene("征辟 鏖战只回交一张非基本", hand(usedMao, "shan:club"), [hand({ ...shu, skills: ["aozhan"] }, "tao:heart", "wuxie:club"), wu, qun], use, 3,
		{ hand: ["tao:heart", "shan:club"], skills: { gz_hj_zhengbi: 1 } }, stocked, 33, { expectSeats: { 2: { hand: ["wuxie:club"] } } }),
	scene("征辟 只剩非基本不原样送回", hand(usedMao, "wuxie:club"), [hand(shu, "shan:heart"), wu, qun], use, 2, { handNames: ["wuxie"], skills: { gz_hj_zhengbi: 0 } }, stocked),
	scene("悬壶 弃一回血", hand({ ...cao, hp: 1 }, "shan:heart", "sha:heart", "sha:spade"), [arrows, wu, qun], end, 2, { hp: 2, handNames: ["sha"] }),
	scene("悬壶 摸一回血", hand({ ...cao, hp: 2 }, "shan:heart", "sha:heart"), [arrows, wu, qun], end, 2, { hp: 3, handNames: ["sha", "sha"] }),
	scene("守玺 保护队友", hand(cao, "sha:club"), [armor, thief, qun], steal, 3, { equip: ["zhuge:club"] }, watch, 1),
	scene("守玺 一血保桃", hand({ ...cao, hp: 1 }, "tao:club"), [armor, thief, qun], steal, 2, { handNames: ["tao"] }, watch, 1),
	scene("鬻爵 敌方出牌", hand(ling, ...Array(8).fill("sha:club")), [guard, wu, qun], { type: "phaseUse", player: 3 }, 2, { handNames: Array(7).fill("sha") }, hanWatch),
	scene("鬻爵 队友出牌", hand(ling, "sha:club"), [han, wu, qun], { type: "phaseUse", player: 3 }, 2, { handNames: ["sha"] }),
	scene("鬻爵 一血不执行伤害军令", hand(ling, ...Array(8).fill("sha:club")), [guard, wu, qun], { type: "phaseUse", player: 3 }, 3, { hp: 1, inGame: true, skills: { gz_han_yujue: 1 } }, hanWatch, 33),
	scene("恪守 普通杀留双桃", hand({ ...lu, hp: 2 }, "tao:heart", "tao:diamond"), [arrows, shu, ally], attack, 2, { hp: 1, handNames: ["tao", "tao"] }),
	scene("恪守 致命杀出闪", hand({ ...lu, hp: 1 }, "tao:heart", "tao:diamond"), [arrows, shu, ally], attack, 2, { hp: 1, hand: [] }),
	scene("恪守 廉价牌出闪", hand({ ...lu, hp: 2 }, "sha:club", "sha:heart"), [arrows, shu, ally], attack, 2, { hp: 2, hand: [] }),
	scene("节钺 一血保桃", hand({ ...yujin, hp: 1 }, "tao:heart"), [wu, qun, shu], prep, 2, { handNames: ["tao"] }, weiWatch),
	scene("节钺 低价牌给健康敌人", hand(yujin, "sha:club", "tao:heart"), [{ ...wu, hp: 1 }, qun, shu], prep, 5, { handNames: ["sha"], skills: { gz_jieyue: 1 } }, weiWatch),
	scene("节钺 留下桃送杀", hand(yujin, "sha:club", "tao:heart"), [{ ...wu, hp: 1 }, qun, shu], prep, 2, { handNames: ["tao"], skills: { gz_jieyue: 1 } }, weiWatch),
];
