import { parseParallel, runInSlots } from "./harness/slots.mjs";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { launchBrowser } from "./harness/browser.mjs";
import { createDiagnostics } from "./harness/diagnostics.mjs";
import { runPage } from "./harness/scenario-page.mjs";
import { experimentBuild } from "./ai-report.mjs";
import { fixtures, fixedReport, duelReport } from "./benchmark-report.mjs";

import { teamReport, evaluate } from "./team-report.mjs";
import { templates } from "./harness/team-cases.mjs";

const string = { type: "string" };
const { values } = parseArgs({ options: {
	parallel: string, mode: string, games: string, seed: string, strategy: string, compare: string, only: string, offset: string,
	aa: { type: "boolean" }, timeout: string,
	baseline: string, candidate: string, stage: string, deck: string, packs: string, "no-adaptation": { type: "boolean" }, "no-shadow": { type: "boolean" }, "b2-host": { type: "boolean" }, "wall-clock": { type: "boolean" },
} });
const parallel = parseParallel(values.parallel);
if (["focal", "mixed"].includes(values.mode)) {
	const { runPaired } = await import("./paired-run.mjs");
	await runPaired(values, parallel);
} else await runSmall();

async function runSmall() {
	if (["baseline", "candidate", "stage", "deck", "packs", "no-adaptation", "no-shadow", "wall-clock", "b2-host"].some(key => key in values)) throw Error("Eight-player options require focal or mixed");
	const strategy = values.strategy ?? "baseline";
	const multi = Object.hasOwn(templates, values.mode);
	const config = {
		mode: values.mode ?? "fixed", games: values.games == null ? undefined : Number(values.games),
		seed: Number(values.seed ?? 521), aa: Boolean(values.aa), strategy,
		compare: values.compare ?? (values.aa ? strategy : multi ? "low-positive" : "low-card"),
		only: values.only == null ? undefined : Number(values.only),
		timeout: Number(values.timeout ?? 120000), deck: "normal", firstSeat: multi ? undefined : 1,
		offset: values.offset == null ? undefined : Number(values.offset),
	};
	if (!Number.isSafeInteger(config.timeout) || config.timeout < 1) throw Error("Invalid timeout");
	const jobs = fixtures(config);
	const output = resolve("test-results", "guozhan", "benchmark-" + new Date().toISOString().replaceAll(":", "-"));
	await mkdir(output, { recursive: true });
	const start = performance.now();
	const build = await experimentBuild();
	const browser = await launchBrowser();
	async function run(input) {
		const { options, expected, id, order, team } = input.benchmark;
		const { seed, group, leg } = options;
		const retry = team ? "--mode " + team.mode + " --games 2 --offset " + ((config.offset ?? 0) + group - 1) : id ? "--mode fixed --only " + id : "--mode 1v1 --games 4";
		const rerun = "node tests/guozhan/benchmark.mjs " + retry + " --seed " + (team ? config.seed : seed) +
			" --strategy " + config.strategy + " --compare " + config.compare + (config.aa ? " --aa" : "") + " --timeout " + config.timeout + " --parallel " + parallel;
		const row = { id, group, leg, order, seed, expected, rerun, team };
		const t = performance.now();
		const errors = [];
		let page;
		try {
			page = await browser.newPage({ serviceWorkers: "block" });
			const report = await runPage(page, input, errors, createDiagnostics(100), config.timeout);
			if (!report.experimentCheck) throw Error("Missing experiment");
			Object.assign(row, report.experimentCheck, { status: "ok" });
			if (team) row.labels = evaluate(row);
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

	try {
		const rows = await runInSlots(jobs.length, parallel, index => run(jobs[index]));
		const fixed = config.mode === "fixed";
		const summary = fixed ? fixedReport(rows) : multi ? teamReport(rows, config) : duelReport(rows, config);
		if (!fixed) {
			for (const { group, reason } of summary.groups) {
				if (reason) console.error("EXCLUDED", group, reason, rows[(group - 1) * (multi ? 2 : 4)].rerun);
			}
		}
		const report = { config, parallel, build, browser: browser.version(), elapsedMs: Math.round(performance.now() - start), summary, rows };
		const file = resolve(output, "benchmark.json");
		await writeFile(file, JSON.stringify(report, null, 2));
		console.log(file, JSON.stringify(summary));
		if (fixed ? summary.changes.invalid.length : summary.validGames !== config.games) process.exitCode = 1;
	} finally {
		await browser.close();
	}
}
