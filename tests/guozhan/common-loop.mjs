import { parseArgs } from "node:util";
import { resolve } from "node:path";
import { readFileSync, mkdirSync, existsSync, writeFileSync, unlinkSync, renameSync } from "node:fs";
import assert from "node:assert/strict";
import { parseParallel } from "./harness/slots.mjs";
import { bank, panels } from "./loop/bank.mjs";
import { collect, identity, save } from "./loop/collect.mjs";
import { summarize } from "./loop/summary.mjs";
import { history, makePlan, applyReplay, finish, folder } from "./loop/history.mjs";

const { values } = parseArgs({ options: {
	dir: { type: "string", default: "test-results/common-loop-v21" },
	parallel: { type: "string", default: "3" },
	verify: { type: "boolean" }, run: { type: "boolean" },
} });
const dir = resolve(values.dir);
const parallel = parseParallel(values.parallel);
if (Number(!!values.run) + Number(!!values.verify) !== 1) throw Error("Choose --run or --verify");
if (values.verify) {
	const { night, markdown } = summarize(dir);
	if (night) assert.equal(readFileSync(dir + "/晨报.md", "utf8"), markdown);
	console.log("校验通过，完整轮数", night);
} else {
	mkdirSync(dir, { recursive: true });
	const lock = dir + "/RUNNING";
	save(lock, { pid: process.pid, time: new Date().toISOString() });
	try { await advance(); }
	finally { unlinkSync(lock); }
}

async function advance() {
	if (!existsSync(dir + "/ready.json")) await collect(dir, parallel);
	const state = history(dir);
	if (state.stopped || state.night >= panels.length) {
		console.log("已停止。保留原始账本，需新的独立复核题或新的开发假设。");
		return;
	}
	const { launchBrowser } = await import("./harness/browser.mjs");
	const { run } = await import("./loop/runner.mjs");
	const browser = await launchBrowser();
	try {
		assert.deepEqual(await identity(browser), state.meta, "Build, protocol or browser drift");
		const path = dir + "/" + folder(state.night + 1);
		mkdirSync(path);
		const plan = makePlan(state);
		save(path + "/plan.json", plan);
		console.log("上一轮", state.parent, "候选", plan.weights, "实测", plan.replay.length);
		const stage = async (key, cases, weights) => {
			mkdirSync(path + "/" + key);
			return run(browser, cases, weights, false, path + "/" + key, parallel);
		};
		const changed = bank.filter(q => plan.replay.includes(q.id));
		const rows = applyReplay(state, plan, await stage("replay", changed, plan.weights));
		const panel = state.night;
		save(path + "/panel.json", panel);
		const cases = panels[panel];
		const a = await stage("control", cases, state.weights);
		const b = await stage("candidate", cases, plan.weights);
		const { record, markdown } = finish(state, plan, rows, panel, a, b);
		assert.deepEqual(await identity(browser), state.meta, "Build changed during run");
		writeFileSync(path + "/morning.md", markdown, { flag: "wx" });
		save(path + "/pending.json", record);
		renameSync(path + "/pending.json", path + "/record.json");
		console.log(markdown);
	} finally { await browser.close(); }
}
