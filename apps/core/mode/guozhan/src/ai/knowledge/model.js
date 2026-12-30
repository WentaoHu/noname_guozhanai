// Uniform sampling without replacement. A null probability is not a zero.
export function atLeastOne(n, k, h) {
	if (![n, k, h].every(Number.isSafeInteger) || k < 0 || h < 0 || k > n || h > n) return null;
	let none = 1;
	for (let i = 0; i < h && none; i++) none *= (n - k - i) / (n - i);
	return 1 - none;
}

export function posterior(p, misses) {
	if (p == null || p === 1) return p;
	const weight = 0.65 ** Math.min(4, misses);
	return p * weight / (1 - p + p * weight);
}

// Only public failures enter this ledger. Private observations stay with the
// engine's per-card knowers. A new hand invalidates even a same-size swap.
export function memory() {
	const records = new WeakMap();
	return {
		clear: target => records.delete(target),
		observe(target, name, { blocked, voluntary }) {
			if (blocked) return;
			const row = records.get(target) ?? {};
			row[name] = (row[name] ?? 0) + (voluntary ? 0.25 : 1);
			records.set(target, row);
		},
		read: (target, name) => records.get(target)?.[name] ?? 0,
	};
}

export function predict({ n, physical, usable, h, held, ready, substitute, misses, blocked, voluntary, quietTurns = 0 }) {
	const estimate = (known, k) => known ? 1 : !h ? 0 : posterior(atLeastOne(n, k, h), misses);
	const pHeld = estimate(held, physical);
	const material = estimate(ready, usable);
	const pLegal = blocked ? 0 : substitute === 1 ? 1 : material == null ? null : material + (1 - material) * substitute;
	const pPlay = pLegal == null ? null : pLegal * (voluntary ? 0.55 : 1);
	const extra = !h || !n || material == null ? 0 : (h * usable / n) * (ready ? 1 : material / (atLeastOne(n, usable, h) || 1));
	const expected = blocked ? 0 : ready + extra + (1 - (material ?? 0)) * substitute;
	return Object.freeze({ pHeld, pLegal, pPlay, expected, unknown: pLegal == null || pHeld == null,
		evidence: Object.freeze({ n, physical, usable, h, held, ready, substitute, misses, blocked, voluntary, quietTurns }) });
}
