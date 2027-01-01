// Browser and Node share this allowlist. Units match AI-07 scoreTarget and
// the existing draft synergy term. Never pass a live player to this adapter.
export const defaults = Object.freeze({
	play: Object.freeze({ slashScale: 8, elimination: 5 }),
	draft: Object.freeze({ synergy: 1 }),
});

export function policyFor(stage, weights) {
	if (!Object.hasOwn(defaults, stage) || !weights || !Object.keys(weights).length) throw Error("Missing tuning weights");
	const base = defaults[stage];
	for (const [key, value] of Object.entries(weights)) {
		if (!Object.hasOwn(base, key)) throw Error("Unregistered " + stage + " parameter: " + key);
		if (!Number.isFinite(value) || value < base[key] / 2 || value > base[key] * 1.5) throw Error("Out of bounds: " + key);
	}
	const effective = { ...base, ...weights };
	const version = "AI-12/1/" + stage + "/" + JSON.stringify(effective);
	return { stage, id: "tune-" + Object.values(effective).join("-"), version, weights: effective };
}

export function registerCandidate(registry, stage, candidate, scoreTarget) {
	const { id, version, weights } = policyFor(stage, candidate.weights);
	if (candidate.id !== id || candidate.version !== version) throw Error("Candidate version mismatch");
	registry.registerPolicy(id, version, (kind, total, view) => {
		if (stage === "draft") return kind === "chooseCharacter" ? total + (weights.synergy - 1) * view.synergy : total;
		if (kind !== "chooseTarget" || !view.focus) return total;
		const { goal, action } = view.focus;
		const { parts, score } = scoreTarget(goal, action);
		if (score !== total) throw Error("Unexpected focus projection");
		if (action.slash && action.engine > 0) parts.immediate = action.engine / (1 + action.engine / weights.slashScale);
		if (weights.elimination !== defaults.play.elimination) parts.elimination *= weights.elimination / defaults.play.elimination;
		return Object.values(parts).reduce((sum, part) => sum + part, 0);
	});
}
