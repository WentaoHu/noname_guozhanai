const hero = (identity, main, vice, extra = {}) => ({
	identity, main: "gz_" + main, vice: "gz_" + vice, shown: 1, ...extra,
});
const sha = "sha:spade:7";
const wu = hero("wu", "sunjian", "lvmeng", { hand: [sha] });
const fei = hero("shu", "zhangfei", "guanyu", { hp: 1, hand: [sha] });
const liu = hero("shu", "liubei", "weiyan");
const liao = hero("wei", "zhangliao", "xuzhu", { hp: 1 });
const cao = hero("wei", "caopi", "dianwei", { hp: 4, hand: [
	"sha:club:3", "sha:club:4", "sha:club:5", "sha:club:8", "sha:club:9", "sha:spade:8",
] });
const guo = hero("wei", "guojia", "caoren");
const third = hero("qun", "re_yuanshao", "yanwen", { hp: 1 });
const table = [hero("wei", "zhanghe", "yuejin"), guo, liu, { ...wu, hand: [] },
	{ ...cao, hand: [] }, { ...liao, hp: 4 }, third];

function probe(id, name, players) {
	return {
		name: "AI-07-" + id + " " + name, players, seed: 521, bots: "all", decisions: [],
		inpile: true, commanders: false, deck: ["sha:club:6", "shan:diamond:7", "shan:heart:8", "shan:diamond:9", "shan:heart:10"],
		action: { type: "strategyProbe", player: 1, card: id }, expect: { main: players[0].main },
	};
}

export const scenarios = [
	probe("1", "先杀张辽，重估曹丕", [{ ...wu, equip: ["qinglong:spade:5"] }, cao, liao,
		{ ...liu, hp: 3, hand: ["sha:club:7", "sha:spade:9", "sha:spade:10", "sha:club:10"] }]),
	probe("2", "暗置无击杀奖，保群压魏", [{ ...fei, identity: "unknown", hidden: ["main", "vice"], shown: 0 }, ...table]),
	probe("3", "明置可获奖，咆哮追击", [fei, ...table]),
	probe("4", "满血遗计和空手张辽", [wu, guo, liao]),
	probe("5", "已知杀、距离与翻面", [liu, liao, { ...wu, hand: [] }, fei]),
	probe("6", "末敌不再保留", [wu, liao]),
	probe("7", "未知牌与已知救援均不判必杀", [wu, liao, { ...guo, hand: ["tao:heart:4"] }]),
	probe("8", "防具与致命反制", [{ ...wu, hp: 1 }, { ...liao, equip: ["bagua:club:2"] }, hero("wei", "xiahoudun", "dianwei", { hp: 1 })]),
];

export async function assertStrategy(id) {
	const { game, get } = await import("noname");
	const [a, b, c, d] = game.players;
	const check = (ok, message) => { if (!ok) throw Error("AI-07-" + id + " " + message); };
	const card = a.getCards("h")[0];
	const focus = target => get.guozhanFocus(a, target, { card });
	const observed = [];
	get.guozhanRecordFocus = (viewer, target, result) => {
		if (viewer === a) observed.push({ seat: target.getSeatNum(), ...result });
	};
	const attack = async target => {
		observed.length = 0;
		await a.phaseUse();
		const first = a.getHistory("useCard").find(e => e.card.name === "sha");
		check(first?.targets[0] === target, "实际首杀目标 " + first?.targets[0]?.name1 + " " + JSON.stringify(observed.slice(0, 4)));
		check(observed.some(row => row.seat === target.getSeatNum() && row.parts?.immediate > 0), "未走真实集火入口");
	};
	if (id === "1") {
		for (const p of [b, c, d]) {
			check(p.hp <= p.maxHp && a.canUse(card, p), "目标不可达或体力非法 " + p.name1);
			if (p.countCards("h")) await p.addShownCards(p.getCards("h"), "visible_strategy");
		}
		const before = get.guozhanThreat(a, b);
		check(before > get.guozhanThreat(a, c) && focus(c)?.certain, JSON.stringify(focus(c)));
		await attack(c);
		check(c.isDead() && get.guozhanThreat(a, b) < before, "未消除张辽贡献");
	} else if (id === "2" || id === "3") {
		const qun = game.players[7];
		check(a.canUse(card, b) && a.canUse(card, qun) && !a.canUse(card, c), "杀的合法目标错误");
		const weak = focus(qun);
		check(weak?.goal.preserve && weak.action.reward === Number(id === "3"), JSON.stringify(weak));
		await attack(id === "2" ? b : qun);
		if (id === "2") check(qun.isAlive() && b.isDamaged(), "误杀第三方");
		else check(qun.isDead() && a.getHistory("useCard").filter(e => e.card.name === "sha").length >= 2, "奖励未转化为追击");
	} else if (id === "4") {
		const guarded = focus(b);
		check(guarded.parts.counter < 0 && focus(c).score > guarded.score, "未扣遗计");
		check(get.guozhanFocus(a, b, { direct: true, engine: 4 }).score === 4, "引擎反制重复计分");
		await attack(c);
		check(c.isDead() && b.hp === b.maxHp, "未优先减员");
	} else if (id === "5") {
		const support = () => focus(b).action.support;
		check(!d.inRange(b) && !support(), "射程外");
		d.directequip([game.createCard2("qinglong", "spade", 5)]);
		check(d.canUse("sha", b) && !support(), "能杀不等于有杀");
		await d.addShownCards(d.getCards("h"), "visible_strategy");
		check(support() === 1, "已知且可达");
		await d.turnOver();
		check(!support(), "翻面不应计入");
	} else if (id === "6") {
		const end = focus(b);
		check(end?.certain && end.parts.finish > 0 && !end.goal.preserve, JSON.stringify(end));
		const original = get.effect;
		get.effect = () => { throw Error("递归调用 effect"); };
		try {
			check(get.rawAttitude(a, b) === get.realAttitude(a, b, 0, "wei") && get.rawAttitude(a, b) < 0, "态度重复计分");
		} finally { get.effect = original; }
		// tryResult assigns the winner before checkResult opens the game-over UI.
		const finish = game.checkResult;
		let winner;
		game.checkResult = () => { winner = game.winner_id; };
		try {
			await attack(b);
			check(b.isDead() && winner === a.playerid, "未按实际胜负规则结束");
		} finally { game.checkResult = finish; }
	} else if (id === "7") {
		check(!focus(b).certain && focus(b).action.uncertain, "偷看手牌");
		await c.addShownCards(c.getCards("h"), "visible_strategy");
		check(focus(b).action.defense && !focus(b).certain, "忽略救援");
		const query = get.guozhanVisibleRank;
		try {
			get.guozhanVisibleRank = () => { throw Error("injected unavailable rank"); };
			check(get.guozhanFocusScore(a, b, { engine: 3, card }) === 3 && observed.at(-1).fallback, "未保留引擎原分");
		} finally { get.guozhanVisibleRank = query; }
		check(focus(b).action.defense, "异常后未恢复");
	} else {
		check(!focus(b).certain && focus(b).action.defense, "忽略八卦阵");
		check(!focus(c).certain && focus(c).action.fatalCounter, "忽略刚烈");
		await b.discard(b.getCards("e"));
		await b.recover();
		b.directequip([game.createCard2("tengjia", "club", 2)]);
		const fire = { name: "sha", nature: "fire", isCard: true };
		const hit = get.guozhanFocus(a, b, { card: fire });
		check(b.hp === 2 && hit.action.lethal && !hit.action.defense && !focus(b).action.lethal, "藤甲火杀阈值");
		a.directequip([game.createCard2("qinggang", "spade", 6)]);
		check(!get.guozhanFocus(a, b, { card: fire }).action.lethal, "青釭剑无视藤甲");
	}
}
