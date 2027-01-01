// Test-server-only instrumentation of the actual synchronous opening RNG calls.
// UI/timer randomness must not advance a paired opening's random stream.
// Fail on an upstream source change rather than quietly running unseeded.
const exact = (source, old, replacement, label) => {
	if (source.split(old).length !== 2) throw Error("AI-02 opening hook mismatch: " + label);
	return source.replace(old, replacement);
};

export function scopeOpeningSource(path, source) {
	if (path === "/mode/guozhan/src/main.js") {
		source = exact(source,
			"? candidates.filter(canReuse).randomGet() || candidates.randomGet()",
			'? window.ai02OpeningScope("factions", () => candidates.filter(canReuse).randomGet() || candidates.randomGet())',
			"active factions");
		const firstSeat = 'window.ai02OpeningScope("first-seat", () => game.players.randomGet())';
		source = exact(source,
			"playerFirst = game.players.randomGet();",
			`playerFirst = ${firstSeat};`,
			"first seat before local draft");
		return exact(source,
			"playerFirst ??= game.players.randomGet();",
			`playerFirst ??= ${firstSeat};`,
			"first seat fallback");
	}
	if (path === "/mode/guozhan/src/patch/content.js") {
		// With forced auto the existing draft implementation has no await in its
		// executed branch, and therefore remains in this synchronous scope.
		return exact(source, "export const chooseCharacterContent = async",
			'export const chooseCharacterContent = async (event, _trigger, _player) => { if (!_status.auto) throw Error("AI-02 requires auto draft"); return window.ai02OpeningScope("draft", () => chooseCharacterContentImpl(event, _trigger, _player)); };\nconst chooseCharacterContentImpl = async',
			"auto draft");
	}
	return null;
}

// Serial and concurrent repro must receive the same planner budget even
// when the OS deschedules a renderer. Ordinary scenarios retain real time.
export function freezeReproPlanner(options) {
	const verify = options["verify-ai-repro"];
	const frozen = options["freeze-planner-clock"];
	const wall = options["wall-clock"];
	if ((wall || frozen) && !verify) throw Error("Planner clock options require --verify-ai-repro");
	if (wall && frozen) throw Error("Choose only one planner clock");
	return Boolean(verify && !wall);
}

// Only in paired and repro test pages. Freeze AI-10's elapsed-time input during one
// synchronous projection. Search keeps its original depth and beam limits.
// The observer and outer game watchdog continue to measure wall time.
export function scopePlannerClock(source, mode = "frozen") {
	const clock = "const now = () => performance.now();";
	if (source.includes(clock)) {
		if (mode === "frozen") return exact(source, clock, "const now = () => start;", "planner clock");
		if (mode === "projection-timeout") return exact(source, clock, "const now = () => start + ms;", "planner clock");
		if (mode === "rank-timeout") {
			const call = "const result = decide(event, cards, budget);";
			source = exact(source, clock, "let elapsed = 0; const now = () => start + elapsed;", "planner clock");
			return exact(source, call, call + " elapsed = ms;", "planner ranking");
		}
		throw Error("Unexpected planner clock");
	}
	// A0/B1 and pre-PERF-01 hosts have three independent checks. Require
	// their exact signatures so an unknown version cannot silently run live.
	if (mode !== "frozen") throw Error("Unsupported historical planner clock");
	const check = "performance.now() - start >= 20";
	if (source.split(check).length !== 4) throw Error("AI-10 deadline hook mismatch");
	source = source.replaceAll(check, "now() - start >= 20");
	source = exact(source, "function decide(event, cards, start)", "function decide(event, cards, start, now)", "planner args");
	source = exact(source, "const result = decide(event, cards, start);",
		"const now = () => start; const result = decide(event, cards, start, now);", "planner input");
	return exact(source, "actions, { start });", "actions, { start, now });", "search clock");
}
