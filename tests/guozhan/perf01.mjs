// Real-clock, matched inputs. Cold and warm observations are kept separate.
import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { launchBrowser } from "./harness/browser.mjs";
import { runPage } from "./harness/scenario-page.mjs";
import { createDiagnostics } from "./harness/diagnostics.mjs";
import { parseParallel, runInSlots } from "./harness/slots.mjs";
import { scenarios } from "./rules/ai10.test.mjs";

const { values } = parseArgs({ options: { parallel: { type: "string" } } });
const parallel = parseParallel(values.parallel);
const fixtures = scenarios.slice(0, 4).map(s => structuredClone(s));
const fifth = structuredClone(fixtures[0]);
fifth.players.push(fixtures[3].players[2]);
fixtures.push(fifth);
const output = "test-results/guozhan/perf01-" + Date.now();
await mkdir(output, { recursive: true });
console.log(output);
const browser = await launchBrowser();
const build = JSON.parse(await readFile("dist/guozhan-build.json"));
const count = 45;
function stats(values) {
	values.sort((a,b) => a-b);
	return [values.length, ...[0.5,0.95,1].map(q => +values[Math.ceil(q * values.length)-1]?.toFixed(2))];
}
function report(rows) {
	const plans = rows.flatMap(r => r.plans);
	console.log({
		turn: stats(rows.map(r => r.end - r.start)), queue: stats(rows.map(r => r.queue)),
		choose: stats(rows.flatMap(r => r.choose)), planner: stats(plans.map(p => p.ms)),
		search: stats(plans.map(p => p.searchMs ?? 0)), rank: stats(plans.map(p => p.rankMs ?? 0)),
		projection: stats(plans.map(p => p.ms - (p.searchMs ?? 0) - (p.rankMs ?? 0))),
		longTasks: stats(rows.flatMap(r => r.tasks)), timeout: plans.filter(p => p.fallback === "timeout").length,
		fallback: plans.filter(p => p.fallback).length,
	});
}
async function sample(index, budget) {
	const s = structuredClone(fixtures[index]);
	const actor = s.players[0];
	// No optional draw replacement or bonus damage on these turns.
	Object.assign(actor, { main: "gz_caocao", vice: "gz_xiahoudun", maxHp: 4 });
	const extra = actor.hand.length > 2 ? actor.hand.shift() : null;
	s.deck = Array(count + 1).fill(actor.hand).flat();
	const armor = s.players[1].equip?.[0];
	delete s.players[1].equip;
	delete actor.hand;
	s.perf = { budget, count, extra, armor };
	s.expectSeats = {};
	const page = await browser.newPage({ serviceWorkers: "block" });
	const file = output + "/" + (budget ?? "default") + "-" + index + ".json";
	try {
		await runPage(page, s, [], createDiagnostics(100), 600000, true);
		const rows = await page.evaluate(() => window.turns);
		await writeFile(file, JSON.stringify({ build, version: browser.version(), s, rows }));
		assert.equal(rows.length, count);
		for (const r of rows) {
			assert.deepEqual(r.opening, rows[0].opening);
			assert.ok(r.opening && r.plans.length);
			assert.deepEqual(r.opening[1][2], armor ? ["tengjia"] : []);
			assert.deepEqual(r.opening[0][3].map(c => c.filter(Boolean).join(":")).sort(), [...fixtures[index].players[0].hand].sort());
			assert.ok(r.plans.every(p => !p.error && p.budgetMs === (budget ?? 100) && p.nodes <= 768));
		}
		return rows;
	} catch (error) {
		const debug = await page.evaluate(() => ({ trace: window.trace?.slice(-50), rows: window.turns })).catch(() => null);
		await writeFile(file + ".failure", JSON.stringify({ error: error.stack, s, debug }));
		console.error(index, error.message.slice(0, 600));
		throw error;
	} finally { await page.close(); }
}
try {
	let baseline;
	for (const budget of [20, undefined]) {
		console.log("budget", budget ?? "default", "parallel", parallel);
		const groups = await runInSlots(fixtures.length, parallel, i => sample(i, budget));
		if (baseline) assert.deepEqual(groups.map(g => g.map(r => r.opening)), baseline.map(g => g.map(r => r.opening)));
		baseline = groups;
		report(groups.map(g => g[0]));
		report(groups.flatMap(g => g.slice(5)));
		for (const [i,g] of groups.entries()) {
			console.log(i, Object.fromEntries(Object.entries(Object.groupBy(g, r => JSON.stringify([r.actual, r.hp, r.kept]))).map(([k,v]) => [k,v.length])));
		}
	}
} finally { await browser.close(); }
