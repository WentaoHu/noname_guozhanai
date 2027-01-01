import { parseArgs, isDeepStrictEqual as equal } from "node:util";
import { mkdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { experimentBuild } from "./ai-report.mjs";
import { parseParallel } from "./harness/slots.mjs";
import { replayBatch } from "./paired-replay.mjs";
import { checkDefaults, plan, batchFor, digest, read, reserve, save } from "./tuning-plan.mjs";
import { evaluate, search, release } from "./tuning.mjs";

const string = { type: "string" };
const { values } = parseArgs({ options: { groups: string, rounds: string, seed: string, parallel: string,
	stage: string, axes: string, deck: string, packs: string, "no-adaptation": { type: "boolean" }, replay: string, reviews: string } });
const root = join("test-results", "guozhan");
const replay = values.replay;
const dir = replay ?? join(root, "tuning-" + new Date().toISOString().replaceAll(":", "-"));
const file = name => join(dir, name + ".json");
const fingerprint = async paths => digest(await Promise.all(paths.map(p => readFile(new URL(p, import.meta.url), "utf8"))));
const source = {
	adapter: await fingerprint(["harness/opening-hooks.mjs", "harness/tuning-policy.mjs", "harness/paired-game.mjs", "harness/ai-experiment.mjs"]),
	method: await fingerprint(["tuning.mjs", "tuning-review.mjs", "tuning-plan.mjs", "tune.mjs", "paired-report.mjs", "paired-stats.mjs", "paired-plan.mjs", "paired-run.mjs", "paired-replay.mjs"]),
};

async function prepare(browser) {
	if (replay) {
		if (Object.keys(values).some(key => !["replay", "reviews"].includes(key))) throw Error("Replay uses only frozen options");
		const stored = await read(file("experiment"));
		const expected = await plan(stored.options, stored.build, stored.browser, source);
		if (!equal(stored, expected)) throw Error("Changed experiment, source or protocol");
		return stored;
	}
	if (values.reviews) throw Error("Reviews are offline only");
	const stage = values.stage ?? "play";
	const options = { stage, groups: Number(values.groups ?? 10), rounds: Number(values.rounds ?? 1),
		seed: Number(values.seed ?? 521), parallel: parseParallel(values.parallel),
		axes: (values.axes ?? (stage === "draft" ? "synergy" : "slashScale")).split(","),
		packs: values.packs ?? "public", deck: values.deck ?? "normal", "no-adaptation": !!values["no-adaptation"] };
	await checkDefaults("dist/web/mode/guozhan/src/ai");
	const build = await experimentBuild();
	if (!build.commit || build.commit !== build.buildCommit) throw Error("Build this checkout first");
	const manifest = await plan(options, build, browser.version(), source);
	await reserve(root, manifest.split, dir);
	await save(file("experiment"), manifest);
	return manifest;
}

async function run(browser) {
	const manifest = await prepare(browser);
	const { options, split } = manifest;
	const compareOrStore = async (name, value) => {
		if (replay) {
			if (!equal(await read(file(name)), value)) throw Error("Replay mismatch: " + name);
		} else await save(file(name), value);
	};
	const batches = [], openings = new Map();
	async function objective(partition, seeds, candidate) {
		const batch = batchFor(manifest, partition, seeds, candidate);
		const path = join(dir, partition + "-" + candidate.id);
		let summary;
		if (replay) {
			({ summary } = await replayBatch(path, batch));
		} else {
			const { runBatch } = await import("./paired-run.mjs");
			await mkdir(path);
			summary = await runBatch(browser, batch, new Map(), path);
		}
		for (const group of summary.groups) {
			if (group.reason) continue;
			if (openings.has(group.seed) && openings.get(group.seed) !== group.opening) throw Error("Opening drift for seed " + group.seed);
			openings.set(group.seed, group.opening);
		}
		const result = evaluate(summary, [], candidate.weights);
		if (summary.validPairs !== seeds.length) process.exitCode = 1;
		batches.push({ partition, id: candidate.id, path, summary });
		return result;
	}
	const development = await search(options.axes, { ...options, train: split.train, validation: split.validation }, objective);
	await compareOrStore("development", development);
	const { ranking, finalists, history, eligible, candidate } = development;
	const stable = rows => rows.map(({ id, delta, interval, validPairs, rejected }) => ({ id, delta, interval, validPairs, rejected }));
	const frozen = { manifest: digest(manifest), development: digest([stable(ranking), stable(finalists), history]), candidate, eligible };
	await compareOrStore("candidate", frozen);
	const holdout = frozen.candidate && await objective("holdout", split.holdout, frozen.candidate);
	const report = { frozen, holdout, ...release(frozen, holdout) };
	await compareOrStore("release", report);
	if (values.reviews) {
		const { review } = await import("./tuning-review.mjs");
		console.log(JSON.stringify(await review(batches, frozen, await read(values.reviews)), null, 2));
	} else console.log(JSON.stringify(report, null, 2));
}

if (replay) await run();
else {
	await mkdir(root, { recursive: true });
	await mkdir(dir);
	console.log(dir);
	const { launchBrowser } = await import("./harness/browser.mjs");
	const browser = await launchBrowser();
	try {
		await run(browser);
	} catch (error) {
		await save(file("failure"), { options: values, reason: error.message });
		throw error;
	} finally {
		await browser.close();
	}
}
