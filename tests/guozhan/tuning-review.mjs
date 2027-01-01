import { join } from "node:path";
import { read } from "./tuning-plan.mjs";
import { evaluate, release } from "./tuning.mjs";

// Attach independent offline labels only to effective calls in complete pairs
// for the frozen challenger. No re-ranking and no further browser execution.
export async function review(batches, frozen, input) {
	if (!frozen.candidate || input.experiment !== frozen.manifest || input.candidate !== frozen.candidate.version ||
		!Array.isArray(input.labels)) throw Error("Unmatched review");
	const reports = {};
	let matched = 0;
	for (const { partition, path, id, summary } of batches) {
		if (id !== frozen.candidate.id) continue;
		const labels = [];
		for (const label of input.labels.filter(l => l.partition === partition)) {
			const { group, leg, seat, index } = label;
			const pair = summary.groups.find(g => g.group === group);
			if (!pair || pair.reason || ![0, 1].includes(leg)) throw Error("Invalid review pair");
			const row = await read(join(path, "leg-" + group + "-" + leg + ".json"));
			const decision = row.decisions.find(d => d.index === index && d.seat === seat);
			const expected = frozen.candidate.stage === "draft" ? "baseline" : row.assignments[seat - 1];
			if (!decision || decision.policy?.id !== expected ||
				!["chooseTarget", "chooseCard", "chooseButton"].includes(decision.kind)) throw Error("Missing reviewed call");
			labels.push({ ...label, side: row.sides[seat - 1], round: decision.round,
				kind: decision.kind, selected: decision.selected, accepted: decision.accepted });
			matched++;
		}
		reports[partition] = evaluate(summary, labels, frozen.candidate.weights);
	}
	if (matched !== input.labels.length) throw Error("Unmatched review partition");
	const blocked = ["train", "validation"].some(p => reports[p].rejected.length);
	const result = release({ ...frozen, eligible: frozen.eligible && !blocked }, reports.holdout);
	if (blocked) {
		result.conclusion = "Regression";
		result.reasons.push("development-safety-veto");
	}
	return { frozen, reports, ...result };
}
