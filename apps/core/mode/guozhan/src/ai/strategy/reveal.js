// Slot numbers match showCharacter. -1 is the optional refusal, never an array index.
export function scoreReveal(slot, state) {
	if (slot === -1) return 0;
	const slots = slot === 2 ? [0, 1] : [slot];
	const { hidden, legal, values, first, completion, benefit, preference, age, pressure, camps } = state;
	if (!slots.every(i => hidden[i] && legal[i])) return -Infinity;
	const complete = hidden.every((dark, i) => !dark || slots.includes(i));
	const { support, wild } = camps[slot];
	// First disclosure identifies the camp. Additional slots still give away skills.
	const identity = state.unknown ? 0.85 + pressure - support : 0;
	const exposure = slots.reduce((sum, i) => sum + 0.5 + values[i].strength * (0.09 + pressure * 0.06), 0);
	const skills = slots.reduce((sum, i) => sum + values[i].gain, 0);
	return benefit + skills + preference + age + first + (complete ? completion : 0)
		- identity - exposure - wild - (slot === 2 ? 0.35 : 0);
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
