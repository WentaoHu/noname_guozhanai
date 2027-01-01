import assert from "node:assert/strict";
import test from "node:test";
import { freeze } from "./common-pilot.mjs";

test("frozen pilot separates all four estimands, rotates focal and repeats only A/A checks", async () => {
	const { batches } = await freeze({}, "test");
	assert.equal(Object.keys(batches).length, 8);
	const seeds = new Set();
	let n = 0;
	for (const [key, batch] of Object.entries(batches)) {
		const { config, fixtures } = batch;
		assert.equal(config.games, config.aa ? 40 : 48);
		assert.equal(config.parallel, 5);
		assert.equal(config.pool.length, config.deck === "normal" ? 190 : 238);
		assert.equal(config.common && config.plannerClock === "frozen" && !config.shadow, true);
		n += fixtures.length;
		const focus = Array(8).fill(0);
		for (let i = 0; i < fixtures.length; i += 2) {
			const [a, b] = fixtures.slice(i, i + 2);
			assert.equal(a.seed, b.seed);
			assert.equal(seeds.has(a.seed), key.endsWith("-B1"));
			seeds.add(a.seed);
			if (config.aa) assert.deepEqual(a.assignments, b.assignments);
			else if (config.mode === "focal") focus[b.assignments.indexOf("B1")]++;
			else assert.ok(a.assignments.every((id, j) => id !== b.assignments[j]));
		}
		if (config.mode === "focal") assert.deepEqual(focus, Array(8).fill(3));
	}
	assert.equal(n, 352);
	assert.equal(seeds.size, 136);
});

test("no fictitious precision from silent pairs and no resampling single seats", async () => {
	const { pilotBudget, ledger } = await import("./common-pilot-report.mjs");
	const estimate = rows => pilotBudget(rows, 480000, 42000000, 24);
	const zero = estimate(Array(24).fill(0));
	assert.equal(zero.target, null);
	assert.ok(Math.abs((1 - zero.zeroEventUpper95) ** 24 - .05) < 1e-9);
	assert.equal(estimate([1, -1]).target, null);
	const sample = estimate([.125, ...Array(23).fill(0)]);
	assert.equal(sample.target.games, 2 * sample.target.planned);
	assert.equal(sample.target.planned, Math.ceil(sample.target.valid / .95));
	assert.equal(sample.scenarios.find(s => s.sigma === .1).planned, 406);
	const groups = [{ group: 1, delta: 0, changed: [1, 2] }, { group: 2, reason: "aa-mismatch", assignedDelta: -.125 }];
	const csv = ledger({ batches: { normal: { groups } } });
	assert.match(csv, /1\|2/);
	assert.match(csv, /aa-mismatch.*-0.125/);
	assert.equal(csv.trim().split("\n").length, 3);
});

test("faction rates resample clusters including zero exposures", async () => {
	const { factionRates } = await import("./common-pilot-report.mjs");
	const row = { group: 1, outcome: "win", identity: "shu" };
	const x = factionRates({ A: [row, row], B: [row, { ...row, group: 2, outcome: "loss" }] }, [1, 2]).shu;
	assert.equal(x.A.groups, 1);
	assert.equal(x.A.interval, null);
	assert.equal(x.B.rate, .5);
	assert.deepEqual(x.B.interval, [0, 1]);
});
