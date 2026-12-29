const general = (identity, main, vice, hp = 4) => ({
	identity, main: "gz_" + main, vice: "gz_" + vice, hp, maxHp: hp, shown: 1,
});
const wei = general("wei", "zhanghe", "xiahouyuan");
const shu = general("shu", "weiyan", "huangzhong");
const wu = general("wu", "ganning", "lvmeng");
const qun = general("qun", "lvbu", "jiling");
const otherQun = general("qun", "yanwen", "pangde");
const han = general("han", "han_wangyun", "han_hejin");
const tian = general("han", "bq_tianchou", "han_hejin");
const yuan = general("han", "bq_yuanwei", "han_wangrong", 3);
const cheng = general("wei", "bq_chengyu", "zhangliao", 3);
const chen = general("wei", "bq_chenqun", "zhenji", 3);
const yang = general("shu", "bq_yangyi", "zhaoyun", 3);
const pu = general("wu", "bq_chengpu", "lvmeng");
const ally = general("wu", "sunjian", "huanggai");
const gu = general("wu", "bq_guyong", "zhouyu", 3);
const gao = general("qun", "bq_gaolan", "pangde");
const cai = general("qun", "bq_caifuren", "jiaxu", 3);
const hand = (hero, ...cards) => ({ ...hero, hand: cards });
const equip = (hero, ...cards) => ({ ...hero, equip: cards });
const low = (hero, hp = 1) => ({ ...hero, hp });
const fish = hero => ({ ...hero, marks: { yinyang_mark: 1 } });
const sha = "sha:club", shan = "shan:diamond", tao = "tao:heart", armor = "bagua:club", weapon = "qinglong:spade";
const phase = { type: "phaseUse", player: 1 };
const hit = { type: "damage", player: 1, target: 2 };
const slash = { type: "useCard", player: 1, card: "sha", target: 2 };
const end = { type: "phaseJieshu", player: 1 };
const discard = { type: "discardEquip", player: 1 };
const link = { type: "link", player: 1 };
const flip = { type: "turnOver", player: 1 };
const sequence = (...plays) => ({ type: "sequence", player: 1, plays });
function scene(name, players, expectPlayer, expect, action = phase, options = {}) {
	return {
		name: "矢包AI " + name, players, expectPlayer, expect, action, bots: "all", seed: 800, inpile: true,
		deck: [sha, tao, shan, "sha:heart", "jiu:club", "shan:spade", tao, sha, shan], decisions: [], ...options,
	};
}

export const scenarios = [
	scene("唆令 不因友方暗杀而误伤", [hand(yuan, sha), hand(han, sha), hand(general("han", "han_dongcheng", "han_fuwan"), sha), wei],
		3, { hp: 4, hand: [sha] }, phase, {
			bots: true, decisions: [
				{ player: 1, skill: "phaseUse", type: "chooseToUse", result: { skill: "gz_bq_suoling", cards: [0], targets: [2, 3] } },
				{ player: 1, skill: "phaseUse", type: "chooseToUse", result: false },
			],
		}),
	scene("袭阵 尚能留闪时可同意被拆", [hand({ ...gao, vice: "gz_jiaxu" }, sha, sha), hand(wei, shan, shan), shu, wu],
		2, { hp: 4, hand: [], hasSkills: { gz_bq_xizhen_ban: false }, skills: { gz_bq_xizhen: 1, discardPlayerCard: 1 } }),
	scene("献州 危急时选无法反伤自己的敌人", [equip(low(cai), armor), wei, wu, shu],
		1, { hp: 2, awakened: ["gz_bq_xianzhou"] }),
	scene("法恩 放逐叠置时额外摸一张", [general("wei", "caopi", "xuzhu", 3), wei, chen, wu],
		2, { hand: [sha, tao, shan], skills: { gz_bq_faen: 1 } }, { type: "damage", player: 4, target: 1 }, {
			bots: true, decisions: [{ player: 1, skill: "gz_fangzhu", type: "chooseTarget", result: [2] }],
		}),
	scene("度断 一血保留龙胆转闪", [hand(wei, sha), hand(low(yang), sha), wu, qun],
		2, { hp: 1, hand: [], skills: { gz_bq_duduan: 0 } }, slash, { deck: [shan, shan, tao] }),
	scene("度断 无闪可转时摸二", [hand(wei, sha), yang, wu, qun],
		2, { hp: 2, hand: [sha, tao], skills: { gz_bq_duduan: 1 } }, slash),
	// 固定一号位交牌和指定对象。二号位是否出两黑、三号位是否反击均由托管决定。
	...[sha, shan].map(card => scene("唆令 藤甲暗牌 " + card,
		[hand(yuan, sha), hand(han, sha), equip(hand(wei, card), "tengjia:club"), wu],
		2, { hand: [sha, sha], useTargets: [], hp: card === sha ? 3 : 4 }, phase, {
			bots: true, decisions: [
				{ player: 1, skill: "phaseUse", type: "chooseToUse", result: { skill: "gz_bq_suoling", cards: [0], targets: [2, 3] } },
				{ player: 1, skill: "phaseUse", type: "chooseToUse", result: false },
			],
		})),
	scene("唆令 不让一血空手队友面对反杀", [hand(yuan, sha), low(han), hand(wei, sha), hand(wu, sha)],
		2, { hp: 1, skills: { gz_bq_suoling: 0 } }),
	scene("唆令 有两黑可打空手敌人", [hand(yuan, sha), hand(han, sha), hand(wei, sha), wu],
		4, { hp: 3, skills: { gz_bq_suoling: 1 } }),
	scene("品第 受伤不送空手敌人牌", [wu, hand(chen, shan), qun, han],
		2, { hand: [shan], skills: { gz_bq_pindi_hurt: 0 } }, hit),
	scene("品第 受伤可令敌人弃牌", [hand(wu, tao), hand(chen, shan), qun, han],
		1, { hand: [], skills: { gz_bq_pindi_hurt: 1 } }, hit),
	scene("品第 可拆唯一明装八卦", [hand(chen, shan), equip(wu, armor), qun, han],
		2, { equip: [], skills: { gz_bq_pindi: 1 } }),
	scene("品第 低血保留唯一闪", [hand(low(chen), shan), equip(wu, armor), qun, han],
		1, { hand: [shan], skills: { gz_bq_pindi: 0 } }),
	scene("醇义 先酒后杀", [hand(fish(pu), sha), wei, ally, qun], 2, { hp: 2 }),
	scene("醇义 队友无杀不空喝", [fish(general("wu", "ganning", "sunjian")), wei, pu, qun],
		1, { useTargets: [], hand: [shan] }, phase, { deck: [shan, tao] }),
	scene("醇义 濒死仍能自救", [wei, fish(low(ally)), pu, qun], 2, { hp: 1, marks: {} }, hit),
	scene("袭阵 留唯一杀进攻", [hand(gao, sha), wei, shu, wu],
		2, { hp: 3, skills: { gz_bq_xizhen: 0 } }),
	scene("袭阵 不白弃桃", [hand(gao, tao), wu, wei, shu], 1, { hand: [tao] }),
	scene("袭阵 两杀可弃一进攻", [hand(gao, sha, sha), hand(wei, shan), shu, wu],
		2, { hp: 3, skills: { gz_bq_xizhen: 1 } }),
	scene("袭阵 攻击者已空手时保桃", [hand(gao, sha), hand(low(wei), tao), shu, wu],
		2, { hand: [tao], hasSkills: { gz_bq_xizhen_ban: true } }, phase, {
			bots: true, decisions: [
				{ player: 1, skill: "gz_bq_xizhen", type: "chooseToDiscard", result: [0] },
				{ player: 1, skill: "phaseUse", type: "chooseToUse", result: false },
			],
		}),
	scene("窃听 留友方八卦并摸牌", [equip(low(qun), armor), cai, wei, shu], 2, { hand: [sha], equip: [] }, end),
	scene("窃听 取敌方八卦", [equip(low(wei), armor), cai, qun, shu], 2, { equip: [armor] }, end),
	scene("秉壹 杂色不亮牌", [hand(equip(gu, armor), sha, shan), ally, wei, qun],
		1, { skills: { gz_bq_bingyi: 0, showCards: 0 } }, discard),
	scene("秉壹 同色队友摸牌", [hand(equip(gu, armor), "sha:heart", shan), ally, wei, qun],
		2, { hand: [tao], skills: { gz_bq_bingyi: 1 } }, discard),
	scene("径出 拆后先杀再移出", [hand(tian, "guohe:spade", sha), equip(low(wei, 2), "zhuge:club")],
		2, { hp: 1, equip: [], skills: { gz_bq_jingchu: 1, gz_bq_fengyin: 1 } }),
	scene("献州 选择可攻击敌人的队友", [equip(cai, armor), qun, otherQun, wu, general("wei", "xuzhu", "dianwei")],
		5, { hp: 3, skills: { gz_bq_xianzhou: 1 } }, phase, { seed: 802 }),
	scene("献州 敌人能反伤时不送两装备", [equip(low(cai), armor, weapon), wei, shu, wu],
		1, { awakened: [], equip: [armor, weapon] }),
	scene("献州 一血交友方回血", [equip(low(cai), armor, weapon), qun, wei, shu],
		1, { hp: 3, awakened: ["gz_bq_xianzhou"] }),
	scene("胆戾 保留重要副将", [wu, cheng, shu, qun], 2, { hp: 2, vice: "gz_zhangliao" }, hit),
	scene("胆戾 残血可移除副将回血", [wu, low(cheng, 2), shu, qun], 2, { hp: 2, vice: "gz_shibing1wei" }, hit),
	// AI-01B 曹操降到三档。明张郃值七档，暗置时不能用他的分数，夏侯渊仅五档。
	scene("脱先 曹操换回明置张郃", [wu, low(wei), { ...cheng, vice: "gz_caocao" }, shu],
		3, { vice: "gz_zhanghe", skills: { swapGenerals: 1 } }, hit),
	scene("脱先 张郃暗置时不盲换曹操", [wu, { ...low(wei), hidden: ["main"] }, { ...cheng, vice: "gz_caocao" }, shu],
		3, { vice: "gz_caocao", skills: { swapGenerals: 0 } }, hit),
	scene("脱先 保留濒死者的明将", [wu, low(wei), { ...cheng, vice: "gz_shibing1wei" }, shu],
		3, { vice: "gz_zhanghe", skills: { swapGenerals: 1 } }, hit),
	scene("法恩 横置时摸牌", [wei, chen, shu, wu], 1, { linked: true, hand: [sha] }, link),
	scene("法恩 解除横置不再摸牌", [wei, chen, shu, wu],
		1, { linked: false, hand: [sha], skills: { gz_bq_faen: 1 } }, sequence(link, { type: "unlink" })),
	scene("法恩 叠置时摸牌", [wei, chen, shu, wu], 1, { hand: [sha], skills: { gz_bq_faen: 1 } }, flip),
	scene("法恩 平置不再摸牌", [wei, chen, shu, wu], 1, { hand: [sha], skills: { gz_bq_faen: 1 } }, sequence(flip, flip)),
];
