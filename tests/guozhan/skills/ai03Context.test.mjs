const unit = (main, vice, identity, hp, hand = [], extras = {}) => ({
	main: "gz_" + main, vice: "gz_" + vice, identity, hp, maxHp: 4, shown: 1, hand, ...extras,
});

export const scenarios = [{
	name: "AI-03 公共决策视图：旧分值、观察者隔离、换牌换将和新决策",
	seed: 303, bots: "all", commanders: false, inpile: true,
	players: [
		unit("zhanghong", "sunquan", "wu", 2, ["sha:spade:13", "wuxie:heart:2", "shan:heart:9", "sha:club:4"]),
		unit("zhouyu", "lvmeng", "wu", 2, ["shan:club:8"]),
		unit("pangtong", "zhaoyun", "unknown", 1, ["sha:club:7"], { hidden: ["main", "vice"] }),
		unit("xiahouba", "caoren", "wei", 4, ["shan:diamond:4"]),
	],
	deck: ["shan:heart:3", "sha:club:4", "tao:heart:5", "shan:diamond:6"],
	decisions: [], action: { type: "ai03Context", player: 1 },
	expect: { inGame: true },
}];

export async function checkAI03() {
	const { game, get } = await import("noname");
	const { createDecisionContext } = await import("/mode/guozhan/src/ai/context.js");
	const { unknownCards, knownCards, enemy } = await import("/mode/guozhan/src/ai/tactical.js");
	const xia = await import("/mode/guozhan/src/skill/character/buchenXiaAI.js");
	const fenbi = await import("/mode/guozhan/src/skill/character/fenbiAI.js");
	const { keepCost } = await import("/mode/guozhan/src/skill/character/quanAI.js");
	const { reservePeach } = await import("/mode/guozhan/src/skill/character/bianAI.js");
	const { createCard } = await import("/tests/harness/cards.mjs");
	const [actor, ally, hidden, other] = game.players;
	const equal = (actual, expected, label) => {
		if (JSON.stringify(actual) !== JSON.stringify(expected)) throw Error(label + ": " + JSON.stringify({ actual, expected }));
	};
	// Exact pre-AI-03 formula, not the new helpers. On a public board,
	// compare both per-card cost and max target score.
	for (const card of actor.getCards("h")) {
		const name = get.name(card, actor);
		const keep = name === "tao" || (actor.hp <= 2 && (name === "jiu" || (name === "shan" && actor.countCards("h", "shan") === 1)));
		const replace = get.type(card) === "basic" && get.color(card, actor) === "red";
		equal(xia.bloodCost(actor, card), 6 - get.value(card, actor) + (keep ? -8 : replace ? 4 : 0), "血路弃牌分值");
	}
	const rank = (card, player) => Math.max(1, Math.min(13, get.number(card, player) || 1));
	const benefit = (loser, winner) => {
		const draw = Math.min(5, winner.countCards("h") - 1) - (loser.countCards("h") - 1);
		return draw > 0 ? 2 * draw : loser.isDamaged() ? (loser.hp === 1 ? 8 : 5) : 0;
	};
	function legacyScore(card) {
		const name = get.name(card, actor);
		const protect = name === "tao" ? actor.hp <= 2 || reservePeach(actor)
			: name === "shan" && actor.hp <= 2 && actor.countCards("h", "shan") <= 1;
		const canHeal = actor.isDamaged() && actor.countCards("h") === ally.countCards("h");
		if (protect && !(canHeal && name === "shan")) return -20;
		const win = benefit(ally, actor), lose = benefit(actor, ally), preferWin = win > lose;
		const known = ally.getKnownCards(actor), unknown = ally.countCards("h") - known.length;
		const point = rank(card, actor);
		const acceptable = n => preferWin ? n < point : n >= point;
		const favorable = preferWin ? point - 1 : 14 - point;
		const odds = known.some(item => acceptable(rank(item, ally))) ? 1 : 1 - (1 - favorable / 13) ** Math.min(4, Math.max(0, unknown));
		return (preferWin ? lose : win) + Math.abs(win - lose) * odds - Math.max(0, keepCost(card, actor)) / 3 - 0.5;
	}
	const original = ally.getKnownCards;
	let reads = 0;
	ally.getKnownCards = function (...args) { reads++; return original.apply(this, args); };
	try {
		const legacy = Math.max(0, ...actor.getCards("h").map(legacyScore));
		const oldReads = reads;
		reads = 0;
		equal(fenbi.shuishanTarget(actor, ally), legacy, "说善目标分值");
		equal(oldReads, 3, "旧版已知手牌查询");
		equal(reads, 1, "新版已知手牌查询");
	} finally {
		ally.getKnownCards = original;
	}
	const secret = hidden.getCards("h")[0];
	secret.clearKnowers();
	secret.addKnower(actor);
	const av = createDecisionContext(actor, get, game.players), ov = createDecisionContext(other, get, game.players);
	equal(knownCards(av, hidden.playerid).map(card => card.name), ["sha"], "观察者本人知道的牌");
	equal(knownCards(ov, hidden.playerid).length, 0, "其他观察者不能共享缓存");
	equal(unknownCards(ov, hidden.playerid), 1, "其他观察者的未知牌数");
	equal(xia.challenge(actor, hidden), -5, "已知杀影响挑战分值");
	equal(enemy(ov, hidden.playerid), false, "无公开线索的暗将不是确定敌人");
	const oldChallenge = xia.challenge(other, hidden);
	other.hp = 1;
	equal(xia.duwuRisk(other, hidden), false, "暗置复活技能不作为黩武风险");
	// Replace a secret card/general with another public, non-Jin roster ID.
	secret.clearKnowers();
	const replacement = createCard("tao:heart:1");
	secret.remove();
	hidden.directgain([replacement]);
	replacement.clearKnowers();
	const hiddenMain = hidden.name1, hiddenVice = hidden.name2;
	hidden.name1 = "gz_huangzhong";
	hidden.name2 = "gz_zhangfei";
	try {
		equal(xia.challenge(other, hidden), oldChallenge, "未知手牌和暗将替换不应改变挑战分值");
		equal(createDecisionContext(other, get, game.players).visibleGenerals(hidden.playerid), [null, null], "暗将不暴露 ID");
		equal(xia.duwuRisk(other, hidden), false, "换暗将后黩武风险不变");
	} finally {
		hidden.name1 = hiddenMain;
		hidden.name2 = hiddenVice;
	}
	const old = createDecisionContext(other, get, game.players);
	equal(old.hp(hidden.playerid), 1, "初始体力");
	equal(old.equipment(hidden.playerid).length, 0, "初始装备");
	equal(old.handCount(hidden.playerid), 1, "初始手牌数");
	equal(old.publicIdentity(hidden.playerid), "unknown", "初始身份");
	hidden.hp = 2;
	hidden.directgain([createCard("shan:diamond:3")]);
	hidden.directequip([createCard("bagua:club")]);
	hidden.classList.remove("unseen", "unseen2");
	hidden.identity = "shu";
	const fresh = createDecisionContext(other, get, game.players);
	equal([fresh.hp(hidden.playerid), fresh.handCount(hidden.playerid), fresh.equipment(hidden.playerid).length, fresh.publicIdentity(hidden.playerid)], [2, 2, 1, "shu"], "新决策读取新局面");
	equal([old.hp(hidden.playerid), old.handCount(hidden.playerid), old.equipment(hidden.playerid).length, old.publicIdentity(hidden.playerid)], [1, 1, 0, "unknown"], "旧决策不跨局面复用");
}
