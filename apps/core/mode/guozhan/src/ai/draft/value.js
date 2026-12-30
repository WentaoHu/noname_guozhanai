import { contributions, tags } from "./tags.js";

// Keep a decade worth one old rank point. The wide bottom bucket is
// compressed to [0.5, 1.5), so even 1/100 is worth more than an empty slot.
export function continuousRank(score) {
	return score < 30 ? 0.5 + score / 30 : (score - 15) / 10;
}

// Only printed abilities enter this estimate. Never read the other slot, cards,
// attitude or game state here. Missing labels preserve the base estimate.
export function general(id, skills, base, slot, unavailable = () => false) {
	const annotation = tags[id];
	const active = [];
	let position = 0, eligible = 0, tagged = false;
	for (const skill of skills) {
		const tag = annotation?.[skill];
		if (tag) tagged = true;
		if (tag?.slot != null && tag.slot !== slot) {
			position -= 1;
			continue;
		}
		eligible++;
		if (!unavailable(skill)) active.push(skill);
	}
	const strength = eligible ? Math.max(0, base + position) * active.length / eligible : 0;
	return { id, base, position, active, strength, fallback: !tagged };
}

export function runtimeRank(view, slot) {
	return view[slot]?.strength ?? 0;
}

export function pairValue(view) {
	return contributions(view).reduce((sum, part) => sum + part.value, 0);
}

export function currentStrength(view) {
	return runtimeRank(view, 0) + runtimeRank(view, 1) + pairValue(view);
}

// An empty slot carries no skill, synergy, HP or reveal reward. Do not
// anticipate the follower that might later be granted by a commander.
export function removalCost(view, slot) {
	// Cancel the unchanged partner algebraically to avoid roundoff at thresholds.
	return runtimeRank(view, slot) + pairValue(view);
}
