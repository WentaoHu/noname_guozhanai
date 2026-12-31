import { readFile } from "node:fs/promises";
import { inspectBatch } from "./shared-report.mjs";
import { loadPublicRoster } from "./public-roster.mjs";
import assert from "node:assert/strict";

import { parseParallel } from "./harness/slots.mjs";
import { parseArgs } from "node:util";

const { positionals: dirs, values } = parseArgs({ allowPositionals: true, options: { parallel: { type: "string" } } });
const parallel = parseParallel(values.parallel);
assert.equal(dirs.length, 3, "Expected normal, hanjin and hanjin without adaptation");
const roster = await loadPublicRoster();
const jin = new Set(roster.filter(r => [r.group, ...r.doubleGroup].includes("jin")).map(r => r.id));
const played = new Set(), builds = new Set(), ids = new Set(), planRows = [], ordinary = [];
function distribution(samples) {
	const sorted = [...samples].sort((a, b) => a - b);
	const at = q => sorted[Math.ceil(q * sorted.length) - 1];
	return { n: sorted.length, p50: at(0.5), p95: at(0.95), max: sorted.at(-1) };
}
let seats = 0, calls = 0;
for (const [i, dir] of dirs.entries()) {
	const batch = await inspectBatch(dir);
	const report = JSON.parse(await readFile(dir + "/ai-report.json", "utf8"));
	builds.add(report.build.fingerprint);
	assert.equal(batch.requested, 5);
	assert.equal(batch.settings.deck, i ? "hanjin" : "normal");
	assert.equal(batch.poolSize, i === 1 ? 238 : 190);
	assert.equal(batch.settings.parallel, parallel);
	for (const check of batch.checks) {
		assert(!ids.has(check.reportId));
		ids.add(check.reportId);
	}
	const local = new Set();
	for (const game of report.games) {
		assert(game.clean && game.deckAudit.exact && game.deckAudit.adaptation === (i === 1));
		assert.equal(game.omitted, 0);
		for (const seat of game.seats) {
			assert.equal(seat.strategy.id, "baseline");
			assert(seat.assignedEffectiveCalls > 0);
			seats++;
			calls += seat.assignedEffectiveCalls;
			for (const name of [seat.main, seat.deputy]) {
				played.add(name);
				local.add(name);
			}
		}
		for (const row of game.decisions) {
			if (row.plan) planRows.push(row.plan);
			else if (row.kind === "chooseCard" && row.parent === "phaseUse") ordinary.push(row.elapsedMs);
		}
	}
	console.log(dir, batch.poolSize, local.size, [...local].filter(id => jin.has(id)).length,
		Object.fromEntries(Object.entries(batch.targets).map(([k,v]) => [k, v.status])));
}
assert.equal(builds.size, 1);
assert.equal(ids.size, 15);
assert(planRows.length);
const counts = {};
for (const p of planRows) {
	const k = p.fallback || p.reason;
	counts[k] = (counts[k] || 0) + 1;
}
console.log({ builds, seats, calls, played: played.size, jin: [...played].filter(id => jin.has(id)).length,
	ordinary: distribution(ordinary), planner: distribution(planRows.map(p => p.ms)), counts,
	fallbackRate: planRows.filter(p => p.fallback).length / planRows.length });
assert(!counts.error);
