import { windows, runScenario } from "../harness/team-cases.mjs";

export const scenarios = Object.entries(windows).flatMap(([mode, keys]) =>
	keys.map(key => runScenario({ mode, key, seed: 521, strategy: "baseline", leg: 0 })));

// Independent controls in the canonical rotation. Failure of the engine AI
// is baseline data, whereas a reversed control must fail the evaluator.
for (const [mode, key, positive, negative] of [
	["1v2", "lethal", "late-seat", "early-seat"],
	["1v2", "control", "early-seat", "late-seat"],
	["1v1v1", "balance", "early-seat", "late-seat"],
	["1v1v1", "reversal", "late-seat", "early-seat"],
	["2v2", "give", "early-seat", "hold"],
	["2v2", "blocked", "hold", "early-seat"],
	["2v2", "save", "early-seat", "hold"],
	["2v2", "ally-delay", "early-seat", "hold"],
	["2v2", "enemy-delay", "hold", "early-seat"],
]) {
	for (const compare of [positive, negative]) {
		const scenario = runScenario({ mode, key, seed: 521, strategy: "baseline", compare, leg: 1 });
		scenario.controlHit = compare === positive;
		scenarios.push(scenario);
	}
}
