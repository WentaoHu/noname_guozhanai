import { seat } from "./ai14.test.mjs";
export const sha = "sha:spade:7";
export const wu = seat("wu","sunjian","lvmeng");
export const wei = seat("wei","zhangliao","xuzhu");
export const shu = seat("shu","weiyan","huangzhong");
export const center = [seat("wei","caopi","dianwei"), seat("wei","zhanghe","yuejin"),
	seat("shu","liubei","machao"), seat("shu","zhaoyun","pangtong")];
export function scenario(batch, name, players, options, legacy = false) {
	return { name: batch + " " + name + (legacy ? " 回退" : ""), players, bots: "all", seed: 521, decisions: [],
		inpile: true, commanders: false, deck: Array(24).fill("wuxie:club:13"),
		action: { type: "strategyWindow", player: 1, probeIndex: { batch, legacy, ...options } }, expect: { main: players[0].main } };
}

export async function verify(q) {
	const engine = await import("noname");
	const { get, game } = engine;
	// Roll back to the parent, including when later batches are installed.
	const batches = ["AI-16A","AI-16B","AI-17A","AI-17B","AI-18A","AI-18B"];
	if (q.legacy && !window.scenario?.commonProbe) get.guozhanStrategyEnabled = (_, key) => batches.indexOf(key) < batches.indexOf(q.batch);
	const plans = [], times = [], trace = [];
	get.guozhanRecordPlan = (_, result, ms) => plans.push([result.first?.kind, result.fallback, ms]);
	get.guozhanRecordFocus = (p, t, r) => {
		if (r.fallback) throw Error(r.fallback);
		if (p === game.players[0]) trace.push([t.identity, r.score, r.action?.intent?.mode]);
	};
	const measure = fn => {
		for (let i = 0; i < 55; i++) {
			const start = performance.now();
			fn();
			if (i >= 5) times.push(performance.now() - start);
		}
	};
	const { check } = await import("./" + q.batch.toLowerCase().replace("-", "") + ".test.mjs");
	const result = await check(q, engine, measure);
	times.sort((a,b) => a-b);
	const metrics = { ...result, trace, plans, n: times.length, ms: [times[24], times[47], times.at(-1)] };
	window.trace.unshift("METRIC " + JSON.stringify(metrics));
	if (!result.ok || times[47] > 5 || plans.some(p => p[1] === "error")) throw Error(JSON.stringify(metrics));
}
