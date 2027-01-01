import { isDeepStrictEqual as same } from "node:util";
import { protocol } from "./paired-stats.mjs";
import { rankings } from "./harness/paired-policies.mjs";
import { defaults } from "./harness/tuning-policy.mjs";
import { safetyReport } from "./tuning.mjs";

// Planning assumptions, never used to change the release test.
export const scenario = Object.freeze({
	primary: protocol.primary,
	expected: 0.04,
	halfWidth: 0.01,
	confidence: 0.95,
	missing: protocol.maxMissing,
	maxSeconds: 21600,
	minPilot: 20,
	stop: protocol.stop,
	seed: 521,
	gate: protocol.delta,
});
export const checks = ["missedKill", "missedRescue", "friendlyFire"];

export function size(sd, width, missing) {
	if (!(width > 0 && Number.isFinite(width) && missing >= 0 && missing < 1)) throw Error("Invalid precision");
	if (!Number.isFinite(sd) || sd <= 0) return null;
	const valid = Math.max(protocol.minGroups, Math.ceil(((1.96 * sd) / width) ** 2));
	return { valid, planned: Math.ceil(valid / (1 - missing)) };
}
export function precision(values, p = scenario) {
	const n = values.length,
		mean = n ? values.reduce((a, b) => a + b, 0) / n : null;
	const sd = n > 1 ? Math.sqrt(values.reduce((s, x) => s + (x - mean) ** 2, 0) / (n - 1)) : null;
	const estimable = n >= p.minPilot && sd > 0;
	const margin = Math.min(p.halfWidth, p.expected - protocol.delta);
	return {
		n,
		mean,
		sd,
		margin,
		needed: estimable && margin > 0 ? size(sd, margin, p.missing) : null,
		reason:
			margin <= 0 ? "预期效应未超过门槛" : !estimable ? "试点不足或零方差，先增加有分歧的开发组" : "正态近似，未承诺检验把握度",
		sensitivity: [0.05, 0.1, 0.2, 0.4].map(sigma => ({ sigma, ...size(sigma, p.halfWidth, p.missing) })),
	};
}
export function searchCost(
	groups,
	axes = 1,
	rounds = 1,
	tried = 2 * axes * rounds,
	finalists = Math.min(tried, 2),
	held = Number(finalists > 0)
) {
	if (
		![groups, axes, rounds, tried, finalists, held].every(Number.isSafeInteger) ||
		groups < 5 ||
		groups % 5 ||
		axes < 1 ||
		axes > 2 ||
		rounds < 1 ||
		rounds > 10 ||
		tried < 1 ||
		tried > 2 * axes * rounds ||
		finalists < 0 ||
		finalists > Math.min(tried, 2) ||
		held < 0 ||
		held > Math.min(finalists, 1)
	)
		throw Error("Invalid AI-12 search size");
	const fifth = groups / 5,
		train = fifth * 3,
		validation = fifth,
		holdout = fifth;
	return {
		groups,
		train,
		validation,
		holdout,
		tried,
		finalists,
		held,
		games: 2 * (train * tried + validation * finalists + holdout * held),
		range: [2 * train * 2 * axes, 2 * (train * 2 * axes * rounds + validation * 2 + holdout)],
		minimumGroupsOnly: holdout >= protocol.minGroups,
	};
}
export function direct(games) {
	if (!Number.isSafeInteger(games) || games < 2 || games % 2) throw Error("Even game count required");
	return { games, pairs: games / 2 };
}
export function safetyBudget(labels, n, planned) {
	const { critical, rates } = safetyReport(labels);
	return {
		critical,
		metrics: checks.map(metric => {
			const paired = rates[metric].pairedGroups,
				coverage = n && paired ? paired / n : null;
			const needed = coverage ? Math.ceil(protocol.minGroups / (coverage * (1 - scenario.missing))) : null;
			return {
				metric,
				paired,
				pilotGroups: n,
				coverage,
				required: protocol.minGroups,
				neededHoldout: needed,
				requiredReviews: 2 * protocol.minGroups,
				remainingReviews: 2 * protocol.minGroups,
				structuralGap: Math.max(0, protocol.minGroups - planned),
				estimatedGap: needed ? Math.max(0, needed - planned) : null,
			};
		}),
	};
}

const version = (policy, wanted) => policy?.id === wanted.id && policy.version === wanted.version;
const context = d => [
	d.index,
	d.seat,
	d.kind,
	d.event,
	d.eventIndex,
	d.skill,
	d.parent,
	d.parentSkill,
	d.round,
	d.phase,
	d.decisionSequence,
];
const selected = d => [d.accepted, d.selected];
function targetSet(d, primary, other) {
	const pass = rankings(d)[0];
	if (!pass || pass.candidates.length < 2) return null;
	const seats = new Map();
	for (const c of pass.candidates) {
		if (
			!Number.isInteger(c.seat) ||
			c.seat < 1 ||
			c.seat > 8 ||
			c.type !== "target" ||
			seats.has(c.id) ||
			c.fallback ||
			!version(c.effectivePolicy, primary) ||
			!version(c.shadow, other) ||
			!Number.isFinite(c.components.policyTotal)
		)
			return null;
		seats.set(c.id, c.seat);
	}
	if (new Set(seats.values()).size !== seats.size) return null;
	const inputs = pass.candidates.map(c => [c.seat, c.components.engineTotal, c.components.focus]);
	return {
		inputs,
		top: seats.get(pass.primary),
		alternative: seats.get(pass.shadow),
		scores: pass.candidates.map(c => [c.components.policyTotal, c.shadow.score]),
		action: [d.accepted, d.selected.map(s => s.seat)],
		valid: d.selected.every(s => seats.get(s.id) === s.seat && s.type === "target"),
	};
}

// IDs in Basic are local to one callback. Only the original seat is stable
// across legs. Never use a card's name or a local ordinal as a cross-leg ID.
export function screen(legs, policies, axis) {
	const evidence = { opportunities: 0, preferred: 0, actions: 0, first: null, unknown: null };
	const stop = (reason, index) => ({ ...evidence, unknown: { reason, index } });
	if (legs.length !== 2 || legs.some(l => !l?.decisions?.length || l.omitted || l.decisionCount !== l.decisions.length))
		return stop("missing-trace");
	const [x, y] = legs;
	for (let i = 0; i < Math.max(x.decisions.length, y.decisions.length); i++) {
		const a = x.decisions[i],
			b = y.decisions[i];
		if (!a || !b || !same(context(a), context(b))) return stop("forked-context", i + 1);
		const index = a.index;
		const sides = legs.map(l => l.sides[a.seat - 1]);
		if (sides[0] === sides[1]) return stop("assignment", index);
		const [A, B] = sides[0] === "A" ? [a, b] : [b, a];
		const different = !same(selected(A), selected(B));
		if (axis === "synergy" && a.kind === "chooseCharacter") {
			if (
				!version(A.policy, policies.A) ||
				!version(B.policy, policies.B) ||
				!same(A.candidates, B.candidates) ||
				!Array.isArray(A.shadowChoice) ||
				!Array.isArray(B.shadowChoice)
			)
				return stop("draft-evidence", index);
			if (
				!A.scores?.length ||
				!B.scores?.length ||
				!same(
					A.scores.map(s => [s.pair, s.engine]),
					B.scores.map(s => [s.pair, s.engine])
				) ||
				![A, B].every(d => d.scores.some(s => same(s.pair, d.selected))) ||
				!A.scores.every(
					(s, j) =>
						s.shadow?.score === B.scores[j].total &&
						s.total === B.scores[j].shadow?.score &&
						version(s.shadow, policies.B) &&
						version(B.scores[j].shadow, policies.A)
				) ||
				!same(A.selected, B.shadowChoice) ||
				!same(B.selected, A.shadowChoice)
			)
				return stop("draft-input", index);
			evidence.opportunities++;
			if (different) {
				evidence.preferred++;
				evidence.actions++;
				evidence.first = { index, seat: a.seat, A: A.selected, B: B.selected };
				break;
			}
			continue;
		}
		if (a.kind !== "chooseTarget" || axis === "synergy") {
			if (different) return stop("unverified-entity-or-fork", index);
			continue;
		}
		if (!version(A.policy, policies.A) || !version(B.policy, policies.B)) return stop("policy", index);
		const relevant = c => {
			const f = c.components?.focus;
			return (
				f?.score === c.components?.engineTotal &&
				f?.action &&
				(axis === "slashScale" ? f.action.slash && f.action.engine > 0 : f.parts.elimination)
			);
		};
		if (!A.candidates.some(relevant) && !B.candidates.some(relevant)) {
			if (different) return stop("unrelated-fork", index);
			continue;
		}
		const l = targetSet(A, policies.A, policies.B),
			r = targetSet(B, policies.B, policies.A);
		if (!l || !r) {
			if (different || [A, B].some(d => d.candidates.filter(c => c.pass === "rank").length >= 2))
				return stop("incomplete-ranking", index);
			continue;
		}
		if (
			!l.valid ||
			!r.valid ||
			!same(l.inputs, r.inputs) ||
			!same(
				l.scores,
				r.scores.map(([u, v]) => [v, u])
			)
		)
			return stop("candidate-or-input", index);
		evidence.opportunities++;
		if (l.top !== r.top) evidence.preferred++;
		if (!same(l.action, r.action)) {
			if (
				l.top === r.top ||
				l.action[0] !== true ||
				r.action[0] !== true ||
				!same(l.action[1], [l.top]) ||
				!same(r.action[1], [r.top])
			)
				return stop("unconfirmed-selection", index);
			evidence.actions++;
			evidence.first = {
				index,
				seat: a.seat,
				event: a.event,
				round: a.round,
				A: l.action,
				B: r.action,
				legal: l.inputs.map(c => c[0]),
			};
			break;
		}
	}
	return evidence;
}
export function recommendation(row) {
	if (row.critical) return "停止，先排查关键退化";
	if (row.missing) return "仅作诊断，补齐轨迹或另开独立开发批次";
	if (!row.calls) return "追加定向预试，确认调用路径";
	if (!row.changed) return "停止扩量，参数未改分";
	if (!row.opportunities) return "追加定向预试，缺可配对机会";
	if (!row.actions) return "暂停扩量，尚无可归因的实际动作分歧";
	if (row.overBudget) return "仅作诊断，估计超过时间上限";
	return "继续固定规模开发预试，暂不发布";
}
export function changedAxes(policy) {
	return Object.keys(policy.weights).filter(k => policy.weights[k] !== defaults[policy.stage][k]);
}
