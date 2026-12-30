const base = { shown: 1, hp: 4, maxHp: 4 };
const wei = { ...base, main: "gz_xuzhu", vice: "gz_dianwei", identity: "wei" };
const wei2 = { ...wei, main: "gz_xuhuang", vice: "gz_zhanghe" };
const shu = { ...base, main: "gz_weiyan", vice: "gz_zhangfei", identity: "shu" };
const shu2 = { ...shu, main: "gz_huangzhong", vice: "gz_zhaoyun" };
const wu = { ...base, main: "gz_ganning", vice: "gz_lvmeng", identity: "wu" };
const qun = { ...base, main: "gz_lvbu", vice: "gz_jiling", identity: "qun" };
const deck = ["sha:spade", "shan:diamond", "tao:heart", "sha:spade", "shan:diamond", "sha:heart", "shan:diamond", "tao:heart"];
const use = { type: "phaseUse" };
const sequence = (...plays) => ({ type: "sequence", plays });
const range = (player, target, amount) => ({ type: "inRange", player, target, amount });
const dong = { ...wei, main: "gz_dongzhao", vice: "gz_caoren", hp: 3, maxHp: 3 };
const yan = { ...qun, main: "gz_yanbaihu", hand: ["sha:spade"] };

// 全部座位托管。主动技从完整出牌阶段开始，响应场景只提供来牌或触发条件。
function scene(name, players, expectPlayer, expect, action = use, seed = 800) {
	return { name: "不臣上托管 " + name, players, expectPlayer, expect, deck, seed, bots: "all", decisions: [], action: { player: 2, ...action } };
}

const focus = [wei, yan, { ...shu2, equip: ["tengjia:club"] }, { ...shu, equip: ["zhuge:club"] }];
const distant = [wei2, { ...dong, hand: ["shandian:spade", "sha:spade"] }, wei, shu];
const prep = { type: "phaseZhunbei" };
const end = { type: "phaseJieshu" };
const damage = { type: "damage", target: 3 };
const turn = { type: "turn", phases: ["phaseZhunbei"] };
const shi = { ...qun, main: "gz_shixie", vice: "gz_pangde", hp: 3, maxHp: 3, equip: ["chitu:heart"] };
const xu = { ...shu, main: "gz_re_xushu", hand: ["sha:spade"] };
const mi = { ...shu, main: "gz_mifangfushiren", hand: ["sha:spade", "shandian:spade", "shan:diamond"] };
const tang = { ...wu, main: "gz_tangzi" };
const liu = { ...shu, main: "gz_liuqi", hp: 1, maxHp: 3 };
const merchants = { ...shu, main: "gz_bc_zhangshipingsushuang", hp: 3, maxHp: 3, hand: ["tao:heart", "shandian:spade"] };
const put = card => ({ type: "addToExpansion", card, slots: ["gz_bc_zilei"] });
const yang = { ...base, main: "gz_bc_yangbiao", vice: "gz_han_fuhuanghou", identity: "han", hp: 2, maxHp: 3, equip: ["bagua:club"] };
const stocked = ["shan:diamond", "sha:spade", "sha:heart", "shan:club"];
const reveal = sequence({ type: "showCards", player: 3, card: "sha" }, use);
const ten = { ...wei2, hand: ["sha:heart:10"] };
const zhang = { ...qun, main: "gz_zhanglu", vice: "gz_pangde", hp: 3, maxHp: 3 };
const yu = { ...wu, main: "gz_bc_yufan", hp: 3, maxHp: 3, equip: ["bagua:club"] };
const ally = { ...wu, main: "gz_zhouyu", vice: "gz_sunshangxiang", hp: 1, maxHp: 3 };
const weizi = { ...wei, main: "gz_bc_weizi", hp: 1, maxHp: 3, hand: ["tao:heart", "shan:diamond"] };
const partner = { ...wei, main: "gz_zhangliao", vice: "gz_caoren" };

export const scenarios = [
	scene("雉盗 远位双向可达并夺弩", focus, 4, { hp: 3, equip: [] },
		sequence(range(2, 4, 0), use, range(2, 4, 1), range(4, 2, 1), range(1, 3, 0))),
	scene("雉盗 回合结束恢复座次", focus, 4, { hp: 3 },
		sequence({ type: "turn", phases: ["phaseUse"] }, range(2, 4, 0), range(4, 2, 0))),
	scene("导运 只对远位单向生效并接杀", distant, 2, { useTargets: [["sha", 4]], skills: { gz_bc_daoyun: 1 } },
		sequence(use, range(2, 4, 1), range(4, 2, 0), range(1, 3, 0))),
	scene("导运 回合结束恢复原距离", distant, 4, { hp: 2 },
		sequence({ type: "turn", phases: ["phaseUse"] }, range(2, 4, 0), { type: "distance", target: 4, amount: 2 })),
	scene("导运 换位近目标免费接杀", [wei2, distant[1], shu, wei], 2, { hand: ["shandian:spade"], useTargets: [["sha", 3]] }),
	scene("礼下 一血不为拆马送命", [wu, { ...wei, hp: 1 }, shi, shu], 2, { inGame: true, hp: 1 }, turn),
	scene("礼下 换将仍保命", [wu, { ...shu, hp: 1 }, shi, wei], 3, { equip: ["chitu:heart"] }, turn),
	scene("礼下 安全时仍能拆装备", [wu, wei, shi, shu], 2, { hp: 3 }, turn),
	scene("诛害 一血弃杀出闪", [wu, { ...wei, hp: 1, hand: ["sha:spade", "shan:diamond"] }, qun, xu], 2,
		{ hp: 1, hand: [], useTargets: [["shan"]] }, sequence(damage, end)),
	scene("诛害 双闪可以完成两步防御", [wu, { ...wei2, hp: 1, hand: ["shan:club", "shan:diamond"] }, qun, xu], 2,
		{ hp: 1, hand: [] }, sequence(damage, end)),
	scene("诛害 单闪无法完成防御时保留", [wu, { ...wei2, hand: ["shan:diamond"] }, qun, xu], 2,
		{ hp: 3, hand: ["shan:diamond"] }, sequence(damage, end)),
	...[800, 803].map(seed => scene("扶霄 受令者拒绝致死军令三 " + seed, [wei2, { ...dong, hand: ["shandian:spade"] }, wei, { ...shu, hp: 2 }], 4,
		{ hp: 1, inGame: true, orders: [[4, "junling3"]], skills: { gz_bc_fuxiao: 1, carryOutJunling: 0 } }, use, seed)),
	scene("扶霄 换将后拒令并让董昭队友补一张", [wei2, { ...dong, hand: ["tao:heart"] }, shu2, shu], 1,
		{ hand: ["sha:spade"], orders: [[3, "junling3"]], skills: { carryOutJunling: 0 } }),
	scene("锋势 自己用杀拆马斩杀", [qun, mi, { ...wei, hp: 2, equip: ["chitu:heart"] }, wu], 3, { hp: 0, inGame: false }),
	scene("锋势 换将仍能斩杀", [qun, mi, { ...wei2, hp: 2, equip: ["chitu:heart"] }, wu], 3, { hp: 0, inGame: false }),
	scene("锋势 敌人用杀时仍由敌人决定", [wu, { ...wei, hand: ["sha:spade", "shandian:spade", "shan:diamond"] },
		{ ...mi, hp: 2, hand: ["tao:heart"] }, qun], 3, { inGame: false }, { type: "useCard", card: "sha", target: 3 }),
	scene("浮海 左右皆敌不送甲", [qun, { ...tang, hand: ["bagua:club"] }, shu, wei], 2, { equip: ["bagua:club"] }),
	scene("浮海 移相邻敌方的弩给自己", [qun, { ...wei2, equip: ["zhuge:club"] }, tang, shu], 3, { equip: ["zhuge:club"] }, damage),
	scene("问计 一血不拿唯一桃换马", [wu, { ...liu, hand: ["tao:heart"] }, { ...wei, equip: ["chitu:heart"] }, qun], 2,
		{ hp: 2, skills: { gz_bc_wenji: 0 } }),
	scene("问计 空手仍能索牌回血", [qun, liu, { ...wei, hand: ["tao:heart"] }, wu], 2,
		{ hp: 2, skills: { gz_bc_wenji: 1, gz_bc_wenji_hit: 1 } }),
	scene("导运 不弃唯一桃打远位", [wei2, { ...dong, hand: ["tao:heart"] }, shu, shu2], 2, { hand: ["tao:heart"], skills: { gz_bc_daoyun: 1 } }),
	scene("导运 换座仍优先免费目标", [wei2, { ...dong, hand: ["tao:heart"] }, shu2, shu], 3, { hp: 3 }),
	scene("易械 先置闪电仍保留桃", [wu, merchants, { ...wei, equip: ["zhuge:club"] }, qun], 2,
		{ equip: ["zhuge:club"], expansions: ["tao:heart"] }, sequence(put("shandian"), put("tao"), use)),
	scene("易械 反序取甲仍交闪电", [wu, merchants, { ...wei2, equip: ["bagua:club"] }, qun], 3,
		{ hand: ["shandian:spade"], equip: [] }, sequence(put("tao"), put("shandian"), use)),
	scene("义叱 已知同色必输保八卦", [wu, { ...yang, hand: ["shan:diamond:2"] }, ten, qun], 2,
		{ equip: ["bagua:club"], hand: ["shan:diamond"], skills: { gz_bc_yichi: 0 } }, reveal),
	scene("义叱 大点仍拼", [wu, { ...yang, hand: ["shan:diamond:13"] }, ten, qun], 2,
		{ equip: ["bagua:club"], hand: [], skills: { gz_bc_yichi: 1 } }, reveal),
	scene("米教 一张低值牌换队友一血", [wu, zhang, { ...qun, hp: 1, hand: ["shandian:spade"] }, shu], 3,
		{ hp: 2, discard: ["shandian:spade"], skills: { gz_bc_mijiao: 1 } }),
	scene("米教 敌人摸一张换雷伤", [{ ...wu, hand: stocked }, { ...zhang, hand: ["shan:diamond"] }, wei, { ...shu, hand: stocked }], 3,
		{ hp: 3, hand: ["sha:spade"], skills: { gz_bc_mijiao: 1, damage: 1 } }),
	scene("米教 摸两张换普通一点伤害不主动资敌", [wu, { ...zhang, hand: ["shan:diamond", "shan:heart"] }, wei, shu], 2,
		{ skills: { gz_bc_mijiao: 0 } }),
	scene("米教 保护队友已展示的唯一桃", [wu, zhang, { ...qun, hp: 1, hand: ["tao:heart"] }, shu], 3,
		{ hand: ["tao:heart"], skills: { gz_bc_mijiao: 0 } }, sequence({ type: "showCards", player: 3, card: "tao" }, use)),
	scene("米教 仍给友方补牌不雷击", [wu, { ...zhang, hand: ["shan:diamond"] }, { ...qun, hp: 1 }, shu], 3,
		{ hand: ["sha:spade"], hp: 1 }),
	scene("直言 孙皓以残蚀替换摸牌后不展示也不回复", [
		{ ...qun, equip: ["bagua:club", "zhuge:spade"] },
		{ ...yu, vice: "gz_bq_sunhao", hp: 1, equip: [] }, shu, wei,
	], 2, { hp: 1, handNames: ["bagua", "zhuge"] }, end),
	scene("直言 已知八卦优先救一血队友", [qun, yu, ally, wei], 3,
		{ hp: 2, equip: ["bagua:club"] }, sequence({ type: "discardEquip" }, end)),
	scene("直言 纵玄牌已被摸走不再推断牌顶", [qun, yu, ally, wei], 2,
		{ hand: ["sha:spade"] }, sequence({ type: "discardEquip" }, { type: "draw", player: 1 }, end)),
	scene("直言 自己一血仍能自救", [qun, { ...yu, hp: 1 }, { ...ally, hp: 3 }, wei], 2,
		{ hp: 2, equip: ["bagua:club"] }, sequence({ type: "discardEquip" }, end)),
	scene("兴武 一血不盲交桃闪", [qun, { ...partner, hand: ["shan:diamond"] }, weizi, wu], 3,
		{ hand: ["shan:diamond", "tao:heart"], skills: { gz_bc_xingwu: 0 } }, sequence(prep, use)),
	scene("兴武 不偷看队友手中的杀", [qun, { ...partner, hand: ["sha:spade"] }, weizi, wu], 3,
		{ hand: ["shan:diamond", "tao:heart"], skills: { gz_bc_xingwu: 0 } }, prep),
	scene("兴武 可交杀时仍发动并回补", [qun, partner, { ...weizi, hand: ["sha:spade", "shan:diamond"] }, wu], 3,
		{ hand: ["sha:spade", "shan:diamond"], skills: { gz_bc_xingwu: 1, gz_bc_xingwu_draw: 1 } }, sequence(prep, use)),
];
