import { test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { mkdir, mkdtemp, writeFile, unlink } from "node:fs/promises";
import { budget, partitionOf } from "./budget.mjs";
import { scenario, screen, safetyBudget, searchCost, direct, precision, recommendation, size } from "./budget-model.mjs";
import { digest, plan, batchFor, save } from "./tuning-plan.mjs";
import { policyFor } from "./harness/tuning-policy.mjs";
import { protocol } from "./paired-stats.mjs";

const policies = { A: { id: "baseline", version: "1" }, B: policyFor("play", { slashScale: 8.8 }) };
function leg(side, flip, choose) {
	const other = side === "A" ? "B" : "A";
	const item = (seat, pass) => {
		const a = seat === 2 ? 2 : 1,
			b = seat === 2 ? 2.2 : flip ? 3 : 1.2;
		return {
			seat,
			id: seat + 3,
			type: "target",
			pass,
			effectivePolicy: policies[side],
			components: { engineTotal: a, policyTotal: side === "A" ? a : b, focus: { score: a, action: { slash: true, engine: 2 } } },
			shadow: { ...policies[other], score: side === "A" ? b : a },
		};
	};
	const d = {
		kind: "chooseTarget",
		index: 1,
		seat: 1,
		policy: policies[side],
		accepted: true,
		candidates: [item(2, "rank"), item(3, "rank"), item(choose, "check")],
		selected: [{ seat: choose, id: choose + 3, type: "target" }],
	};
	return { decisions: [d], decisionCount: 1, sides: [side] };
}
test("screen scores, Shadow only, confirmed first decision, changed candidates and fork", () => {
	const run = (a, b) => screen([a, b], policies, "slashScale");
	const same = run(leg("A", false, 2), leg("B", false, 2));
	assert.equal(same.opportunities, 1);
	assert.equal(same.actions, 0);
	const shadow = run(leg("A", true, 2), leg("B", true, 2));
	assert.equal(shadow.preferred, 1);
	assert.equal(shadow.actions, 0);
	const changed = run(leg("A", true, 2), leg("B", true, 3));
	assert.equal(changed.actions, 1);
	assert.deepEqual(changed.first.legal, [2, 3]);
	const broken = leg("B", true, 3);
	broken.decisions[0].candidates[0].seat = 4;
	assert.equal(run(leg("A", true, 2), broken).actions, 0);
	broken.decisions[0].parent = "_save";
	assert.equal(run(leg("A", true, 2), broken).unknown.reason, "forked-context");
	assert.equal(run({}, broken).unknown.reason, "missing-trace");
	assert.match(recommendation({ calls: 0 }), /调用/);
	assert.match(recommendation({ calls: 1, changed: 0 }), /未改分/);
	assert.match(recommendation({ critical: true }), /退化/);
	assert.match(recommendation({ calls: 1, changed: 1, opportunities: 1, actions: 1, overBudget: true }), /时间上限/);
});
test("fixed precision assumptions and actual independent schedule", () => {
	assert.equal(direct(500).pairs, 250);
	assert.equal(searchCost(50).holdout, 10);
	assert.equal(searchCost(250).holdout, 50);
	assert.equal(searchCost(10, 1, 1, 2, 2, 1).games, 36);
	assert.deepEqual(searchCost(50).range, [120, 180]);
	assert.throws(() => searchCost(8));
	assert.equal(precision(Array(30).fill(0)).needed, null);
	assert.equal(precision([1, 0]).needed, null);
	const values = Array.from({ length: 25 }, (_, i) => i % 2);
	assert.deepEqual(precision(values), precision(values));
	assert.equal(precision(values, { ...scenario, expected: 0.02 }).needed, null);
	const base = size(0.1, 0.01, 0.05);
	for (const x of [size(0.2, 0.01, 0.05), size(0.1, 0.005, 0.05), size(0.1, 0.01, 0.1)]) assert.ok(x.planned >= base.planned);
});
test("safety requires both sides, excludes forced and never credits development toward release", () => {
	const label = (side, group, verdict = "pass") => ({
		metric: "missedKill",
		side,
		group,
		verdict,
		reason: "fixture",
		leg: 0,
		index: 1,
		seat: side === "A" ? 1 : 2,
	});
	const r = safetyBudget([label("A", 1), label("B", 1), label("A", 2), label("B", 2, "forced")], 4, 10);
	assert.equal(r.metrics[0].coverage, 0.25);
	assert.equal(r.metrics[0].remainingReviews, 100);
	assert.equal(r.metrics[1].neededHoldout, null);
	assert.equal(r.metrics[0].structuralGap, 40);
	assert.equal(safetyBudget([label("B", 1, "error")], 1, 10).critical.length, 1);
});
test("missing legs remain incomplete, no dependency on release or holdout files", async () => {
	const dir = await mkdtemp(join(tmpdir(), "budget-"));
	const exp = await plan(
		{
			groups: 5,
			stage: "play",
			axes: ["slashScale"],
			rounds: 1,
			parallel: 5,
			deck: "normal",
			packs: "public",
			seed: 521,
			"no-adaptation": false,
		},
		{ commit: "test" },
		"browser",
		{ adapter: "test" }
	);
	const file = join(dir, "experiment.json"),
		scope = join(dir, "scope.json");
	await save(file, exp);
	await save(scope, { schema: "AI-12C/1", protocol, attachments: { experiment: { file, hash: digest(exp) } } });
	const name = "train-" + policies.B.id;
	await mkdir(join(dir, name));
	await save(join(dir, name, "manifest.json"), batchFor(exp, "train", exp.split.train, policies.B));
	const run = () => budget(scope, [name]);
	const a = await run();
	assert.equal(a.releaseReady, false);
	assert.equal(a.measured.independent, 0);
	assert.equal(a.candidates[0].missing, 3);
	const hidden = join(dir, "holdout-" + policies.B.id);
	await mkdir(hidden);
	const path = join(hidden, "benchmark.json");
	await writeFile(path, "corrupted");
	await writeFile(join(dir, "release.json"), "unreadable");
	assert.deepEqual(a, await run());
	await unlink(path);
	assert.deepEqual(a, await run());
	for (const x of ["holdout-tune-7.2-5", "../train-tune-7.2-5", "release.json"]) assert.throws(() => partitionOf(x));
	await assert.rejects(budget(scope, ["holdout-tune-7.2-5"]));
});
