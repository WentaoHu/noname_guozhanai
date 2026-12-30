// Compare two builds of the same AI-02C window. Only the unmodified leg
// measures production play. The reversed-positive control is not the candidate.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

const folders = process.argv.slice(2);
assert.equal(folders.length, 2, "Pass baseline and candidate benchmark directories");
const [base, candidate] = await Promise.all(folders.map(async dir =>
	JSON.parse(await readFile(join(dir, "benchmark.json"), "utf8"))));
assert.deepEqual(base.config, candidate.config);
assert.equal(base.config.strategy, "baseline");
assert.equal(base.browser, candidate.browser);
for (const batch of [base, candidate]) {
	assert.equal(batch.summary.validGames, base.config.games);
	assert.equal(batch.rows.length, base.config.games);
	assert.equal(batch.build.commit, batch.build.buildCommit);
}
const results = {};
const exceptions = [];
const times = [[], []];
function mark(name, old, current, row) {
	if (old == null && current == null) return;
	assert.equal(typeof old, "boolean");
	assert.equal(typeof current, "boolean");
	const sample = results[name] ??= { n: 0, before: 0, after: 0 };
	sample.n++;
	sample.before += Number(old);
	sample.after += Number(current);
	const errorRate = name === "missedKill" || name === "friendlyFire";
	if (errorRate ? old || current : !old || !current) exceptions.push({ key: row.team.key, seed: row.seed, seat: row.team.focus,
		name, old, current, rerun: row.rerun });
}
for (const [index, row] of candidate.rows.entries()) {
	const old = base.rows[index];
	for (const field of ["group", "leg", "seed", "team", "opening", "order", "expected"]) {
		assert.deepEqual(old[field], row[field], field + " mismatch at " + index);
	}
	if (row.leg !== 0) continue;
	assert.deepEqual(old.actual.legal, row.actual.legal);
	assert.equal(old.labels.length, row.labels.length);
	for (const [i, label] of row.labels.entries()) {
		const prior = old.labels[i];
		assert.equal(prior.kind, label.kind);
		assert.equal(prior.opportunity, label.opportunity);
		assert.deepEqual(prior.accepted, label.accepted);
		mark(label.kind, prior.hit, label.hit, row);
		if (label.opportunity && row.team.key === "lethal" && label.kind === "target") mark("missedKill", !prior.hit, !label.hit, row);
	}
	// Only the two voluntary Liu Bei windows with a legal Sha on ally Zhang Fei.
	// Giving the material via Rende is not a Sha played by Liu Bei.
	if (["give", "blocked"].includes(row.team.key)) {
		const ally = row.order.indexOf(1) + 1;
		assert.ok(row.actual.legal.includes(ally));
		const harm = r => r.actual.plays.some(p => p.name === "sha" && p.targets.includes(ally));
		mark("friendlyFire", harm(old), harm(row), row);
	}
	for (const [version, game] of [old, row].entries()) {
		assert.equal(game.omitted, 0);
		times[version].push(...game.decisions.filter(d => d.kind === "chooseTarget").map(d => d.elapsedMs));
	}
}
const targetMs = times.map(values => {
	values.sort((a, b) => a - b);
	const quantile = q => values[Math.ceil(values.length * q) - 1] ?? null;
	return { n: values.length, p50: quantile(0.5), p95: quantile(0.95), max: quantile(1) };
});
console.log(JSON.stringify({ mode: base.config.mode, results, exceptions, targetMs }, null, 2));
