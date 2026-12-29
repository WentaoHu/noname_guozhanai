import assert from "node:assert/strict";
import { launchBrowser, origin, serveGuozhan } from "./harness/browser.mjs";
import { readdir } from "node:fs/promises";
import { resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const testRoot = resolve(fileURLToPath(new URL(".", import.meta.url)));
const pattern = process.argv[2] || "";
const verifyAIRepro = process.argv.slice(3).includes("--verify-ai-repro");
if (verifyAIRepro && pattern !== "AI-02") throw Error("--verify-ai-repro requires the AI-02 scenario filter");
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

async function run(scenario) {
	const errors = [];
	const page = await browser.newPage({ serviceWorkers: "block" });
	try {
		await serveGuozhan(page, "harness/game.mjs");
		await page.addInitScript(data => {
			localStorage.setItem("gplv3_noname_alerted", "true");
			window.scenario = data;
			let state = data.seed;
			Math.random = () => {
				state = (Math.imul(1664525, state) + 1013904223) >>> 0;
				return state / 4294967296;
			};
		}, scenario);
		page.on("pageerror", error => errors.push(error.stack));
		page.on("dialog", async dialog => {
			errors.push(dialog.message());
			await dialog.dismiss();
		});
		await page.goto(origin + "/", { timeout: 20000 });
		await page.locator('#splash > div[link="guozhan"]').click({ timeout: 12000 });
		await page.waitForFunction(() => window.report, null, { timeout: 20000 });
		const report = await page.evaluate(() => window.report);
		if (report.error) throw Error(report.error);
		if (errors.length) throw Error("浏览器执行异常");
		console.log("PASS", scenario.name);
		if (process.env.HARNESS_TRACE) console.log(await page.evaluate(() => window.trace));
		return report.experimentCheck ?? null;
	} catch (error) {
		process.exitCode = 1;
		const debug = await page.evaluate(() => ({ trace: window.trace?.slice(-50), actual: window.report?.state })).catch(() => null);
		console.error("FAIL", scenario.name, error.message, JSON.stringify({ scenario, errors, ...debug }, null, 2));
	} finally {
		await page.close();
	}
}

function verifyGroup(results) {
	const groups = new Map();
	for (const [i, scenario] of scenarios.entries()) {
		if (!scenario.aiReproGroup) continue;
		const group = scenario.aiReproGroup, result = results[i];
		assert.ok(result, "Missing AI-02 scenario result: " + scenario.name);
		if (groups.has(group)) assert.deepEqual(result, groups.get(group), "AI-02 repeated scenario/trace changed: " + scenario.name);
		else groups.set(group, result);
	}
	const baseline = groups.get("baseline"), otherSeed = groups.get("other-seed");
	if (baseline && otherSeed) assert.notDeepEqual(baseline.opening.pile, otherSeed.opening.pile, "AI-02 different seed must change shuffled deck");
}
try {
	const serial = [];
	for (const scenario of scenarios) serial.push(await run(scenario));
	if (pattern === "AI-02" && !process.exitCode) verifyGroup(serial);
	if (verifyAIRepro && !process.exitCode) {
		const parallel = [];
		for (let first = 0; first < scenarios.length; first += 4) parallel.push(...await Promise.all(scenarios.slice(first, first + 4).map(run)));
		assert.deepEqual(parallel, serial, "AI-02 concurrent execution changed indexed results");
		verifyGroup(parallel);
		console.log("PASS AI-02 reproducibility (serial vs parallel=4)");
	}
} finally {
	await browser.close();
}
