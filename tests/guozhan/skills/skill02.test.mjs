const jin = name => "gz_hanjin_jin_" + name;
const hero = (identity, main, vice, hp = 4, hand = []) => ({ identity, main, vice, hp, hand, maxHp: 4, shown: 1 });
const shu = hero("shu", "gz_zhangfei", "gz_guanyu");
const wu = hero("wu", "gz_lvmeng", "gz_sunquan");
const wei = hero("wei", "gz_caopi", "gz_dianwei");
const chunhua = hero("jin", jin("zhangchunhua"), jin("zhanghuyuechen"));
const liu = hero("han", "gz_bc_liushi", "gz_han_fuwan", 1);
const ally = hero("han", "gz_han_dongcheng", "gz_han_huangfusong", 1);
const sha = "sha:club", dodge = "shan:diamond", peach = "tao:heart";
const suits = [sha, "sha:spade", "sha:heart", dodge];
const duplicates = [sha, sha, sha, sha];
const damage = (player, target, amount = 1) => ({ type: "damage", player, target, amount });
const sequence = (...plays) => ({ type: "sequence", player: 1, plays });
const round = { type: "turn", player: 3, turn: 3, phases: ["phaseZhunbei"], roundStart: true };
const dying = player => ({ type: "loseHp", player });
function scene(label, players, action, expect, expectSeats = {}, deck = []) {
	return {
		name: "SKILL-02 " + label, seed: 521, hanjin: true, commanders: false, bots: "all", decisions: [], players, action,
		deck: [...deck, ...duplicates, ...suits], expectPlayer: 1, expect, expectSeats,
	};
}
const hit = amount => sequence({ type: "link", player: 1 }, damage(2, 1, amount));
const long = ["shandian:spade", "wugu:heart", "taoyuan:heart", "tiesuo:club"];
const rescue = { hp: 1, inGame: true };
export const scenarios = [
	scene("扼绝 不为友伤付技能", [chunhua, hero("jin", jin("shibao"), jin("zhanghua"), 2), shu, wu],
		damage(1, 2), { skills: { [jin("ejue")]: 0 }, hasSkills: { [jin("shangshi")]: true } }, { 2: rescue }),
	scene("扼绝 空手增伤击杀明敌", [chunhua, { ...shu, hp: 2 }, wu],
		damage(1, 2), { skills: { [jin("ejue")]: 1 } }, { 2: { inGame: false } }),
	scene("放逐 一血不为长名牌平置送命", [{ ...shu, hp: 1, hand: long.slice(0, 2) }, wei, wu],
		damage(1, 2), { ...rescue, hand: long, turned: true }, { 2: { skills: { gz_fangzhu: 1 } } }, long.slice(2)),
	scene("放逐 短名牌可安全平置", [{ ...shu, hp: 1, hand: [sha, sha] }, wei, wu],
		damage(1, 2), { ...rescue, hand: [], turned: false }, {}, [sha, sha]),
	scene("忠绝 防一点留余牌", [hero("shu", "gz_bc_huoyi", "gz_zhaoyun", 3, [...duplicates, peach]), wu, wei],
		hit(1), { hp: 3, linked: true, hand: [sha, sha, sha, peach], skills: { gz_bc_zhongjue: 1 } }),
	scene("忠绝 两点弃两张清手复原", [hero("shu", "gz_bc_huoyi", "gz_zhaoyun", 3, [sha, sha]), wu, wei],
		hit(2), { hp: 3, linked: false, hand: [], skills: { gz_bc_zhongjue: 1 } }),
	scene("救援 躬亲 重复花色中凑齐四色", [{ ...liu, hand: duplicates }, ally, wu, shu],
		sequence(round, dying(2)), { hand: duplicates, useTargets: [["tao", 2]] }, { 2: rescue }, suits),
	scene("救援 躬亲 缺花色时保留闪", [{ ...liu, hand: [dodge] }, ally, wu, shu],
		sequence(round, dying(2)), { hand: [dodge], useTargets: [], skills: { gz_bc_gongqin: 1 } }, { 2: { inGame: false } }, duplicates),
	scene("救援 结草 先由躬亲救友再获四色回救", [liu, { ...ally, hand: duplicates }, wu, shu],
		sequence(round, dying(2), dying(1)), { ...rescue, useTargets: [["tao", 2]] },
		{ 2: { ...rescue, useTargets: [["tao", 1]], hand: duplicates } }, [...suits, ...suits]),
];

// 手动留出，不增加默认 PR 场景。
if (process.env.SKILL02_VARIANTS === "1") {
	const mixed = [sha, sha, sha, "tiesuo:club"];
	const wounded = (hp, hand) => hero("shu", "gz_bc_huoyi", "gz_machao", hp, hand);
	scenarios.push(
		scene("留出 放逐 混合牌名安全平置", [{ ...shu, hp: 1, hand: [...mixed, long[0]] }, wei, wu],
			damage(1, 2), { ...rescue, turned: false }, {}, long.slice(1, 3)),
		scene("留出 放逐 恰七字", [{ ...shu, hp: 1, hand: mixed.slice(0, 2) }, wei, wu],
			damage(1, 2), { ...rescue, hand: [], turned: false }, {}, mixed.slice(2)),
		scene("留出 放逐 长牌名逆序", [{ ...shu, hp: 1, hand: long.slice(2) }, wei, wu],
			damage(1, 2), { ...rescue, hand: long, turned: true }, {}, long.slice(0, 2)),
		scene("留出 忠绝 一血防两点留闪", [wounded(1, [sha, sha, dodge]), wu, wei],
			hit(2), { ...rescue, linked: false, hand: [dodge] }),
		scene("留出 忠绝 三伤弃三留桃", [wounded(4, [sha, sha, sha, peach]), wu, wei],
			hit(3), { hp: 4, linked: true, hand: [peach] }),
		scene("留出 躬亲 同花色留桃", [{ ...liu, hand: [peach, sha, sha] }, ally, wu, shu],
			sequence(round, dying(2)), { hand: [peach, sha, sha], useTargets: [["tao", 2]] }, { 2: rescue }, suits.slice().reverse()),
		scene("留出 结草 回救缺色留闪", [liu, { ...ally, hand: [dodge] }, wu, shu],
			sequence(round, dying(2), dying(1)), { inGame: false, useTargets: [["tao", 2]] },
			{ 2: { ...rescue, hand: [dodge], useTargets: [] } }, [...suits, ...duplicates]),
		scene("留出 扼绝 友方满血", [chunhua, hero("jin", jin("shibao"), jin("zhanghua")), shu, wu],
			damage(1, 2), { hasSkills: { [jin("shangshi")]: true } }, { 2: { hp: 3 } }),
	);
}
