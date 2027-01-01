import { scenarios as focus } from "./ai07.test.mjs";
import { installAIExperiment } from "../harness/ai-experiment.mjs";
import { pairedPolicies } from "../harness/paired-policies.mjs";
import { policyFor, registerCandidate } from "../harness/tuning-policy.mjs";

// Same legal position as AI-07-4. Both enemies are in range, empty-handed,
// unarmored and revealed. No other seats, rescue cards or follow-up attacks.
export const scenarios = [8, 8.8].map(scale => ({
	...focus[3], name: "AI-12-7 孙坚优先击杀空手张辽 scale=" + scale,
	action: { type: "tuningProbe", player: 1, card: scale },
}));

export async function probe(scale) {
	const engine = await import("noname");
	const { scoreTarget } = await import("/mode/guozhan/src/ai/strategy/focus.js");
	const registry = pairedPolicies();
	const candidate = policyFor("play", { slashScale: scale });
	const baseline = scale === 8;
	if (!baseline) registerCandidate(registry, "play", candidate, scoreTarget);
	const strategy = baseline ? "baseline" : candidate.id;
	const experiment = installAIExperiment(engine, { seed: 521, strategy, stage: "play", paired: true,
		assignments: [strategy, "baseline", "baseline"], trace: true, shadow: false }, registry);
	const [actor, guo, liao] = engine.game.players;
	experiment.captureOpening(actor);
	const card = actor.getCards("h")[0];
	if (![guo, liao].every(p => actor.canUse(card, p) && !p.countCards("he"))) throw Error("Invalid targets");
	await actor.phaseUse();
	const hit = actor.getHistory("useCard").find(e => e.card.name === "sha");
	if (hit?.targets[0] !== liao || !liao.isDead() || guo.hp !== guo.maxHp) throw Error("Missed safe kill");
	const report = experiment.snapshot();
	const projections = report.decisions.filter(d => d.seat === 1 && d.kind === "chooseTarget")
		.flatMap(d => d.candidates).filter(c => c.components?.focus?.action?.slash && c.effectivePolicy?.id === strategy);
	if (!projections.length || projections.some(c => c.fallback) ||
		projections.some(c => c.components.engineTotal !== c.components.policyTotal) === baseline) throw Error("Inactive tuning adapter");
}
