// Only the authority schedules a pause. Old choices measure from settlement.
const extra = { short: 500, medium: 1000, long: 2000 };
const scale = { slow: 1.5, standard: 1, fast: 0.5 };
const duration = { normal: 800, key: 1200, repeat: 600, group: 1800 };

export function remainingDelay(setting = "standard", action, elapsed, sinceSettlement) {
	if (extra[setting]) return sinceSettlement == null ? 0 : Math.max(0, extra[setting] - sinceSettlement);
	if (!action || !scale[setting]) return 0;
	return Math.max(0, scale[setting] * duration[action] - elapsed);
}

export function nextStrike(previous, source, target, phase) {
	return target && previous?.source === source && previous.target === target && previous.phase === phase ? previous.count + 1 : 1;
}

// A single cancellable timer. Recheck control while waiting so taking back a
// seat does not leave a player behind a slow or legacy two-second pause.
export function pauseForAction(remaining, clock = globalThis) {
	let timer, finish;
	function refresh() {
		clock.clearTimeout(timer);
		const ms = remaining();
		if (ms > 0) timer = clock.setTimeout(refresh, Math.min(ms, 50));
		else finish();
	}
	const promise = new Promise(resolve => {
		finish = resolve;
		refresh();
	});
	return { promise, refresh };
}
