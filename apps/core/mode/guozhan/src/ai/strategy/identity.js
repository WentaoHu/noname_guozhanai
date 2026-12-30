// Only visible facts enter this module. Neither player objects nor event tokens
// are inspected here. Both are weak keys, never part of a replay or sync state.
const observations = new WeakMap();
const decay = (now, then) => 0.87 ** Math.max(0, now - then);

function record(viewer, target) {
	let seats = observations.get(target);
	if (!seats) observations.set(target, seats = new WeakMap());
	let state = seats.get(viewer);
	if (!state) {
		state = { scores: new Map(), seen: new WeakMap() };
		seats.set(viewer, state);
	}
	return state;
}

export function hasEvidence(viewer, target) {
	return !!observations.get(target)?.get(viewer)?.scores.size;
}

export function forgetIdentity(target) {
	observations.delete(target);
}

export function rememberGroup(viewer, target, group) {
	record(viewer, target).privateGroup = group;
}

export function viewedGroup(viewer, target) {
	return observations.get(target)?.get(viewer)?.privateGroup;
}

// The same use can have several targets, or several damage/recovery events.
// Attribute it at most once per recipient for each observer.
export function observe(viewer, actor, { origin, recipient, group, turn, weight }) {
	if (viewer === actor || actor === recipient || !origin || !group || group === "unknown" ||
		group === "ye" || !weight || !Number.isFinite(weight) || !Number.isFinite(turn)) return;
	const state = record(viewer, actor);
	let seen = state.seen.get(origin);
	if (!seen) state.seen.set(origin, seen = new WeakSet());
	if (seen.has(recipient)) return;
	seen.add(recipient);
	const previous = state.scores.get(group);
	const score = previous ? previous.value * decay(turn, previous.turn) : 0;
	state.scores.set(group, { turn, value: Math.max(-4, Math.min(4, score + weight)) });
}

export function evidenceWeight({ name, forced, damage, targets = 1, relief }) {
	if (forced) return 0;
	if (name === "nanman" || name === "wanjian") return -0.2 / targets;
	if (name === "guohe" || name === "shunshou") return relief ? 1 : -1;
	if (name === "tao") return 2;
	if (damage || ["sha", "juedou", "lebu", "bingliang"].includes(name)) return -1 / targets;
	if (name === "yuanjiao") return 0.5;
	return 0;
}

// Uniform priors cancel in softmax. A large negative coalition signal alone
// cannot identify the remaining faction, even with just two factions in play.
export function belief(viewer, target, groups, turn, known) {
	if (known && known !== "unknown") {
		return { group: known, known: true, confidence: 1, probabilities: { [known]: 1 } };
	}
	const scores = observations.get(target)?.get(viewer)?.scores;
	const probabilities = {};
	let best, max = -Infinity;
	for (const group of groups) {
		const entry = scores?.get(group);
		const score = entry ? entry.value * decay(turn, entry.turn) : 0;
		probabilities[group] = score;
		if (score > max) {
			max = score;
			best = group;
		}
	}
	let sum = 0;
	for (const group of groups) sum += probabilities[group] = Math.exp(probabilities[group] - max);
	for (const group of groups) probabilities[group] /= sum;
	const confidence = probabilities[best] ?? 0;
	const group = max >= 2.5 && confidence >= 0.8 ? best : "unknown";
	return { group, known: false, confidence, probabilities };
}
