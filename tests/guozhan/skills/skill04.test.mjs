const jin = (main, vice, hand = [], extra = {}) => seat(
	"gz_hanjin_jin_" + main, "gz_hanjin_jin_" + vice, "jin", hand, extra,
);
function seat(main, vice, identity, hand = [], extra = {}) {
	return { main, vice, identity, hand, hp: 4, maxHp: 4, shown: 1, ...extra };
}

const wuyan = "gz_bc_wuyan";
const combo = (hand = [], extra = {}) => seat("gz_hanjin_jin_wangjun", wuyan, "jin", hand, extra);
const wu = (hand = [], extra = {}) => seat("gz_sunquan", wuyan, "wu", hand, extra);
const allyWu = extra => seat("gz_lvmeng", "gz_zhouyu", "wu", [], extra);
const allyJin = extra => jin("zhanghua", "zhanghuyuechen", [], extra);
const shu = (hand = [], extra = {}) => seat("gz_guanyu", "gz_zhangfei", "shu", hand, extra);
const wei = (hand = [], extra = {}) => seat("gz_caopi", "gz_zhangliao", "wei", hand, extra);
const phase = { type: "phaseUse" };
const link = player => ({ type: "link", player });
const unlink = player => ({ type: "unlink", player });
const hit = (amount = 1) => ({ type: "damage", player: 3, target: 2, amount });
const play = (player, card, target = player) => ({ type: "useCard", player, card, target, turn: player });
const huilan = "gz_bc_huilan";
const keqing = "gz_hanjin_jin_keqing";

function scene(name, players, plays, expect, expectSeats) {
	return {
		name: "SKILL-04 " + name, seed: 521, hanjin: true, bots: "all", commanders: false,
		poolSettings: { factions: { jin: true }, packs: { guozhan_buchen_shang: true }, hanjinAdaptation: true },
		players, decisions: [], deck: ["sha:spade", "shan:club", "sha:club", "tao:heart"],
		action: { type: "sequence", player: 1, plays }, expectPlayer: 1, expect, expectSeats,
	};
}

function volley(name, hand, reveal, expectSeats) {
	return scene("回澜 " + name, [
		combo(), allyJin(), shu(hand), jin("yanghuiyu", "simayan"), wei([], { hp: 3 }),
	], [link(2), link(4), ...(reveal ? [{ type: "showCards", player: 3, card: "shan" }] : []), phase],
	{ awakened: [huilan] }, expectSeats);
}

const oldTarget = (extraEquip = []) => wei(["jiu:club"], { equip: ["zhuge:club", "jueying:spade", ...extraEquip] });
const newTarget = (extraHand = []) => shu(["jiu:heart", "shan:diamond:2", "shan:diamond:3", ...extraHand]);

export const scenarios = [
	scene("屏江 吾彦为濒危吴队友弃低值杀并防伤", [
		wu(["sha:club", "tao:heart"]), allyWu({ hp: 1 }), shu(),
	], [hit()], { hand: ["tao:heart"], discard: ["sha:club"] }, { 2: { hp: 1, linked: true } }),
	scene("屏江 吾彦为轻伤保留唯一桃", [
		combo(["tao:heart"], { hp: 2 }), allyJin(), shu(),
	], [hit()], { hand: ["tao:heart"] }, { 2: { hp: 3, linked: false } }),
	scene("屏江 不为轻伤把吴队友加入濒危同伴的连环", [
		wu(["sha:club"]), allyWu(), shu(), seat("gz_ganning", "gz_zhoutai", "wu", [], { hp: 1 }),
	], [link(4), hit()], { hand: ["sha:club"] }, { 2: { hp: 3, linked: false }, 4: { linked: true } }),
	scene("回澜 射程外的同伴保留横置与限定技", [
		combo(), allyJin(), jin("zhangchunhua", "simashi"), shu(),
	], [link(2), phase], { awakened: [] }, { 2: { linked: true, useTargets: [] } }),
	volley("先让四座打五座，再由二座追加两伤", ["tao:heart"], false, {
		2: { linked: false, useTargets: [["sha", 3]] }, 3: { hp: 2 },
		4: { linked: false, useTargets: [["sha", 5]] }, 5: { hp: 2 },
	}),
	volley("第二次只剩明闪时停止", ["shan:diamond"], true, {
		2: { linked: true, useTargets: [] }, 3: { hand: ["shan:diamond"], hp: 4 },
		4: { linked: false, useTargets: [["sha", 5]] }, 5: { hp: 2 },
	}),
	volley("同可见输入的暗闪仍让四座先出杀，二座追加被闪", ["shan:diamond"], false, {
		2: { linked: false, useTargets: [["sha", 3]] }, 3: { hp: 4, hand: [] },
		4: { linked: false, useTargets: [["sha", 5]] }, 5: { hp: 2 },
	}),
	scene("回澜 首杀被闪后不重置另一席", [
		combo(), allyJin(), shu(["shan:diamond"]), jin("simazhao", "jiachong"), jin("yanghuiyu", "simayan"),
	], [link(2), link(5), phase], { awakened: [huilan] }, {
		2: { linked: false, useTargets: [["sha", 3]] }, 3: { hp: 4, hand: [] },
		5: { linked: true, useTargets: [] },
	}),
	scene("回澜 无横置同伴时无合法机会", [
		wu(), allyWu(), shu(),
	], [phase], { awakened: [] }, { 2: { linked: false, useTargets: [] } }),
	scene("乘流 王濬和羊祜先用决斗保富甲并实际顺流弃牌", [
		jin("wangjun", "yanghu", ["juedou:spade:1", "bagua:club", "tao:heart"]),
		shu(["jiu:spade:6", "jiu:spade:9"]), allyJin(),
	], [{ type: "showCards", player: 2, card: "jiu" }, phase], { equip: ["bagua:club"], skills: { gz_hanjin_jin_shunliu: 1 } }, {
		2: { hp: 3, hand: ["jiu:spade"] }, 3: { hp: 4 },
	}),
	scene("乘流 杀被闪时不登记受伤或横置", [
		combo(["sha:spade"]), shu(["shan:diamond"]),
	], [phase], { useTargets: [["sha", 2]] }, { 2: { hp: 4, hand: [], linked: false } }),
	scene("乘流 不把无收益敌人接进濒危同伴的连环", [
		jin("wangjun", "simayan", ["sha:spade"]), shu(), allyJin({ hp: 1 }),
	], [link(3), phase], { useTargets: [["sha", 2]] }, { 2: { hp: 3, linked: false }, 3: { hp: 1, linked: true } }),
	scene("克清 换到同牌量但手牌较多的新敌，旧敌用牌免弃", [
		combo(), oldTarget(["renwang:club"]), newTarget(["shan:diamond:4"]),
	], [link(2), phase, link(3), phase, play(2, "jiu"), play(3, "jiu"), { type: "respond", player: 3, card: "shan", turn: 3 }],
	{ skills: { [keqing]: 2, [keqing + "_discard"]: 2 } },
	{ 2: { equip: ["jueying:spade", "renwang:club", "zhuge:club"] }, 3: { hand: [] } }),
	scene("克清 旧敌仍可连续用牌时不换给装备多的敌人", [
		combo(), oldTarget(), newTarget(),
	], [link(3), phase, link(2), phase, play(2, "jiu"), play(3, "jiu")],
	{ skills: { [keqing]: 1 } }, { 2: { equip: ["jueying:spade", "zhuge:club"] }, 3: { hand: ["shan:diamond"] } }),
	scene("克清 新敌已重置时继续压制旧敌", [
		combo(), oldTarget(), newTarget(),
	], [link(2), phase, link(3), unlink(3), phase, play(2, "jiu"), play(3, "jiu")],
	{ skills: { [keqing]: 1 } }, { 2: { equip: ["jueying:spade"] }, 3: { hand: ["shan:diamond", "shan:diamond"], linked: false } }),
];
