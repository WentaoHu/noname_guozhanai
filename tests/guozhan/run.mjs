import { launchBrowser, origin, serveGuozhan } from "./harness/browser.mjs";
import { readdir, mkdir, writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { stackFrameLimit, createDiagnostics, acceptPageError, installDiagnostics } from "./harness/diagnostics.mjs";
import { resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const testRoot = resolve(fileURLToPath(new URL(".", import.meta.url)));
const { values, positionals } = parseArgs({ allowPositionals: true, options: { "stack-frames": { type: "string" } } });
if (positionals.length > 1) throw Error("请指定至多一个场景过滤关键词");
const pattern = positionals[0] ?? "";
const stackFrames = stackFrameLimit(values["stack-frames"]);
const output = resolve("test-results", "guozhan", "scenarios-" + new Date().toISOString().replaceAll(":", "-"));
const scenarios = [];
for (const dir of ["skills", "rules"]) {
	const files = await readdir(resolve(testRoot, dir), { recursive: true });
	for (const file of files.sort()) {
		if (!file.endsWith(".test.mjs")) continue;
		const suite = await import(new URL(dir + "/" + file.replaceAll(sep, "/"), import.meta.url));
		scenarios.push(...suite.scenarios.filter(s => s.name.includes(pattern)));
	}
}
if (!scenarios.length) throw Error("没有匹配的用例 " + pattern);

const browser = await launchBrowser();

async function run(scenario, index) {
	const errors = [];
	const diagnostics = createDiagnostics(stackFrames);
	const page = await browser.newPage({ serviceWorkers: "block" });
	try {
		await serveGuozhan(page, "harness/game.mjs");
		await installDiagnostics(page, diagnostics, message => errors.push(message));
		await page.addInitScript(data => {
			localStorage.setItem("gplv3_noname_alerted", "true");
			// Scenario start is replaced by the harness; slow CI must not hit the app's
			// 10s startup reset watchdog before the bounded scenario assertions finish.
			localStorage.setItem("noname_0.9_loadtime", "60000");
			window.scenario = data;
			let state = data.seed;
			Math.random = () => {
				state = (Math.imul(1664525, state) + 1013904223) >>> 0;
				return state / 4294967296;
			};
		}, scenario);
		page.on("pageerror", error => {
			acceptPageError(diagnostics, error);
			errors.push(error.stack || error.message);
		});
		page.on("dialog", async dialog => {
			errors.push(dialog.message());
			await dialog.dismiss();
		});
		await page.goto(origin + "/", { timeout: 20000 });
		await page.locator('#splash > div[link="guozhan"]').click({ timeout: 12000 });
		await page.waitForFunction(() => window.report, null, { timeout: 20000 });
		const report = await page.evaluate(async () => {
			await window.flushGuozhanDiagnostics();
			return window.report;
		});
		if (report.error) throw Error(report.error);
		if (errors.length || diagnostics.exceptionCount) throw Error("浏览器执行异常");
		console.log("PASS", scenario.name);
		if (process.env.HARNESS_TRACE) console.log(await page.evaluate(() => window.trace));
	} catch (error) {
		process.exitCode = 1;
		const debug = await page.evaluate(() => ({ trace: window.trace?.slice(-50), actual: window.report?.state })).catch(() => null);
		const failure = { scenario, errors, ...debug, ...diagnostics, runnerError: error.stack || error.message };
		await mkdir(output, { recursive: true });
		const file = resolve(output, "scenario-" + index + ".json");
		await writeFile(file, JSON.stringify(failure, null, 2));
		console.error("FAIL", scenario.name, error.message, JSON.stringify(failure, null, 2), "\nReport:", file);
	} finally {
		await page.close();
	}
}

try {
	for (const [index, scenario] of scenarios.entries()) await run(scenario, index + 1);
} finally {
	await browser.close();
}
