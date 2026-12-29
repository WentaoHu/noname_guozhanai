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
export const scenarios = [
	scene("雉盗 远位双向可达并夺弩", focus, 4, { hp: 3, equip: [] },
		sequence(range(2, 4, 0), use, range(2, 4, 1), range(4, 2, 1), range(1, 3, 0))),
	scene("雉盗 回合结束恢复座次", focus, 4, { hp: 3 },
		sequence({ type: "turn", phases: ["phaseUse"] }, range(2, 4, 0), range(4, 2, 0))),
	scene("导运 只对远位单向生效并接杀", distant, 2, { useTargets: [["sha", 4]], skills: { gz_bc_daoyun: 1 } },
		sequence(use, range(2, 4, 1), range(4, 2, 0), range(1, 3, 0))),
	scene("导运 换位近目标免费接杀", [wei2, distant[1], shu, wei], 2, { hand: ["shandian:spade"], useTargets: [["sha", 3]] }),
];
