const wei = { main: "gz_xuzhu", vice: "gz_dianwei", identity: "wei", shown: 1, hp: 4, maxHp: 4 };
const shu = { ...wei, main: "gz_guanyu", vice: "gz_zhangfei", identity: "shu" };
const wu = { ...wei, main: "gz_ganning", vice: "gz_lvmeng", identity: "wu" };
const qun = { ...wei, main: "gz_lvbu", vice: "gz_jiling", identity: "qun" };
const han = { ...wei, main: "gz_han_luzhi", vice: "gz_han_fuhuanghou", identity: "han" };
const watch = { ...qun, main: "gz_mateng", vice: "gz_pangde" };
const friend = { ...wu, main: "gz_sunquan", vice: "gz_daqiao", hp: 1 };
const hanFriend = { ...han, main: "gz_han_liuxie", vice: "gz_han_fuwan" };
const urgent = { ...han, main: "gz_han_tangji", vice: "gz_han_liubian", hp: 1 };
const tao = { ...han, main: "gz_bq_taoqian" };
const yang = { ...han, main: "gz_bq_yangfenghanxian", hidden: ["main"] };
const yi = { ...shu, main: "gz_bq_zhangyi" };
const wing = { ...shu, main: "gz_bq_zhangyì" };
const he = { ...wu, main: "gz_bq_heqi" };
const dang = { ...wu, main: "gz_bq_handang" };
const gao = { ...qun, main: "gz_bq_gaoshun", vice: "gz_panfeng" };
const camp = { ...gao, skills: ["gz_bq_xianzhen"] };
const rescue = { ...he, skills: ["gz_bq_jiefan"] };

const hand = (player, ...hand) => ({ ...player, hand });
const gear = (player, ...equip) => ({ ...player, equip });
const low = player => ({ ...player, hp: 1 });
const dodge = "shan:club:4";
const red = "shan:heart:11";
const four = [dodge, red, "shan:spade", "shan:diamond"];
const peach = "tao:heart:8";
const sha = "sha:spade:7";
const lion = "baiyin:club";
const bagua = "bagua:spade";
const vine = "tengjia:club";
const use = { type: "phaseUse", player: 2 };
const show = { type: "showCharacter", player: 2 };
const hit = { type: "useCard", player: 2, card: "sha", target: 3 };
const defend = { ...hit, player: 3, target: 2 };
const sequence = (player, ...plays) => ({ type: "sequence", player, plays });
const wound = { type: "damage", player: 4, target: 3 };
const discard = { type: "phaseDiscard" };

function scene(label, actor, rest, action, expect, expectPlayer = 2, extra = {}) {
	// 默认托管二号位。手动对照局让技能持有者坐一号位，使用同一引擎结算。
	const players = extra.bots === true ? [actor, watch, ...rest] : [watch, actor, ...rest];
	return {
		name: "弩AI " + label, players, action, expectPlayer, expect,
		bots: "all", decisions: [], seed: 33, inpile: true, deck: Array(24).fill("shan:club"), ...extra,
	};
}

export const scenarios = [
	scene("弓骑 主动弃装备无人有牌仍加射程", gear(dang, bagua), [wei, shu, qun], { ...use, player: 1 },
		{ range: 5, equip: [] }, 1, {
			bots: true,
			decisions: [
				{ player: 1, skill: "phaseUse", type: "chooseToUse", result: { skill: "gz_bq_gongqi", cards: [0], targets: [] } },
				{ player: 1, skill: "phaseUse", type: "chooseToUse", result: false },
			],
		}),
	scene("弓骑 拆敌方玉玺", gear(dang, "chitu:heart"), [gear(wei, "yuxi:club"), shu, qun], use, { equip: [] }, 3),
	...[false, true].map(swap => {
		const partner = gear(friend, bagua);
		const enemy = gear(wei, "yuxi:club");
		return scene("弓骑 拆敌不拆友" + (swap ? "换座" : ""), gear(dang, "chitu:heart"),
			swap ? [enemy, partner, shu] : [partner, enemy, shu],
			use, { equip: [], skills: { gz_bq_gongqi: 1 } }, swap ? 3 : 4);
	}),
	scene("弓骑 为远处的杀弃低价值牌", hand(dang, sha, "wuxie:spade"), [friend, low(wei), shu], use,
		{ skills: { gz_bq_gongqi: 1 }, useTargets: [["sha", 4]] }),
	scene("闪击 拆敌方玉玺并取回", hand(he, dodge), [gear(wei, "yuxi:club"), friend, qun],
		{ type: "turn", player: 2, phases: ["phaseUse"] },
		{ skills: { gz_bq_shanji: 1 }, equip: ["yuxi:club"], discard: ["shan:club"] }),
	scene("弓骑 无牌可拆时不空放", gear(dang, bagua), [wei, shu, qun], use,
		{ equip: [bagua], skills: { gz_bq_gongqi: 0 } }),
	scene("弓骑 保留自己的防具和队友的闪", gear(low(dang), bagua), [hand(friend, dodge), wei, shu], use,
		{ hand: Array(4).fill("shan:club") }, 3),
	scene("弓骑 不为无用射程弃闪", hand(dang, dodge), [wei, shu, qun], use, { skills: { gz_bq_gongqi: 0 } }),
	scene("拔驾 一血不主动换掉舆", hand(low(yang), "zhuge:club"), [gear(wei, "qinggang:spade"), hanFriend, shu],
		sequence(2, show, use), { hp: 1, inGame: true, equip: ["qinggang:spade"] }),
	scene("拔驾 分开选来源也不拆白银", yang, [gear(low(wei), lion), gear(shu, "chitu:heart"), wu], show,
		{ equip: ["chitu:heart"] }),
	scene("拔驾 同一来源优先拿马", yang, [gear(low(wei), lion, "chitu:heart"), hanFriend, shu], show,
		{ hp: 1, equip: [lion] }, 3),
	scene("擐甲 火杀不换藤甲", gear(gao, bagua), [gear(hand(wei, "sha:heart:4:fire"), vine), shu, wu],
		defend, { hp: 4, equip: [bagua] }, 2, { deck: Array(16).fill("shan:heart") }),
	scene("擐甲 普通杀可以借藤甲", gao, [gear(hand(wei, sha), vine), shu, wu], defend,
		{ hp: 4, skills: { gz_bq_huanjia: 1 } }),
	scene("擐甲 敌人满体力时借走藤甲", hand(gao, sha), [gear(wei, vine), shu, wu], hit, { hp: 3, equip: [vine] }, 3),
	scene("擐甲 不拆白银救敌", hand(gao, sha), [gear(low(wei), lion), shu, wu], hit, { inGame: false }, 3),
	scene("越险 有闪防致命杀", hand(low(yi), dodge), [hand(wei, sha), wu, qun], defend,
		{ hp: 1, skills: { gz_bq_yuexian: 0 } }, 2, { deck: Array(16).fill("sha:club") }),
	scene("越险 换牌堆仍保留已有闪", hand(low(yi), dodge, red), [hand(wei, sha), wu, qun], defend,
		{ hp: 1, handNames: ["shan"], skills: { gz_bq_yuexian: 0 } }),
	scene("越险 无闪摸牌自救", low(yi), [hand(wei, sha), wu, qun], defend, { hp: 1, skills: { gz_bq_yuexian: 1 } }),
	scene("驰援 仅一人能供牌时保留限定技", dang, [], use,
		{ awakened: [], skills: { gz_bq_chiyuan: 0 } }),
	scene("闪击 一血不拆自己的八卦换敌方玉玺", gear(low(he), bagua), [gear(wei, "yuxi:club"), friend, qun], use,
		{ equip: ["bagua:spade"], skills: { gz_bq_shanji: 0 } }),
	scene("闪击 一血有廉价牌时不拆自己的防具", gear(hand(low(he), "sha:diamond"), bagua), [gear(wei, "yuxi:club"), friend, qun], use,
		{ equip: ["bagua:spade"], skills: { gz_bq_shanji: 1 } }),
	scene("闪击 一血仍能拆白银狮子回复", gear(low(he), lion), [gear(wei, "yuxi:club"), friend, qun], use,
		{ hp: 2, equip: [], skills: { gz_bq_shanji: 1 } }),
	scene("闪击 一血不拿唯一闪换未知手牌", hand(low(he), dodge), [hand(wei, dodge), friend, qun], use,
		{ hand: ["shan:club"] }),
	scene("闪击 有其他装备时只取玉玺", hand(he, dodge), [gear(low(wei), lion, "yuxi:club"), friend, qun],
		{ type: "turn", player: 2, phases: ["phaseUse"] }, { hp: 1, equip: [lion] }, 3),
	scene("闪击 敌人只有白银时保留闪", hand(he, dodge), [gear(low(wei), lion), friend, qun], use,
		{ hand: ["shan:club"], skills: { gz_bq_shanji: 0 } }),
	...[false, true].flatMap(swap => {
		const seat = swap ? 4 : 3;
		return [
			scene("驰援 空手残友在" + seat, hand(dang, dodge, red), swap ? [wei, friend, shu] : [friend, wei, shu],
				use, { handNames: ["shan", "shan", "shan"] }, seat),
			scene("州忧 空手残友在" + seat, hand(low(tao), peach, dodge, red), swap ? [hanFriend, urgent, wu] : [urgent, hanFriend, wu],
				{ type: "phaseJieshu", player: 2 }, { handNames: ["shan", "shan", "tao"] }, seat),
		];
	}),
	scene("抗锐 弃牌前取消仍按体力弃牌", wing, [hand(wei, ...four), wu, qun], sequence(3, wound, discard),
		{ hp: 3, handLimit: 3, handNames: ["shan", "shan", "shan"] }, 3),
	scene("抗锐 同势力优先回血", wing, [hand({ ...shu, main: "gz_huangzhong", vice: "gz_weiyan" }, ...four), wu, qun],
		sequence(3, wound, discard), { hp: 4, handLimit: 4, handNames: Array(4).fill("shan") }, 3),
	// 单独指定选项，验证规则。不以进入 chooseControl 作为发动证据。
	...[0, 1, 2].map(option => scene("抗锐 弃牌前手选" + ["回复", "上限归零", "取消"][option], wing, [hand(wei, ...four), wu, qun],
		sequence(3, wound, discard), {
			hp: option === 0 ? 4 : 3,
			handLimit: [4, 0, 3][option],
			handNames: Array([4, 0, 3][option]).fill("shan"),
		}, 3, {
			bots: true,
			decisions: [{ player: 1, skill: "gz_bq_kangrui", type: "chooseControl", result: option }],
		})),
	scene("抗锐 绝决在弃牌开始扣血", wing, [hand({ ...wei, skills: ["gzjuejue"] }, ...four, red), wu, qun],
		{ type: "phaseDiscard", player: 3 }, { hp: 3, hand: [], handLimit: 0 }, 3),
	scene("抗锐 结束阶段厉治扣血不送增伤", wing, [hand(han, ...four), tao, qun],
		{ type: "phaseJieshu", player: 3 },
		{ hp: 3, hasSkills: { gz_bq_kangrui_zero: false, gz_bq_kangrui_boost: false } }, 3),
	scene("解烦卫 满血队友有已用限定技可复原", hand(rescue, ...four), [dang, wei, shu],
		sequence(3, { ...use, player: 3 }, use), { awakened: [], skills: { gz_bq_chiyuan: 1, gz_bq_jiefan: 1 } }, 3),
	scene("解烦卫 无收益保留限定技", hand(rescue, ...four), [{ ...friend, hp: 4 }, wei, shu], use,
		{ skills: { gz_bq_jiefan: 0 } }),
	...[false, true].map(swap => scene("解烦卫 救一血队友" + (swap ? "换座" : ""), hand(rescue, ...four),
		swap ? [wei, friend, shu] : [friend, wei, shu], use, { hp: 2 }, swap ? 4 : 3, { seed: 9 })),
	scene("陷阵营 伤害足够留酒", hand(camp, sha, "jiu:spade"), [low(wei), wu, shu], hit,
		{ handNames: ["jiu", "shan"] }),
	scene("陷阵营 对满血目标保留桃", hand(camp, sha, peach), [wei, wu, shu], hit, { handNames: ["tao"] }),
	scene("陷阵营 白银限伤不弃酒", hand(camp, sha, "jiu:spade"), [gear({ ...wei, hp: 2 }, lion), wu, shu], hit,
		{ handNames: ["jiu"] }),
	scene("陷阵营 弃酒能击杀", hand(camp, sha, "jiu:spade"), [{ ...wei, hp: 2 }, wu, shu], hit, { inGame: false }, 3),
];
