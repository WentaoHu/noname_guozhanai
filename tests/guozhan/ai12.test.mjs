import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createHash } from "node:crypto";
import { scoreTarget } from "../../apps/core/mode/guozhan/src/ai/strategy/focus.js";
import { pairedPolicies } from "./harness/paired-policies.mjs";
import { defaults, policyFor, registerCandidate } from "./harness/tuning-policy.mjs";
import { example } from "./paired-example.mjs";
import { replayBatch } from "./paired-replay.mjs";
import { checkDefaults, plan, batchFor, reserve } from "./tuning-plan.mjs";
import { evaluate, release, search, splitSeeds } from "./tuning.mjs";
import { review } from "./tuning-review.mjs";

const options = { stage: "play", groups: 10, seed: 521, parallel: 5, rounds: 1, axes: ["slashScale"] };
const experiment = () => plan(options, { commit: "test" }, "browser", { adapter: "test" });
const candidate = policyFor("play", { slashScale: 8.8 });
const development = { ...options, train: [1, 2, 3], validation: [4], holdout: [5] };

test("AI-12-1 both legs and all rotations stay together, persisted holdouts cannot be reused", async () => {
	const m = await experiment();
	assert.deepEqual(splitSeeds([...m.schedule, ...m.schedule.map(f => ({ ...f, group: f.group + 10 }))]), m.split);
	assert.deepEqual(Object.values(m.split).map(x => x.length), [6, 2, 2]);
	const seeds = new Set();
	for (const [partition, list] of Object.entries(m.split)) {
		const { fixtures } = batchFor(m, partition, list, candidate);
		assert.equal(fixtures.length, list.length * 2);
		for (const seed of list) {
			assert.ok(!seeds.has(seed));
			seeds.add(seed);
			const [a, b] = fixtures.filter(f => f.seed === seed);
			assert.ok(a.assignments.every((id, i) => b.assignments[i] !== id));
		}
	}
	assert.throws(() => batchFor(m, "train", m.split.holdout, candidate));
	const root = await mkdtemp(join(tmpdir(), "ai12-seeds-"));
	await reserve(root, m.split, "first");
	await assert.rejects(reserve(root, m.split, "second"), /fresh holdout/);
	await assert.rejects(reserve(root, { train: m.split.holdout }, "third"), /fresh holdout/);
});

function sample(delta = 0.25, interval = [0.1, 0.4], p95 = 4) {
	const stats = { changed: 18, projections: 20, decisionMs: { n: 25, p95 } };
	return { delta, intervals: { points: { interval } }, validPairs: 80, verified: true, biased: false,
		totals: { A: stats, B: stats }, groups: [], shadow: { calls: 25, errors: 0 } };
}
const labels = ["friendlyFire", "missedKill", "missedRescue"].flatMap((metric, index) =>
	["A", "B"].map((side, leg) => ({ metric, side, leg, index, group: 1, seat: 1, verdict: "pass", reason: "verified opportunity" })));

test("AI-12-2 high win rate cannot mask voluntary harm, forced or profitable hits are excluded", async () => {
	const errors = ["forced", "profitableDamage", "combo", "unverified", "error"].map((verdict, i) =>
		({ ...labels[1], group: i + 2, verdict, reason: verdict }));
	const bad = evaluate(sample(), [...labels, ...errors]);
	assert.deepEqual(bad.safety.rates.friendlyFire.B, { n: 2, errors: 1, rate: 0.5 });
	assert.equal(bad.conclusion, "Regression");
	assert.equal(bad.safety.rates.friendlyFire.pairedGroups, 1);
	assert.deepEqual(bad.safety.rates.friendlyFire.interval, [0, 0]);
	assert.deepEqual(bad.rejected, ["friendlyFire"]);
	const result = await search(options.axes, development, async () => bad);
	assert.equal(result.candidate, null);
	assert.equal(result.ranking[0].id, "baseline");
	assert.equal(evaluate(sample(.3, [.1, .4], 101)).conclusion, "Regression");
	assert.equal(evaluate(sample()).conclusion, "Inconclusive");
	assert.equal(evaluate(sample()).safety.rates.missedKill.A.rate, null);
});

test("AI-12-3 ties retain baseline, uncertain intervals are inconclusive, bounded steps halve", async () => {
	const result = await search(options.axes, { ...development, rounds: 2 }, async () => evaluate(sample(0, [-.2, .2])));
	assert.equal(result.ranking[0].id, "baseline");
	assert.equal(result.eligible, false);
	assert.deepEqual(result.history.map(r => r.step), [.1, .05]);
	assert.equal(release(result, evaluate(sample(), labels)).recommendation, "retain-baseline");
	assert.equal(evaluate(sample(.1, [-.2, .3]), labels).conclusion, "Inconclusive");
});

test("AI-12-4 replay raw AI-02D legs, rank deterministically, ignore sub-threshold clock noise", async () => {
	const dir = await mkdtemp(join(tmpdir(), "ai12-batch-"));
	const { manifest, rows } = await example("mixed");
	manifest.schema = "AI-02D/1";
	const json = JSON.stringify(manifest);
	const batch = createHash("sha256").update(json).digest("hex");
	await writeFile(join(dir, "manifest.json"), json);
	for (const r of rows) {
		r.decisions.forEach((d, i) => {
			d.index = i;
			d.policy = r.opening.seats[i].strategy;
			d.candidates = [{ components: { engineTotal: 1, policyTotal: 2 }, shadow: { score: 1, ms: 0 } }];
		});
		await writeFile(join(dir, "leg-1-" + r.leg + ".json"), JSON.stringify({ ...r, batch }));
	}
	const objective = async (part, seeds) => {
		assert.ok(!seeds.includes(5));
		return evaluate((await replayBatch(dir, manifest)).summary);
	};
	const result = await search(options.axes, development, objective);
	assert.deepEqual(await search(options.axes, development, objective), result);
	assert.equal(result.ranking.length, 3);
	const faster = await search(options.axes, development, async () => evaluate(sample(0, [0, 0], 1)));
	assert.deepEqual(faster.candidate, result.candidate);
	assert.deepEqual(faster.ranking.map(c => c.id), result.ranking.map(c => c.id));
	const summary = (await replayBatch(dir, manifest)).summary;
	summary.totals.B.uses = { slashScale: 2 };
	const frozen = { manifest: "test", candidate, eligible: true };
	const batches = ["train", "validation", "holdout"].map(partition => ({ partition, path: dir, id: candidate.id, summary }));
	const label = { ...labels[0], partition: "holdout", verdict: "error", leg: rows[0].sides[0] === "B" ? 0 : 1 };
	const input = { experiment: "test", candidate: candidate.version, labels: [label] };
	const reviewed = await review(batches, frozen, input);
	assert.equal(reviewed.conclusion, "Regression");
	assert.ok(!reviewed.reasons.includes("development-safety-veto"));
	assert.equal(reviewed.reports.holdout.safety.critical[0].side, "B");
	await assert.rejects(review(batches, frozen, { ...input, labels: [{ ...label, index: 99 }] }));
	await assert.rejects(replayBatch(dir, { ...manifest, browser: "other" }), /Unexpected batch/);
});

test("AI-12-5 draws, shared factions, unknown, exceptional and missing legs use paired denominators", async () => {
	const { rows, report } = await example("mixed");
	for (const r of rows) {
		r.ending.draw = true;
		r.ending.winnerSeat = null;
		for (const end of r.ending.seats) end.outcome = "draw";
	}
	const counted = report();
	assert.equal(counted.validPairs, 1);
	assert.equal(counted.totals.B.draws, 8);
	assert.equal(counted.totals.B.points, .5);
	assert.equal(counted.byFaction.B.wei.n, 4);
	rows[0].ending.seats[0].outcome = "unknown";
	assert.equal(report().reasons.unknown, 1);
	assert.equal(report().delta, null);
	rows[0].status = "exception";
	assert.equal(report().reasons.exception, 1);
	assert.equal(report().totals.A.n, 0);
	rows.shift();
	assert.equal(report().reasons.missing, 1);
});

test("AI-12-6 validation winner regresses on fresh holdout, veto release", async () => {
	const result = await search(options.axes, development, async (part, seeds) => {
		assert.deepEqual(seeds, development[part]);
		return evaluate(sample(), labels);
	});
	assert.equal(result.eligible, true);
	const covered = Array.from({ length: 50 }, (_, i) => labels.map(l => ({ ...l, group: i + 1 }))).flat();
	assert.equal(release(result, evaluate(sample(), labels)).recommendation, "retain-baseline");
	assert.equal(release(result, evaluate(sample(), covered)).recommendation, "manual-review");
	const decision = release(result, evaluate(sample(-.15, [-.25, -.06]), labels));
	assert.equal(decision.conclusion, "Regression");
	assert.equal(decision.recommendation, "retain-baseline");
});

test("AI-12-7 current defaults, projected scores, fixed draft and refusal of unregistered knobs", async () => {
	const m = await experiment();
	await checkDefaults("apps/core/mode/guozhan/src/ai");
	assert.equal(m.frozen.deadlineMs, 100);
	assert.equal(m.frozen.setupNodeLimit, 768);
	const { config } = batchFor(m, "train", m.split.train, candidate);
	assert.throws(() => batchFor(m, "train", m.split.train, { ...candidate, version: "other" }));
	const { manifest, rows, report } = await example("mixed");
	manifest.config.difficulty = 2;
	rows[0].difficulty = 2;
	rows[1].difficulty = 1;
	assert.equal(report().reasons.difficulty, 1);
	assert.equal(report().verified, false);
	assert.ok(evaluate(sample(), [], candidate.weights).rejected.includes("unused-slashScale"));
	assert.equal(config.policies.A.id, "baseline");
	assert.equal(config.plannerClock, "frozen");
	assert.equal(config.difficulty, 2);
	for (const key of ["difficulty", "personality", "beam", "temperature", "synergy"]) {
		assert.throws(() => policyFor("play", { [key]: 1 }), new RegExp(key));
		await assert.rejects(search([key], development, () => assert.fail()), new RegExp(key));
	}
	for (const n of [3.99, 12.01, Infinity, NaN]) assert.throws(() => policyFor("play", { slashScale: n }));
	const registry = pairedPolicies();
	const goal = { ours: 4, enemy: 3, rival: 1, personal: 2 };
	const action = { engine: 4, slash: true, reward: 0, support: 0 };
	const total = scoreTarget(goal, action).score;
	for (const policy of [policyFor("play", defaults.play), candidate]) {
		registerCandidate(registry, "play", policy, scoreTarget);
		const { decide } = registry.resolvePolicy(policy.id);
		assert.equal(decide("chooseTarget", total, { focus: { goal, action } }), 4 / (1 + 4 / policy.weights.slashScale));
		assert.equal(decide("chooseTarget", 42, {}), 42);
	}
	const lethal = { ...action, lethal: true };
	const original = scoreTarget(goal, lethal).score;
	const kill = policyFor("play", { elimination: 5.5 });
	registerCandidate(registry, "play", kill, scoreTarget);
	assert.equal(registry.resolvePolicy(kill.id).decide("chooseTarget", original,
		{ focus: { goal, action: lethal } }), original + 0.5);
	const draft = policyFor("draft", { synergy: 1.1 });
	registerCandidate(registry, "draft", draft);
	assert.equal(registry.resolvePolicy(draft.id).decide("chooseCharacter", 10, { synergy: 2 }), 10.2);
});
