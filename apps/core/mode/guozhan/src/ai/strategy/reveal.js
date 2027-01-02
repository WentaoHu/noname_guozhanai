// Project one public declaration. A private lookup can inform the player's
// own support estimate, but it cannot add a seat to the public standings.
export function disclosureRisk(group, counts) {
	const ours = counts.get(group) ?? 0;
	if (!ours || group === "ye" || group === "unknown") return 0;
	const rivals = [...counts].filter(([side]) => side !== group).map(([, size]) => size);
	const largest = Math.max(0, ...rivals);
	if (!largest || (largest < 2 && ours < 2)) return 0;
	// Joining two comparable leaders can end their incentive to fight each other.
	if (ours + 1 === largest && rivals.filter(size => size === largest).length >= 2) return 2.6;
	return ours + 1 > largest ? 3 : 0;
}

// Slot numbers match showCharacter. -1 is the optional refusal, never an array index.
export function scoreReveal(slot, state) {
	if (slot === -1) return 0;
	const slots = slot === 2 ? [0, 1] : [slot];
	const { hidden, legal, values, first, completion, benefit, preference, age, pressure, camps } = state;
	if (!slots.every(i => hidden[i] && legal[i])) return -Infinity;
	const complete = hidden.every((dark, i) => !dark || slots.includes(i));
	const { support, wild, risk = 0 } = camps[slot];
	// First disclosure identifies the camp. Additional slots still give away skills.
	// For Edict, only a concrete change of standings justifies paying to
	// conceal the faction. Slot exposure and going wild are separate costs.
	const ordinary = 0.85 + pressure - support;
	const identity = state.unknown ? risk || (state.edict ? Math.min(0, ordinary) : ordinary) : 0;
	const exposure = slots.reduce((sum, i) => sum + 0.5 + values[i].strength * (0.09 + pressure * 0.06), 0);
	// Showing both also discloses the more conspicuous general. Price each
	// point of extra threat like a camp disclosure, capped at one pair bonus.
	let attention = 0;
	if (state.unknown && legal[0] && legal[1]) {
		const difference = (values[0].threat ?? 0) - (values[1].threat ?? 0);
		const conspicuous = difference > 0 ? 0 : 1;
		if (slots.includes(conspicuous)) attention = Math.min(3.5, Math.abs(difference) * 0.9);
	}
	const skills = slots.reduce((sum, i) => sum + values[i].gain, 0);
	return benefit + skills + preference + age + first + (complete ? completion : 0)
		- identity - exposure - attention - wild - (slot === 2 ? 0.35 : 0);
}

export function chooseReveal(options, state, random = Math.random) {
	const scores = options.map(slot => ({ slot, score: scoreReveal(slot, state) }));
	const best = Math.max(...scores.map(option => option.score));
	if (!Number.isFinite(best)) return { slot: -1, score: 0 };
	const close = scores.filter(option => best - option.score <= 0.25);
	return close.length === 1 ? close[0] : close[Math.floor(random() * close.length)];
}

export function revealControls(controls, names) {
	const labels = [
		["bumingzhi", "cancel2"],
		["明置" + names[0], "明置主将"],
		["明置" + names[1], "明置副将"],
		["tongshimingzhi", "明置双将", "全部明置"],
	];
	const options = new Map();
	for (const control of controls) {
		const index = labels.findIndex(group => group.includes(control));
		if (index >= 0) options.set(index - 1, control);
	}
	return options;
}
