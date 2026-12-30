import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { launchBrowser } from "./harness/browser.mjs";
import { createDiagnostics } from "./harness/diagnostics.mjs";
import { runPage } from "./harness/scenario-page.mjs";
import { experimentBuild } from "./ai-report.mjs";
import { fixtures, fixedReport, duelReport } from "./benchmark-report.mjs";

const string = { type: "string" };
const { values } = parseArgs({ options: {
	mode: string, games: string, seed: string, strategy: string, compare: string, only: string,
	aa: { type: "boolean" }, timeout: string,
} });
const strategy = values.strategy ?? "baseline";
const config = {
	mode: values.mode ?? "fixed", games: values.games == null ? undefined : Number(values.games),
	seed: Number(values.seed ?? 521), aa: Boolean(values.aa), strategy,
	compare: values.compare ?? (values.aa ? strategy : "low-card"),
	only: values.only == null ? undefined : Number(values.only),
	timeout: Number(values.timeout ?? 120000), deck: "normal", firstSeat: 1,
};
if (!Number.isSafeInteger(config.timeout) || config.timeout < 1) throw Error("Invalid timeout");
const jobs = fixtures(config);
const output = resolve("test-results", "guozhan", "benchmark-" + new Date().toISOString().replaceAll(":", "-"));
await mkdir(output, { recursive: true });
const start = performance.now();
const build = await experimentBuild();
const browser = await launchBrowser();
const rows = [];
async function run(input) {
	const { options, expected, id, order } = input.benchmark;
	const { seed, group, leg } = options;
	const retry = id ? "--mode fixed --only " + id : "--mode 1v1 --games 4";
	const rerun = "node tests/guozhan/benchmark.mjs " + retry + " --seed " + seed +
		" --strategy " + config.strategy + " --compare " + config.compare + (config.aa ? " --aa" : "") + " --timeout " + config.timeout;
	const row = { id, group, leg, order, seed, expected, rerun };
	const t = performance.now();
	const errors = [];
	let page;
	try {
		page = await browser.newPage({ serviceWorkers: "block" });
		const report = await runPage(page, input, errors, createDiagnostics(100), config.timeout);
		if (!report.experimentCheck) throw Error("Missing experiment");
		Object.assign(row, report.experimentCheck, { status: "ok" });
	} catch (error) {
		row.status = error.name === "TimeoutError" ? "timeout" : "exception";
		row.error = [error.message, ...errors].join("\n");
	} finally {
		await page?.close().catch(error => { row.status = "exception"; row.error = error.message; });
		row.ms = Math.round(performance.now() - t);
	}
	console.log(id ?? group, order, leg, row.status, row.result?.actual.actions ?? row.ending?.winnerSeat, row.error ?? "");
	return row;
}

let cursor = 0;
async function worker() {
	while (cursor < jobs.length) {
		const index = cursor++;
		rows[index] = await run(jobs[index]);
	}
}
try {
	await Promise.all(Array.from({ length: 3 }, worker));
	const fixed = config.mode === "fixed";
	const summary = fixed ? fixedReport(rows) : duelReport(rows, config);
	if (!fixed) {
		for (const { group, reason } of summary.groups) {
			if (reason) console.error("EXCLUDED", group, reason, rows[(group - 1) * 4].rerun);
		}
	}
	const report = { config, build, browser: browser.version(), elapsedMs: Math.round(performance.now() - start), summary, rows };
	const file = resolve(output, "benchmark.json");
	await writeFile(file, JSON.stringify(report, null, 2));
	console.log(file, JSON.stringify(summary));
	if (fixed ? summary.changes.invalid.length : summary.validGames !== config.games) process.exitCode = 1;
} finally {
	await browser.close();
}
