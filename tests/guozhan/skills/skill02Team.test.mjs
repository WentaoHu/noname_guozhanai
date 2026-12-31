const jin = name => "gz_hanjin_jin_" + name;
const hero = (identity, main, vice, extra = {}) => ({ identity, main, vice, hp: 4, maxHp: 4, shown: 1, ...extra });
const yanghu = hero("jin", jin("simayan"), jin("yanghu"));
const jinAlly = hero("jin", jin("jiachong"), jin("zhanghuyuechen"));
const wei = hero("wei", "gz_xuzhu", "gz_zhangliao");
const shu = hero("shu", "gz_zhangfei", "gz_guanyu");
const wu = hero("wu", "gz_sunquan", "gz_lvmeng");
const sha = "sha:club", shan = "shan:diamond", tao = "tao:heart";
const duplicates = [sha, sha, sha, sha];
const suits = [sha, "sha:spade", "sha:heart", shan];
const shunliu = jin("shunliu");
const shunliuUses = count => ({ skills: { [shunliu]: count } });
const sequence = (...plays) => ({ type: "sequence", player: 1, plays });
const strike = { type: "damage", player: 1, target: 2, nature: "thunder" };
const link = player => ({ type: "link", player });
const turn = (player, phases, roundStart = false) => ({ type: "turn", player, turn: player, phases, roundStart });
const damage = (player, target) => ({ type: "damage", player, target });
function scene(label, players, action, expect, expectSeats = {}, deck = [], extra = {}) {
	return {
		name: "SKILL-02 第六批 " + label, seed: 529, hanjin: true, commanders: false, bots: "all", decisions: [],
		players, action, deck: [...deck, ...duplicates, ...suits], expectPlayer: 1, expect, expectSeats, ...extra,
	};
}

export const scenarios = [
	scene("顺流 全场没有可弃牌时跳过", [yanghu, shu, wei, wu], strike,
		shunliuUses(0), { 2: { hp: 3 } }),
	scene("顺流 受伤敌手空仍可拆另一横置敌", [yanghu, shu, { ...wei, hand: [shan] }, wu],
		sequence(link(3), strike), shunliuUses(1), { 2: { hp: 3 }, 3: { hp: 4, hand: [], linked: true } }),
];

// 批次复核的策略窗口和规则对照仅在手动验收时运行。
if (process.env.SKILL02_TEAM_VARIANTS === "1") {
	const han = hero("han", "gz_han_dongcheng", "gz_han_huangfusong", { hp: 1 });
	const later = hero("han", "gz_han_wangyun", "gz_han_hejin", { hp: 1 });
	const liu = hero("han", "gz_bc_liushi", "gz_han_fuwan", { hp: 1 });
	const returnPeaches = [
		turn(3, ["phaseZhunbei"], true),
		{ type: "loseHp", player: 1 },
		turn(3, ["phaseZhunbei"], true),
		{ type: "loseHp", player: 2 },
	];
	const becomeDying = { type: "loseHp", player: 4 };
	const showSuits = ["sha", "shan"].map(card => ({ type: "showCards", player: 2, card }));
	const returnSave = (show = true) => sequence(...returnPeaches, ...(show ? showSuits : []), becomeDying);
	const armor = (player, name) => ({ ...player, equip: [name] });

	scenarios.push(
		scene("结草 明示后援四色仍被首位截断", [han, { ...later, hand: suits }, wu, liu], returnSave(),
			{ hand: [], useTargets: [] }, { 2: { hand: suits, useTargets: [] }, 4: { inGame: false } }, [...suits, ...suits]),
		scene("结草 后援暗手不作为救援保证", [han, { ...later, hand: suits }, wu, liu], returnSave(false),
			{ hand: [], useTargets: [] }, { 2: { hand: suits, useTargets: [] }, 4: { inGame: false } }, [...suits, ...suits], { seed: 530 }),
		scene("结草 首位可凑四色即救人", [{ ...han, hand: suits }, { ...later, hand: suits }, wu, liu], returnSave(),
			{ useTargets: [["tao", 4]] }, { 2: { hand: suits }, 4: { hp: 1, inGame: true } }, [...suits, ...suits]),
		scene("结草 规则对照 首位明确放弃后后援实际回救", [han, { ...later, hand: suits }, wu, liu], returnSave(),
			{ useTargets: [] }, { 2: { hand: duplicates, useTargets: [["tao", 4]] }, 4: { hp: 1, inGame: true } }, [...suits, ...suits], {
				bots: true, decisions: [{ player: 1, skill: "gz_bc_jiecao", type: "chooseBool", result: false }],
			}),
		scene("顺流 先拆明敌再拆横置同势护甲", [yanghu, { ...shu, hand: [sha] },
			armor(jinAlly, "bagua:spade"), armor(hero("jin", jin("shibao"), jin("zhanghua")), "renwang:club"), wu],
			sequence(link(3), link(4), strike), shunliuUses(1), { 2: { hp: 3, hand: [] }, 3: { equip: [] }, 4: { equip: [] } }),
		scene("顺流 对手失牌且横友失白银回血", [yanghu, { ...shu, hand: [sha] },
			armor({ ...jinAlly, hp: 2 }, "baiyin:club"), wu],
			sequence(link(3), strike), shunliuUses(1), { 2: { hp: 3, hand: [] }, 3: { equip: [], hp: 3 } }, [], { seed: 530 }),
	);

	const dun = hero("wei", "gz_xiahoudun", "gz_caoren");
	const hidden = player => ({ ...player, identity: "unknown", hidden: ["main", "vice"], shown: 0 });
	const wuAlly = hero("wu", "gz_ganning", "gz_huanggai");
	const ganglie = (count, hp, stats = {}) => [{ hp: 3, skills: { gz_ganglie: count } }, { 2: { hp, ...stats } }];
	const dark = { identity: "unknown", hidden: ["main", "vice"] };
	scenarios.push(
		scene("刚烈 明敌红判反伤", [dun, shu, wu, wuAlly], damage(2, 1), ...ganglie(1, 3), [tao]),
		scene("刚烈 明友不反伤", [dun, wei, wu, wuAlly], damage(2, 1), ...ganglie(0, 4), [tao]),
		scene("刚烈 双暗来源受反伤", [dun, hidden(shu), wu, wuAlly], damage(2, 1), ...ganglie(1, 3, dark), [tao]),
		scene("刚烈 双暗来源换底将保持输入", [dun, hidden(wei), wu, wuAlly], damage(2, 1), ...ganglie(1, 3, dark), [tao]),
	);

	const bian = hero("wei", "gz_bianfuren", "gz_caohong");
	const laterWei = hero("wei", "gz_guojia", "gz_xuhuang", { hp: 1, hand: duplicates });
	const discardTurns = sequence(turn(1, []),
		turn(2, ["phaseZhunbei", "phaseDiscard"]), turn(3, ["phaseZhunbei", "phaseDiscard"]));
	const yuejian = { skills: { gz_hj_yuejian: 1 } };
	scenarios.push(
		scene("约俭 首位满血照样弃牌而后位只能留一张", [bian, { ...wei, hand: [...duplicates, sha, sha] }, laterWei, wu],
			discardTurns, yuejian, { 2: { hand: duplicates }, 3: { hand: [sha] } }),
		scene("约俭 首位无弃实际补摸", [bian, { ...wei, hand: [sha, sha] }, laterWei, wu],
			discardTurns, yuejian, { 2: { hand: [sha, sha, shan] }, 3: { hand: [sha] } }, [shan], { seed: 530 }),
		scene("约俭 规则对照 首位明确放弃同轮可给后位", [bian, { ...wei, hand: [...duplicates, sha, sha] }, laterWei, wu],
			discardTurns, yuejian, { 2: { hand: duplicates }, 3: { hand: [...duplicates, shan] } }, [shan], {
				bots: true, decisions: [false, true].map(result => ({ player: 1, skill: "gz_hj_yuejian", type: "chooseBool", result })),
			}),
	);

	const pi = hero("wei", "gz_caopi", "gz_dianwei", { hp: 2 });
	const enemyNext = { ...shu, hand: [sha] };
	const hitAndNext = sequence(damage(2, 1), turn(2, ["phaseDraw"]));
	const fangzhu = count => ({ hp: 1, skills: { gz_fangzhu: count } });
	scenarios.push(
		scene("放逐 损三血时放过即将行动的明敌", [pi, enemyNext, wei, wu], hitAndNext,
			{ ...fangzhu(0), phases: ["phaseDraw"] }, { 2: { turned: false, hand: [sha, shan, shan] } }, [shan, shan]),
		scene("放逐 规则对照 指定缺牌明敌后跳过行动", [pi, enemyNext, wei, wu], hitAndNext,
			{ ...fangzhu(1), phases: [] }, { 2: { turned: false, hand: [sha, shan, shan] } }, [shan, shan], {
				bots: true, decisions: [{ player: 1, skill: "gz_fangzhu", type: "chooseTarget", result: [2] }],
			}),
		scene("放逐 可付四张的明敌弃牌后仍行动", [{ ...pi, hp: 4 }, shu, wei, wu],
			sequence({ type: "draw", player: 2, amount: 2 }, damage(2, 1), turn(2, ["phaseDraw"])),
			{ hp: 3, skills: { gz_fangzhu: 1 } }, { 2: { turned: false, hand: [shan, shan] } }, [...duplicates, shan, shan]),
	);
}
