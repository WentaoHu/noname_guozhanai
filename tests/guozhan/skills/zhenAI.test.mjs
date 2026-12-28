const base = { shown: 1, hp: 4, maxHp: 4 };
const wei = { ...base, main: "gz_xuzhu", vice: "gz_dianwei", identity: "wei" };
const shu = { ...base, main: "gz_guanyu", vice: "gz_zhangfei", identity: "shu" };
const wu = { ...base, main: "gz_ganning", vice: "gz_lvmeng", identity: "wu" };
const qun = { ...base, main: "gz_lvbu", vice: "gz_jiling", identity: "qun" };
const han = { ...base, main: "gz_han_luzhi", vice: "gz_han_fuhuanghou", identity: "han" };

const deck = ["sha:club", "tao:heart", "shan:diamond", "sha:heart", "jiu:club", "shan:club", "tao:diamond", "sha:spade"];
const phaseUse = { type: "phaseUse", player: 2 };
const jiangqing = { ...wu, main: "gz_jiangqing", hand: ["tao:heart", "shan:diamond"] };
const ally = { ...wu, main: "gz_sunquan", vice: "gz_zhouyu" };
const secondShu = { ...shu, main: "gz_zhaoyun", vice: "gz_huangzhong" };
const guohuai = { ...wei, main: "gz_guohuai", hand: ["jiu:club"] };
const xurong = { ...qun, main: "gz_xurong", vice: "gz_zhangjiao", hand: ["sha:club"] };
const adjacent = { ...wei, hand: ["sha:spade"], equip: ["qinggang:spade"] };

const observers = {
	wei: { ...wei, main: "gz_caocao", vice: "gz_simayi" },
	shu: { ...shu, main: "gz_liubei", vice: "gz_machao" },
	wu: { ...wu, main: "gz_luxun", vice: "gz_sunshangxiang" },
	qun: { ...qun, main: "gz_huatuo", vice: "gz_jiaxu" },
	han: { ...han, main: "gz_han_tangji", vice: "gz_han_liubian" },
};

const criticalTarget = { ...shu, hp: 1, main: "gz_weiyan", vice: "gz_huangyueying" };
// 场上不放关羽，避免目标用周仓印酒自救。
const healthyTarget = { ...shu, main: "gz_pangtong", hand: ["sha:club", "shan:diamond", "shan:heart", "sha:spade"] };
const crossbow = { ...wei, equip: ["zhuge:club"] };
const threeCards = { ...wei, hand: ["sha:club", "tao:spade", "shan:spade"] };
const luzhi = { ...han, hand: ["shan:diamond", "shan:club"] };
const defender = { ...wei, main: "gz_zhangliao", vice: "gz_caoren", hand: ["shan:diamond"] };
const helper = { ...wei, main: "gz_zhanghe", vice: "gz_guohuai", hp: 1, hand: ["shan:heart"] };
const attack = { type: "useCard", player: 2, card: "sha", target: 3 };
// 主将姜维有一次印闪机会；交换主副将后没有这个保护。
const jiangwei = { ...shu, main: "gz_jiangwei", vice: "gz_weiyan", hp: 1 };
const secondWei = { ...wei, main: "gz_zhanghe", vice: "gz_yujin" };
const ranged = { ...secondWei, hand: ["sha:heart"], equip: ["qinglong:club"] };
const mountedEnemy = { ...wei, equip: ["chitu:spade"] };
const rider = { ...xurong, equip: ["dilu:club"] };
const zhujun = { ...han, main: "gz_han_zhujun", hand: ["sha:club", "guohe:diamond"] };

const attacker = { ...wu, hand: ["sha:club"] };
const useWine = { type: "useCard", player: 2, target: 2, card: "jiu" };

// 一号位仅旁观。出牌阶段由机器人决定用牌、顺序和目标，响应场景只预设来牌。
function scene(label, players, expectPlayer, expect, action = phaseUse) {
	const observer = observers[players[0].identity];
	return {
		name: "阵包AI " + label,
		seed: 800,
		bots: true,
		players: [observer, ...players],
		deck,
		action,
		decisions: [],
		expectPlayer,
		expect,
	};
}

export const scenarios = [
	scene("剽戮 优先拆敌方坐骑", [rider, mountedEnemy, shu, wu], 3, { hp: 2, equip: [] }),
	scene("剽戮 只有敌人有马也能加伤", [xurong, mountedEnemy, shu, wu], 3, { hp: 2, equip: [] }),
	scene("剽戮 仅有己方坐骑可换取致命伤害", [rider, { ...wei, hp: 2 }, shu, wu], 3, { inGame: false, hp: 0 }),
	scene("剽戮 双方坐骑互换仍拆敌马", [{ ...rider, equip: mountedEnemy.equip }, { ...mountedEnemy, equip: rider.equip }, shu, wu], 3, { hp: 2, equip: [] }),
	scene("剽戮 伤害敌人时保留自己的坐骑", [rider, mountedEnemy, shu, wu], 2, { equip: ["dilu:club"] }),
	scene("剽戮 白银狮子限伤不浪费自己的坐骑", [rider, { ...wei, equip: ["baiyin:club"] }, shu, wu], 2, { equip: ["dilu:club"] }),
	scene("尚义 选择有手牌的敌人", [jiangqing, threeCards, shu, ally], 3, { handNames: ["tao"] }),
	scene("尚义 明将空手不交换信息", [jiangqing, wei, shu, ally], 2, { skills: { gz_hj_shangyi: 0 } }),
	scene("尚义 响应空手明将跳过", [adjacent, jiangqing, ally, shu], 3, { skills: { gz_hj_shangyi_respond: 0 } }, attack),
	scene("尚义 响应有手牌的敌人可弃黑牌", [{ ...adjacent, hand: ["sha:club", "tao:club"] }, jiangqing, ally, shu], 2, { hand: [] }, attack),
	scene("尚义 响应友军保留手牌", [{ ...ally, hand: ["sha:club", "tao:club"] }, jiangqing, wei, shu], 2, { hand: ["tao:club"] }, attack),
	scene("屏御 队友自有闪时保留最后一闪", [attacker, defender, helper, qun], 4, { hand: ["shan:heart"] }, attack),
	scene("屏御 队友无闪时仍援助", [attacker, { ...defender, hand: [] }, helper, qun], 3, { hp: 4 }, attack),
	scene("屏御 自有闪由队友自己打出", [attacker, defender, helper, qun], 3, { hp: 4, hand: [] }, attack),
	scene("屏御 援助后消耗郭淮的闪", [attacker, { ...defender, hand: [] }, helper, qun], 4, { hand: [] }, attack),
	scene("挑衅 只够挡一次时不挑两人", [jiangwei, adjacent, ranged, secondShu], 2, { inGame: true, hp: 1 }),
	scene("挑衅 单人可安全拆牌", [jiangwei, adjacent, secondShu, { ...shu, main: "gz_pangtong", vice: "gz_huangyueying" }], 3, { equip: [] }),
	scene("挑衅 没有防御不冒死挑人", [{ ...jiangwei, main: jiangwei.vice, vice: jiangwei.main }, adjacent, ranged, secondShu], 2, { inGame: true, hp: 1 }),
	scene("摧破 先杀再拆", [zhujun, crossbow, shu, wu], 3, { hp: 2, equip: [] }),
	scene("摧破 敌有防具可先拆再杀", [zhujun, { ...wei, equip: ["bagua:club"] }, shu, wu], 3, { hp: 3, equip: [] }),
	scene("用良 优先令残血目标失去体力", [luzhi, criticalTarget, healthyTarget, secondShu], 3, { hp: 0, inGame: false }),
	scene("用良 交换座位仍选空手明将", [luzhi, healthyTarget, criticalTarget, secondShu], 4, { hp: 0, inGame: false }),
	scene("用良 低血量角色有装备时选择无装备敌人", [luzhi, { ...criticalTarget, equip: ["dilu:club"] }, { ...healthyTarget, hp: 2 }, secondShu], 4, { hp: 1 }),
	scene("疲攻 不给残血敌人补牌", [guohuai, { ...shu, hand: ["tao:heart"] }, { ...secondShu, hp: 1 }, { ...criticalTarget, hp: 4 }], 4, { hand: [] }, useWine),
	scene("疲攻 不为敌方无收益调牌", [guohuai, { ...shu, hand: ["tao:heart"] }, secondShu, wu], 3, { hand: ["tao:heart"] }, useWine),
	scene("疲攻 有收益时打散敌方集中的手牌", [guohuai, { ...shu, hp: 1, hand: ["tao:heart"] }, secondShu, wu], 4, { hand: ["tao:heart"] }, useWine),
];
