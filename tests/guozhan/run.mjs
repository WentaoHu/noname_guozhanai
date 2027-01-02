import { DEFAULT_PARALLEL, parseParallel, runInSlots, scenarioIndices } from "./harness/slots.mjs";
import { freezeReproPlanner } from "./harness/opening-hooks.mjs";
import { runPage } from "./harness/scenario-page.mjs";
import assert from "node:assert/strict";
import { launchBrowser } from "./harness/browser.mjs";
import { readdir, mkdir, writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { stackFrameLimit, createDiagnostics } from "./harness/diagnostics.mjs";
import { resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const testRoot = resolve(fileURLToPath(new URL(".", import.meta.url)));
const { values, positionals } = parseArgs({
	allowPositionals: true,
	options: {
		"stack-frames": { type: "string" },
		"verify-ai-repro": { type: "boolean", default: false },
		"freeze-planner-clock": { type: "boolean" },
		"wall-clock": { type: "boolean" },
		parallel: { type: "string" },
		"skill-ai": { type: "boolean", default: false },
		shard: { type: "string" },
	},
});
if (positionals.length > 1) throw Error("请指定至多一个场景过滤关键词");
const pattern = positionals[0] ?? "";
const skillAI = values["skill-ai"];
const verifyAIRepro = values["verify-ai-repro"];
const freezePlanner = freezeReproPlanner(values);
const concurrency = parseParallel(values.parallel ?? (verifyAIRepro ? 1 : DEFAULT_PARALLEL));
if (verifyAIRepro && concurrency !== 1) throw Error("AI 复现检查必须先串行运行");
if (verifyAIRepro && skillAI) throw Error("--skill-ai 与 --verify-ai-repro 不能同时使用");
if (verifyAIRepro && pattern !== "AI-02") throw Error("--verify-ai-repro requires the AI-02 scenario filter");
const stackFrames = stackFrameLimit(values["stack-frames"]);
const output = resolve("test-results", "guozhan", "scenarios-" + new Date().toISOString().replaceAll(":", "-"));
const scenarios = [];
for (const dir of skillAI ? ["skills"] : ["skills", "rules"]) {
	const files = await readdir(resolve(testRoot, dir), { recursive: true });
	for (const file of files.sort()) {
		if (!file.endsWith(".test.mjs")) continue;
		const suite = await import(new URL(dir + "/" + file.replaceAll(sep, "/"), import.meta.url));
		// bots: true 由其他座位托管，"all" 还包括一号位。两种场景都由引擎实际做选择。
		scenarios.push(...suite.scenarios.filter(s => (!skillAI || s.bots) && s.name.includes(pattern)));
	}
}
if (!scenarios.length) throw Error("没有匹配的用例 " + pattern);

if (values.shard !== undefined && !skillAI) throw Error("--shard 仅用于 --skill-ai，串并行复现和配对协议必须整组执行");
const indices = scenarioIndices(scenarios.length, values.shard);
if (values.shard) console.log("技能固定场景分片", values.shard, "全量", scenarios.length, "本片", indices.length);
const browser = await launchBrowser();

async function run(scenario, index, captureUse = false) {
	// 分片或按名称单跑时，对照可能在另一个进程。先在同一槽位独立跑一次母局。
	const { sameUseAs, ...input } = scenario;
	const control = sameUseAs && await run(sameUseAs, index, true);
	const errors = [];
	const diagnostics = createDiagnostics(stackFrames);
	const page = await browser.newPage({ serviceWorkers: "block" });
	try {
		// 五个页面同时托管时，长场景可能超过默认的 20 秒结算时限。
		// Keep the normal splash entry for the first bot scenario and for
		// rule/benchmark protocols. Each page still gets a fresh context.
		const direct = skillAI && !scenario.benchmark && index > 1;
		const report = await runPage(page, input, errors, diagnostics, skillAI ? 45_000 : undefined, direct, freezePlanner);
		if (captureUse) return report.state.useTargets;
		if (sameUseAs) {
			assert.ok(control, "缺少暗牌对照的母局动作");
			assert.deepEqual(report.state.useTargets, control, "仅换未知手牌后，用牌或目标改变");
		}
		if (scenario.benchmark?.team) {
			const { evaluate, validateWindow } = await import("./team-report.mjs");
			const row = { ...scenario.benchmark, ...report.experimentCheck };
			assert.equal(validateWindow(row), null);
			const labels = evaluate(row);
			assert.ok(labels.length && row.actionSequence.count);
			if (scenario.expectedHit != null) assert.equal(labels[0].hit, scenario.expectedHit, JSON.stringify(row.actual));
			if (scenario.controlHit != null) {
				assert.ok(row.metrics[row.team.focus - 1].changed);
				assert.equal(labels[0].hit, scenario.controlHit, JSON.stringify(row.actual));
			}
			console.log(scenario.name, labels.map(l => [l.kind, l.chosen, l.hit]));
			return { labels, actionSequence: row.actionSequence };
		}
		if (scenario.benchmark) {
			const { result, metrics, actionSequence } = report.experimentCheck;
			assert.equal(result.id, scenario.benchmark.id);
			if (scenario.expectedHit != null) assert.equal(result.pass, scenario.expectedHit, JSON.stringify(result));
			assert.ok(metrics[0].effectiveCalls && actionSequence.count);
			const { id } = metrics[0].policy;
			if (id === "low-card") {
				assert.ok(metrics[0].changed);
				assert.equal(result.pass, false, "The negative control must miss lethal");
				assert.deepEqual(result.actual.actions, ["sha"]);
			}
			console.log(scenario.name, result.actual.actions, result.reason ?? "accepted");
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
		const file = resolve(output, "scenario-" + index + (captureUse ? "-control.json" : ".json"));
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

function runScenarios(limit, offset = 0) {
	return runInSlots(indices.length, limit, i => {
		const index = indices[i];
		return run(scenarios[index], offset + index + 1);
	});
}

try {
	if (verifyAIRepro) console.log("AI-02 planner clock:", freezePlanner ? "frozen" : "wall");
	console.log("固定场景数", indices.length, "并发上限", concurrency);
	const results = await runScenarios(concurrency);
	if (["AI-02", "AI-02D"].includes(pattern) && !process.exitCode) verifyGroup(results);
	if (verifyAIRepro && !process.exitCode) {
		const parallel = await runScenarios(DEFAULT_PARALLEL, scenarios.length);
		assert.deepEqual(parallel, results, "AI-02 concurrent execution changed indexed results");
		verifyGroup(parallel);
		console.log(`PASS AI-02 reproducibility (serial vs parallel=${DEFAULT_PARALLEL})`);
	}
} finally {
	await browser.close();
}
