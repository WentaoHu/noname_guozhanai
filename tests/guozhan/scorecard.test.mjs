import { test } from "node:test";
import assert from "node:assert/strict";
import { metric, pairScope, makeCard } from "./scorecard.mjs";
import { protocol } from "./paired-stats.mjs";
import { questionVersion } from "./scorecard-freeze.mjs";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const row = (id, a, b, n = 1) => ({ id, cluster: id, A: { value: a, n }, B: { value: b, n } });
test("fixed improvements and regressions coexist without an interval", () => {
	const m = metric("fixed", [row(1, 0, 1), row(2, 1, 0), row(3, 0, 0, 0)], { fixed: true });
	assert.deepEqual(m.changes.gained, [1]);
	assert.deepEqual(m.changes.lost, [2]);
	assert.equal(m.interval, null);
	assert.equal(m.independent, 2);
	assert.equal(m.conclusion, "Regression");
});
test("lower is better, no safety shortcut, group bootstrap and critical veto", () => {
	const rows = Array.from({ length: 55 }, (_, i) => row(i, 1, 0));
	const calc = options => metric("friendlyFire", rows, { lower: true, ...options });
	assert.equal(calc().conclusion, "Improved");
	assert.equal(calc({ aa: true }).conclusion, "Inconclusive");
	assert.equal(calc({ guards: false }).conclusion, "Inconclusive");
	assert.equal(calc({ critical: true }).conclusion, "Regression");
	assert.equal(metric("safe", [row(0, 0, 0, 0)]).delta, null);
	const mixed = metric(
		"x",
		rows.map((r, i) => row(i, i % 2, 1 - (i % 2)))
	);
	assert.ok(mixed.interval[0] < 0 && mixed.interval[1] > 0);
	assert.equal(mixed.conclusion, "Inconclusive");
	assert.equal(metric("x", [...rows, ...rows]).independent, 55);
});
test("frozen assignments reject missing, duplicate and mismatched legs", () => {
	const scope = [0, 1].map(leg => ({ options: { leg, seed: 3 }, expected: [{ version: "1" }] }));
	const rows = scope.map(({ options, expected }) => ({ ...options, expected }));
	assert.deepEqual(pairScope(scope, [...rows].reverse()).ordered, rows);
	assert.equal(pairScope(scope, rows.slice(1)).ordered[0], null);
	assert.equal(pairScope(scope, [...rows, rows[1]]).ordered[1], null);
	assert.equal(pairScope(scope, [{ ...rows[0], expected: [] }]).ordered[0], null);
});
test("read only, order independent, deduplicate imports and exclude other builds", async () => {
	const root = await mkdtemp(join(tmpdir(), "card-"));
	const m = {
		schema: "AI-12C/1",
		strategy: "baseline",
		compare: "baseline",
		questionVersion: await questionVersion(),
		protocol,
		build: { commit: "a" },
		browser: "b",
		parallel: 5,
		plans: [{ config: { mode: "1v1" }, scope: [] }],
		attachments: {},
	};
	const files = ["a", "b", "c"].map(x => join(root, x));
	for (const [i, f] of files.entries())
		await writeFile(
			f,
			JSON.stringify({
				config: { mode: "1v1" },
				rows: [],
				build: { commit: i === 1 ? "b" : "a" },
				browser: "b",
				parallel: 5,
			})
		);
	const run = files => makeCard(m, files, "baseline", "baseline");
	const r = await run(files);
	assert.deepEqual(r, await run([...files.reverse(), files[0]]));
	assert.equal(Object.keys(r.sources).length, 1);
	assert.equal(r.excluded.length, 1);
	await assert.rejects(makeCard(m, files, "low-card", "baseline"), /version/);
});
