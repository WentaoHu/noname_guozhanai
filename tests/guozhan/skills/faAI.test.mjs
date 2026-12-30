// 默认二号位是被测武将，武将明置，其他角色的手牌只在 showCards 后公开。
const base = { main: "gz_xuzhu", vice: "gz_dianwei", identity: "wei", shown: 1, hp: 4, maxHp: 4 };
const who = (main, vice, identity, hp = 4) => ({ ...base, main, vice, identity, hp, maxHp: hp });
const wei = base,
	shu = who("gz_guanyu", "gz_zhangfei", "shu"),
	wu = who("gz_ganning", "gz_daqiao", "wu"),
	qun = who("gz_lvbu", "gz_jiling", "qun"),
	han = who("gz_han_luzhi", "gz_han_fuhuanghou", "han");
const weiAlly = who("gz_zhanghe", "gz_caoren", "wei"),
	shuAlly = who("gz_huangzhong", "gz_weiyan", "shu"),
	observer = who("gz_mateng", "gz_pangde", "qun"),
	hanAlly = who("gz_han_liuxie", "gz_han_fuwan", "han");
const dong = who("gz_bq_dongguiren", "gz_han_hejin", "han", 3),
	cao = who("gz_bq_caorui", "gz_zhangliao", "wei", 3),
	liu = who("gz_bq_liufeng", "gz_liubei", "shu"),
	sun = who("gz_bq_sunhao", "gz_lvmeng", "wu"),
	yuan = who("gz_bq_yuantanyuanxiyuanshang", "gz_panfeng", "qun");
const hand = (p, ...hand) => ({ ...p, hand }),
	equip = (p, ...equip) => ({ ...p, equip }),
	judge = (p, ...judge) => ({ ...p, judge }),
	wounded = (p, hp = 1) => ({ ...p, hp });
const blackDodge = "shan:club:3",
	redDodge = "shan:heart:11",
	sha = "sha:club:7",
	fire = "sha:heart:7:fire",
	tao = "tao:heart:5",
	counter = "wuxie:club:2",
	armor = "bagua:spade",
	lion = "baiyin:club",
	horse = "chitu:heart",
	sword = "qinggang:spade",
	seal = "yuxi:club",
	cross = "zhuge:club",
	supply = "bingliang:spade",
	skipPlay = "lebu:heart",
	duel = "juedou:spade",
	insight = "wuzhong:heart",
	steal = "shunshou:spade";

const use = { type: "phaseUse", player: 2 },
	prepare = { type: "phaseZhunbei", player: 2 },
	take = (player, amount) => ({ type: "draw", player, amount });
const seq = (...plays) => ({ type: "sequence", player: 2, plays });
const show = (player, card) => ({ type: "showCards", player, card });
const attack = (player, target) => ({ type: "useCard", player, target, card: "sha" });
const compare = (player, target) => ({ type: "compare", player, target });
const lower = n => ({ type: "damage", player: 4, target: n, amount: 2 });
const end = { type: "phaseEnd", player: 3 };
const low = "tao:heart:1",
	king = "sha:spade:13",
	ten = "sha:club:10";
const blackDeck = Array(20).fill("sha:club"),
	redDeck = Array(20).fill("tao:heart");
const attacker = who("gz_xuhuang", "gz_zhangliao", "wei");

const scene = (name, actor, others, action, expect, expectPlayer = 2, extra = {}) => ({
	name: "发AI " + name,
	players: [observer, actor, ...others],
	action,
	expectPlayer,
	expect,
	bots: "all",
	decisions: [],
	seed: 17,
	inpile: true,
	deck: Array(32).fill("shan:club"),
	...extra,
});
const weakCao = wounded(hand(cao, blackDodge)),
	threat = hand(shu, fire);
const enemyPhase = { type: "phaseUse", player: 1, turn: 1 };
const stack = name => ({ type: "addToExpansion", player: 2, card: name, slots: ["gz_bq_xiansi"] });
const vulnerableLiu = wounded(hand(liu, sha, blackDodge));
const playTurn = { type: "turn", player: 2, phases: ["phaseUse"] };
const damageTest = seq(lower(3), { type: "recover", player: 3, amount: 2 }, end);
// 固定起始牌局和触发动作，所有选择、响应和救援由托管完成。
export const scenarios = [
	scene(
		"伤怜 保留唯一桃",
		hand(wounded(dong), tao),
		[hand(wei, sha, "sha:club:6"), wounded(hand(han, king)), wu],
		attack(3, 2),
		{ hp: 1, inGame: true },
		2,
		{ deck: blackDeck }
	),
	scene("近宠 不把队友的胜局换掉", hand(wounded(dong), low), [hand(wei, king), hand(han, "sha:club:10"), shu], compare(3, 4), {
		handNames: ["tao", "shan"],
	}),
	scene("近宠 不为再拿高点换掉队友胜局", hand(dong, blackDodge), [hand(wei, king), hand(han, sha), shu], compare(3, 4), {
		hand: ["sha:spade", "shan:club"],
	}),
	...[false, true].map(swap =>
		scene(
			"伤怜 明牌选人" + (swap ? "换座" : ""),
			hand(dong, sha),
			[
				hand(wei, sha, tao),
				...(swap ? [wounded(hand(hanAlly, king)), wounded(hand(han, tao))] : [wounded(hand(han, tao)), wounded(hand(hanAlly, king))]),
			],
			seq(show(swap ? 4 : 5, "sha"), show(swap ? 5 : 4, "tao"), attack(3, 2)),
			{ handNames: ["tao"] },
			swap ? 5 : 4,
			{ deck: blackDeck }
		)
	),
	scene(
		"兴宫 敌人公开火杀时避免同亡",
		weakCao,
		[wounded(wei), threat, wu],
		seq(show(4, "sha"), use, attack(4, 3)),
		{ hp: 1, inGame: true },
		2,
		{ deck: blackDeck }
	),
	scene("兴宫 安全时横置补牌", cao, [wei, shu, wu], use, { linked: true, handNames: Array(3).fill("shan") }),
	scene("兴宫 重置自己", cao, [wei, shu, wu], seq({ type: "link" }, use), { linked: false }),
	scene("恢廓 满体力取消", cao, [wei, shu, wu], damageTest, { discard: [], skills: { gz_bq_huikuo: 1 } }),
	scene(
		"恢廓 队友手牌少",
		cao,
		[hand(wounded(wei), ...Array(7).fill(blackDodge)), wounded(weiAlly), wu],
		seq(lower(2), end),
		{ handNames: ["shan", "shan", "shan"] },
		4
	),
	scene("恢廓 队友缺血", cao, [wei, shu, wu], seq(lower(3), end), { hp: 3 }, 3, { deck: redDeck }),
	...[attacker, hand(attacker, blackDodge), hand(attacker, sha), hand(attacker, tao)].map(enemy =>
		scene(
			"陷嗣 用逆取胜 " + (enemy.hand?.[0] || "空手"),
			vulnerableLiu,
			[enemy, wu, han],
			seq(stack("sha"), stack("shan"), enemyPhase),
			{ inGame: false, expansions: [] },
			2,
			{ players: [enemy, vulnerableLiu, wu, han, qun] }
		)
	),
	scene("陷嗣 准备阶段不凑公开同色", wounded(liu), [equip(attacker, armor), equip(wu, seal), equip(han, sword)], prepare, {
		expansions: ["yuxi:club"],
	}),
	scene("陷嗣 异色装备两张都拿", wounded(liu), [equip(attacker, armor), equip(wu, seal), equip(han, horse)], prepare, {
		expansions: ["chitu:heart", "yuxi:club"],
	}),
	scene("陷嗣 不给残血敌人拆白银回血", wounded(liu), [equip(wounded(attacker), lion)], prepare, { hp: 1, equip: ["baiyin:club"] }, 3, {
		players: [observer, wounded(liu), equip(wounded(attacker), lion)],
	}),
	...[blackDodge, redDodge].map(hidden =>
		scene("陷嗣 暗牌换色" + hidden, wounded(liu), [hand(attacker, sha), hand(wu, hidden), han], prepare, { hand: [] }, 4)
	),
	scene("残蚀 不提前用掉空手替换", hand(sun, blackDodge, redDodge), [wei, shu, han], seq(take(3, 1), take(5, 2)), { handNames: ["shan"] }, 3),
	scene("残蚀 下次能拿两张", hand(sun, blackDodge, redDodge), [wei, shu, han], seq(take(3, 1), take(5, 2)), { hand: [] }),
	scene("残蚀 放弃一张取得两件装备", equip(sun, seal, armor), [wei, shu, han], take(3, 1), { handNames: ["bagua", "yuxi"] }, 3),
	scene("残蚀 给队友补闪", hand(sun, blackDodge, redDodge), [wounded(wu), shu, han], take(3, 1), { hand: ["shan:club", "shan:heart"] }, 3),
	scene("残蚀 队友不取核心装备", equip(sun, seal, armor), [wounded(wu), shu, han], take(3, 1), { equip: ["bagua:spade", "yuxi:club"] }),
	scene("残蚀 敌人判定牌留在场上", sun, [judge(wei, skipPlay, supply), shu, han], take(2, 2), { handNames: ["shan", "shan"] }),
	scene("残蚀 给队友解判定", sun, [judge(wu, skipPlay, supply), shu, han], take(2, 2), { judge: [] }, 3),
	scene("残蚀 六张摸牌不换两张", sun, [equip(attacker, seal, armor), shu, han], take(2, 6), { handNames: Array(6).fill("shan") }),
	...[true, false].map(swap =>
		scene(
			"残蚀 优先拆玉玺八卦" + (swap ? "换座" : ""),
			sun,
			swap
				? [hand(shu, blackDodge, redDodge), equip(wei, seal, armor), han]
				: [equip(wei, seal, armor), hand(shu, blackDodge, redDodge), han],
			take(2, 2),
			{ handNames: ["bagua", "yuxi"] }
		)
	),
	scene("内伐 保留唯一能打的杀", hand(yuan, sha), [wei, shu, wu], playTurn, { useTargets: [["sha", 3]], skills: { gz_bq_neifa: 0 } }),
	scene("内伐 混合锦囊手牌保留出牌自由", hand(yuan, duel, insight, sha), [wei, shu, wu], playTurn, {
		skills: { gz_bq_neifa: 0 },
		useTargets: [
			// 三号位先于四号位行动，也是唯一可达的敌方杀目标。
			["juedou", 3],
			["sha", 3],
			["wuzhong", 2],
		],
	}, 2, { expectSeats: { 3: { hp: 2 }, 4: { hp: 4 } } }),
	scene("内伐 弃闪后连续出杀", hand(yuan, sha, sha, blackDodge), [wei, shu, wu], playTurn, {
		skills: { gz_bq_neifa: 1 },
		useTargets: [
			["sha", 3, 4],
			["sha", 3, 4],
		],
	}),
	...[horse, cross, counter, steal].map(first =>
		scene("内伐 低血保桃 " + first, hand(wounded(yuan), tao, tao, blackDodge), [wei, shu, wu], playTurn, { hp: 3 }, 2, {
			deck: [first, ...blackDeck],
		})
	),

	scene(
		"伤怜 换随机种子仍为残血队友留桃",
		hand(dong, sha),
		[hand(wei, sha, tao), wounded(hand(han, tao)), wounded(hand(hanAlly, king))],
		seq(show(4, "tao"), show(5, "sha"), attack(3, 2)),
		{ handNames: ["tao"] },
		4,
		{ deck: blackDeck, seed: 309 }
	),
	scene("近宠 交换能令队友反胜", hand(dong, blackDodge), [hand(wei, king), hand(han, ten), shu], compare(3, 4), {
		handNames: ["sha", "shan"],
	}),
	scene("恢廓 满体力天妒可获得判定牌", cao, [{ ...wei, skills: ["tiandu"] }, shu, wu], damageTest, { handNames: ["shan"] }, 3),
	scene("兴宫 残血队友独立拒绝横置", weakCao, [wounded(wei), threat, wu], seq(show(4, "sha"), use), { linked: false }, 3, { deck: redDeck }),
	scene(
		"兴宫 已横置队友受属性杀时防连环",
		weakCao,
		[wounded(wei), threat, wu],
		seq({ type: "link", player: 3 }, show(4, "sha"), use, attack(4, 3)),
		{ hp: 1, inGame: true, linked: false },
		2,
		{ deck: blackDeck }
	),
	scene("陷嗣 暗手牌换色仍只取一张", wounded(liu), [hand(attacker, blackDodge), hand(wu, redDodge), han], prepare, {
		expansions: ["shan:heart"],
	}),
	scene("陷嗣 一张旧逆后避开同色", wounded(hand(liu, sha)), [equip(attacker, armor), equip(wu, horse), han], seq(stack("sha"), prepare), {
		expansions: ["sha:club", "chitu:heart"],
	}),
	scene("陷嗣 先取一张后挑异色装备", wounded(liu), [hand(attacker, blackDodge), equip(wu, seal, horse), han], prepare, {
		expansions: ["shan:club", "chitu:heart"],
	}),
	scene("陷嗣 首牌取红则改拿黑色装备", wounded(liu), [hand(attacker, redDodge), equip(wu, seal, horse), han], prepare, {
		expansions: ["shan:heart", "yuxi:club"],
	}),
	scene(
		"陷嗣 友军刘封不出杀",
		vulnerableLiu,
		[attacker, wu, han],
		seq(stack("sha"), stack("shan"), enemyPhase),
		{ inGame: true, expansions: ["sha:club", "shan:club"] },
		2,
		{ players: [shuAlly, vulnerableLiu, wu, han, qun] }
	),
	scene(
		"陷嗣 优先用逆保留手牌杀",
		vulnerableLiu,
		[weiAlly, wu, han],
		seq(stack("sha"), stack("shan"), enemyPhase),
		{ handNames: ["sha", "shan"], useTargets: [["sha", 2]] },
		1,
		{ players: [hand(weiAlly, sha), vulnerableLiu, wu, han, qun] }
	),
	scene(
		"陷嗣 异色逆不可用",
		hand(liu, sha, redDodge),
		[attacker, wu, han],
		seq(stack("sha"), stack("shan"), enemyPhase),
		{ hp: 4, expansions: ["sha:club", "shan:heart"] },
		2,
		{ players: [attacker, hand(liu, sha, redDodge), wu, han, qun] }
	),
	scene("残蚀 延时锦囊和装备权衡", sun, [judge(wei, skipPlay, supply), equip(shu, seal, armor), han], take(2, 2), {
		handNames: ["bagua", "yuxi"],
	}),
	scene(
		"残蚀 不替敌人白银回血",
		sun,
		[equip(wounded(wei), lion, horse), shu, han],
		take(2, 2),
		{ hp: 1, equip: ["baiyin:club", "chitu:heart"] },
		3
	),
	scene(
		"残蚀 帮队友拆判定时不拿关键装备",
		sun,
		[judge(equip(wu, seal), skipPlay, supply), shu, han],
		take(2, 2),
		{ equip: ["yuxi:club"], judge: [] },
		3
	),
	scene("残蚀 大摸牌保留五张", sun, [equip(wei, seal, armor), shu, han], take(2, 5), { handNames: Array(5).fill("shan") }),
	scene(
		"内伐 连用装备时弃非基本",
		hand(yuan, armor, seal, blackDodge),
		[wei, shu, wu],
		playTurn,
		{ skills: { gz_bq_neifa: 1 }, equip: ["bagua:spade", "yuxi:club"] },
		2,
		{ deck: [sword, ...blackDeck] }
	),
	scene("内伐 摸到闪先吃桃", hand(wounded(yuan), tao, tao, blackDodge), [wei, shu, wu], playTurn, { hp: 3, skills: { gz_bq_neifa: 1 } }),
];
