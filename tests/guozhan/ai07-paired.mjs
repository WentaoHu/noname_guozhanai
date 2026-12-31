// Run from each built worktree. The cases and offline labels are shared,
// the browser, scenario loader and production modules come from that checkout.
import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { runScenario, windows } from "./harness/team-cases.mjs";
import { evaluate, validateWindow } from "./team-report.mjs";
import { gameExperiment, experimentBuild } from "./ai-report.mjs";
import { runInSlots } from "./harness/slots.mjs";

const { values } = parseArgs({ options: {
	parallel: { type: "string", default: "5" }, seed: { type: "string", default: "521" },
	out: { type: "string" }, against: { type: "string" },
} });
const parallel = Number(values.parallel), seed = Number(values.seed);
assert.ok(Number.isSafeInteger(parallel) && parallel > 0 && seed === (seed >>> 0) && values.out);
const harness = file => import(pathToFileURL(resolve("tests/guozhan/harness", file + ".mjs")));
const { runPage } = await harness("scenario-page");
const { launchBrowser } = await harness("browser");
const { createDiagnostics } = await harness("diagnostics");

function cases(mode) {
	const list = Array.from({ length: 30 }, (_, i) => {
		const keys = windows[mode], key = keys[i % keys.length];
		const variant = Math.floor(i / keys.length);
		const scene = runScenario({ mode, key, group: i + 1, leg: 0, strategy: "baseline",
			rotation: variant % (mode === "2v2" ? 4 : 3),
			seed: gameExperiment({ seed }, i + 1).seed });
		const at = n => scene.players[scene.benchmark.order.indexOf(n)];
		if (mode === "1v2") {
			// Three attacker HP levels crossed with five allied lineups.
			at(0).hp = 2 + variant % 3;
			at(0).vice = ["gz_huangzhong", "gz_guanyu", "gz_weiyan", "gz_machao", "gz_zhaoyun"][Math.floor(variant / 3)];
		} else if (mode === "1v1v1") {
			// The leader changes sides while the hand advantage varies.
			at(0).hp = 2 + variant % 3;
			at(key === "balance" ? 1 : 2).hand = at(key === "balance" ? 1 : 2).hand.slice(0, 7 - Math.floor(variant / 3));
		} else {
			// Vary actor survival and the opposing front seat without changing the opportunity.
			at(0).hp = [3, 2, 3, 2, 1][variant];
			at(2).hp = [4, 4, 2, 2, 3][variant];
		}
		return scene;
	});
	const byRole = s => s.benchmark.order.map((_, i) => s.players[s.benchmark.order.indexOf(i)]);
	assert.equal(new Set(list.map(s => JSON.stringify(byRole(s)))).size, 30);
	return list;
}

const jobs = Object.keys(windows).flatMap(cases);
const build = await experimentBuild();
assert.ok(build.commit && build.commit === build.buildCommit, "Rebuild the current checkout");
const base = values.against && JSON.parse(await readFile(values.against, "utf8"));
if (base) {
	assert.equal(base.rows.length, jobs.length);
	assert.notEqual(base.build.fingerprint, build.fingerprint);
}
const browser = await launchBrowser();
const version = browser.version();
let rows;
try {
	if (base) assert.equal(base.version, version);
	rows = await runInSlots(jobs.length, parallel, async i => {
		const scene = jobs[i], { team, order, expected } = scene.benchmark;
		const page = await browser.newPage({ serviceWorkers: "block" });
		try {
			const { experimentCheck } = await runPage(page, scene, [], createDiagnostics(100), 45000);
			const row = { ...experimentCheck, team, order, expected, seed: scene.seed, players: scene.players };
			assert.equal(validateWindow(row), null);
			assert.equal(row.omitted, 0);
			row.labels = evaluate(row);
			if (["give", "blocked"].includes(team.key)) {
				const ally = order.indexOf(1) + 1;
				assert.ok(row.actual.legal.includes(ally));
				row.labels.push({ kind: "avoid-friendly-fire", opportunity: true,
					hit: !row.actual.plays.some(p => p.name === "sha" && p.targets.includes(ally)) });
			}
			if (base) {
				const old = base.rows[i];
				for (const field of ["seed", "team", "order", "expected", "players", "opening"]) {
					assert.deepEqual(row[field], old[field], "Different " + field + " in pair " + (i + 1));
				}
				assert.deepEqual(row.actual.legal, old.actual.legal);
			}
			console.log(i + 1, team.mode, team.key, row.labels.map(l => l.hit));
			return row;
		} catch (error) {
			throw Error("Window " + (i + 1) + " " + team.key + " seed " + scene.seed, { cause: error });
		} finally { await page.close(); }
	});
} finally { await browser.close(); }

const metrics = {}, changed = [], missed = [];
for (const [i, row] of rows.entries()) {
	for (const [j, label] of row.labels.entries()) {
		const prior = base?.rows[i].labels[j];
		const name = [row.team.mode, row.team.key, label.kind].join("/");
		if (base) {
			assert.equal(label.kind, prior.kind);
			// A first kill can create a new follow-up opportunity.
			if (label.kind !== "retarget") assert.equal(label.opportunity, prior.opportunity);
		}
		const total = metrics[name] ??= { before: 0, beforeN: 0, after: 0, afterN: 0 };
		total.beforeN += Number(!!prior?.opportunity);
		total.before += Number(!!prior?.hit);
		total.afterN += Number(label.opportunity);
		total.after += Number(!!label.hit);
		const item = { index: i + 1, name, seed: row.seed, old: prior?.hit, hit: label.hit };
		if (prior && prior.hit !== label.hit) changed.push(item);
		if (label.hit === false) missed.push(item);
	}
}
const summary = { metrics, changed, missed };
await mkdir(resolve(values.out, ".."), { recursive: true });
await writeFile(values.out, JSON.stringify({ build, version, seed, parallel, comparedWith: base?.build, summary, rows }));
console.log(JSON.stringify(summary));
if (changed.some(item => item.old === true && item.hit === false)) process.exitCode = 1;
