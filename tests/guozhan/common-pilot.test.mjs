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
