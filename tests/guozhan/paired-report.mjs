import { decisionEvidence, diagnose, traceSummary } from "./paired-diagnosis.mjs";
import { validateCommon } from "./common-refs.mjs";
import { createHash } from "node:crypto";
import { isDeepStrictEqual as equal } from "node:util";
import { ratio, openingValue } from "./benchmark-common.mjs";
import { firstDivergence } from "./ai-report.mjs";
import { rankings } from "./harness/paired-policies.mjs";
import { bootstrap, classify, protocol, summarize } from "./paired-stats.mjs";
export { protocol };

const sides = ["A", "B"];
const both = fn => Object.fromEntries(sides.map(side => [side, fn(side)]));
const same = (a, b) => a?.id === b.id && a.version === b.version;
const basic = ["chooseTarget", "chooseCard", "chooseButton"];
function callsFor(row, seat, stage) {
	return row.calls.filter(c => c.seat === seat && (stage === "draft" ? c.kind === "chooseCharacter"
		: c.stage === "in-game" && basic.includes(c.kind)));
}

function validate(row, fixture, config) {
	if (!row) return "missing";
	if (row.status !== "ok") return row.status ?? "exception";
	if (row.errors?.length || row.omitted || !row.actionSequence?.count || !row.engineVersion || !Array.isArray(row.decisions)) return "incomplete";
	if (config.diagnostics && (!row.trace || !["opening", "draws", "actions", "ambient", "plans"].every(k => Array.isArray(row.trace[k])) ||
		row.decisions.some(d => !d.visible || !d.stream || !Number.isInteger(d.actionStart) ||
			!Number.isInteger(d.drawStart) || !Number.isInteger(d.drawEnd) || d.drawEnd < d.drawStart ||
			d.drawEnd > row.trace.draws.length || d.actionStart > row.trace.actions.length))) return "missing-trace";
	if (config.difficulty != null && row.difficulty !== config.difficulty) return "difficulty";
	if (row.seed !== fixture.seed || !equal(row.assignments, fixture.assignments) || !equal(row.sides, fixture.sides)) return "assignment";
	if (config.common) {
		const failure = validateCommon(row, config);
		if (failure) return failure;
		if (config.diagnostics && row.decisions.some(d => d.kind !== "chooseCharacter" &&
			(!d.seat || !same(d.policy, config.policies[fixture.sides[d.seat - 1]])))) return "policy";
	}
	const { opening, deck, ending } = row;
	if (!deck?.exact || deck.mode !== config.deck || deck.adaptation !== config.adaptation ||
		!deck.actual || deck.actual !== opening?.pile?.count) return "deck";
	if (!equal(row.pool, config.pool) || !equal(row.packs, config.selected)) return "pool";
	if (!opening?.activeFactions?.length || opening.seats?.length !== 8 || !opening.pile.digest || !opening.seats.some(s => s.seat === opening.firstSeat) ||
		new Set(opening.seats.flatMap(s => [s.main, s.deputy])).size !== 16) return "opening";
	if (ending?.seats?.length !== 8 || (!ending.draw && !ending.winnerSeat)) return "unknown";
	if (row.metrics?.length !== 8 || !Array.isArray(row.calls) || row.metrics.some(m =>
		!["spent", "discarded", "turns", "kills", "rescues", "reveals", "damage", "friendlyReview", "unknownDamage", "calls"].every(k => Number.isFinite(m[k]) && m[k] >= 0))) return "missing-metrics";
	for (const [i, s] of opening.seats.entries()) {
		const side = fixture.sides[i], policy = config.policies[side];
		if (s.seat !== i + 1 || !s.candidates?.includes(s.main) || !s.candidates.includes(s.deputy) ||
			s.candidates.some(id => !config.pool.includes(id)) || !s.hand?.digest || !s.hand.count || !s.hp || !s.maxHp) return "opening";
		const end = ending.seats[i];
		if (end.seat !== s.seat || !["win", "draw", "loss"].includes(end.outcome) ||
			Boolean(ending.draw) !== (end.outcome === "draw") || (ending.winnerSeat === end.seat && end.outcome !== "win") ||
			(!ending.draw && (!end.identity || end.identity === "unknown"))) return "unknown";
		if (row.metrics[i].seat !== s.seat || !same(s.strategy, policy)) return "assignment";
		const calls = callsFor(row, s.seat, config.stage);
		if (calls.some(c => !same(c.policy, policy) || c.fallbacks)) return "policy";
		if (config.stage === "draft" && !row.decisions.some(d => d.seat === s.seat && d.scores?.length)) return "draft";
		if (config.mode === "focal" && s.seat === (fixture.group - 1) % 8 + 1 &&
			!calls.some(c => c.effectiveCalls > 0)) return "no-call";
	}
	// A seat eliminated before any choice stays in the intention-to-treat
	// denominator. Both implementations must actually run in a mixed leg.
	if (config.mode === "mixed" && sides.some(side => !row.metrics.some((m, i) =>
		fixture.sides[i] === side && m.calls > 0))) return "no-call";
	return null;
}

function openingKey(row, config) {
	if (config.stage === "play" || config.aa) return openingValue(row);
	const { firstSeat, activeFactions, seats, pile } = row.opening;
	return JSON.stringify([firstSeat, activeFactions, pile, seats.map(s => [s.seat, s.candidates])]);
}

function compare(left, right, config) {
	if (left.engineVersion !== right.engineVersion || !equal(left.deck, right.deck)) return "deck";
	if (openingKey(left, config) !== openingKey(right, config)) return "opening-mismatch";
	const drift = !equal(left.actionSequence, right.actionSequence) || !equal(left.ending, right.ending) ||
		!equal(left.remaining, right.remaining);
	if (config.aa && (left.shadow?.differences || right.shadow?.differences || drift)) return "aa-mismatch";
	// If neither adapter ever changed the engine score, a different trajectory
	// cannot be credited to the replacement. Check all seats, even in focal.
	if (drift && !config.diagnostics && !config.common && [left, right].every(row => row.metrics.every(m => m.changed === 0))) return "unexplained-drift";
	return null;
}

function difference(left, right, config) {
	if (config.stage === "draft") {
		const index = left.opening.seats.findIndex((s, i) => s.main !== right.opening.seats[i].main || s.deputy !== right.opening.seats[i].deputy);
		if (index < 0) return null;
		return [left, right].map(row => ({ leg: row.leg, ...row.decisions.find(d => d.seat === index + 1 && d.kind === "chooseCharacter") }));
	}
	const trace = row => ({ ...row, options: { trace: true }, clean: true });
	const diff = firstDivergence(trace(left), trace(right));
	return diff.status === "decision" ? [diff.a, diff.b].map((d, leg) => d && ({ leg, ...d })) : null;
}

export function compact(row, stage, tuning = false) {
	if (row.status !== "ok" || !row.decisions) return row;
	const shadow = { calls: 0, ms: 0, errors: [], passes: 0, differences: 0, examples: [] };
	for (const d of row.decisions) {
		const scores = d.scores ?? d.candidates;
		let elapsed = 0;
		for (const item of scores) {
			if (!item?.shadow) continue;
			shadow.calls++;
			elapsed += item.shadow.ms;
			if (item.shadow.error) shadow.errors.push({ index: d.index, seat: d.seat, ...item.shadow });
		}
		shadow.ms += elapsed;
		d.primaryMs = Math.max(0, d.elapsedMs - elapsed);
		const passes = d.shadowChoice ? [{ primary: d.selected, shadow: d.shadowChoice, changed: !equal(d.selected, d.shadowChoice) }] : rankings(d);
		shadow.passes += passes.length;
		for (const pass of passes.filter(p => p.changed)) {
			shadow.differences++;
			if (shadow.examples.length < 3) shadow.examples.push({ group: row.group, leg: row.leg, ...d, pass });
		}
	}
	for (const m of row.metrics ?? []) {
		const decisions = row.decisions.filter(d => d.seat === m.seat && (stage === "draft" ? d.scores : basic.includes(d.kind)));
		m.projections = decisions.reduce((n, d) => n + (d.projections ?? 0), 0);
		m.timings = decisions.map(d => d.primaryMs);
		if (tuning) {
			m.plans = decisions.filter(d => d.plan).map(d => ({ ms: d.plan.ms, fallback: d.plan.fallback }));
			const candidates = decisions.flatMap(d => d.scores ?? d.candidates);
			const projected = candidates.filter(c => c.components?.focus?.action &&
				c.components.focus.score === c.components.engineTotal).map(c => c.components.focus);
			m.uses = stage === "draft" ? { synergy: candidates.filter(c => c.synergy).length } : {
				slashScale: projected.filter(f => f.action.slash && f.action.engine > 0).length,
				elimination: projected.filter(f => f.parts.elimination).length,
			};
		}
		m.changed = decisions.flatMap(d => d.scores ?? d.candidates).filter(c => c.components ?
			c.components.engineTotal !== c.components.policyTotal : c.total !== c.engine).length;
		m.calls = callsFor(row, m.seat, stage).reduce((n, c) => n + c.effectiveCalls, 0);
	}
	// The full trace stays in the leg file. Keep the cross-leg action keys only.
	const decisions = row.decisions.map(({ candidates, plan, ...d }) => row.trace ?
		{ ...d, evidence: decisionEvidence({ ...d, candidates, plan }) } : d);
	const { revealDecisions, observations, ...rest } = row;
	const calibration = calibrate(observations);
	return { ...rest, decisions, shadow, calibration };
}

export function pairedReport({ fixtures, config, protocol: p }, rows) {
	if (fixtures.length !== config.games || fixtures.length % 2 ||
		new Set(fixtures.filter(j => j.leg === 0).map(j => j.seed)).size !== fixtures.length / 2) throw Error("Incomplete manifest or reused seed");
	const groups = [], valid = [], completeScores = [], all = { A: [], B: [] }, missing = [0, 0], reasons = {};
	const index = new Map(rows.map(r => [r.group + "/" + r.leg, r]));
	if (index.size !== rows.length) throw Error("Duplicate leg");
	const shadow = { calls: 0, errors: 0, passes: 0, differences: 0, ms: 0 };
	for (let i = 0; i < fixtures.length; i += 2) {
		const jobs = fixtures.slice(i, i + 2), { group, seed, rerun } = jobs[0];
		const pair = jobs.map(j => index.get(j.group + "/" + j.leg));
		const failures = pair.map((row, leg) => validate(row, jobs[leg], config));
		let reason = failures.find(Boolean) ?? compare(...pair, config);
		let diagnosis;
		if (config.diagnostics) {
			if (reason && reason !== "aa-mismatch") {
				const status = reason.startsWith("opening") ? "opening-mismatch" : reason === "timeout" ? "fallback" : "unresolved";
				diagnosis = { status, issue: reason };
			} else {
				diagnosis = diagnose(...pair, config);
				if (config.aa && diagnosis.status !== "identical") reason = "aa-mismatch";
				else if (diagnosis.status === "early-drift") reason = "unexplained-drift";
				else if (diagnosis.issue === "policy") reason = "policy";
			}
		}
		const legs = pair.map((row, leg) => {
			if (failures[leg]) missing[leg]++;
			if (!row) return null;
			const { status, file, ms, engineVersion, deck, actionSequence, ending, calls, shadow: stats } = row;
			if (stats) for (const key in shadow) shadow[key] += key === "errors" ? stats.errors.length : stats[key];
			return { status, file, ms, engineVersion, deck, actionSequence, ending, calls, ...(row.common && { common: row.common }), ...(Array.isArray(row.trace?.plans) && !failures[leg] && { trace: traceSummary(row.trace) }), shadow: stats, calibration: row.calibration, difficulty: row.difficulty };
		});
		const entry = { group, seed, rerun, reason, failures, legs, ...(diagnosis && { diagnosis }) };
		groups.push(entry);
		if (reason) {
			if (reason === "unexplained-drift" || reason === "aa-mismatch") entry.drift = difference(...pair, config);
			reasons[reason] = (reasons[reason] ?? 0) + 1;
			// Include every complete, scorable assignment in a second estimate,
			// even when the opening, policy, trace or call audit failed.
			if (!config.diagnostics || !pair.every((row, leg) => row?.status === "ok" && row.seed === seed &&
				equal(row.sides, jobs[leg].sides) && row.metrics?.length === 8 && row.ending?.seats?.length === 8 &&
				row.ending.seats.every((s, j) => s.seat === j + 1 && ["win", "draw", "loss"].includes(s.outcome)) &&
				row.metrics.every((m, j) => m.seat === j + 1))) continue;
		}
		if (config.experiment) entry.opening = createHash("sha256").update(openingKey(pair[0], config)).digest("hex");
		if (!reason) entry.divergence = difference(...pair, config);
		const samples = { A: [], B: [] };
		for (const row of pair) {
			for (const [j, m] of row.metrics.entries()) {
				if (config.mode === "focal" && j !== (group - 1) % 8) continue;
				const side = row.sides[j], end = row.ending.seats[j];
				const sample = { ...m, ...end, points: p[end.outcome], first: m.seat === row.opening.firstSeat };
				if (!reason) all[side].push(sample);
				samples[side].push(sample);
			}
		}
		const scores = both(side => summarize(samples[side]));
		completeScores.push(scores);
		if (config.diagnostics) entry.assignedDelta = scores.B.points - scores.A.points;
		if (reason) continue;
		entry.scores = scores;
		entry.delta = entry.scores.B.points - entry.scores.A.points;
		valid.push(entry.scores);
	}
	const n = valid.length, totals = both(side => summarize(all[side]));
	const by = field => both(side => Object.fromEntries(Object.entries(Object.groupBy(all[side], s => s[field])).map(([key, list]) => [key, summarize(list)])));
	const intervals = bootstrap(valid, p);
	const complete = ratio(n, groups.length);
	const biased = (groups.length - n) / groups.length > p.maxMissing || Math.abs(missing[0] - missing[1]) / groups.length > p.maxImbalance;
	const verified = !reasons["missing-trace"] && !Object.keys(reasons).some(k => k.startsWith("common-")) && sides.every(side => !config.policies[side].commit || totals[side].projections > 0) && !["policy", "assignment", "aa-mismatch", "unexplained-drift", "pool", "deck", "difficulty", "opening-mismatch"].some(k => reasons[k]);
	const conclusion = classify({ interval: intervals?.points.interval, n, biased, verified, aa: config.aa,
		p95: totals.B.decisionMs.p95, guards: !config.common && (!config.shadow || (shadow.calls > 0 && !shadow.errors && (!config.aa || !shadow.differences))) }, p);
	if (config.experiment) {
		for (const side of sides) {
			const plans = all[side].flatMap(m => m.plans);
			const times = plans.map(plan => plan.ms).sort((a, b) => a - b);
			totals[side].planner = { n: plans.length, fallbacks: plans.filter(p => p.fallback).length,
				p50: times[Math.ceil(.5 * times.length) - 1] ?? null, p95: times[Math.ceil(.95 * times.length) - 1] ?? null,
				max: times.at(-1) ?? null };
			totals[side].uses = Object.fromEntries(Object.keys(config.policies.B.weights).map(key =>
				[key, all[side].reduce((sum, m) => sum + m.uses[key], 0)]));
		}
	}
	const sensitivity = config.diagnostics && {
		n: completeScores.length,
		delta: ratio(completeScores.reduce((sum, s) => sum + s.B.points - s.A.points, 0), completeScores.length),
		interval: bootstrap(completeScores, p)?.points.interval ?? null,
	};
	return { ...(sensitivity && { sensitivity }), validPairs: n, complete, missing, biased, verified, reasons, totals, bySeat: by("seat"), byFirst: by("first"), byFaction: by("identity"),
		delta: n ? totals.B.points - totals.A.points : null, intervals, shadow, conclusion, groups };
}

// Snapshot labels from ARCH-02B. No final faction or unplayed-card inference.
export function calibrate(observations) {
	if (!observations) return null;
	const result = {};
	for (const [name, field] of [["held", "pHeld"], ["played", "pPlay"]]) {
		const rows = observations.responses.filter(r => Number.isFinite(r.model?.[field]) && typeof r[name] === "boolean");
		const bins = Object.groupBy(rows, r => Math.min(4, Math.floor(5 * r.model[field])));
		result[name] = { n: rows.length, total: observations.responses.length,
			brier: ratio(rows.reduce((n, r) => n + (r.model[field] - Number(r[name])) ** 2, 0), rows.length),
			bins: Object.fromEntries(Object.entries(bins).map(([bin, list]) => [bin, {
				n: list.length, observed: list.filter(r => r[name]).length,
				mean: list.reduce((n, r) => n + r.model[field], 0) / list.length,
			}])) };
	}
	const identities = observations.identities.filter(r => r.actual && !r.known && r.probabilities);
	result.identity = { n: identities.length, total: observations.identities.length, brier: ratio(identities.reduce((n, r) =>
		n + 1 - 2 * (r.probabilities[r.actual] ?? 0) + Object.values(r.probabilities).reduce((s, x) => s + x * x, 0), 0), identities.length) };
	return result;
}
