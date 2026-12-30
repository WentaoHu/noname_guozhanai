const unit = (main, identity, vice, hp = 4) => ({
	main: "gz_" + main, vice: "gz_" + vice, identity, shown: 1, hp, maxHp: hp,
});
const wei = unit("xuzhu", "wei", "dianwei");
const shu = unit("huangzhong", "shu", "zhaoyun");
const wu = unit("ganning", "wu", "lvmeng");
const qun = unit("lvbu", "qun", "jiling");
const bao = unit("bc_baoxin", "wei", "caoren");
const sun = unit("bc_sunlang", "shu", "zhangfei");
const zan = unit("bc_liuzan", "wu", "lvmeng");
const wen = unit("wenqin", "wei", "caoren");
const ling = unit("zhuling", "wei", "caoren");
const peng = unit("pengyang", "shu", "zhangfei", 3);
const ma = unit("bc_maridi", "han", "han_luzhi", 3);
const liu = unit("bc_liubiao", "qun", "zhangjiao", 3);
const ba = unit("xiahouba", "wei", "caoren");
const bi = unit("liuba", "shu", "zhangfei", 3);
const huang = unit("huangzu", "qun", "zhangjiao");

const sha = "sha:spade", dodge = "shan:diamond", peach = "tao:heart", bolt = "shandian:spade";
const bow = "zhuge:club", armor = "bagua:club", vine = "tengjia:club", horse = "chitu:heart";
const duel = "juedou:spade", draw = "wuzhong:heart", dismantle = "guohe:club";
const low = (p, hp = 1) => ({ ...p, hp });
const hand = (p, ...hand) => ({ ...p, hand });
const gear = (p, ...equip) => ({ ...p, equip });
const deck = [dodge, sha, dodge, sha, peach, "sha:heart", dodge, sha, dismantle, dodge, sha, dodge, sha, dodge, peach, dodge, sha, dodge, sha, dodge];
const use = { type: "phaseUse" }, end = { type: "phaseJieshu" }, prep = { type: "phaseZhunbei" };
const turn = { type: "turn", phases: ["phaseUse", "phaseJieshu"] };
const seq = (...plays) => ({ type: "sequence", plays });
const play = (player, card, target) => ({ type: "useCard", player, card, target });
const attack = play(2, "sha", 3);
const skill = (name, count = 1) => ({ skills: { ["gz_bc_" + name]: count } });
export const scenarios = [];
function scene(label, players, action, expectSeats, options = {}) {
	scenarios.push({
		name: "BCXAI " + label, seed: 800, bots: "all", commanders: false, inpile: true,
		players, action: { player: 2, ...action }, deck, decisions: [], expect: { inGame: true },
		expectPlayer: 2, expectSeats, ...options,
	});
}

for (const [label, ally, foe] of [["甲", shu, wei], ["乙", unit("weiyan", "shu", "machao"), unit("xuhuang", "wei", "zhanghe")]]) {
	scene("拒役不替敌人挡决斗" + label, [qun, low(sun), hand(ally, duel), low(foe)], play(3, "juedou", 4),
		{ 2: { hp: 1, ...skill("juyi_shu", 0) }, 4: { inGame: false } });
	scene("拒役救友反杀应绶摸牌" + label, [qun, low(hand(sun, sha)), hand(foe, duel), low(ally)], play(3, "juedou", 4),
		{ 2: { hp: 1, hand: [dodge], ...skill("juyi_shu") }, 3: { hp: 3 }, 4: { hp: 1 } });
	scene("急陷一血不杀队友" + label, [qun, low(ling), hand(foe, dodge), shu], use,
		{ 1: { hp: 3 }, 2: { hp: 1, ...skill("jixian") }, 3: { hp: 4, hand: [dodge] } });
	scene("犷骜不追加一血友方" + label, [qun, hand(wen, sha, dodge), low(foe), ally], use,
		{ 2: { useTargets: [["sha", 1]] }, 3: { hp: 1, inGame: true } });
	scene("矜才决斗不追加队友" + label, [qun, hand(peng, duel), foe, low(ally)], use,
		{ 2: { hp: 3 }, 3: { hp: 3 }, 4: { hp: 1, inGame: true } });
	scene("矜才无中保留队友桃闪并摸二" + label, [qun, hand(peng, draw), foe, hand(ally, dodge, peach)], use,
		{ 2: { hp: 3, ...skill("jincai") }, 4: { hand: [dodge, peach, dodge, sha] } });
	scene("袭射不弃三装备打藤甲" + label, [wu, low(gear(foe, vine)), gear(huang, bow, horse, armor), ally], prep,
		{ 2: { hp: 1 }, 3: { equip: [bow, horse, armor], useTargets: [] } });
	scene("袭射无甲首杀击杀" + label, [wu, low(foe), gear(huang, bow, horse, armor), ally], prep,
		{ 2: { inGame: false }, 3: { equip: [horse, armor] } }, { expectPlayer: 3, characterPool: ["gz_mateng", "gz_pangde"] });
}
scene("踵乂无救放弃", [qun, hand(wei, sha), hand(shu, dodge), low(hand(zan, bolt))], seq(attack, end),
	{ 4: { hp: 1, hand: [bolt], ...skill("zhongyi", 0) } });
scene("踵乂自救后仍有素材", [qun, hand(wei, sha), hand(shu, dodge), low(hand(zan, bolt, peach))], seq(attack, end),
	{ 1: { hp: 3 }, 4: { hp: 2, hand: [], ...skill("zhongyi") } });
scene("犷骜他人不追加文钦", [hand(wen, bolt), hand(wei, sha), shu, qun], attack,
	{ 1: { hp: 4 }, 2: { useTargets: [["sha", 3]] }, 3: { hp: 3 } });
scene("犷骜偶数摸牌免伤", [wei, hand(wen, sha), shu, qun], use,
	{ 1: { hp: 4 }, 2: { hand: [dodge], ...skill("guangao_draw") }, 3: { hp: 3 } });
scene("忿傲保桃自救", [qun, hand(wei, sha), low(hand(peng, peach), 2), wu], seq(attack, { type: "damage", target: 3 }),
	{ 3: { hp: 1, hand: [], ...skill("fenao", 0) } });
scene("忿傲转低值牌摸桃", [qun, hand(wei, sha), low(hand(peng, bolt), 2), wu], seq(attack, { ...use, player: 3, turn: 3 }),
	{ 3: { hp: 2, hand: [dodge], ...skill("fenao") } }, { deck: [peach, dodge, ...deck] });

// 指定彭羕追加目标，额外目标由托管决定是否弃光，原目标仍须结算。
scene("矜才反制只取消追加者", [hand(peng, duel), wei, hand(wu, bolt), qun], play(1, "juedou", 2),
	{ 1: { hp: 2, useTargets: [["juedou", 2]] }, 2: { hp: 3 }, 3: { hand: [], hp: 4 } },
	{ bots: true, decisions: [{ player: 1, skill: "gz_bc_jincai", type: "chooseTarget", result: [3] }] });

scene("血路拆敌甲", [qun, bao, gear(wei, bow), gear(shu, armor)], end, { 3: { equip: [bow] }, 4: { equip: [] } });
scene("血路换座拆敌甲", [qun, bao, gear(shu, armor), gear(wei, bow)], end, { 3: { equip: [] }, 4: { equip: [bow] } });
scene("血路先杀再拆", [qun, hand(bao, dismantle, sha), gear(shu, bow), wu], turn,
	{ 1: { hp: 3 }, 3: { equip: [] } });
scene("血路弃红闪补杀", [qun, hand(bao, dismantle, dodge, sha), gear(shu, bow), wu], turn,
	{ 1: { hp: 2 }, 2: { hand: [] } }, { deck: [sha, dodge, ...deck] });
const coins = seq({ type: "discardEquip", player: 3 }, end);
scene("流转不向敌方分牌", [qun, bi, gear(wei, "chitu:diamond", "bagua:diamond", "zhuge:diamond"), wu], coins,
	{ 1: { hand: [] }, 2: { hand: [sha, dodge], expansions: [] }, 3: { hand: [] }, 4: { hand: [] } });
scene("流转收两币分给队友", [qun, bi, gear(shu, "chitu:diamond", "bagua:diamond"), wei], coins,
	{ 2: { hand: [sha, dodge] }, 3: { hand: [sha, dodge] } });
scene("秉节执行军令二自保", [qun, low(ma), hand(wei, sha), shu], seq(end, { ...play(3, "sha", 2), turn: 3 }),
	{ 2: { hp: 1, hand: [sha], ...skill("bingjie_order") }, 3: { hand: [] } }, { seed: 807 });
for (const [target, friendly] of [[wei, false], [unit("han_hejin", "han", "han_fuwan"), true]]) {
	scene("续传" + (friendly ? "助友" : "拒敌"), [wu, low(hand(target, bow, "qinggang:spade")), ma, shu], { type: "phaseDiscard" },
		{ 2: { equip: friendly ? [bow] : [], hand: ["qinggang:spade"] }, 3: skill("xuchuan", Number(friendly)) }, { seed: 805 });
}
scene("勘镇保两桃", [qun, hand(liu, peach, peach, dodge, dodge), wei, shu], use,
	{ 2: { hand: [peach, peach, dodge, dodge], ...skill("kanzhen", 0) }, 4: { hand: [] } });
scene("勘镇少牌有收益", [hand(wu, sha), hand(liu, sha), hand(wei, sha), hand(shu, sha)], use,
	{ 1: { hp: 3 }, 2: skill("kanzhen"), 3: { hp: 3 } });
scene("豹烈拆弩", [gear(shu, bow), low(ba), wu, qun], use, { 1: { equip: [] }, 2: { hp: 1 } });
scene("豹烈换座拆弩", [wu, low(ba), gear(shu, bow), qun], use, { 2: { hp: 1 }, 3: { equip: [] } });
const ke = low(unit("zhugeke", "wu", "lvmeng", 3));
const zhou = unit("zhouyu", "wu", "sunshangxiang", 3);
for (const seed of [802, 804]) {
	const pang = low(unit("pangtong", "shu", "zhaoyun", 3));
	scene("黩武避开涅槃" + seed, [wei, ke, pang, zhou], use,
		{ 2: { hp: 1, skills: { gzduwu: 1 } }, 3: { hp: 1, awakened: [] } }, { seed });
	scene("黩武涅槃换座" + seed, [pang, ke, wei, zhou], use,
		{ 1: { hp: 1, awakened: [] }, 2: { hp: 1, skills: { gzduwu: 1 } } }, { seed });
	scene("黩武无自救照常击杀" + seed, [wei, ke, low(unit("huangzhong", "shu", "zhaoyun", 3)), zhou], use,
		{ 2: { hp: 1 }, 3: { inGame: false } }, { seed });
}


scene("急陷避开藤甲反噬", [qun, low(ling), gear(wei, vine), shu], use,
	{ 1: { hp: 3 }, 2: { hp: 1 }, 3: { hp: 4, equip: [vine] } }, { deck: [dodge, dodge, dodge, ...deck] });
scene("拒役有杀也不救敌", [qun, low(hand(sun, sha)), hand(shu, duel), low(wei)], play(3, "juedou", 4),
	{ 2: { hp: 1, hand: [sha], ...skill("juyi_shu", 0) }, 4: { inGame: false } });
scene("流转两批五币仍只收一枚", [qun, bi, gear(wei, "chitu:diamond", "bagua:diamond", "zhuge:diamond"), gear(wu, "dilu:diamond", "qinggang:diamond")],
	seq({ type: "discardEquip", player: 3 }, { type: "discardEquip", player: 4 }, end),
	{ 2: { hand: [sha, dodge], expansions: [], ...skill("liuzhuan") }, 1: { hand: [] }, 3: { hand: [] }, 4: { hand: [] } });
scene("血路低血保唯一闪", [qun, low(hand(bao, dismantle, dodge, sha), 2), gear(shu, bow), wu], use,
	{ 2: { hand: [dodge] }, 3: { equip: [] } });
scene("勘镇不向空手敌人送闪", [qun, hand(liu, dodge), wei, shu], use,
	{ 2: { hand: [dodge], ...skill("kanzhen", 0) }, 4: { hand: [] } });
// 庞统涅槃后是否再掉一点体力取决于军令。验证他确实自救，且诸葛恪承担了一次反噬。
scene("黩武二血可承担反噬", [wei, low(ke, 2), low(unit("pangtong", "shu", "zhaoyun", 3)), zhou], use,
	{ 2: { hp: 1, skills: { gzduwu_count: 1 } }, 3: { inGame: true, awakened: ["gz_niepan"] } }, { seed: 802 });
