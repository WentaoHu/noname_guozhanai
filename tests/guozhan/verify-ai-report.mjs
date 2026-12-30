// Acceptance of the plumbing, NOT statistical evaluation of policy quality.
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { loadPublicRoster } from "./public-roster.mjs";

const root = process.argv[2] ?? "test-results/guozhan";
const files = (await readdir(root, { recursive: true, withFileTypes: true }))
	.filter(file => file.isFile() && file.name === "ai-report.json")
	.map(file => join(file.parentPath, file.name));
assert.equal(files.length, 1, "Use a fresh output root with exactly one experiment");
const path = files[0];
const report = JSON.parse(await readFile(path, "utf8"));
assert.equal(report.schemaVersion, 1);
assert.equal(report.replay, "same-build-rerun-only");
assert.equal(report.games.length, 4);
assert.equal(report.pairs.length, 2);
// Keep mismatches diagnosable even when the artifact is unavailable.
console.log(JSON.stringify(report.metrics));
for (const pair of report.pairs) {
	if (["opening-mismatch", "unknown-opening"].includes(pair.firstDivergence.status)) {
		const sides = pair.games.map(index => report.games.find(game => game.index === index)?.opening);
		console.error("AI-02 opening mismatch", JSON.stringify({ pair: pair.pair, sides }));
	}
}
assert.equal(report.metrics.openings.matched, 2, "Paired openings must be identical");
assert.ok(report.settings.browser.version);
assert.ok(report.build.fingerprint);
assert.ok(report.games.every(game => game.clean && game.opening?.seats.length === 8));
for (const pair of report.pairs) {
	assert.equal(pair.comparable, true);
	const [a, b] = pair.games.map(index => report.games.find(game => game.index === index));
	assert.equal(a.options.seed, b.options.seed);
	for (const seat of a.seats) {
		const other = b.seats.find(item => item.seat === seat.seat);
		assert.notEqual(seat.strategy.id, other.strategy.id);
	}
	for (const game of [a, b]) {
		for (const id of [game.options.strategy, game.options.compare]) {
			assert.ok(game.seats.some(seat => seat.strategy.id === id &&
				seat.calls.some(call => call.kind === "chooseTarget" && call.stage === "in-game" &&
					call.policy.id === id && call.policy.version === seat.strategy.version && call.effectiveCalls > 0)),
			"Both registered test adapters must really score targets in each leg");
		}
	}
}
const batchDir = join(path, "..");
const summary = JSON.parse(await readFile(join(batchDir, "summary.json"), "utf8"));
assert.equal(summary.requested, 4);
assert.equal(summary.finished, 4);
const roster = await loadPublicRoster();
assert.equal(summary.coverage.eligible, roster.length);
assert.deepEqual(summary.coverage.rows.map(row => row.id).sort(), roster.map(row => row.id).sort());
const legacy = JSON.parse(await readFile(join(batchDir, "game-1.json"), "utf8"));
assert.equal(Object.hasOwn(legacy, "experiment"), false);
assert.equal(Object.hasOwn(legacy, "experimentErrors"), false);
console.log("PASS AI-02 actual paired opening, registered calls and legacy output:", path);
console.log(JSON.stringify(report.metrics));
