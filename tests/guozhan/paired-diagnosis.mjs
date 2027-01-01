import { createRandomStreams } from "./harness/ai-experiment.mjs";
import { isDeepStrictEqual as equal } from "node:util";

// A Basic id is local to one invocation. Compare visible entities and
// first-pass order, not the later sign check on the already selected item.
function entity(item) {
	if (!item || typeof item !== "object") return item;
	const { type, seat, name, suit, number, nature, value } = item;
	return [type, seat, name, suit, number, nature, value];
}

export function decisionEvidence(d) {
	const candidates = d.candidates ?? [];
	const end = candidates.findIndex(c => c?.pass === "check");
	const first = end > 0 ? candidates.slice(0, end) : candidates;
	return {
		order: first.map(entity),
		opaque: first.some(c => ["button", "card"].includes(c?.type)),
		scores: first.map(c => c?.components?.policyTotal ?? null),
		checks: candidates.filter(c => c?.pass === "check").map(c => c.components.policyTotal),
		action: [d.accepted ?? null, (d.selected ?? []).map(entity)],
		fallback: candidates.find(c => c?.fallback)?.fallback ?? d.plan?.fallback ?? null,
		adapted: candidates.some(c => c?.components && c.components.engineTotal !== c.components.policyTotal),
	};
}

const position = d => [d.index, d.decisionSequence, d.seat, d.eventIndex, d.event, d.parentIndex, d.parent,
	d.parentSkill, d.skill, d.kind, d.round, d.phase, d.stream];
const marker = d => ({ index: d.index, seat: d.seat, round: d.round, event: d.event, parent: d.parent,
	eventIndex: d.eventIndex, decisionSequence: d.decisionSequence, kind: d.kind, skill: d.skill });
const openingStreams = trace => Object.entries(Object.groupBy(trace.opening, d => d[1]))
	.map(([key, values]) => [key, values.map(d => d[2])]).sort(([a], [b]) => a.localeCompare(b));

function mismatch(a, b) {
	const i = a.findIndex((item, k) => !equal(item, b[k]));
	return i < 0 ? a.length === b.length ? Infinity : a.length : i;
}

// cardsAsync can construct the first deck via onfree (before gameDraw)
// or lazily at the draw itself. This boundary changes no RNG state. Move
// only the complete initial contiguous run (n IDs and n - 1 shuffle draws).
// Keep all later washes and non-deck streams at their original positions.
export function alignInitialDeck(row) {
	const { trace, decisions, deck } = row;
	const n = 2 * deck.actual - 1;
	const early = trace.opening.filter(d => d[1] === "deck");
	const initial = early.length ? early : trace.draws.slice(0, n);
	if (!Number.isSafeInteger(n) || n < 1 || initial.length !== n ||
		initial.some(d => d[1] !== "deck" || d[0] !== initial[0][0] || !Number.isInteger(d[2]))) return null;
	if (early.length) return row;
	const first = decisions.find(d => d.kind !== "chooseCharacter");
	if (!first || first.drawStart < n || initial[0][0] >= first.eventIndex ||
		(trace.draws[n]?.[1] === "deck" && trace.draws[n][0] === initial[0][0]) ||
		decisions.some(d => d.kind !== "chooseCharacter" && d.drawStart < n)) return null;
	return {
		...row,
		trace: { ...trace, opening: trace.opening.concat(initial), draws: trace.draws.slice(n) },
		decisions: decisions.map(d => d.kind === "chooseCharacter" ? d :
			{ ...d, drawStart: d.drawStart - n, drawEnd: d.drawEnd - n }),
	};
}

// chooseReveal only samples when multiple options lie within 0.25 of
// the best. In the full voluntary window, a positive score above 0.25
// excludes refusal regardless of the tie-break. Require a fresh, correct
// decision draw, the exact control and actual engine result on BOTH legs.
export function revealTie(rows, decisions) {
	const [a, b] = decisions;
	if (a.kind !== "chooseControl" || a.parent !== "_mingzhi1" || a.policy.id === b.policy.id ||
		a.drawStart !== b.drawStart || Math.abs(a.drawEnd - b.drawEnd) !== 1) return false;
	if (![a, b].some(d => d.common?.[0]?.[3] === -1)) return false;
	return decisions.every((d, leg) => {
		const row = rows[leg], order = d.evidence.order;
		if (order.length !== 4 || order[0] !== "bumingzhi" || order[3] !== "tongshimingzhi" ||
			new Set(order).size !== 4 || d.common?.length !== 1 || d.stream !== "ai:" + d.seat + ":" + d.decisionSequence) return false;
		const [name, viewer, score, slot] = d.common[0];
		const result = row.trace.actions[d.actionStart];
		if (viewer !== d.seat || name !== "reveal" || ![-1, 0, 1, 2].includes(slot) ||
			!(slot === -1 ? score === 0 : score > .25) || !equal(d.selected, [order[slot + 1]]) ||
			result?.[1] !== d.eventIndex || result[2] !== "chooseControl" || result[3] !== d.seat || result[6] !== d.selected[0]) return false;
		if (slot === -1) return d.drawEnd === d.drawStart;
		let expected;
		const rng = createRandomStreams(row.seed, null, { draw: (key, state) => { expected = [d.eventIndex, key, state]; } });
		rng.scope(d.stream, rng.random);
		return d.drawEnd === d.drawStart + 1 && equal(row.trace.draws[d.drawStart], expected);
	});
}

// Stop attribution at the first behaviour change. Later scores can never
// explain an earlier action, RNG mismatch or changed set of legal options.
export function diagnose(left, right, config) {
	if (config.diagnostics >= 3) {
		left = alignInitialDeck(left);
		right = alignInitialDeck(right);
		if (!left || !right) return { status: "early-drift", issue: "invalid-deck-stream" };
	}
	const result = { firstScore: null, firstAction: null, firstModule: null };
	// Keep raw landmarks even when causal alignment stops earlier. In
	// particular a timeout can precede the first differing actual choice.
	result.firstAdapterChange = [left, right].map(row => {
		const d = row.decisions.find(d => d.evidence?.adapted);
		return d ? marker(d) : null;
	});
	const finish = (status, issue, detail) => ({ ...result, status, issue, detail });
	const x = left.trace, y = right.trace;
	if (!x || !y) return finish("unresolved", "missing-trace");
	if (!equal(openingStreams(x), openingStreams(y))) return finish("early-drift", "opening-random");
	const action = mismatch(x.actions, y.actions), random = mismatch(x.draws, y.draws);
	if (action !== Infinity) result.firstEngineDifference = [x.actions[action] ?? null, y.actions[action] ?? null];
	if (random !== Infinity) result.firstRandomDifference = [x.draws[random] ?? null, y.draws[random] ?? null];
	const earlier = (kind, at, a, b) => finish("early-drift", kind, { at, left: a[at], right: b[at] });
	const rows = [left, right];
	// A decision may run several planning passes or call one outside
	// Basic. Its last recorded bonus alone cannot rule out a prior error.
	const failed = config.diagnostics >= 4 && rows.map(row =>
		row.trace.plans.find(p => ["timeout", "invalid", "error"].includes(p.fallback)));
	for (let i = 0; i < Math.min(left.decisions.length, right.decisions.length); i++) {
		const a = left.decisions[i], b = right.decisions[i];
		const at = marker(a);
		if (action < Math.max(a.actionStart, b.actionStart)) return earlier("engine-action", action, x.actions, y.actions);
		if (random < Math.max(a.drawStart, b.drawStart)) return earlier("random", random, x.draws, y.draws);
		if (!equal(position(a), position(b))) return finish("early-drift", "event", [at, marker(b)]);
		if (!a.visible || a.visible !== b.visible) return finish("early-drift", "visible-input", at);
		if (a.kind === "chooseCharacter") continue;
		if ([a, b].some((d, leg) => {
			const p = config.policies[rows[leg].sides[d.seat - 1]];
			return !p || d.policy.id !== p.id || d.policy.version !== p.version;
		}) && (config.common || !["chooseBool", "chooseControl"].includes(a.kind))) return finish("unresolved", "policy", at);
		const l = a.evidence, r = b.evidence;
		const changed = !equal(l.action, r.action);
		if (changed) result.firstAction = { ...at, left: l.action, right: r.action };
		if (!equal(l.order, r.order)) return finish("early-drift", "candidate-order", { at, left: l.order, right: r.order });
		const moduleChanged = !equal(a.common, b.common);
		const scoreChanged = !equal(l.scores, r.scores) || !equal(l.checks, r.checks);
		if (moduleChanged) result.firstModule ??= at;
		if (scoreChanged) result.firstScore ??= at;
		if (failed && failed.some(p => p && (p.index != null ? p.index <= a.index : p.eventIndex <= a.eventIndex))) {
			result.firstFallback ??= at;
			result.plannerFailures = failed;
		}
		if ([l.fallback, r.fallback].some(f => f === "timeout" || f === "error")) result.firstFallback ??= at;
		if (l.fallback !== r.fallback || result.firstFallback && changed) {
			return finish("fallback", "planner-or-adapter", { at, left: l.fallback, right: r.fallback });
		}
		if (random < Math.max(a.drawEnd, b.drawEnd)) {
			if (config.diagnostics >= 4 && config.common && !config.aa && changed && moduleChanged && revealTie(rows, [a, b])) {
				return finish("explained", "reveal-tie", { versions: [a.policy.id, b.policy.id], consumers: [a.common, b.common] });
			}
			return earlier("random", random, x.draws, y.draws);
		}
		if (config.aa && (moduleChanged || scoreChanged || changed)) return finish("early-drift", "aa", at);
		if (!changed) continue;
		const switched = a.policy.version !== b.policy.version || a.policy.id !== b.policy.id;
		const affected = config.common ? moduleChanged && (scoreChanged || a.kind === "chooseControl" || a.kind === "chooseBool")
			: scoreChanged && (l.adapted || r.adapted);
		if (switched && affected && !l.opaque && !r.opaque && l.order.length) {
			return finish("explained", "policy-choice", { versions: [a.policy.id, b.policy.id], order: l.order,
				scores: [l.scores, r.scores], consumers: [a.common, b.common] });
		}
		return finish(switched && (scoreChanged || moduleChanged) ? "unresolved" : "early-drift", "unproven-choice", at);
	}
	if (action !== Infinity) return earlier("engine-action", action, x.actions, y.actions);
	if (random !== Infinity) return earlier("random", random, x.draws, y.draws);
	if (left.decisions.length !== right.decisions.length) return finish("early-drift", "length");
	if (!equal(left.ending, right.ending) || !equal(left.remaining, right.remaining) ||
		!equal(left.actionSequence, right.actionSequence)) return finish("early-drift", "unobserved-suffix");
	if (failed && failed.some(Boolean) && !result.firstFallback) return finish("fallback", "planner-or-adapter", failed);
	if (result.firstFallback) return finish("fallback", "planner-or-adapter", result.firstFallback);
	return finish(result.firstScore ? "score-only" : result.firstModule ? "module-only" : "identical", null);
}

export function traceSummary(trace) {
	const times = trace.plans.map(p => p.ms).sort((a, b) => a - b);
	const reasons = Object.groupBy(trace.plans, p => p.fallback ?? "planned");
	const count = rows => Object.fromEntries(Object.entries(rows).map(([key, group]) => [key, group.length]));
	return {
		draws: count(Object.groupBy([...trace.opening, ...trace.draws, ...trace.ambient], d => d[1].split(":")[0])),
		actions: trace.actions.length, planner: { n: times.length, reasons: count(reasons),
			p95: times[Math.ceil(.95 * times.length) - 1] ?? null, max: times.at(-1) ?? null },
	};
}
