// Pure, one decision only. Actions refer to seats and physical materials by
// local index. A branch can stop after any cost, including a failed trick.
export const DEFAULT_MS = 100;
export const LEGACY_MS = 20;
export const NODE_LIMIT = 768;

export function deadline({ now = () => performance.now(), ms = DEFAULT_MS, start = now() } = {}) {
	return () => now() - start >= ms;
}

const discount = 0.9;
const stop = Object.freeze({ kind: "stop" });

function damage(row, points, nature) {
	if (row.armor === "tengjia" && nature === "fire") points++;
	if (row.armor === "baiyin") points = 1;
	const loss = Math.min(row.hp, points);
	const lethal = loss === row.hp;
	const value = loss * row.weight;
	if (row.weight <= 0) return { loss, value: value - (lethal ? 6 : 0) };
	const finish = lethal ? (row.preserve ? -3 : 4 * (1 - row.rescue)) : 0;
	return { loss, value: value + finish - (lethal && !row.rescue ? 0 : row.counter) };
}

function resolve(state, action) {
	const { kind, targets = [], cost, nature } = action;
	const rows = state.rows;
	const [id] = targets;
	const row = rows[id];
	if (targets.some(i => !(rows[i]?.hp > 0)) || state.spent === action.material) return [];
	const next = { ...state, spent: action.material };
	const branch = (p, gain, changes) => ({ p, gain: gain - cost, state: { ...next, ...changes } });
	if (kind === "jiu") return state.wine ? [] : [branch(1, 0, { wine: 1 })];
	if (kind === "sha") {
		if (!(state.quota > 0) || (!action.rangeOverride && action.distance > state.range) || !row) return [];
		const armor = action.pierce ? null : row.armor;
		if ((armor === "tengjia" && !nature) || (armor === "renwang" && action.black)) return [];
		const points = 1 + state.wine;
		const spread = armor === "baiyin" ? 1 : points + Number(armor === "tengjia" && nature === "fire");
		let gain = action.certain ? 8 : 0;
		const hit = rows.slice();
		// Primary damage resolves first, then the linked seats in phase
		// order. Never carry a confirmed death or old link to the next ply.
		const order = state.order ? [id, ...state.order.filter(i => i !== id)] : rows.keys();
		for (const i of order) {
			const r = rows[i];
			if (r.hp <= 0 || (i !== id && !(nature && row.linked && r.linked))) continue;
			const victim = i === id ? { ...r, armor } : { ...r };
			if (state.order && r.saviors?.length) {
				victim.rescue = r.saviors.reduce((p,[seat,chance]) =>
					hit[seat].hp > 0 ? p + (1 - p) * chance : p, 0);
			}
			const effect = damage(victim, i === id ? points : spread, nature);
			if (state.order && r.ally && effect.loss >= r.hp) return [];
			gain += effect.value;
			hit[i] = { ...r, hp: r.hp - effect.loss, linked: !nature && r.linked };
		}
		const p = armor === "bagua" ? row.dodge : row.bare;
		const used = { quota: state.quota - 1, wine: 0 };
		const missed = rows.slice();
		missed[id] = { ...row, dodge: row.again, bare: row.againBare };
		return [branch(1 - p, gain, { ...used, rows: hit }), branch(p, 0.25, { ...used, rows: missed })];
	}
	if (!row || !["guohe", "tiesuo", "lebu"].includes(kind)) return [];
	let gain = 0;
	const changed = rows.slice();
	if (kind === "guohe") {
		if (action.armor) {
			if (!row.armor) return [];
			const heal = state.burst && row.armor === "baiyin" && row.hp < row.max ? 1 : 0;
			changed[id] = { ...row, armor: null, hp: row.hp + heal };
			gain = 1.05 - heal * row.weight;
		} else {
			if (!row.hand) return [];
			const ratio = (row.hand - 1) / row.hand;
			changed[id] = { ...row, hand: row.hand - 1, bare: row.bare * ratio, dodge: row.dodge * ratio };
			gain = 0.75;
		}
	} else if (kind === "tiesuo") {
		for (const i of targets) {
			const r = rows[i];
			changed[i] = { ...r, linked: !r.linked };
			gain += Math.sign(r.weight) * (r.linked ? -0.2 : 0.2);
		}
	} else {
		if (row.delayed) return [];
		changed[id] = { ...row, delayed: true };
		gain = Math.min(3, 0.6 + row.hand * 0.45);
	}
	// Availability is not willingness. A cheap trick draws a counter less
	// often. Only the countered branch can spend the opposing response.
	const p = state.counter * (kind === "lebu" ? 1 : 0.55);
	return [branch(1 - p, gain, { rows: changed }), branch(p, 0.3, { counter: state.again })];
}

export function plan(view, legalActions, budget) {
	let nodes = 0;
	const fallback = reason => ({ first: null, fallback: reason, nodes });
	const expired = deadline(budget);
	if (expired()) return fallback("timeout");
	if (!legalActions.length || legalActions.some(a => !["jiu", "sha", "guohe", "tiesuo", "lebu"].includes(a.kind))) return fallback("unsupported");
	let best = { first: stop, score: 0, immediate: 0 };
	const beam = [];
	for (const action of legalActions) {
		if (expired()) return fallback("timeout");
		if (nodes >= NODE_LIMIT) return fallback("node-limit");
		nodes++;
		const outcomes = resolve(view, action).filter(o => o.p > 0);
		if (!outcomes.length) continue;
		const immediate = outcomes.reduce((sum, o) => sum + o.p * o.gain, 0);
		if (!Number.isFinite(immediate)) return fallback("invalid");
		const entry = { first: action, immediate, score: immediate };
		if (immediate > best.score) best = entry;
		beam.push({ entry, outcomes });
	}
	// Keep one representative per material/operation before filling remaining
	// slots. Otherwise four interchangeable targets can crowd out all setups.
	beam.sort((a, b) => b.entry.score - a.entry.score);
	const primary = new Map();
	for (const node of beam) {
		const key = node.entry.first.kind;
		if (!primary.has(key)) primary.set(key, node);
	}
	const prefixes = [...new Set([...primary.values(), ...beam])].slice(0, 4);
	for (const { entry, outcomes } of prefixes) {
		let score = entry.score;
		for (const { p, state } of outcomes) {
			let continuation = 0;
			for (const action of legalActions) {
				if (expired()) return fallback("timeout");
				if (nodes >= NODE_LIMIT) return fallback("node-limit");
				nodes++;
				const value = resolve(state, action).reduce((sum, o) => sum + o.p * o.gain, 0);
				if (!Number.isFinite(value)) return fallback("invalid");
				continuation = Math.max(continuation, value);
			}
			score += discount * p * continuation;
		}
		if (score > best.score) best = { ...entry, score };
	}
	// Extend only setup lines that can end in an attack. The ordinary
	// two-ply beam above remains available, including stopping on failure.
	if (view.burst && legalActions.some(a => a.kind === "sha")) {
		const attacks = legalActions.filter(a => a.kind === "sha");
		const setups = legalActions.filter(a => ["guohe","tiesuo","jiu"].includes(a.kind));
		const kinds = new Set(setups.map(a => a.kind));
		if (kinds.size >= 2) {
			const extensions = [...attacks, ...setups];
			let exhausted = false;
			function follow(state, path) {
				let value = 0;
				for (const action of extensions) {
					if (expired() || nodes >= NODE_LIMIT) { exhausted = true; return 0; }
					if (path.some(a => a.material === action.material || a.kind === action.kind)) continue;
					if (action.kind !== "sha" && path.at(-1).kind === "jiu") continue;
					nodes++;
					let sum = 0;
					for (const outcome of resolve(state, action)) {
						if (!outcome.p) continue;
						const next = action.kind === "sha" ? 0 : follow(outcome.state, [...path, action]);
						sum += outcome.p * (outcome.gain + discount * next);
					}
					value = Math.max(value, sum);
				}
				return value;
			}
			for (const { entry, outcomes } of beam) {
				if (!["guohe","tiesuo"].includes(entry.first.kind)) continue;
				let score = entry.immediate;
				for (const o of outcomes) score += discount * o.p * follow(o.state, [entry.first]);
				if (exhausted) return fallback(expired() ? "timeout" : "node-limit");
				if (!Number.isFinite(score)) return fallback("invalid");
				if (score > best.score) best = { ...entry, score, depth: kinds.size + 1 };
			}
		}
	}
	if (expired()) return fallback("timeout");
	return { ...best, nodes, fallback: null, reason: best.first === stop ? "stop" :
		best.score > best.immediate ? "follow-up" : "single" };
}
