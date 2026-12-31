// 让真实托管决定弃牌、拼点、触发及目标。仅为特定出牌阶段预置使用顺序。
const wei = { main: "gz_caocao", vice: "gz_simayi", identity: "wei", shown: 1 };
const shu = { main: "gz_guanyu", vice: "gz_zhangfei", identity: "shu", shown: 1 };
const deck = ["sha:heart", "shan:diamond", "tao:heart", "jiu:club", "sha:spade", "sha:club"];
// 一号位保留玩家控制，参与测试的机器人依次坐在二至八号位。
const test = (label, players, action, expect, expectPlayer = 1) => ({
	name: "不臣托管 " + label, seed: 800, bots: true, players: [observer, ...players, ...others.slice(players.length - 1)],
	deck, action: { ...action, player: action.player + 1 }, decisions: [], expectPlayer: expectPlayer + 1, expect,
});
const observer = { ...wei, main: "gz_xuzhu", vice: "gz_dianwei", hand: ["shan:heart", "shan:club", "sha:club"] };
const others = [
	{ ...shu, main: "gz_zhaoyun", vice: "gz_huangzhong" },
	{ ...shu, main: "gz_liubei", vice: "gz_machao" },
	{ ...shu, main: "gz_pangtong", vice: "gz_zhugeliang" },
	{ ...shu, main: "gz_menghuo", vice: "gz_zhurong" },
	{ ...shu, main: "gz_weiyan", vice: "gz_huangyueying" },
	{ ...shu, main: "gz_ganning", vice: "gz_lvmeng", identity: "wu" },
];
const hurt = { type: "damage", player: 2, target: 2 };
const start = { type: "phaseZhunbei", player: 2 };
const use = { type: "phaseUse", player: 1 };
const turn = { type: "phaseEnd", player: 1 };
const unit = (main, options = {}) => ({ ...wei, main, hp: 4, maxHp: 4, ...options });
const linked = { type: "link", player: 1 };
const sequence = (...plays) => ({ type: "sequence", player: 1, plays: plays.map(a => ({ ...a, player: (a.player ?? 1) + 1 })) });
const skill = (name, count) => ({ skills: { ["gz_bc_" + name]: count } });
const partner = { ...wei, main: "gz_xunyu", vice: "gz_zhanghe" };
const play = (...cards) => [...cards.map(card => ({ card, target: 1 })), false].map(result => ({
	player: 1, skill: "phaseUse", type: "chooseToUse", result,
}));
const support = (label, main, identity, hand, expect, decisions, actor = {}) => ({
	name: "不臣托管 " + label, seed: 800, bots: true,
	players: [{ ...wei, ...actor }, unit(main, { hand, identity }), ...others],
	deck, action: { type: "turn", player: 1, phases: ["phaseUse"] }, decisions, expectPlayer: 1, expect,
});
const gear = { hand: ["zhuge:club", "bagua:club"] };
const heal = { hp: 1, maxHp: 4, hand: ["tao:heart", "tao:diamond"] };
const supportHand = ["sha:club", "tao:heart"];

const spare = ["shandian:club", "shandian:spade", "shandian:heart"];
const donationPlayers = hp => [
	unit("gz_xf_sufei", { hp, hand: spare }),
	{ ...partner, hp: 1, maxHp: 5, hand: ["tao:heart", "tao:diamond", "tao:heart", "tao:diamond", ...spare] },
];
const threeOffers = { type: "useCards", player: 2, turn: 3, plays: Array.from({ length: 4 }, () => ({ card: "tao", target: 3 })) };
const sequenceOfCards = (...cards) => ({ type: "useCards", player: 1, plays: cards.map(card => ({ card, target: 2 })) });
export const scenarios = [
	test("恃力不与友方拼点", [unit("gz_xuzhu", { hand: ["shan:club:13"] }), { ...partner, main: "gz_bc_zulang", hand: ["sha:heart:2"] }], use, skill("shili_use", 0)),
	test("避乱一件装备使相邻敌人距离为二", [unit("gz_shixie", { equip: ["zhuge:club"] }), shu],
		{ type: "distance", player: 2, target: 2, amount: 2 }, { equip: ["zhuge:club"] }),
	test("浪迹被指定前双向加一后还原", [unit("gz_liuba", { hand: ["sha:spade"] }), { ...shu, hand: ["guohe:club"] }],
		sequence({ type: "distance", player: 2, target: 2, amount: 2 }, { type: "distance", target: 3, amount: 2 },
			{ type: "useCard", player: 2, target: 2, card: "guohe" }, { type: "distance", player: 2, target: 2, amount: 1 }),
		{ hand: [] }),
	test("逐流连续三张非伤害装备失去体力", [unit("gz_bc_caimaozhangyun", { hand: ["zhuge:club", "bagua:club", "dilu:club"] }), shu],
		sequenceOfCards("zhuge", "bagua", "dilu"), { hp: 3, ...skill("zhuliu", 3) }),
	test("利动首杀被当顺手牵羊使用", [unit("gz_bc_yufuluo", { hand: ["sha:club"] }), { ...shu, hand: ["tao:diamond"] }],
		use, { hp: 4, hand: [] }, 2),
	test("数荐第三次队友交三牌救苏飞", donationPlayers(1), threeOffers, { hp: 2, ...skill("shujian", 3) }),
	test("数荐满血苏飞不收三张牌", donationPlayers(4), threeOffers,
		{ hand: [...deck.slice(0, 3), ...spare], ...skill("shujian", 3) }, 2),
	support("观微同花色让队友摸牌再出牌", "gz_panjun", "wei", supportHand,
		{ phases: ["phaseUse", "phaseDraw", "phaseUse"], ...skill("guanwei", 1) }, [...play("zhuge", "bagua"), ...play()], gear),
	support("观微异色给空手队友摸牌", "gz_panjun", "wei", ["shandian:spade"],
		{ phases: ["phaseUse", "phaseDraw"], ...skill("guanwei", 1) }, play("zhuge", "bagua"), gear),
	support("观微不资敌", "gz_panjun", "shu", supportHand,
		{ phases: ["phaseUse"], ...skill("guanwei", 0) }, play("zhuge", "bagua"), gear),
	support("观微保留桃", "gz_panjun", "wei", ["tao:heart"],
		{ phases: ["phaseUse"], ...skill("guanwei", 0) }, play("zhuge", "bagua"), gear),
	support("数荐给当前回合队友补牌", "gz_xf_sufei", "wei", supportHand,
		{ hand: ["sha:heart"], ...skill("shujian", 1) }, play("tao", "tao"), heal),
	support("数荐不帮敌人过牌", "gz_xf_sufei", "shu", supportHand,
		{ hand: [], ...skill("shujian", 0) }, play("tao", "tao"), heal),
	support("数荐不弃桃过牌", "gz_xf_sufei", "wei", ["tao:heart"],
		{ hand: [], ...skill("shujian", 0) }, play("tao", "tao"), heal),
	test("烈节以红色废牌换牌", [unit("gz_bc_weizi", { hand: ["shan:heart", "shan:diamond", "shan:club"] }), shu], hurt, skill("liejie", 1)),
	test("烈节伤害来源宁弃低价牌也不让敌人多摸", [unit("gz_bc_weizi", { hand: ["sha:heart"] }), { ...shu, hand: ["shandian:spade"] }], hurt, { hand: [] }, 2),
	test("烈节友方来源让卫兹多摸", [unit("gz_bc_weizi", { hand: ["sha:heart"] }), { ...partner, hand: ["shandian:spade"] }], hurt, { deck: deck.slice(2), ...skill("liejie", 1) }),
	test("烈节保留桃", [unit("gz_bc_weizi", { hand: ["tao:heart"] }), shu], hurt, { hand: ["tao:heart"], ...skill("liejie", 0) }),
	test("袭射对残血敌人出杀", [unit("gz_huangzu", { equip: ["zhuge:club"] }), { ...shu, hp: 2 }], start, { hp: 1 }, 2),
	test("袭射没有装备不发动", [unit("gz_huangzu"), { ...shu, hp: 2 }], start, { hp: 2 }, 2),
	test("袭射保留装备不杀队友", [unit("gz_huangzu", { equip: ["zhuge:club"] }), partner], start, { equip: ["zhuge:club"] }),
	test("恃力由敌方大点数发起", [unit("gz_zhangliao", { hand: ["sha:club:13"] }), { ...shu, main: "gz_bc_zulang", hand: ["sha:heart:2"] }], use, { hand: [], ...skill("shili_use", 1) }),
	test("恃力有大点桃也保留", [unit("gz_zhangliao", { hand: ["tao:heart:13"] }), { ...shu, main: "gz_bc_zulang", hand: ["sha:heart:2"] }], use, skill("shili_use", 0)),
	test("恃力小点不送牌", [unit("gz_zhangliao", { hand: ["shan:diamond:2"] }), { ...shu, main: "gz_bc_zulang", hand: ["sha:heart:12"] }], use, skill("shili_use", 0)),
	test("雁行没有队列时保留原牌", [unit("gz_bc_gongsunzan", { identity: "qun" }), shu],
		{ type: "draw", player: 1 }, { hand: ["sha:heart"], ...skill("yanhang", 0) }),
	test("雁行队友转交并补牌", [unit("gz_bc_gongsunzan"), partner, shu],
		{ type: "draw", player: 2 }, { hand: ["sha:heart"] }),
	test("雁行保留濒危时最后一闪", [unit("gz_bc_gongsunzan"), { ...partner, hp: 1 }, shu],
		sequence({ type: "draw", player: 3 }, { type: "draw", player: 2 }), { hand: ["shan:diamond"] }, 2),
	test("众矢重置同势力并增伤", [unit("gz_bc_cenhun"), partner, shu],
		sequence(linked, { ...linked, player: 2 }, { ...hurt, player: 3, nature: "fire" }), { hp: 2, ...skill("zhongshi", 1) }),
	test("众矢独自横置也增伤", [unit("gz_bc_cenhun"), shu], sequence(linked, { ...hurt, nature: "fire" }), { hp: 2, ...skill("zhongshi", 1) }),
	test("异变两点火伤不足", [unit("gz_bc_zhangbaozhangliang"), shu],
		sequence({ type: "damage", player: 1, target: 3, amount: 2, nature: "fire" }, turn), skill("yibian", 0)),
	test("异变三点火伤后攻击敌人", [unit("gz_bc_zhangbaozhangliang"), { ...shu, hp: 5, maxHp: 5 }],
		sequence({ type: "damage", player: 1, target: 3, amount: 3, nature: "fire" }, turn), { hp: 1, ...skill("yibian", 1) }, 2),
	test("异变不攻击队友", [unit("gz_bc_zhangbaozhangliang"), { ...partner, main: "gz_caoren", hp: 5, maxHp: 5 }, ...others.map(o => ({ ...o, identity: "wei" }))],
		sequence({ type: "damage", player: 1, target: 3, amount: 3, nature: "fire" }, turn), { hp: 2, ...skill("yibian", 0) }, 2),
	...["shan:diamond", "wuzhong:heart"].map(last =>
		support("AI-09 SR-001 观微异色不窥视队友暗牌 " + last, "gz_panjun", "wei", ["shandian:spade"],
			{ phases: ["phaseUse", "phaseDraw"], ...skill("guanwei", 1) }, play("zhuge", "bagua"),
			{ hand: [...gear.hand, "shan:diamond", "shan:heart", last] })),
];
