import { defaults, policyFor } from "./harness/tuning-policy.mjs";
import { bootstrapRatio, protocol, classify } from "./paired-stats.mjs";
import { ratio } from "./benchmark-common.mjs";

// Reserve independent seeds before expanding any legs or seat rotations.
export function splitSeeds(fixtures) {
	const seeds = [...new Set(fixtures.map(f => f.seed))];
	if (seeds.length < 5 || seeds.length % 5 || seeds.some(seed => seed !== (seed >>> 0))) {
		throw Error("Expected a positive multiple of five independent uint32 seeds");
	}
	const fifth = seeds.length / 5;
	return { train: seeds.slice(0, 3 * fifth), validation: seeds.slice(3 * fifth, 4 * fifth), holdout: seeds.slice(4 * fifth) };
}

const metrics = ["missedKill", "missedRescue", "friendlyFire"];
const excluded = ["forced", "profitableDamage", "combo", "unverified"];

// Independent reviewers label legal opportunities, never use the policy's
// predicted scores or the eventual winner as ground truth.
export function safetyReport(labels) {
	const rates = Object.fromEntries(metrics.map(key => [key, { A: { errors: 0, n: 0 }, B: { errors: 0, n: 0 } }]));
	const critical = [], exclusions = {}, seen = new Set();
	const groups = Object.fromEntries(metrics.map(key => [key, new Map()]));
	for (const label of labels) {
		const { metric, side, group, leg, seat, index, reason, verdict } = label;
		const key = [metric, group, leg, seat, index].join("/");
		if (!metrics.includes(metric) || !["A", "B"].includes(side) || !reason?.trim() || seen.has(key)) throw Error("Invalid or duplicate review " + key);
		seen.add(key);
		if (excluded.includes(verdict)) {
			exclusions[verdict] = (exclusions[verdict] ?? 0) + 1;
			continue;
		}
		if (!["pass", "error"].includes(verdict)) throw Error("Unknown review verdict");
		const row = rates[metric][side];
		row.n++;
		const cluster = groups[metric];
		if (!cluster.has(group)) cluster.set(group, { A: { errors: 0, n: 0 }, B: { errors: 0, n: 0 } });
		const sample = cluster.get(group)[side];
		sample.n++;
		if (verdict === "error") {
			row.errors++;
			sample.errors++;
			// Conservative: even an existing error needs explicit review before release.
			if (side === "B") critical.push(label);
		}
	}
	for (const [key, metric] of Object.entries(rates)) {
		for (const row of Object.values(metric)) row.rate = ratio(row.errors, row.n);
		const pairs = [...groups[key].values()].filter(g => g.A.n && g.B.n);
		metric.pairedGroups = pairs.length;
		metric.interval = bootstrapRatio(pairs);
	}
	const covered = metrics.every(key => rates[key].pairedGroups >= protocol.minGroups);
	return { rates, exclusions, critical, covered };
}

export function evaluate(summary, labels = [], weights = {}) {
	const { delta, totals, intervals, validPairs, biased, verified, reasons, groups, shadow } = summary;
	const safety = safetyReport(labels);
	const interval = intervals?.points.interval ?? null;
	const timing = { A: totals.A.decisionMs, B: totals.B.decisionMs };
	if (totals.B.planner) timing.planner = { A: totals.A.planner, B: totals.B.planner };
	const rejected = [];
	if (safety.critical.length) rejected.push(...new Set(safety.critical.map(c => c.metric)));
	if (timing.B.p95 > protocol.maxP95Ms) rejected.push("latency");
	if (!verified || !timing.B.n || !timing.A.n || !Number.isFinite(timing.B.p95) || !shadow.calls || shadow.errors) rejected.push("unverified");
	if (biased || !validPairs) rejected.push("missing-data");
	if (!totals.B.changed) rejected.push("unused-weight");
	for (const [key, value] of Object.entries(weights)) {
		if (value !== (defaults.play[key] ?? defaults.draft[key]) && !totals.B.uses?.[key]) rejected.push("unused-" + key);
	}
	const conclusion = classify({ interval, n: validPairs, biased, verified, critical: !!safety.critical.length,
		p95: timing.B.p95, guards: !rejected.length && safety.covered });
	if (conclusion === "Regression" && !rejected.length) rejected.push("paired-regression");
	const worst = groups.filter(g => g.delta != null).sort((a, b) => a.delta - b.delta)[0];
	return { delta, interval, validPairs, reasons, rejected, safety, timing, conclusion,
		uses: totals.B.uses, changed: totals.B.changed, projections: totals.B.projections, friendlyReview: totals.B.friendlyReview,
		worst: worst ? { group: worst.group, seed: worst.seed, delta: worst.delta, divergence: worst.divergence } : null };
}

function rank(a, b) {
	return Number(!!a.rejected.length) - Number(!!b.rejected.length) || b.delta - a.delta ||
		Number(!a.baseline) - Number(!b.baseline) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

// The objective receives a development partition only. A validation winner
// is frozen separately from the decision whether it may replace the baseline.
export async function search(bounds, { stage, rounds, train, validation }, objective) {
	const base = defaults[stage];
	if (!Number.isInteger(rounds) || rounds < 1 || rounds > 10 || !bounds.length) throw Error("Invalid search budget");
	const axes = [...new Set(bounds)].sort();
	for (const key of axes) policyFor(stage, { [key]: base?.[key] });
	if (!train.length || !validation.length || new Set([...train, ...validation]).size !== train.length + validation.length) throw Error("Overlapping development sets");
	const baseline = { id: "baseline", baseline: true, weights: base, delta: 0, rejected: [] };
	const tried = new Map([[policyFor(stage, base).id, baseline]]);
	let incumbent = baseline, step = 0.1;
	const history = [];
	for (let round = 1; round <= rounds; round++) {
		const choices = [incumbent];
		for (const key of axes) {
			for (const sign of [-1, 1]) {
				const value = Number((incumbent.weights[key] + sign * step * base[key]).toFixed(8));
				if (value < base[key] / 2 || value > base[key] * 1.5) continue;
				const candidate = policyFor(stage, { ...incumbent.weights, [key]: value });
				if (!tried.has(candidate.id)) {
					const result = await objective("train", train, candidate);
					tried.set(candidate.id, { ...candidate, ...result });
				}
				choices.push(tried.get(candidate.id));
			}
		}
		const best = choices.sort(rank)[0];
		history.push({ round, step, incumbent: incumbent.id, best: best.id });
		if (best.delta > incumbent.delta && !best.rejected.length) incumbent = best;
		else step /= 2;
	}
	const ranking = [...tried.values()].sort(rank);
	const finalists = [baseline];
	for (const row of ranking.filter(r => !r.baseline && !r.rejected.length).slice(0, 2)) {
		const candidate = policyFor(stage, row.weights);
		finalists.push({ ...candidate, ...await objective("validation", validation, candidate) });
	}
	finalists.sort(rank);
	// With no gain, retain A and allow a single predeclared diagnostic pair
	// on the best safe challenger. It cannot be promoted by the holdout.
	const challenger = finalists.find(r => !r.baseline && !r.rejected.length);
	const eligible = !!challenger && challenger.delta > 0 && tried.get(challenger.id).delta > 0;
	return { ranking, history, finalists, eligible, candidate: challenger ? policyFor(stage, challenger.weights) : null };
}

export function release(frozen, holdout) {
	const improved = frozen.eligible && holdout?.conclusion === "Improved" && !holdout.rejected.length;
	const regression = holdout?.conclusion === "Regression";
	return {
		conclusion: regression ? "Regression" : improved ? "Improved" : "Inconclusive",
		recommendation: improved ? "manual-review" : "retain-baseline",
		reasons: [...(!frozen.eligible ? ["no-development-gain"] : []), ...(holdout?.rejected ?? []),
			...(!holdout?.safety.covered ? ["insufficient-safety-labels"] : []),
			...(!holdout || holdout.validPairs < protocol.minGroups ? ["too-few-groups"] : []),
			...(holdout && !(holdout.interval?.[0] > protocol.delta) ? ["gain-not-established"] : [])],
	};
}
