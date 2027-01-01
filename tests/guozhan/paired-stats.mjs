import { createRandomStreams } from "./harness/ai-experiment.mjs";
import { ratio } from "./benchmark-common.mjs";

export const protocol = Object.freeze({
	primary: "B-A paired seat points", win: 1, draw: 0.5, loss: 0,
	stop: "fixed manifest, no optional stopping", minGroups: 50, delta: 0.02, epsilon: 0.01, regression: 0.02,
	maxMissing: 0.05, maxImbalance: 0.02, maxP95Ms: 100, resamples: 10000, bootstrapSeed: 521,
});

export function classify({ interval, n, biased, verified, critical = false, p95, guards = true, aa = false }, p = protocol) {
	if (critical || p95 > p.maxP95Ms) return "Regression";
	if (!verified || biased || n < p.minGroups || !interval || !interval.every(Number.isFinite)) return "Inconclusive";
	const [low, high] = interval;
	if (high < -p.regression) return "Regression";
	if (!guards) return "Inconclusive";
	if (!aa && low > p.delta) return "Improved";
	if (low >= -p.epsilon && high <= p.epsilon) return "Equivalent";
	return "Inconclusive";
}

export function summarize(seats) {
	const sum = key => seats.reduce((n, s) => n + s[key], 0);
	const timings = seats.flatMap(s => s.timings).sort((a, b) => a - b);
	const percentile = q => timings[Math.ceil(q * timings.length) - 1] ?? null;
	const n = seats.length, damage = sum("damage"), spent = sum("spent"), turns = sum("turns");
	const totals = Object.fromEntries(["kills", "rescues", "reveals", "friendlyReview", "unknownDamage", "discarded", "projections", "calls", "changed"].map(key => [key, sum(key)]));
	return { n, ...totals, damage, spent, turns, damagePerCard: ratio(damage, spent), damagePerTurn: ratio(damage, turns),
		wins: seats.filter(s => s.outcome === "win").length, draws: seats.filter(s => s.outcome === "draw").length,
		losses: seats.filter(s => s.outcome === "loss").length, points: ratio(sum("points"), n),
		survivors: seats.filter(s => s.alive).length, decisionMs: { n: timings.length, p50: percentile(.5), p95: percentile(.95) } };
}

// Each row contains all seats and both legs for one independent seed.
// Recompute ratios from the sums, never average ratios of individual seats.
export function bootstrap(groups, p = protocol) {
	if (!groups.length) return null;
	const random = createRandomStreams(p.bootstrapSeed).random;
	const draws = { points: [], damagePerCard: [], damagePerTurn: [] };
	for (let k = 0; k < p.resamples; k++) {
		let points = 0, a = 0, b = 0, ca = 0, cb = 0, ta = 0, tb = 0;
		for (let i = 0; i < groups.length; i++) {
			const { A, B } = groups[Math.floor(random() * groups.length)];
			points += B.points - A.points;
			a += A.damage;
			b += B.damage;
			ca += A.spent;
			cb += B.spent;
			ta += A.turns;
			tb += B.turns;
		}
		draws.points.push(points / groups.length);
		if (ca && cb) draws.damagePerCard.push(b / cb - a / ca);
		if (ta && tb) draws.damagePerTurn.push(b / tb - a / ta);
	}
	return Object.fromEntries(Object.entries(draws).map(([key, values]) => {
		return [key, { interval: percentileInterval(values, p), estimable: values.length }];
	}));
}

function percentileInterval(values, p) {
	values.sort((a, b) => a - b);
	return values.length === p.resamples ? [.025, .975].map(q => values[Math.floor((values.length - 1) * q)]) : null;
}

// Recompute the error-rate difference from whole, independently labelled
// seed groups. Never bootstrap individual decisions or teammates.
export function bootstrapRatio(groups, p = protocol) {
	if (!groups.length) return null;
	const random = createRandomStreams(p.bootstrapSeed).random, values = [];
	for (let k = 0; k < p.resamples; k++) {
		let a = 0, b = 0, na = 0, nb = 0;
		for (let i = 0; i < groups.length; i++) {
			const { A, B } = groups[Math.floor(random() * groups.length)];
			a += A.errors;
			b += B.errors;
			na += A.n;
			nb += B.n;
		}
		if (na && nb) values.push(b / nb - a / na);
	}
	return percentileInterval(values, p);
}
