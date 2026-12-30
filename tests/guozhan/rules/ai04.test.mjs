// Two adjacent seats, no equipment, responses, rescues or extra targets.
// The valuation probes end before play. The final two exercise real decisions.
const shu = { main: "gz_guanyu", vice: "gz_zhangfei", identity: "shu" };
const wei = { main: "gz_simayi", vice: "gz_zhenji", identity: "wei" };
const wu = { main: "gz_lingtong", vice: "gz_sunshangxiang", identity: "wu" };
const base = { seed: 521, bots: "all", decisions: [], deck: ["sha:spade", "shan:club", "tao:heart"] };

function probe(name, first, second, card) {
	return { ...base, name: "AI-04 " + name, players: [first, second],
		action: { type: "valuation", player: 1, card }, expect: { main: first.main, vice: card === "hidden" ? "gz_huangzhong" : first.vice } };
}

export const scenarios = [
	probe("1 关张人工覆盖与主副顺序", shu, wei, "draft"),
	probe("2 装备流转与改判随技能禁用消失", wu, wei, "abilities"),
	probe("3 一张红牌与摸牌阶段竞争", { ...shu, vice: "gz_sp_zhugeliang", hand: ["shan:heart"] },
		{ ...wei, main: "gz_zhangliao", vice: "gz_zhanghe" }, "conflict"),
	probe("4 涅槃已用仍保留连环", { ...shu, vice: "gz_pangtong" }, wei, "spent"),
	probe("5 对手换暗副不改变威胁", { ...shu, hidden: ["vice"] }, wei, "hidden"),
	probe("6 士兵、翼从和无标签回退", { ...wei, vice: "gz_shibing_hubao" },
		{ ...shu, main: "gz_huangzhong", vice: "gz_shibing1shu" }, "soldier"),
	{ ...base, name: "AI-04 保留配有武圣的咆哮", players: [wei, shu], characterPool: ["gz_liubei"],
		action: { type: "mayChangeVice", player: 2, amount: 49 }, expect: { vice: "gz_zhangfei" } },
	{ ...base, name: "AI-04 无武圣时换掉同一副将", players: [wei, { ...shu, main: "gz_huangzhong" }], characterPool: ["gz_liubei"],
		action: { type: "mayChangeVice", player: 2, amount: 49 }, expect: { vice: "gz_liubei" } },
	{ ...base, name: "AI-04 甄姬换副优先补足改判", players: [shu, { ...wei, main: "gz_zhenji", vice: "gz_caocao" }],
		characterPool: ["gz_guojia", "gz_simayi"], action: { type: "mayChangeVice", player: 2, amount: 45 },
		expect: { vice: "gz_simayi" } },
];

export async function assertValuation(which) {
	const { game, get } = await import("noname");
	const [a, b] = game.players;
	const check = (ok, message) => { if (!ok) throw Error("AI-04 " + message); };
	const draft = p => get.guozhanDraftOptions([p.name1, p.name2])[0];
	const cost = p => get.guozhanRemovalCost(p, 1, p);
	if (which === "draft") {
		const { synergy, parts } = draft(a);
		check(synergy === 7 && parts.filter(p => p.effectKey === "sha").length === 1, "关张重复加分");
		check(get.guozhanDraftOptions(["gz_ganning", "gz_zhouyu"])[0].pair[0] === "gz_zhouyu", "反间应在主位");
		check(get.guozhanBaseRank("gz_yuejin") < get.guozhanBaseRank("gz_lukang"), "61 和 69 未区分");
	} else if (which === "abilities") {
		for (const [p, skill, key] of [[a, "yongjin", "lose-equip"], [b, "gz_guicai", "judgment"]]) {
			const value = cost(p);
			check(draft(p).parts.some(part => part.effectKey === key && part.source === skill), key);
			p.disableSkill("ai04", skill);
			check(value - cost(p) === 5, "禁用后协同未移除 " + skill);
			p.enableSkill("ai04");
			check(cost(p) === value, "复原后未重算");
		}
	} else if (which === "conflict") {
		check(a.countCards("h") === 1 && draft(a).synergy < 0 && draft(b).synergy < 0, "资源竞争");
		check(draft(b).total < get.guozhanDraftOptions(["gz_zhangliao", "gz_xuhuang"])[0].total, "摸牌阶段互斥");
	} else if (which === "spent") {
		const before = cost(a);
		a.awakenSkill("gz_niepan");
		const after = cost(a);
		a.disableSkill("ai04", "gz_lianhuan");
		check(before > after && after > 1 && cost(a) === 0, "涅槃和连环需分别计算");
	} else if (which === "hidden") {
		const threat = get.guozhanThreat(b, a), self = cost(a);
		a.reinit("gz_zhangfei", "gz_huangzhong", false);
		check(a.name2 === "gz_huangzhong" && a.isUnseen(1), "换暗副失败");
		check(get.guozhanThreat(b, a) === threat && self !== cost(a), "威胁或本人估值错误");
	} else if (which === "soldier") {
		const [unknown, soldier] = get.guozhanView(b, b);
		check(soldier.strength === 0 && cost(a) > 0, "翼从与士兵");
		check(unknown.fallback && unknown.strength === get.guozhanBaseRank(b.name1), "未标注回退");
	} else throw Error("Unknown valuation probe");
}
