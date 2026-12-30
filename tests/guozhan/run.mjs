import { runPage } from "./harness/scenario-page.mjs";
import assert from "node:assert/strict";
import { launchBrowser } from "./harness/browser.mjs";
import { readdir, mkdir, writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { stackFrameLimit, createDiagnostics } from "./harness/diagnostics.mjs";
import { resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const testRoot = resolve(fileURLToPath(new URL(".", import.meta.url)));
const { values, positionals } = parseArgs({ allowPositionals: true, options: { "stack-frames": { type: "string" }, "verify-ai-repro": { type: "boolean", default: false } } });
if (positionals.length > 1) throw Error("请指定至多一个场景过滤关键词");
const pattern = positionals[0] ?? "";
const verifyAIRepro = values["verify-ai-repro"];
if (verifyAIRepro && pattern !== "AI-02") throw Error("--verify-ai-repro requires the AI-02 scenario filter");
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
		const report = await runPage(page, scenario, errors, diagnostics);
		if (scenario.benchmark) {
			const { result, metrics, actionSequence } = report.experimentCheck;
			assert.equal(result.id, scenario.benchmark.id);
			assert.ok(metrics[0].effectiveCalls && actionSequence.count);
			const { id } = metrics[0].policy;
			if (id === "low-card") {
				assert.ok(metrics[0].changed);
				assert.equal(result.pass, false, "The negative control must miss lethal");
				assert.deepEqual(result.actual.actions, ["sha"]);
			}
			console.log(id, result.actual.actions, result.reason ?? "accepted");
			return { result, actionSequence };
		}
		console.log("PASS", scenario.name);
		if (process.env.HARNESS_TRACE) console.log(await page.evaluate(() => window.trace));
		return report.experimentCheck ?? null;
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
	for (const [index, scenario] of scenarios.entries()) serial.push(await run(scenario, index + 1));
	if (pattern === "AI-02" && !process.exitCode) verifyGroup(serial);
	if (verifyAIRepro && !process.exitCode) {
		const parallel = [];
		for (let first = 0; first < scenarios.length; first += 4) parallel.push(...await Promise.all(scenarios.slice(first, first + 4).map((scenario, offset) => run(scenario, scenarios.length + first + offset + 1))));
		assert.deepEqual(parallel, serial, "AI-02 concurrent execution changed indexed results");
		verifyGroup(parallel);
		console.log("PASS AI-02 reproducibility (serial vs parallel=4)");
	}
} finally {
	await browser.close();
}
