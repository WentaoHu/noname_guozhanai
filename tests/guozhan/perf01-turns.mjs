// Browser-only. Keep the engine's full phase sequence and event scheduling.
// Each page owns its players, history, observation hooks and seeded draw pile.
import { ai, game, get, lib, _status } from "noname";
import { createCard } from "./harness/cards.mjs";

export async function turns(actor, { budget, count, extra, armor }) {
	if (budget) get.guozhanPlannerBudgetMs = budget;
	lib.config.auto_confirm = true;
	lib.config.ai_play_delay = "off";
	lib.config.animation = lib.config.background_audio = lib.config.sync_speed = false;
	lib.config.duration = 0;
	const delay = game.delay;
	game.delay = () => delay.call(game, 0, 0);
	get.delayx = () => 0;
	const tasks = [];
	const observer = new PerformanceObserver(list => tasks.push(...list.getEntries()));
	observer.observe({ type: "longtask" });
	const rows = window.turns = [];
	let row;
	get.guozhanRecordPlan = (p, r, ms) => {
		if (p === actor) row.plans.push({ ...r, ms });
	};
	const choose = ai.basic.chooseCard;
	ai.basic.chooseCard = function (...args) {
		const e = _status.event;
		if (e.player !== actor || e.type !== "phase" || e.skill) return choose.apply(this, args);
		row.opening ??= game.players.map(p => [
			p.hp, p.isLinked(), p.getCards("e").map(c => c.name),
			p === actor ? p.getCards("h").map(c => [c.name, c.suit, c.number, c.nature]) : p.countCards("h"),
		]);
		if (armor && !row.opening[1][2].includes("tengjia")) {
			throw Error("Missing armor before ranking " + JSON.stringify(window.trace.slice(-35)));
		}
		const start = performance.now();
		try { return choose.apply(this, args); }
		finally { row.choose.push(performance.now() - start); }
	};
	const [, target] = game.players;
	for (let i = 0; i < count; i++) {
		window.trace.length = 0; // retain the harness loop watchdog within each turn
		// A timeout can leave the wine in hand. Record it, then reset
		// outside the timed turn rather than dropping that observation.
		if (actor.countCards("h")) await actor.discard(actor.getCards("h"));
		for (const p of game.players) {
			if (p.isLinked()) await p.link(false);
			p.hp = 4;
		}
		if (armor && !target.getEquip("tengjia")) await target.equip(createCard(armor));
		if (armor && !target.getEquip("tengjia")) throw Error("Missing armor at turn start");
		if (extra) actor.directgain([createCard(extra)]);
		row = { plans: [], choose: [] };
		const queued = performance.now();
		await new Promise(resolve => setTimeout(resolve, 0));
		row.start = performance.now();
		row.queue = row.start - queued;
		await actor.phase();
		row.end = performance.now();
		row.actual = actor.getHistory("useCard").map(e => [e.card.name, ...e.targets.map(t => t.getSeatNum())]);
		row.hp = game.players.map(p => p.hp);
		row.kept = actor.getCards("h").map(c => c.name);
		rows.push(row);
	}
	await new Promise(resolve => setTimeout(resolve, 0));
	tasks.push(...observer.takeRecords());
	observer.disconnect();
	for (const r of rows) {
		r.tasks = tasks.filter(t => t.startTime < r.end && t.startTime + t.duration > r.start).map(t => t.duration);
	}
}
