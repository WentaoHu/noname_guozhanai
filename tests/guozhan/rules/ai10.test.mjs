// Fixed inputs, one real phaseUse. Expected sequences are ordered (the
// generic harness compares most arrays as sets). Never feed labels to AI.
const sha = "sha:spade:7", fire = "sha:heart:4:fire", wine = "jiu:club:9", remove = "guohe:spade:3";
const chain = "tiesuo:club:10", vine = "tengjia:club:2";
const hero = (main, vice, identity, extra = {}) => ({
	main: "gz_" + main, vice: "gz_" + vice, identity, shown: 1, hp: 4, ...extra,
});
const actor = hero("xuzhu", "zhangliao", "wei");
const enemy = hero("zhangfei", "guanyu", "shu");
const second = hero("huangzhong", "weiyan", "shu");
const ally = hero("dianwei", "caoren", "wei", { hp: 1 });
const base = { bots: "all", seed: 521, decisions: [], deck: Array(12).fill("shan:diamond:8"), commanders: false };
function example(name, hand, opponents, expected, hp, options = {}) {
	return {
		...base, name: "AI-10 " + name, players: [{ ...actor, hand }, ...opponents],
		action: { type: "plannerProbe", player: 1 }, expected, ...options, expect: { hp: 4 },
		expectSeats: Object.fromEntries(hp.map((value, i) => [i + 2, { hp: value }])),
	};
}
export const scenarios = [
	example("酒杀", [sha, wine], [enemy], [["jiu", 1], ["sha", 2]], [2]),
	example("先拆藤甲再普杀", [sha, remove], [{ ...enemy, equip: [vine] }], [["guohe", 2], ["sha", 2]], [3]),
	example("保留藤甲酒火杀", [remove, wine, fire], [{ ...enemy, equip: [vine] }], [["jiu", 1], ["sha", 2], ["guohe", 2]], [1]),
	example("双敌铁索火杀", [fire, chain], [enemy, second], [["tiesuo", 2, 3], ["sha", 2]], [3, 3]),
	example("横置队友避免误伤", [fire, sha], [enemy, ally], [["sha", 2]], [3, 1], { links: [2, 3] }),
	example("只剩桃停手", ["tao:heart:3"], [enemy], [], [4], { noPlan: true }),
];

export async function probe(player) {
	if (window.scenario.perf) return (await import("../perf01-turns.mjs")).turns(player, window.scenario.perf);
	const { game, get, ai, _status } = await import("noname");
	const { links, legacy, expected, noPlan, compare } = window.scenario;
	const seats = game.players.slice();
	for (const i of links || []) await seats[i - 1].link(true);
	if (window.scenario.reveal) await seats[1].showHandcards();
	const opening = seats.map(p => ({
		seat: p.getSeatNum(), hp: p.hp, linked: p.isLinked(), equipment: p.getCards("e").map(c => c.name),
		// Only for offline matching, never passed to either strategy.
		hand: p.getCards("h").map(c => [c.name, c.suit, c.number, c.nature]), known: p.getKnownCards(player).length,
	}));
	const plans = [];
	get.guozhanPlannerDisabled = legacy;
	get.guozhanRecordPlan = (_, result, ms) => plans.push({ ...result, ms });
	const times = [];
	const choose = ai.basic.chooseCard;
	if (compare) ai.basic.chooseCard = function (...args) {
		const current = _status.event;
		if (current?.type !== "phase" || current.player !== player || current.skill) return choose.apply(this, args);
		const start = performance.now();
		try { return choose.apply(this, args); }
		finally { times.push(performance.now() - start); }
	};
	try { await player.phaseUse(); }
	finally { if (compare) ai.basic.chooseCard = choose; }
	const used = player.getHistory("useCard");
	const nature = used.map(e => e.card.nature || null);
	const actual = used.map(e => [e.card.name, ...e.targets.map(t => t.getSeatNum())]);
	window.comparison = {
		opening, plans, actual, nature, times, delayed: seats.filter(t => t.hasJudge("lebu")).length,
		equip: seats.map(p => p.countCards("e")), hp: seats.map(p => p.hp), hand: player.countCards("h"),
	};
	if (compare) return;
	window.trace.unshift("PLAN " + JSON.stringify(window.comparison));
	const { plannerClock, reason } = window.scenario;
	if (plannerClock) {
		const first = plans[0];
		if (legacy ? plans.length : first?.fallback !== "timeout" || reason && first.reason !== reason) {
			throw Error(JSON.stringify(window.comparison));
		}
	}
	const accepted = [expected];
	if (expected[0]?.[0] === "tiesuo") accepted.push([expected[0], ["sha", 3]]);
	if ((links && nature.includes("fire")) || plans.some(p => p.error) || (!plannerClock && !noPlan && !plans.some(p => !p.fallback)) ||
		!accepted.some(line => JSON.stringify(line) === JSON.stringify(actual))) throw Error(JSON.stringify(window.comparison));
}
