const wei = { main: "gz_xuzhu", vice: "gz_dianwei", identity: "wei", shown: 1, hp: 4, maxHp: 4 };
const shu = { ...wei, main: "gz_guanyu", vice: "gz_zhangfei", identity: "shu" };
const wu = { ...wei, main: "gz_ganning", vice: "gz_lvmeng", identity: "wu" };
const qun = { ...wei, main: "gz_lvbu", vice: "gz_jiling", identity: "qun" };
const han = { ...wei, main: "gz_han_luzhi", vice: "gz_han_fuhuanghou", identity: "han" };

const watch = { ...qun, main: "gz_mateng", vice: "gz_pangde" };
const luo = { ...han, main: "gz_han_luojun", hp: 3, maxHp: 3 };
const ling = { ...han, main: "gz_han_zhujun", vice: "gz_han_dongcheng" };
const partner = { ...han, main: "gz_han_liuxie", vice: "gz_han_fuwan" };
const urgent = { ...han, main: "gz_han_tangji", vice: "gz_han_liubian", hp: 1 };
const zhang = { ...wu, main: "gz_zhanghong", hp: 3, maxHp: 3 };
const ally = { ...wu, main: "gz_sunquan", vice: "gz_zhouyu" };
const cui = { ...wei, main: "gz_cuiyan", hp: 3, maxHp: 3 };
const officer = { ...wei, main: "gz_zhanghe", vice: "gz_caoren" };
const jiang = { ...shu, main: "gz_jiangwan", vice: "gz_weiyan", hp: 3, maxHp: 3 };
const guo = { ...qun, main: "gz_guosi", vice: "gz_diaochan" };
const black = "shan:club:8";
const red = "shan:heart:2";
const peach = "tao:heart:9";
const hand = (actor, ...hand) => ({ ...actor, hand });
const low = actor => ({ ...actor, hp: 1 });
const draw = { type: "phaseDraw", player: 2 };
const use = { type: "phaseUse", player: 2 };
const discard = { type: "turn", player: 2, phases: ["phaseUse", "phaseDiscard"] };
const hit = (card, target = 2) => ({ type: "useCard", player: 3, card, target });
const duel = hand(wei, "juedou:club");
const armor = "baiyin:club";
const defense = "bagua:spade";
const moves = [{ card: "tiesuo", target: 3 }, { card: "tiesuo", target: 3 }];

// 托管玩家自主选牌、选人、拼点和响应。另用一局指定 1 号位主动取消，验证可选结算。
function scene(label, actor, rest, action, expect, expectPlayer = 2, extra = {}) {
	return {
		name: "分壁AI " + label, players: [watch, actor, ...rest], action, expectPlayer, expect,
		bots: "all", decisions: [], seed: 33, inpile: true, deck: Array(24).fill("shan:club"), ...extra,
	};
}

const steal = (name, target, expect, material = "sha:club") => scene("伺盗 " + name,
	hand(guo, "tiesuo:club", "tiesuo:spade", material), [target, wu, shu], { type: "useCards", player: 2, plays: moves }, expect, 3);
const move = (name, target, expect) => scene("留驻 " + name, jiang, [hand(target, "tiesuo:club"), wu, qun],
	{ type: "sequence", player: 3, plays: [hit("tiesuo"), { type: "phaseJieshu" }] }, expect, 3);
const cards = [black, red, "shan:spade", "shan:diamond"];
const one = hand(low(ally), "shan:heart:4");
const many = hand(low(ally), "shan:heart:12", black, red);
const high = "shan:club:13";
const small = "shan:club:1";
const emergency = { ...low(cui), hand: ["tao:heart:1"] };
const enemy = hand(shu, "shan:heart:2");

export const scenarios = [
	scene("悯泽 一血先吃桃", hand(low(luo), peach), [hand(partner, black, red), wei, wu], use, { hp: 2, skills: { gz_han_minze: 0 } }),
	scene("悯泽 有余牌也保留最后的闪", hand({ ...luo, hp: 2 }, black, "wuxie:club"), [urgent, wei, wu], use,
		{ handNames: ["shan"], skills: { gz_han_minze: 2 } }),
	...[false, true].map(swapped => scene("悯泽 先照顾空手残友" + (swapped ? "换座" : ""), hand(luo, black),
		swapped ? [urgent, hand(partner, ...cards.slice(0, 3)), wei] : [hand(partner, ...cards.slice(0, 3)), urgent, wei],
		use, { handNames: ["shan", "shan"] }, swapped ? 3 : 4)),
	scene("皆兵 仅两色闪挡住致命决斗", hand(low(ling), black, red, "shan:diamond", "shan:spade"), [duel, luo, wu], hit("juedou"),
		{ hp: 1, hand: [], useTargets: [["wuxie"]] }),
	scene("皆兵 手少时可抵消普通决斗", hand(ling, black, red), [duel, luo, wu], hit("juedou"), { hp: 4, hand: [], useTargets: [["wuxie"]] }),
	scene("皆兵 两色自救", hand(low(ling), red, black), [duel, luo, wu], hit("juedou"), { hp: 1, hand: [], useTargets: [["wuxie"]] }),
	scene("皆兵 保护濒危队友", hand(ling, red, black), [duel, low(luo), wu], hit("juedou", 4), { hp: 1, inGame: true }, 4),
	scene("皆兵 当前没有同势力技能持有者", hand(ling, black, red), [duel, shu, wu], hit("juedou"), { hp: 3, handNames: ["shan", "shan"] }),
	scene("皆兵 暗置的骆俊不能提供响应", hand(ling, red, black), [duel, { ...luo, hidden: ["main"] }, wu], hit("juedou"),
		{ hp: 3, handNames: ["shan", "shan"] }),
	scene("皆兵 副将明置仍能响应", hand(ling, red, black), [duel, { ...low(luo), main: luo.vice, vice: luo.main, hidden: ["main"] }, wu],
		hit("juedou", 4), { hp: 1, inGame: true }, 4),
	scene("皆兵 同色不能转化", hand(ling, black, "shan:spade"), [duel, luo, wu], hit("juedou"), { hp: 3, handNames: ["shan", "shan"] }),
	scene("皆兵 低价值进攻留四张闪", hand(ling, ...cards), [luo, wei, wu], use,
		{ handNames: ["shan", "shan", "shan", "shan"], useTargets: [] }),
	scene("皆兵 一般进攻保留桃闪", hand(ling, black, red, "shan:spade", peach), [luo, wei, wu], use, { handNames: ["shan", "shan", "shan", "tao"] }),
	scene("皆兵 仅两张闪收掉空手残敌", hand(ling, black, red), [luo, low(wei), wu], use, { inGame: false }, 4),
	scene("皆兵 一血不裸奔打满血敌人", hand(low(ling), red, black, "shan:spade"), [luo, wei, wu], use, { handNames: ["shan", "shan", "shan"] }),
	scene("说善 优先能从拼点受益的队友", hand(zhang, high), [hand(ally, "shan:heart:4"), hand(low({ ...wu, main: "gz_zhoutai", vice: "gz_sunshangxiang" }), "shan:heart:4"), wei],
		use, { hp: 2, skills: { gz_shuishan: 1 } }, 4),
	scene("说善 双方满血等牌不空拼", hand(zhang, small), [hand(ally, "shan:heart:12"), wei, shu], use,
		{ handNames: ["shan"], skills: { gz_shuishan: 0 } }),
	scene("说善 满血不浪费最后一张闪", hand(zhang, small), [one, wei, shu], use, { hand: ["shan:club"], skills: { gz_shuishan: 0 } }),
	scene("说善 一张对一张为队友回血", hand(zhang, high), [one, wei, shu], use, { hp: 2, hand: [] }, 3),
	scene("说善 用小点为自己回血", hand(low(zhang), "wuxie:club:1", high), [hand(ally, "shan:heart:6", "shan:heart:7"), wei, shu],
		use, { hp: 2, hand: ["shan:club"] }),
	scene("说善 自己缺牌用小点", hand(zhang, small), [many, wei, shu], use, { handNames: ["shan", "shan"] }),
	scene("说善 既有小点又有大点时让一血队友回血", hand(zhang, high, small), [hand(low(ally), "shan:heart:7", "shan:heart:6"), wei, shu], use,
		{ hp: 2, hand: ["shan:heart"] }, 3),
	scene("说善 队友缺牌用大点", hand(zhang, high, black, red, "shan:spade"), [one, wei, shu], use, { handNames: ["shan", "shan", "shan"] }, 3),
	scene("说善 平点按发起者未赢", hand(low(zhang), small), [hand(ally, "shan:heart:1"), wei, shu], use, { hp: 2, hand: [] }),
	// 这一局由 1 号位主动取消，单独覆盖有合法目标时的裁定。
	scene("雅俊 选择放弃时仍多摸一张", enemy, [wu, qun, watch], { ...draw, player: 1 },
		{ handNames: ["shan", "shan", "shan", "shan"], handLimit: 3, skills: { chooseToCompare: 0 } }, 1, {
			players: [hand(cui, high), enemy, wu, qun, watch], bots: true, decisions: [
				{ player: 1, skill: "gz_hj_yajun", type: "chooseBool", result: true },
				{ player: 1, skill: "gz_hj_yajun", type: "chooseTarget", result: false },
			],
		}),
	scene("雅俊 一点不拿手牌上限冒险", hand(cui, small), [hand(shu, high), wu, qun], draw,
		{ handLimit: 3, skills: { chooseToCompare: 0 } }),
	scene("雅俊 无人可拼照常多摸", cui, [shu, wu, qun], draw, { handNames: ["shan", "shan", "shan"], handLimit: 3 }),
	scene("雅俊 有人可拼时一血留桃", emergency, [hand(officer, "shan:club:13"), shu, wu], draw,
		{ handNames: ["shan", "shan", "shan", "tao"], handLimit: 1, skills: { chooseToCompare: 0 } }),
	scene("雅俊 手牌过多向敌人拼点", hand(cui, high, black, red, "shan:spade"), [enemy, wu, qun], draw,
		{ handLimit: 4, skills: { chooseToCompare: 1 } }),
	scene("雅俊 有队友时仍选敌人", hand(cui, high, black, red, "shan:spade"), [hand(officer, "shan:heart:1"), enemy, wu], draw,
		{ hand: [], skills: { chooseToCompare: 1 } }, 4),
	scene("雅俊 高点时留桃", hand(low(cui), "wuxie:club:13", peach), [enemy, wu, qun], draw,
		{ handNames: ["shan", "shan", "shan", "tao"], handLimit: 2 }),
	...[small, high].map((unknown, i) => scene("雅俊 敌方暗牌变化仍保桃" + (i ? "大点" : "小点"), emergency, [hand(shu, unknown), wu, qun], draw,
		{ handNames: ["shan", "shan", "shan", "tao"], skills: { chooseToCompare: 0 }, handLimit: 1 })),
	...[small, high].map((unknown, i) => scene("雅俊 只换敌方暗牌仍出同一张高点" + (i ? "大点" : "小点"), hand(cui, "shan:spade:12", red, black),
		[hand(shu, unknown), wu, qun], draw, { hand: ["shan:club", "shan:club", "shan:club", "shan:club", "shan:heart"], skills: { chooseToCompare: 1 } })),
	scene("雅俊 平点降上限", hand(cui, high), [hand(shu, "shan:heart:13"), wu, qun], draw,
		{ handLimit: 2, skills: { chooseToCompare: 1 } }),
	scene("备武 有甲有坐骑时用旧坐骑", hand({ ...jiang, hp: 2, equip: [defense, "chitu:heart"] }, black), [wei, wu, qun], use,
		{ equip: [defense], handNames: ["shan", "shan", "shan"] }),
	scene("备武 一血弃牌前保住八卦", hand({ ...low(jiang), equip: [defense] }, ...cards), [wei, wu, qun], discard, { hp: 1, handNames: ["shan"], equip: [defense] }),
	scene("备武 白银回血", hand({ ...low(jiang), equip: [armor] }, ...cards), [wei, wu, qun], discard, { hp: 2, handNames: ["shan", "shan"], equip: [] }),
	scene("备武 空手时可消耗坐骑", { ...jiang, equip: ["chitu:heart"] }, [wei, wu, qun], use, { equip: [], handNames: ["shan", "shan"] }),
	scene("留驻 多个敌方装备时取马并留下白银", jiang, [hand({ ...low(wei), equip: [armor, "chitu:heart"] }, "tiesuo:club"), wu, qun],
		{ type: "sequence", player: 3, plays: [hit("tiesuo"), { type: "phaseJieshu" }] }, { hp: 1, equip: [armor] }, 3),
	scene("留驻 来源受限时不能绕到其他敌人", jiang, [hand({ ...low(wei), equip: [armor] }, "tiesuo:club"), { ...wu, equip: [defense] }, qun],
		{ type: "sequence", player: 3, plays: [hit("tiesuo"), { type: "phaseJieshu" }] }, { hp: 1, equip: [armor] }, 3),
	move("跳过一血敌人的白银", { ...low(wei), equip: [armor] }, { hp: 1, equip: [armor] }),
	move("仍取敌人八卦", { ...low(wei), equip: [defense] }, { hp: 1, equip: [] }),
	scene("伺盗 一血保留救命桃", hand(low(guo), "tiesuo:club", "tiesuo:spade", peach),
		[{ ...wei, equip: [defense] }, wu, shu], { type: "useCards", player: 2, plays: moves }, { handNames: ["tao"] }),
	steal("最后一杀留给空手残敌", { ...low(wei), equip: ["chitu:heart"] }, { hp: 1, equip: ["chitu:heart"] }),
	steal("不帮一血敌人回血", { ...low(wei), equip: [armor] }, { hp: 1, equip: [armor] }),
	steal("满血敌人可取白银", { ...wei, equip: [armor] }, { hp: 4, equip: [] }),
	steal("优先拿其他装备", { ...low(wei), equip: [armor, "chitu:heart"] }, { hp: 1, equip: [armor] }),
	steal("不替敌人拆乐", { ...wei, judge: ["lebu:club"] }, { judge: ["lebu:club"] }),
	scene("AI-09 皆兵 本人有杀时不耗整手无懈", hand(low(ling), black, red, "shan:diamond", "sha:spade:7"),
		[duel, luo, wu], hit("juedou"), { hp: 1, handNames: ["shan", "shan", "shan"], useTargets: [] },
		2, { expectSeats: { 3: { hp: 3 } } }),
];
