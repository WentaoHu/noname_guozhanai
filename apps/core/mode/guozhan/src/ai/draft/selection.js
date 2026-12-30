import { contributions } from "./tags.js";

// AI-01: use only the generals offered to this seat and visible rule settings.
// The initial temperature is deliberately exploratory; AI-02B will calibrate it.
export const DRAFT_TEMPERATURE = 4;

export function isDraftChoice(names, selected, rules) {
	return Array.isArray(selected) && selected.length === 2 && selected[0] !== selected[1]
		&& selected.every(name => names.includes(name) && rules.eligible(name)) && rules.canChoose(...selected);
}

export function draftRank(pair, rules, synergy) {
	const [main, deputy] = pair;
	const mainRank = rules.rank(main);
	const deputyRank = rules.rank(deputy);
	const view = rules.general && [rules.general(main, 0, mainRank), rules.general(deputy, 1, deputyRank)];
	const effects = view && synergy == null ? contributions(view) : null;
	synergy ??= effects ? effects.reduce((sum, part) => sum + part.value, 0) : rules.synergy(main, deputy);
	const position = view ? view[0].position + view[1].position : 0;
	const health = rules.health(main, deputy);
	const healthScore = 1.5 * health.hp + 0.5 * health.maxHp + (health.singleHp ? 0.35 : 0);
	// This is the separate reveal reward (draw/recover), NOT another skill-synergy bonus.
	const perfectPair = rules.perfectPair(main, deputy) ? 1.25 : 0;
	const parts = [
		{ effectKey: "main-rank", source: "guozhanBaseRank", value: mainRank },
		{ effectKey: "deputy-rank", source: "guozhanBaseRank", value: deputyRank },
		...(effects ?? [{ effectKey: "skill-synergy", source: "guozhanPairSynergy", value: synergy }]),
		{ effectKey: "position", source: "slot", value: position },
		{ effectKey: "initial-health", source: "draftHealth", value: healthScore },
		{ effectKey: "perfect-pair-reward", source: "perfectPair", value: perfectPair },
	];
	const total = parts.reduce((sum, part) => sum + part.value, 0);
	return { pair, mainRank, deputyRank, synergy, position, fallback: view?.map(item => item.fallback), health, healthScore, perfectPair, parts, total, supported: Number.isFinite(total) };
}

export { draftRank as scoreDraftPair };

// One entry per unordered combination, with the best legal direction. A failed
// score is isolated and reported; neither a bad direction nor a bad pair can
// suppress valid scores belonging to other candidates.
export function scoreDraftPairs(list, rules, onInvalid = () => {}) {
	const names = [...new Set(list)].filter(rules.eligible);
	const options = [];
	for (let i = 0; i < names.length - 1; i++) {
		for (let j = i + 1; j < names.length; j++) {
			const preferred = rules.preferredOrder(names[i], names[j]);
			if (!preferred) continue;
			const orders = [preferred, [...preferred].reverse()].filter(pair => rules.canChoose(...pair));
			let best;
			for (const pair of orders) {
				try {
					const scored = draftRank(pair, rules);
					if (!scored.supported) {
						onInvalid({ pair, reason: "non-finite-score" });
						continue;
					}
					// Engine order preference wins exact ties.
					if (!best || scored.total > best.total) best = scored;
				} catch {
					onInvalid({ pair, reason: "score-error" });
				}
			}
			if (best) options.push(best);
		}
	}
	return options;
}

// Match Player.init's double-general health calculation, including the mode's
// initial max-HP bonus. The half-HP marker is scored separately from actual HP.
export function draftHealth(main, deputy, doubleHp, bonus = 0) {
	const combine = (a, b) => {
		switch (doubleHp) {
			case "pingjun": return Math.floor((a + b) / 2);
			case "zuidazhi": return Math.max(a, b);
			case "zuixiaozhi": return Math.min(a, b);
			case "zonghe": return a + b;
			default: return a + b - 3;
		}
	};
	return {
		hp: combine(main.hp, deputy.hp),
		maxHp: combine(main.maxHp, deputy.maxHp) + bonus,
		singleHp: doubleHp === "pingjun" && (main.maxHp + deputy.maxHp) % 2 === 1,
	};
}

// Softmax with maximum subtraction for numerical stability. T=0 is uniform
// among the maximum-score ties, not deterministic preference for list order.
export function sampleDraftPair(options, random = Math.random, temperature = DRAFT_TEMPERATURE) {
	if (!options.length || !Number.isFinite(temperature) || temperature < 0) return undefined;
	const max = Math.max(...options.map(option => option.total));
	if (temperature === 0) {
		const best = options.filter(option => option.total === max);
		return best.length === 1 ? best[0].pair : best[Math.floor(random() * best.length)]?.pair;
	}
	if (options.length === 1) return options[0].pair;
	const weights = options.map(option => Math.exp((option.total - max) / temperature));
	let roll = random() * weights.reduce((sum, weight) => sum + weight, 0);
	for (let i = 0; i < options.length - 1; i++) {
		roll -= weights[i];
		if (roll < 0) return options[i].pair;
	}
	return options.at(-1).pair;
}

export function selectDraftPair(list, rules, { selected, mode = "active", random, temperature = DRAFT_TEMPERATURE, onInvalid = () => {} } = {}) {
	const names = [...new Set(list)].filter(rules.eligible);
	// A valid direct player choice is never rescored or reordered.
	if (isDraftChoice(names, selected, rules)) return selected;
	if (mode === "active") {
		const pair = sampleDraftPair(scoreDraftPairs(names, rules, onInvalid), random ?? Math.random, temperature);
		if (pair) return pair;
	}
	// Timeout/invalid result and unusable scoring preserve the engine's random
	// strategy, but never reintroduce an ineligible name into the candidate list.
	return rules.randomFallback(names, random);
}
