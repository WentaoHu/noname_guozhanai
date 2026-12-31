const hero = (identity, main, vice, extra = {}) => ({ identity, main, vice, shown: 1, hp: 4, maxHp: 4, ...extra });
const ruan = hero("jin", "gz_bc_ruanji", "gz_hanjin_jin_zhanghua", { hp: 2 });
const guo = hero("jin", "gz_bc_guohuai", "gz_hanjin_jin_zhanghua", { hand: ["sha:spade"] });
const ally = hero("jin", "gz_hanjin_jin_wangyuanji", "gz_hanjin_jin_yanghu");
const wu = hero("wu", "gz_lvmeng", "gz_sunquan");
const wei = hero("wei", "gz_caocao", "gz_zhangliao");
const xingshen = "gz_bc_xingshen";
const peach = "tao:heart", dodge = "shan:diamond";
const material = ["shandian:spade", "shandian:club", "shandian:heart"];
const deck = ["shandian:diamond", "shandian:heart", "tao:diamond", "shan:club"];

function scene(name, owner, target, card, expect, targetState, seed = 525) {
	return {
		name: "SKILL-02 第四批 " + name, seed, hanjin: true, commanders: false, bots: "all", decisions: [],
		players: [owner, target, wei, wu], deck,
		action: { type: "skill02Counts", player: 1, card }, expect, expectSeats: { 2: targetState },
	};
}

function poison(label, card, spec, remaining, seed) {
	const hand = ["shan:club", ...spec];
	return scene(label, guo, hero("shu", "gz_huangzhong", "gz_zhangfei", { hand }), card,
		{ skills: { gz_bc_yidu: 1 } }, { handNames: remaining }, seed);
}

export const scenarios = [
	poison("遗毒 两张可定位红牌和一张暗牌，只弃明同色", "red", ["sha:diamond", peach, "juedou:club"], ["juedou"]),
	poison("遗毒 单明加两张暗牌，只取一张", "partial", ["sha:diamond", peach, "juedou:club"], ["juedou", "tao"]),
	scene("行慎 第三次只有两张低值牌，拒绝并保留桃闪", ruan, ally, "cost",
		{ hand: [peach, dodge, ...material.slice(0, 2)], skills: { [xingshen]: 2 } }, { hp: 1 }),
	scene("行慎 第三次已有三张低值牌，仍可支付", ruan, ally, "covered",
		{ skills: { [xingshen]: 3 } }, { hp: 1 }, 526),
];

export async function exerciseCounts(kind) {
	const { game } = await import("noname");
	const { createCard } = await import("../harness/cards.mjs");
	const [owner, target, source] = game.players;
	if (kind !== "cost" && kind !== "covered") {
		const shown = target.getCards("h").slice(1, kind === "partial" ? 2 : 3);
		await target.showCards(shown);
		await target.addShownCards(shown, "visible_skill02");
		await owner.useCard(owner.getCards("h")[0], target);
		return;
	}
	for (const cards of [material, material, material.slice(0, kind === "cost" ? 2 : 3)]) {
		const old = owner.getCards("h");
		if (old.length) await owner.discard(old);
		// 以固定的本方手牌比较同一回合的三次真实伤害窗口。
		owner.directgain([peach, dodge, ...cards].map(createCard));
		await target.damage(source, "nocard");
	}
}
