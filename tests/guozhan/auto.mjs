import { setupMatch } from "./harness/setup-match.mjs";
import { planDecks } from "./deck-plan.mjs";
import { parseParallel, runInSlots } from "./harness/slots.mjs";
import { saveCoverage } from "./summary.mjs";
import { installCoverage } from "./coverage.mjs";
import { parseExperiment, gameExperiment, experimentBuild, summarizeExperiment } from "./ai-report.mjs";
import { createRandomStreams } from "./harness/ai-experiment.mjs";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { randomUUID } from "node:crypto";
import { launchBrowser, origin, serveGuozhan } from "./harness/browser.mjs";
import { stackFrameLimit, createDiagnostics, acceptPageError, installDiagnostics } from "./harness/diagnostics.mjs";

const { values, positionals } = parseArgs({
	allowPositionals: true,
	options: {
		observe: { type: "boolean" },
		fast: { type: "boolean" },
		"shibei-games": { type: "string" },
		packs: { type: "string" },
		parallel: { type: "string" },
		verbose: { type: "boolean", default: false },
		deck: { type: "string", default: "normal" },
		"no-adaptation": { type: "boolean", default: false },
		"no-adaptation-games": { type: "string" },
		seed: { type: "string" },
		strategy: { type: "string" },
		compare: { type: "string" },
		"trace-ai": { type: "boolean", default: false },
		"stack-frames": { type: "string" }
	},
});
const stackFrames = stackFrameLimit(values["stack-frames"]);
const count = Number(positionals[0] ?? 10);
if (positionals.length > 1 || !Number.isSafeInteger(count) || count < 1) throw Error("请指定正整数局数");
if (!["normal","hanjin_shibei","hanjin"].includes(values.deck)) throw Error("deck 只能为 normal、hanjin_shibei 或 hanjin");
const verbose = values.verbose;
const log = message => { if (verbose) console.log(message); };
const gameLog = (index, message) => log("[Game " + index + "/" + count + "] " + message);

const parallel = parseParallel(values.parallel);
let selected = values.packs?.split(",");
if (values.packs === "public" || values.packs === "public-jin") {
	const { publicPacks } = await import("./public-roster.mjs");
	selected = publicPacks.filter(id => values.packs === "public-jin" || id !== "guozhan_hanjin_jin");
}
if (values.observe && selected) {
	selected = [...new Set(selected)];
	if (selected.includes("guozhan_default") || selected.includes("guozhan_han") || selected.includes("guozhan_hanjin_jin")) {
		for (const pack of ["guozhan_default", "guozhan_han"]) if (!selected.includes(pack)) selected.push(pack);
	}
}
const experiment = parseExperiment(values, count);
const { withoutAdaptation, shibeiGames, at: matchAt } = planDecks(values, count, experiment);
if (values.observe && (!selected || !experiment || values.seed === undefined || values.compare || shibeiGames || withoutAdaptation)) {
	throw Error("--observe 需要显式分包、固定种子、单牌堆和单策略");
}
const output = join("test-results", "guozhan", new Date().toISOString().replaceAll(":", "-"));
console.log(output);
await mkdir(output, { recursive: true });
const build = experiment ? await experimentBuild() : null;
if (experiment) console.log("[AI experiment] seed=" + experiment.seed + " / " + experiment.strategy + (experiment.compare ? " vs " + experiment.compare : ""));

async function play(browser, index, adaptation, deck) {
	const started = Date.now();
	const page = await browser.newPage({ viewport: { width: 1280, height: 760 }, serviceWorkers: "block" });
	const session = await page.context().newCDPSession(page);
	const scripts = new Map();
	session.on("Debugger.scriptParsed", script => scripts.set(script.scriptId, script.url));

	const report = { index, reportId: randomUUID(), coverageVersion: 2, status: "failed", errors: [], resourceErrors: 0, gameLog: [], cardHistory: [], ...createDiagnostics(stackFrames) };
	const experimentOptions = gameExperiment(experiment, index);
	const collectExperiment = snapshot => {
		if (!snapshot) return;
		const decisions = (report.experiment?.decisions ?? []).concat(snapshot.decisions);
		report.experiment = { ...snapshot, decisions };
	};
	const record = (type, message) => {
		const error = report.errors.find(item => item.type === type && item.message === message);
		if (error) error.count++;
		else {
			report.errors.push({ type, message, count: 1, eventIndex: report.cardHistory.at(-1)?.eventIndex });
			gameLog(index, message.split("\n")[0]);
		}
	};
	page.on("pageerror", error => {
		acceptPageError(report, error);
		record("pageerror", error.stack || error.message);
	});
	page.on("crash", () => record("crash", "浏览器页面崩溃"));
	page.on("console", message => {
		if (message.type() !== "error") return;
		if (message.text().startsWith("Failed to load resource")) {
			report.resourceErrors++;
			(report.resources ??= []).push(message.location().url);
		} else record("console", message.text());
	});
	page.on("dialog", dialog => {
		record("dialog", dialog.message());
		void dialog.dismiss().catch(() => {});
	});
	try {
		await session.send("Debugger.enable");
		await serveGuozhan(page, undefined, Boolean(experimentOptions));
		// The splash checks Pages on startup. Keep observed games offline and
		// pin that UI-only request to the same build as the game under test.
		if (values.observe) await page.route("https://wentaohu.github.io/noname_guozhanai/build-version.json", route =>
			route.fulfill({ path: "dist/web/build-version.json", headers: { "access-control-allow-origin": origin } }));
		await page.exposeFunction("savePlay", (key, entry) => {
			if (key === "gameLog" || key === "cardHistory") report[key].push(entry);
		});
		if (experimentOptions) await page.exposeFunction("saveAIError", context => (report.experimentErrors ??= []).push(context));
		await installDiagnostics(page, report, message => record("gameReport", message));
		if (experimentOptions) {
			// Seed bootstrap randomness as well; the observer restarts the game
			// streams at setupMatch so page-loading timing cannot advance them.
			await page.addInitScript({ content: "Math.random = (" + createRandomStreams.toString() + ")(" + experimentOptions.seed + ").random;" });
		}
		await page.addInitScript(() => localStorage.setItem("gplv3_noname_alerted", "true"));
		await page.goto(origin + "/");
		const enabled = await page.evaluate(setupMatch, { fast: values.fast, observe: values.observe, selected, deck, adaptation, experiment: experimentOptions });
		await page.evaluate(installCoverage, enabled);
		await page.locator('#splash > div[link="guozhan"]').click();
		const ok = page.getByText("确定", { exact: true }).last();
		while (!report.seats && Date.now() - started < Number(process.env.HARNESS_DRAFT_TIMEOUT_MS || 30000)) {
			await page.waitForTimeout(500);
			if (await ok.isVisible()) {
				try {
					await ok.click({ timeout: 3000 });
				} catch (error) {
					if (error.name !== "TimeoutError") throw error;
				}
			}
			report.seats = await page.evaluate(() => window.readSeats());
			if (experimentOptions) collectExperiment(await page.evaluate(since => window.readAIExperiment(since), report.experiment?.decisions.length ?? 0));
		}
		if (!report.seats) throw Error("选将超时");
		report.deck = await page.evaluate(() => window.readDeck());
		if ((values.observe || ["hanjin","hanjin_shibei"].includes(deck)) && !report.deck?.exact) throw Error("缺少实际牌堆验收");
		gameLog(index, report.seats.length + " players initialized, deck " + deck + " / " + (report.deck?.actual ?? "legacy") + " cards");
		if (experimentOptions) collectExperiment(await page.evaluate(since => window.readAIExperiment(since), report.experiment?.decisions.length ?? 0));
		report.roster = await page.evaluate(() => window.coverageRoster());
		report.skills = await page.evaluate(() => window.skillCoverage());
		const autoStart = Date.now();
		let lastChange = autoStart, previous = -1, nextProgress = autoStart + 10000;
		while (true) {
			const wait = verbose ? Math.max(1, Math.min(4000, nextProgress - Date.now())) : 4000;
			await page.waitForTimeout(wait);
			let timer;
			const snapshot = await Promise.race([
				page.evaluate(async since => {
					await window.flushGuozhanDiagnostics();
					return { state: window.matchAudit(), skills: window.skillCoverage(), experiment: window.readAIExperiment?.(since) };
				}, report.experiment?.decisions.length ?? 0),
				new Promise((_, reject) => {
					timer = setTimeout(() => reject(Error("Browser audit timed out after 30 seconds")), 30000);
				}),
			]).catch(async error => {
				const pauseEvent = new Promise(resolve => session.once("Debugger.paused", resolve));
				void session.send("Debugger.pause").catch(() => {});
				const paused = await Promise.race([pauseEvent, new Promise(resolve => setTimeout(() => resolve(null), 5000))]);
				if (paused) {
					report.frames = paused.callFrames.slice(0, stackFrames).map(({ functionName, url, location }) => ({
						functionName, url: url || scripts.get(location.scriptId),
						line: location.lineNumber + 1, column: location.columnNumber + 1,
					}));
					void session.send("Debugger.resume").catch(() => {});
				}
				throw error;
			}).finally(() => clearTimeout(timer));
			const { state } = snapshot;
			collectExperiment(snapshot.experiment);
			report.skills = snapshot.skills;
			report.state = state;
			if (verbose && Date.now() >= nextProgress) {
				const seconds = Math.floor((Date.now() - autoStart) / 1000);
				gameLog(index, seconds + "s | Round " + (state.round ?? "?") + " | Alive " + state.alive + " | Events " + state.events);
				nextProgress = autoStart + (Math.floor((Date.now() - autoStart) / 10000) + 1) * 10000;
			}
			if (state.over && state.ending) {
				await page.waitForTimeout(800);
				report.skills = await page.evaluate(async () => {
					await window.flushGuozhanDiagnostics();
					return window.skillCoverage();
				});
				if (experimentOptions) collectExperiment(await page.evaluate(since => window.readAIExperiment(since), report.experiment?.decisions.length ?? 0));
				report.reveals = await page.evaluate(() => window.readReveals());
				if (values.observe) {
					report.observations = await page.evaluate(() => window.readObservations());
				}
				report.status = "finished";
				break;
			}
			if (state.events !== previous) lastChange = Date.now();
			if (Date.now() - lastChange >= 12000 && (report.exceptionCount || report.errors.some(e => e.type === "gameReport" || e.type === "pageerror" || /\w+Error:/.test(e.message)))) {
				report.status = "exception";
				break;
			}
			previous = state.events;
			if (Date.now() - lastChange >= 90000) {
				report.status = "stalled";
				break;
			}
			if (Date.now() - autoStart >= 900000) {
				report.status = "timeout";
				break;
			}
		}
		report.autoSeconds = Math.round((Date.now() - autoStart) / 1000);
	} catch (error) {
		record("runner", error.stack || error.message);
	} finally {
		report.seconds = Math.round((Date.now() - started) / 1000);
		await page.close().catch(() => {});
	}
	return report;
}

let results;
const started = Date.now();
log("[Batch] Starting " + count + " games");
const browser = await launchBrowser();
const browserVersion = experiment ? browser.version() : null;
try {
	results = await runInSlots(count, parallel, async offset => {
		const index = offset + 1;
		const { deck, adaptation } = matchAt(index);
		gameLog(index, "Starting..." + (withoutAdaptation || shibeiGames ? " deck=" + deck + " adaptation=" + adaptation : ""));
		const report = await play(browser, index, adaptation, deck).catch(error => ({
			index, reportId: randomUUID(), coverageVersion: 2, status: "failed", resourceErrors: 0, ...createDiagnostics(stackFrames), errors: [{ type: "runner", message: error.message, count: 1 }],
		}));
		if (shibeiGames) report.mode = deck;
		// Standalone CI groups must pass the same deck audit as a mixed batch.
		if (report.status === "finished" && (shibeiGames || deck === "hanjin" || deck === "hanjin_shibei") &&
			(report.deck?.mode !== deck || report.deck?.adaptation !== (deck === "hanjin" && adaptation))) {
			report.errors.push({ type: "deck", message: "牌堆与应变分组不符", count: 1 });
		}
		if (withoutAdaptation || shibeiGames) report.adaptation = adaptation;
		const { experiment: _experiment, experimentErrors: _experimentErrors, ...legacyReport } = report;
		await writeFile(join(output, "game-" + index + ".json"), JSON.stringify(legacyReport, null, 2));
		if (report.exceptionStack) await writeFile(join(output, "game-" + index + "-stack.txt"), report.exceptionStack);
		if (report.rawExceptionStack) await writeFile(join(output, "game-" + index + "-raw-stack.txt"), report.rawExceptionStack);
		if (report.errors[0]?.type === "runner" && report.seconds == null) gameLog(index, report.errors[0].message.split("\n")[0]);
		if (verbose) {
			const { state, status, seconds } = report;
			const label = status === "finished" ? "Final" : "Last observed";
			const details = [
				"Report saved: game-" + index + ".json",
				"Status " + status,
				(seconds ?? "?") + "s",
				label + " Round " + (state?.round ?? "?"),
				"Alive " + (state?.alive ?? "?"),
				"Events " + (state?.events ?? "?"),
			];
			if (state?.ending) details.push("Result " + state.ending.result);
			gameLog(index, details.join(" | "));
		}
		return report;
	});
} finally {
	await browser.close();
}
const failures = results.filter(r => r.status !== "finished" || r.errors.length || r.exceptionCount);
const summary = {
	requested: count,
	...(values.fast && { fast: true }),
	stackFrames,
	finished: results.filter(r => r.status === "finished").length,
	clean: count - failures.length,
	seconds: Math.round((Date.now() - started) / 1000),
	resourceErrors: results.reduce((sum, r) => sum + r.resourceErrors, 0),
	games: results.map(r => ({
		index: r.index, ...(shibeiGames ? { mode: r.mode } : {}), ...(withoutAdaptation || shibeiGames ? { adaptation: r.adaptation } : {}), status: r.status, seconds: r.seconds, rounds: r.state?.round,
		turns: r.state?.phase, events: r.state?.events, result: r.state?.ending?.result,
	})),
	errors: failures.map(r => ({
		index: r.index,
		messages: [...new Set(r.errors.map(error => error.message.split("\n")[0]))].slice(0, 4),
	})),
	output,
};
if (experiment) {
	const aiReport = summarizeExperiment(experiment, build, { packs: selected ?? null, deck: values.deck, adaptation: !values["no-adaptation"], browser: { channel: process.env.HARNESS_BROWSER || (process.platform === "win32" ? "msedge" : "chrome"), version: browserVersion } }, results);
	await writeFile(join(output, "ai-report.json"), JSON.stringify(aiReport, null, 2));
	console.log("[AI experiment] " + join(output, "ai-report.json"));
	if (experiment.compare && aiReport.games.some(game => game.clean && game.policyChecks.some(policy => !policy.effectiveCalls))) {
		console.error("[AI experiment] At least one configured adapter was not exercised; inspect policyChecks.");
		process.exitCode = 1;
	}
}
await saveCoverage(output, summary, results);
if (values.observe) {
	const { sealReports, checkBatch } = await import("./shared-report.mjs");
	await sealReports(output, count, {
		packs: selected, deck: values.deck, adaptation: !values["no-adaptation"],
		experiment, build, browserVersion, parallel,
	});
	await checkBatch(output);
}
if (verbose) {
	console.log(`[Batch] Finished ${summary.finished}/${count} | Clean ${summary.clean}/${count} | ${summary.seconds}s | Resource errors ${summary.resourceErrors}`);
} else {
	const { coverage, ...batch } = summary;
	console.log(JSON.stringify({ ...batch, played: coverage.played, recorded: coverage.recorded }));
}
if (failures.length) process.exitCode = 1;
