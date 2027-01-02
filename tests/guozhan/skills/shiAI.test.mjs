const wei = { main: "gz_xuzhu", vice: "gz_dianwei", identity: "wei", shown: 1, hp: 4, maxHp: 4 };
const shu = { ...wei, main: "gz_guanyu", vice: "gz_zhangfei", identity: "shu" };
const wu = { ...wei, main: "gz_ganning", vice: "gz_lvmeng", identity: "wu" };
const qun = { ...wei, main: "gz_lvbu", vice: "gz_jiling", identity: "qun" };
const han = { ...wei, main: "gz_han_luzhi", vice: "gz_han_fuhuanghou", identity: "han" };
const deck = ["sha:club", "tao:heart", "sha:heart", "sha:diamond", "tao:diamond", "shan:club", "sha:heart", "jiu:spade", "sha:spade", "shan:diamond", "sha:diamond", "tao:heart", "jiu:club"];
const phaseUse = { type: "phaseUse", player: 2 };
const observers = {
	wei: { ...wei, main: "gz_caocao", vice: "gz_simayi" },
	shu: { ...shu, main: "gz_liubei", vice: "gz_machao" },
	wu: { ...wu, main: "gz_luxun", vice: "gz_sunshangxiang" },
	qun: { ...qun, main: "gz_huatuo", vice: "gz_jiaxu" },
	han: { ...han, main: "gz_han_tangji", vice: "gz_han_liubian" },
};
// 默认 1 号位旁观。其余座位由引擎托管，脚本只安排阶段或来牌。
function scene(name, hero, other, action = phaseUse, observer = observers[hero.identity], seed = 800) {
	return { name: "势包AI " + name, seed, bots: true, players: [observer, hero, ...other], deck, action, decisions: [] };
}
const check = (scenario, expectPlayer, expect) => ({ ...scenario, expectPlayer, expect });
const peach = (name, actor, target, expect, action = phaseUse) => check(scene("留桃 " + name, actor, [target, qun, shu], action, weiOfficer), 2, expect);

const weiOfficer = { ...wei, main: "gz_zhanghe", vice: "gz_guohuai" };
const wuOfficer = { ...wu, main: "gz_sunquan", vice: "gz_zhouyu" };
const shuOfficer = { ...shu, main: "gz_zhaoyun", vice: "gz_huangzhong" };
const mifuren = { ...shu, main: "gz_mifuren", vice: "gz_huangyueying" };
const chendong = { ...wu, main: "gz_chendong" };
const madai = { ...shu, main: "gz_madai", hand: ["sha:club", "shan:club"] };
const prepare = { player: 2, type: "phaseZhunbei" };
const cards = ["tao:heart", "shan:club", "sha:diamond"];
const weiEnemy = { ...wei, hand: cards };
const wuAlly = { ...wuOfficer, hand: cards };
const seq = (...plays) => ({ type: "sequence", player: 2, plays });
const link = player => ({ type: "link", player });
const damage = target => ({ type: "damage", player: 2, target });
const lidian = { ...wei, main: "gz_re_lidian" };
const endTurn = { type: "turn", player: 2, phases: ["phaseUse", "phaseJieshu"] };
const respond = { player: 1, type: "chooseToRespond", skill: "nanman", result: false };
const zangba = { ...wei, main: "gz_zangba", hp: 2 };
const weiAttacker = { ...wei, main: "gz_yujin", vice: "gz_caoren" };
const liuyu = { ...han, main: "gz_han_liuyu", vice: "gz_han_hejin" };
const nanmanUser = { ...han, main: "gz_han_dongcheng", vice: "gz_han_fuhuanghou", hand: ["nanman:club", "shan:heart", "shan:club", "shan:diamond", "shan:spade"] };
const attacker = { ...wei, main: "gz_zhangliao", vice: "gz_caoren", hand: ["sha:heart"] };
const nanmanTurn = { type: "turn", player: 3, phases: ["phaseUse", "phaseDiscard", "phaseJieshu"] };
const healer = { ...weiAttacker, hp: 2, hand: ["tao:heart"] };
const friend = { ...wei, hp: 1 };

const xunxun = (n, top) => ({
	...scene(n, { ...lidian, hp: 2 }, [attacker, qun, wu], { type: "useCard", turn: 3, player: 3, card: "sha", target: 2 }, observers.wei, 7),
	deck: top.concat(["sha:diamond", "sha:heart", "shan:spade", "sha:spade"]),
});
const sunce = { ...wu, vice: "gz_sunce", hp: 1, maxHp: 3 };
const liubian = { ...han, main: "gz_han_liubian", vice: "gz_han_hejin", hp: 1 };
const hanHealer = { ...han, main: "gz_han_dongcheng", vice: "gz_han_fuhuanghou", hp: 2, hand: ["tao:heart"] };
const qunAlly = { ...qun, main: "gz_zhangren", vice: "gz_zhangjiao", hp: 1, hand: ["tao:heart"] };
const dongzhuo = { ...qun, main: "gz_lvbu", vice: "gz_sp_dongzhuo", hp: 2 };
const armedEnemy = { ...wei, equip: ["zhuge:club"] };
const phaseDrawUse = { type: "turn", player: 2, phases: ["phaseDraw", "phaseUse"] };

export const scenarios = [
	peach(
		"手牌超限能弃闪时留桃",
		{ ...healer, hand: ["tao:heart", "shan:club", "shan:diamond"] },
		friend,
		{ hp: 2, handNames: ["shan", "tao"] },
		{ type: "turn", player: 2, phases: ["phaseUse", "phaseDiscard"] }
	),
	peach("三张桃时连续自用两张", { ...healer, hand: ["tao:heart", "tao:diamond", "tao:club"] }, friend, { hp: 4, handNames: ["tao"] }),

	peach("同势力一血保留最后一桃", healer, friend, { hp: 2, hand: ["tao:heart"] }),
	peach("两桃先自用一张再留最后一张", { ...healer, hand: ["tao:heart", "tao:diamond"] }, friend, { hp: 3, handNames: ["tao"] }),
	peach("自己一血先救自己", { ...healer, hp: 1 }, friend, { hp: 2, hand: [] }),
	peach("自己和队友都一血时先回到两血", { ...healer, hp: 1, hand: ["tao:heart", "tao:diamond"] }, friend, { hp: 2, handNames: ["tao"] }),
	peach("不为未明置角色额外留桃", healer, { ...friend, identity: "unknown", hidden: ["main", "vice"], shown: 0 }, { hp: 3, hand: [] }),
	peach("不为一血敌人留桃", healer, { ...wu, hp: 1 }, { hp: 3, hand: [] }),
	peach("队友两血按原有逻辑回复", { ...healer, hand: ["tao:club"] }, { ...friend, hp: 2 }, { hp: 3 }),
	peach("队友进入濒死立即用桃", healer, friend, { hand: [] }, { type: "damage", player: 4, target: 3 }),
	check(scene("保留的桃实际救回队友", healer, [friend, qun, shu], seq(phaseUse, { type: "damage", player: 4, target: 3, turn: 4 }), weiOfficer), 3, { hp: 1, inGame: true }),
	check(scene("队友有禁救技能时自用桃", hanHealer, [liubian, wu, qun], phaseUse, { ...han, main: "gz_han_wangrong", vice: "gz_han_caojie" }), 2, { hp: 3, hand: [] }),
	check(scene("留桃 三血时也不为禁救队友留桃", { ...hanHealer, hp: 3 }, [liubian, wu, qun], phaseUse, { ...han, main: "gz_han_wangrong", vice: "gz_han_caojie" }), 2, { hp: 4, hand: [] }),
	check(scene("另一势力的明将也会留桃", hanHealer, [{ ...han, hp: 1 }, wu, qun], phaseUse, { ...han, main: "gz_han_wangrong", vice: "gz_han_caojie" }), 2, { hp: 2, handNames: ["tao"] }),
	check(scene("董卓横征收到队友的桃后保留", dongzhuo, [armedEnemy, qunAlly, { ...wu, hand: ["shan:club"] }], phaseDrawUse, { ...qun, main: "gz_huatuo", vice: "gz_jiaxu" }), 2, {
		hp: 2,
		handNames: ["shan", "tao"],
		equip: ["zhuge:club"],
	}),
	check(scene("横征没有一血同伴时正常回复", dongzhuo, [armedEnemy, { ...qunAlly, hp: 2 }, { ...wu, hand: ["shan:club"] }], phaseDrawUse, { ...qun, main: "gz_huatuo", vice: "gz_jiaxu" }), 2, {
		hp: 3,
		handNames: ["shan"],
	}),

	check({ ...scene("潜袭 留杀优先封红", { ...madai, hand: ["sha:club", "sha:heart"] }, [weiEnemy, wu, qun], prepare, { ...shuOfficer, hand: cards }, 3), deck: ["shan:diamond", ...deck] }, 2, {
		discard: ["sha:heart"],
	}),
	check(scene("潜袭 跳过队友选择有牌的敌人", madai, [weiEnemy, wu, qun], prepare, { ...shuOfficer, hand: ["tao:heart"] }, 3), 3, { hasSkills: { gz_hj_qianxi_block: true } }),
	check(scene("潜袭 只有队友和空手角色时不封队友", madai, [{ ...shuOfficer, hand: [] }, qun, wu], prepare, { ...shu, main: "gz_pangtong", vice: "gz_huangyueying" }, 3), 3, {
		hasSkills: { gz_hj_qianxi_block: false },
	}),

	{
		...check(scene("奋命 主动横置两个敌人并拆牌", { ...chendong, hp: 2 }, [weiEnemy, { ...shu, hand: cards }, qun], phaseUse), 2, { linked: true }),
		expectSeats: { 3: { linked: true, handNames: ["sha", "shan"] } },
		expectSkillPortraits: ["奋命", "奋命"],
	},
	{
		...check(scene("奋命 空手已横置时拆横置敌人", { ...chendong, hp: 1 }, [weiEnemy, { ...shu, hand: cards }, qun], seq(link(2), link(3), link(4), phaseUse)), 2, { linked: true }),
		expectSeats: { 4: { linked: true, handNames: ["sha", "shan"] } },
		expectSkillPortraits: ["奋命"],
	},
	check(scene("奋命 只会损失己方牌时跳过", { ...chendong, hp: 1, hand: ["shan:heart"] }, [wei, wuAlly, qun], seq(link(2), link(4), phaseUse)), 2, { linked: true, handNames: ["shan"] }),

	check({
		...scene("英魂 无友方时压制有牌敌人", sunce, [weiEnemy, qun, shu], prepare, { ...weiOfficer, hand: [] }, 109),
		expectLogs: ["甘宁／孙策对许褚／典韦发动了【英魂】（摸1弃2）"],
	}, 3, { handNames: ["shan", "tao"] }),
	check({
		...scene("英魂 有友军时摸多弃一", sunce, [weiEnemy, wuAlly, shu], prepare, { ...weiOfficer, hand: [] }, 109),
		expectLogs: ["甘宁／孙策对孙权／周瑜发动了【英魂】（摸2弃1）"],
	}, 4, { handNames: ["sha", "shan", "tao", "tao"] }),

	check(scene("横江 队友空手时发动并补至上限", weiAttacker, [{ ...zangba, hp: 2 }, shu, qun], seq(damage(3), { type: "phaseDiscard" }), observers.wei), 3, {
		handNames: ["sha", "sha", "sha", "tao"],
	}),
	check(scene("横江 队友需要额外弃牌时放弃", { ...weiAttacker, hp: 1, hand: ["shan:heart"] }, [{ ...zangba, hp: 2 }, shu, qun], seq(damage(3), { type: "phaseDiscard" }), observers.wei), 3, {
		hand: [],
		hp: 1,
	}),

	check(scene("勇决 满体力保留闺秀到结束阶段", { ...mifuren, hp: 3, maxHp: 3 }, [wei, wu, qun], endTurn), 2, { handNames: ["sha", "tao"], skills: { gz_hj_yongjue: 0 } }),
	check(scene("勇决 能立即出杀时先获得存嗣并收回杀", { ...mifuren, hp: 3, maxHp: 3, hand: ["sha:heart"] }, [wei, wu, qun], { type: "turn", player: 2, phases: ["phaseUse"] }), 2, {
		hasSkills: { gz_hj_cunsi: true },
		skills: { gz_hj_cunsi: 1 },
		hand: ["sha:heart"],
	}),
	check(scene("勇决 交给危急的队友", { ...mifuren, hp: 2, maxHp: 3 }, [wei, { ...shuOfficer, hp: 1, hand: ["sha:heart"] }, qun], phaseUse), 4, { hasSkills: { gz_hj_cunsi: true } }),
	check(scene("存嗣 回合外救人后收回桃", { ...healer, skills: ["gz_hj_cunsi"] }, [friend, qun, shu], { type: "damage", player: 4, target: 3 }, weiOfficer), 2, {
		hand: ["tao:heart"],
		skills: { gz_hj_cunsi: 1 },
	}),

	check(xunxun("恂恂 回合外受伤先取桃", ["tao:heart", "sha:diamond"]), 2, { hp: 1, handNames: ["tao"] }),
	check(xunxun("恂恂 两张颠倒仍取桃", ["sha:diamond", "tao:heart"]), 2, { hp: 1, handNames: ["tao"] }),

	// 刘虞在 1 号位，【安境】摸到梅花杀。用唯一的红桃闪验证起点，指定 2 号位时刘虞最后自动拿牌。
	...[1, 2, 3, 4, 5].map(n => ({
		...scene("绥抚 指定第" + n + "席实际先选", weiOfficer, [nanmanUser, wu, qun], nanmanTurn, liuyu, 3),
		expectPlayer: n,
		expect: { hand: n === 1 ? ["sha:club", "shan:heart"] : ["shan:heart"] },
		decisions: [
			respond,
			{ player: 1, skill: "gz_han_anjing", type: "chooseBool", result: true },
			{ player: 1, skill: "gz_han_suifu", type: "chooseBool", result: true },
			{ player: 1, skill: "gz_han_suifu", type: "chooseTarget", result: [n] },
			...(n === 2 ? [] : [{ player: 1, skill: "gz_han_suifu", type: "chooseButton", result: [1] }]),
		],
	})),
];
