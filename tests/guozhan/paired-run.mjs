import { commonSources, serveCommon } from "./common-refs.mjs";
import { focusModules } from "./paired-refs.mjs";
import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { runInSlots } from "./harness/slots.mjs";
import { setupMatch } from "./harness/setup-match.mjs";
import { createRandomStreams } from "./harness/ai-experiment.mjs";
import { launchBrowser, origin, serveGuozhan } from "./harness/browser.mjs";
import { createDiagnostics, installDiagnostics } from "./harness/diagnostics.mjs";
import { experimentBuild } from "./ai-report.mjs";
import { pairedPlan } from "./paired-plan.mjs";
import { pairedReport, protocol, compact } from "./paired-report.mjs";

async function play(browser, fixture, config, modules) {
	const start = performance.now();
	const errors = [], diagnostics = createDiagnostics(100);
	const row = { ...fixture, errors };
	const { deck, selected, adaptation, stage, strategy, compare, shadow, timeout } = config;
	const experiment = { ...fixture, paired: true, diagnostics: config.diagnostics, common: config.common, policies: config.policies, stage, strategy, compare, shadow, trace: true };
	const page = await browser.newPage({ serviceWorkers: "block" });
	async function run() {
		page.on("pageerror", e => errors.push(e.message));
		page.on("dialog", d => { errors.push(d.message()); void d.dismiss().catch(() => {}); });
		await serveGuozhan(page, undefined, true, config.plannerClock);
		if (config.common) await serveCommon(page, modules, origin);
		else for (const [id, body] of modules) {
			await page.route(origin + "/tests/" + id + ".mjs", route => route.fulfill({ contentType: "text/javascript", body }));
		}
		await installDiagnostics(page, diagnostics, message => errors.push(message));
		await page.exposeFunction("saveAIError", context => { row.lastError = context; });
		await page.addInitScript({ content: "Math.random = (" + createRandomStreams.toString() + ")(" + fixture.seed + ").random;" });
		await page.addInitScript(() => {
			localStorage.setItem("gplv3_noname_alerted", "true");
			localStorage.setItem("noname_0.9_loadtime", "60000");
		});
		await page.goto(origin + "/", { timeout: 60000 });
		const reader = await page.evaluateHandle(setupMatch, { observe: true, selected, deck, adaptation, experiment });
		await page.locator('#splash > div[link="guozhan"]').click({ timeout: 60000 });
		let next = 0;
		const ok = page.getByText("确定", { exact: true }).last();
		while (!errors.length && !diagnostics.exceptionCount) {
			await page.waitForTimeout(350);
			const state = await page.evaluate(() => window.matchAudit());
			row.state = state;
			if (performance.now() > next) {
				next = performance.now() + 20000;
				console.log(fixture.group, fixture.leg, state.round, state.alive, state.events, state.recent.at(-1)?.event);
			}
			if (!row.seats && state.auto) row.seats = await page.evaluate(() => window.readSeats());
			if (state.over && state.ending) break;
			if (!state.auto && await ok.isVisible()) {
				await ok.click({ timeout: 3000 }).catch(error => {
					if (error.name !== "TimeoutError") throw error;
				});
			}
		}
		const result = await page.evaluate(async read => {
			await window.flushGuozhanDiagnostics();
			const snapshot = (read ?? window.readAIExperiment)();
			return JSON.stringify({ ...snapshot, observations: window.readObservations(), revealDecisions: window.readReveals(), deck: window.readDeck(),
				...(snapshot.ending && window.readPaired()) });
		}, config.common ? reader : null);
		Object.assign(row, JSON.parse(result));
		if (!row.seats) throw Error("Missing initial seats");
		if (diagnostics.exceptionCount || errors.length) throw Error(diagnostics.exceptionStack ?? "Browser error");
	}
	let timer;
	try {
		await Promise.race([run(), new Promise((_, reject) => {
			timer = setTimeout(() => reject(Object.assign(Error("Game timeout"), { name: "TimeoutError" })), timeout);
		})]);
		row.status = "ok";
	} catch (error) {
		row.status = error.name === "TimeoutError" ? "timeout" : "exception";
		errors.push(error.message);
		row.diagnostics = diagnostics;
	} finally {
		clearTimeout(timer);
		await page.close().catch(error => { row.status = "exception"; errors.push(error.message); });
		row.ms = Math.round(performance.now() - start);
	}
	return row;
}

export async function runPaired(values, parallel) {
	const { config, fixtures } = await pairedPlan(values, parallel);
	if (config.stage === "play") config.diagnostics = 4;
	const modules = config.common ? commonSources(config.policies, config.plannerClock) : focusModules(config);
	const build = await experimentBuild();
	if (!build.commit || build.commit !== build.buildCommit) throw Error("Run pnpm test:guozhan:prepare in this checkout");
	const output = join("test-results", "guozhan", "paired-" + new Date().toISOString().replaceAll(":", "-"));
	await mkdir(output, { recursive: true });
	console.log(output);
	const start = performance.now(), browser = await launchBrowser();
	try {
		const manifest = { schema: "AI-02D/1", build, browser: browser.version(), config, protocol, fixtures };
		const summary = await runBatch(browser, manifest, modules, output, start);
		if (summary.validPairs !== fixtures.length / 2) process.exitCode = 1;
	} finally {
		await browser.close();
	}
}

export async function runBatch(browser, manifest, modules, output, start = performance.now()) {
	const { config, fixtures } = manifest;
	const { parallel } = config;
	const json = JSON.stringify(manifest, null, 2);
	const batch = createHash("sha256").update(json).digest("hex");
	await writeFile(join(output, "manifest.json"), json);
	const rows = await runInSlots(fixtures.length, parallel, async index => {
		const job = fixtures[index];
		const row = await play(browser, job, config, modules).catch(error => ({ ...job, status: "exception", errors: [error.message] }));
		row.batch = batch;
		row.file = "leg-" + job.group + "-" + job.leg + ".json";
		await writeFile(join(output, row.file), JSON.stringify(row));
		console.log(job.group, job.leg, row.status, row.ms, row.deck, row.ending?.winnerSeat, row.errors[0] ?? "");
		return compact(row, config.stage, config.experiment);
	});
	const summary = pairedReport(manifest, rows);
	const report = { ...manifest, summary, elapsedMs: Math.round(performance.now() - start) };
	await writeFile(join(output, "benchmark.json"), JSON.stringify(report, null, 2));
	console.log(output, summary.validPairs, "/", fixtures.length / 2, summary.conclusion, summary.reasons);
	return summary;
}
