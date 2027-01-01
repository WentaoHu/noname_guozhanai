import { mkdir, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { pathToFileURL } from "node:url";
import { experimentBuild } from "./ai-report.mjs";
import { pairedPlan } from "./paired-plan.mjs";
import { protocol } from "./paired-stats.mjs";
import { commonSources } from "./common-refs.mjs";

export const design = {
	id: "EVAL-A0-B1/1", parallel: 5, timeout: 600000, maxSeconds: 21600,
	aaMinimum: 20, minPilot: 20, expected: 0.04, halfWidth: 0.01,
	safety: ["missedKill", "missedRescue", "friendlyFire"], bilateralGroups: 50, labels: 100,
	plan: [
		["normal", "A0", 731011, 20], ["normal", "B1", 731011, 20],
		["hanjin", "A0", 731021, 20], ["hanjin", "B1", 731021, 20],
		["normal", "mixed", 731012, 24], ["normal", "focal", 731013, 24],
		["hanjin", "mixed", 731022, 24], ["hanjin", "focal", 731023, 24],
	],
};

// EVAL-03. The wall-clock cells intentionally reuse the first frozen
// assignment. Complete both decks' self checks before either comparison.
export const integratedDesign = {
	...design, id: "EVAL-B1-B2/2", maxSeconds: 7200, aaMinimum: 2,
	plan: [["B1", "B2"], ["mixed", "focal"]].flatMap(arms =>
		["frozen", "wall"].flatMap(clock => ["normal", "hanjin"].flatMap(deck =>
			arms.map(arm => {
				const base = deck === "normal" ? 763011 : 763021;
				const offset = { mixed: 1, focal: 2 }[arm] ?? 0;
				return [deck, arm, base + offset, clock === "wall" ? 1 : [2, 4, 8][offset], clock];
			})))),
};

export const previousDesign = { ...integratedDesign, id: "EVAL-B1-B2/1" };

export async function freeze(build, browser, study = design) {
	const current = study === integratedDesign || study === previousDesign;
	const batches = {};
	for (const [deck, arm, seed, pairs, clock] of study.plan) {
		const aa = arm !== "mixed" && arm !== "focal";
		const { config, fixtures } = await pairedPlan({
			mode: aa ? "mixed" : arm, aa, strategy: aa ? arm : current ? "B1" : "A0", compare: aa ? arm : current ? "B2" : "B1",
			"b2-host": current, previousPilot: study === previousDesign, "wall-clock": clock === "wall",
			games: pairs * 2, seed, deck, packs: deck === "hanjin" ? "public-jin" : "public", timeout: study.timeout,
		}, study.parallel);
		config.diagnostics = current ? 4 : 2;
		batches[[deck, arm, clock].filter(Boolean).join("-")] = { schema: "AI-02D/1", build, browser, config, protocol, fixtures };
	}
	return { design: study, batches };
}

async function run() {
	const { values } = parseArgs({ options: { b2: { type: "boolean" }, out: { type: "string" }, parallel: { type: "string" } } });
	if (Number(values.parallel) !== design.parallel || !values.out) throw Error("Expected --parallel 5 --out <fresh-directory>");
	const { launchBrowser } = await import("./harness/browser.mjs");
	const { runBatch } = await import("./paired-run.mjs");
	const build = await experimentBuild();
	if (!build.commit || build.dirty || build.commit !== build.buildCommit) throw Error("Prepare clean frozen build first");
	const dir = resolve(values.out);
	await mkdir(dir);
	const browser = await launchBrowser();
	try {
		const plan = await freeze(build, browser.version(), values.b2 ? integratedDesign : design);
		await writeFile(join(dir, "plan.json"), JSON.stringify(plan, null, 2), { flag: "wx" });
		const end = Date.now() + plan.design.maxSeconds * 1000;
		for (const [key, manifest] of Object.entries(plan.batches)) {
			if (Date.now() >= end) throw Error("Budget exhausted, retain all assignments");
			const path = join(dir, key);
			await mkdir(path);
			console.log("START", key, new Date().toISOString());
			await runBatch(browser, manifest, commonSources(manifest.config.policies, manifest.config.plannerClock), path);
		}
	} finally { await browser.close(); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) await run();
