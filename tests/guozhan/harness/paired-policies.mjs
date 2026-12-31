import { benchmarkPolicies } from "./benchmark-cases.mjs";

// Only pure, synchronous adapters may be shadowed. The caller provides the
// engine total once. Neither adapter ever receives a live player or event.
export function pairedPolicies() {
	const registry = benchmarkPolicies();
	registry.registerPolicy("draft-base", "1", (_kind, total, view) => total - view.synergy - view.position);
	return registry;
}

// A Basic decision may rank several successive sets. Compare each pass
// independently, preserving the engine's first-in-order tie break. A final
// sign check or forced selection is not itself another ranking.
export function rankings(decision) {
	const passes = [];
	let candidates = [];
	for (const item of decision.candidates) {
		if (item?.pass === "rank") {
			candidates.push(item);
			continue;
		}
		if (candidates.length && candidates.every(c => Number.isFinite(c.shadow?.score))) {
			const best = score => candidates.reduce((a, b) => score(b) > score(a) ? b : a);
			const primary = best(c => c.components.policyTotal);
			const shadow = best(c => c.shadow.score);
			passes.push({ primary: primary.id, shadow: shadow.id, changed: primary.id !== shadow.id, candidates });
		}
		candidates = [];
	}
	return passes;
}
