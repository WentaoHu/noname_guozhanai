import test from "node:test";
import assert from "node:assert/strict";
import { pairedPlan } from "./paired-plan.mjs";
import { compareScore, createRandomStreams, testPolicies } from "./harness/ai-experiment.mjs";
import { bootstrap, classify, protocol } from "./paired-stats.mjs";
import { calibrate, compact, pairedReport } from "./paired-report.mjs";

async function example(mode, options = {}) {
	const manifest = { ...await pairedPlan({ mode, games: 2, ...options }, 5), protocol };
	const { config, fixtures } = manifest;
	const rows = fixtures.map(job => {
		const seats = job.sides.map((side, i) => {
			const [main, deputy] = config.pool.slice(i * 2, i * 2 + 2);
			return { seat: i + 1, strategy: config.policies[side], candidates: [main, deputy, config.pool[18 + i]],
				main, deputy, hp: 3, maxHp: 3, hand: { count: 4, digest: "hand" + i } };
		});
		const draft = config.stage === "draft";
		return {
			...job, status: "ok", engineVersion: "test", pool: config.pool, packs: config.selected,
			opening: { firstSeat: 1, pile: { count: 160, digest: "pile" }, seats, activeFactions: ["wei", "shu"] },
			deck: { exact: true, actual: 160, mode: config.deck, adaptation: config.adaptation },
			actionSequence: { count: 8, digest: "same" }, remaining: { digest: "same" },
			ending: { winnerSeat: 1, seats: seats.map(({ seat }) => ({
				seat, identity: seat < 5 ? "wei" : "shu", outcome: seat < 5 ? "win" : "loss",
			})) },
			calls: seats.map(({ seat, strategy }) => ({ seat, policy: strategy, effectiveCalls: 1,
				kind: draft ? "chooseCharacter" : "chooseTarget", stage: draft ? "draft" : "in-game" })),
			decisions: seats.map(({ seat }) => ({ seat, kind: draft ? "chooseCharacter" : "chooseTarget",
				...(draft ? { scores: [{ total: 1, engine: 1 }] } : {}), elapsedMs: 2, candidates: [], selected: [] })),
			metrics: seats.map(({ seat }) => ({ seat, spent: 0, discarded: 1, turns: 1, kills: 0, damage: 1,
				alive: seat !== 4, rescues: 0, friendlyReview: 0, reveals: 0, unknownDamage: 0 })),
		};
	});
	const report = () => pairedReport(manifest, rows.map(r => compact(r, config.stage)));
	return { rows, report };
}

test("AI-02D-1 A/A requires explicit self-check, detects drift and never claims improvement", async () => {
	const { rows, report } = await example("mixed", { aa: true });
	assert.equal(report().validPairs, 1);
	assert.equal(report().conclusion, "Inconclusive");
	assert.equal(report().groups[0].divergence, null);
	rows[1].actionSequence.digest = "drift";
	assert.equal(report().reasons["aa-mismatch"], 1);
	for (const invalid of [{ compare: "baseline" }, { games: 3 }, { strategy: "unknown" }, { stage: "draft", compare: "low-card" },
		{ candidate: "HEAD" }, { offset: -1 }, { aa: true, compare: "low-positive" }]) {
		await assert.rejects(example("mixed", invalid));
	}
});

test("AI-02D-2 mixed scores each seat across legs, then one delta per seed including dead winners", async () => {
	const { rows, report } = await example("mixed");
	for (let i = 0; i < 8; i++) assert.notEqual(rows[0].sides[i], rows[1].sides[i]);
	assert.equal(rows[0].sides.filter(s => s === "B").length, 4);
	for (const r of rows) {
		for (const e of r.ending.seats) e.outcome = r.sides[e.seat - 1] === "A" ? "loss" : "win";
		r.ending.winnerSeat = r.sides.indexOf("B") + 1;
		r.decisions[r.sides.indexOf("B")].candidates = [{ components: { engineTotal: 2, policyTotal: 1 / 3 } }];
	}
	const result = report();
	assert.equal(result.validPairs, 1);
	assert.equal(result.totals.B.wins, 8);
	assert.equal(result.totals.B.survivors, 7);
	assert.equal(result.totals.A.damagePerCard, null);
	assert.equal(result.delta, 1);
	assert.deepEqual(result.intervals.points.interval, [1, 1]);
	assert.equal(result.conclusion, "Inconclusive");
});

test("AI-02D-3 rotates all focal seats, stable rerun, exact roster gate on both Jin groups", async () => {
	const args = { mode: "focal", games: 16, seed: 521 };
	const { fixtures, config } = await pairedPlan(args, 5);
	assert.equal(config.pool.length, 190);
	for (let i = 0; i < 8; i++) {
		const [a, b] = fixtures.slice(2 * i, 2 * i + 2);
		assert.equal(a.seed, b.seed);
		assert.deepEqual(a.sides, Array(8).fill("A"));
		assert.deepEqual(b.sides, a.sides.with(i, "B"));
		assert.deepEqual((await pairedPlan({ ...args, offset: i, games: 2 }, 5)).fixtures, [a, b]);
	}
	const jin = { ...args, packs: "public-jin", deck: "hanjin" };
	const full = (await pairedPlan(jin, 5)).config.pool;
	assert.equal(full.length, 238);
	for (const id of ["gz_hj_duyu", "gz_bc_wangji"]) {
		assert.ok(full.includes(id));
		assert.ok(!config.pool.includes(id));
	}
	for (const deck of ["normal", "hanjin_shibei", "hanjin"]) {
		await assert.rejects(pairedPlan({ ...jin, deck, "no-adaptation": deck === "hanjin" }, 5));
	}
});

test("AI-02D-4 one bad leg excludes the full pair and keeps the failure and rerun", async () => {
	for (const [reason, mutate] of [
		["timeout", r => r.status = "timeout"], ["unknown", r => r.ending.seats[3].outcome = "unknown"],
		["deck", r => r.deck.exact = false], ["opening-mismatch", r => r.opening.seats[3].hand.digest = "wrong"],
		["policy", r => r.calls[0].policy = { id: "fake" }], ["no-call", r => r.calls = []],
		["opening-mismatch", r => r.opening.firstSeat = 2],
	]) {
		const { rows, report } = await example("focal");
		mutate(rows[1]);
		const result = report();
		assert.equal(result.reasons[reason], 1);
		assert.equal(result.totals.A.n, 0);
		assert.match(result.groups[0].rerun, /--offset 0/);
		assert.equal(result.conclusion, "Inconclusive");
	}
	const { rows, report } = await example("mixed");
	rows.pop();
	assert.equal(report().reasons.missing, 1);
	assert.deepEqual(report().missing, [0, 1]);
});

test("AI-02D identical applied scores cannot explain different trajectories", async () => {
	const { rows, report } = await example("mixed");
	rows[1].actionSequence.digest = "different";
	rows[1].decisions[0].selected = [{ type: "option", value: "other" }];
	const result = report();
	assert.equal(result.validPairs, 0);
	assert.equal(result.verified, false);
	assert.equal(result.reasons["unexplained-drift"], 1);
	assert.equal(result.groups[0].drift[1].selected[0].value, "other");
	assert.equal(result.groups[0].divergence, undefined);
});

test("AI-02D-5 independent views and cloned randomness, shadow throw never falls back into main", () => {
	const view = { focus: { score: 4 } }, registry = testPolicies();
	const policy = { id: "random", decide: (kind, score, v, random) => {
		v.focus.score++;
		return score + random() + Math.random();
	} };
	const prior = Math.random;
	const streams = createRandomStreams(521);
	try {
		Math.random = streams.random;
		const same = compareScore(policy, policy, "chooseTarget", 4, view, 42);
		assert.equal(same.value, same.shadow.score);
		const fail = compareScore(policy, { decide() { Math.random(); throw Error("probe"); } }, "chooseTarget", 4, view, 42);
		assert.equal(same.value, fail.value);
		assert.equal(fail.shadow.error, "probe");
		assert.equal(view.focus.score, 4);
		assert.equal(Math.random(), createRandomStreams(521).random());
		const reverse = s => compareScore(registry.resolvePolicy("baseline"), registry.resolvePolicy("low-positive"), "chooseTarget", s, view, 41);
		assert.ok(reverse(4).value > reverse(2).value && reverse(4).shadow.score < reverse(2).shadow.score);
	} finally { Math.random = prior; }
});

test("AI-02D-6 fixed offers allow a different draft, play requires the same generals", async () => {
	for (const stage of ["draft", "play"]) {
		const { rows, report } = await example("focal", { stage });
		const seat = rows[1].opening.seats[0];
		if (stage === "draft") rows[1].decisions[0].scores[0].total = 2;
		seat.main = seat.candidates[2];
		assert.equal(report().validPairs, Number(stage === "draft"));
		seat.candidates.reverse();
		assert.equal(report().validPairs, 0);
	}
});

test("AI-02D-7 synthetic paired bootstrap, meaningful bounds, missing bias and hard gates", () => {
	for (const [values, expected] of [[[1], "Improved"], [[-1], "Regression"], [[0], "Equivalent"], [[-1, 1], "Inconclusive"]]) {
		const groups = Array.from({ length: 50 }, (_, i) => ({ A: { points: .5 }, B: { points: .5 + values[i % values.length] / 2 } }));
		const result = bootstrap(groups);
		assert.deepEqual(result, bootstrap(groups));
		assert.equal(classify({ n: groups.length, verified: true, interval: result.points.interval }), expected);
		assert.equal(result.damagePerCard.interval, null);
	}
	const good = { n: 250, verified: true, interval: [.03, .08] };
	for (const change of [{ aa: true }, { biased: true }, { verified: false }, { guards: false }, { interval: [-.004, .078] }]) {
		assert.equal(classify({ ...good, ...change }), "Inconclusive");
	}
	assert.equal(classify({ ...good, critical: true }), "Regression");
	assert.equal(classify({ ...good, p95: 101 }), "Regression");
});

test("AI-02D offline Brier separates held cards from actual responses", () => {
	const result = calibrate({ responses: [{ model: { pHeld: 1, pPlay: .5 }, held: true, played: false }, {}], identities: [] });
	assert.equal(result.held.brier, 0);
	assert.equal(result.played.brier, .25);
	assert.equal(result.played.total, 2);
	assert.equal(result.identity.brier, null);
});

test("AI-02 repro fixes the planner budget only for the reproducibility protocol", async () => {
	const { freezeReproPlanner } = await import("./harness/opening-hooks.mjs");
	const repro = { "verify-ai-repro": true };
	assert.equal(freezeReproPlanner({}), false);
	assert.equal(freezeReproPlanner(repro), true);
	assert.equal(freezeReproPlanner({ ...repro, "freeze-planner-clock": true }), true);
	assert.equal(freezeReproPlanner({ ...repro, "wall-clock": true }), false);
	assert.throws(() => freezeReproPlanner({ "wall-clock": true }));
	assert.throws(() => freezeReproPlanner({ "freeze-planner-clock": true }));
	assert.throws(() => freezeReproPlanner({ ...repro, "freeze-planner-clock": true, "wall-clock": true }));
});

test("AI-02D planner clock isolates decision deadlines without changing timing observations", async () => {
	const { scopePlannerClock } = await import("./harness/opening-hooks.mjs");
	const { readFile } = await import("node:fs/promises");
	const source = await readFile("apps/core/mode/guozhan/src/ai/planner/index.js", "utf8");
	const scoped = scopePlannerClock(source);
	assert.match(scoped, /actions, \{ start, now \}/);
	assert.match(scoped, /summary, performance.now\(\) - start/);
	assert.throws(() => scopePlannerClock(scoped));
	const { config, fixtures } = await pairedPlan({ mode: "mixed", games: 2, "wall-clock": true }, 5);
	assert.equal(config.plannerClock, "wall");
	assert.match(fixtures[0].rerun, /--wall-clock/);
});
