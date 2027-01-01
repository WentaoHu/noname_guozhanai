import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { pathToFileURL } from "node:url";
import { experimentBuild } from "./ai-report.mjs";
import { fixtures } from "./benchmark-report.mjs";
import { pairedPlan } from "./paired-plan.mjs";
import { protocol } from "./paired-stats.mjs";
import { digest, read, save } from "./tuning-plan.mjs";

export async function questionVersion() {
	const files = [
		"benchmark-report",
		"team-report",
		"harness/benchmark-cases",
		"harness/benchmark-game",
		"harness/team-cases",
		"harness/team-game",
		"harness/ai-experiment",
		"paired-report",
		"paired-stats",
	];
	return digest(await Promise.all(files.map(f => readFile(new URL(f + ".mjs", import.meta.url), "utf8"))));
}
export const modes = { fixed: null, "1v1": 4, "1v2": 4, "1v1v1": 4, "2v2": 12, mixed: 2, focal: 2 };
export async function freeze(v) {
	const { baseline: strategy, candidate: compare, browser } = v;
	if (!strategy || !compare || !browser) throw Error("Specify --baseline, --candidate and --browser");
	const build = await experimentBuild();
	if (!build.buildCommit || build.commit !== build.buildCommit || build.dirty) throw Error("Use a clean, identified build");
	const plans = [],
		seed = Number(v.seed ?? 521),
		parallel = Number(v.parallel ?? 5);
	for (const mode of new Set((v.modes ?? "fixed,1v1,1v2,1v1v1,2v2,mixed").split(","))) {
		if (!Object.hasOwn(modes, mode)) throw Error("Unknown mode");
		const games = modes[mode] ?? undefined,
			aa = strategy === compare;
		const config = { mode, games, seed, aa, strategy, compare, deck: "normal", timeout: 600000 };
		const paired = ["mixed", "focal"].includes(mode);
		const jobs = paired ? await pairedPlan(config, parallel) : fixtures(config);
		const scope = paired ? jobs : jobs.map(j => j.benchmark);
		plans.push({
			config,
			scope,
			pool: paired ? "public" : "standard fixed seats",
			adaptation: false,
			command: [
				"node",
				"tests/guozhan/benchmark.mjs",
				"--mode",
				mode,
				"--strategy",
				strategy,
				"--compare",
				compare,
				"--seed",
				seed,
				"--parallel",
				parallel,
				"--timeout",
				config.timeout,
				...(games ? ["--games", games] : []),
				...(aa ? ["--aa"] : []),
			].join(" "),
		});
	}
	const attachments = {};
	for (const [key, name] of [
		["experiment", "experiment.json"],
		["observe", "observed.json"],
	])
		if (v[key]) {
			const file = join(v[key], name),
				source = await read(file);
			attachments[key] = { file, hash: digest(source), build: source.build ?? source.settings.build };
		}
	return {
		schema: "AI-12C/1",
		build,
		browser,
		parallel,
		questionVersion: await questionVersion(),
		strategy,
		compare,
		plans,
		attachments,
		protocol,
		directions: { success: 1, error: -1, points: 1, latency: -1 },
		budget: "AI-02 default, paired play frozen clock, fixed list",
		environment: { node: process.version, platform: process.platform },
	};
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	const { values: v } = parseArgs({
		options: Object.fromEntries(
			["baseline", "candidate", "browser", "parallel", "seed", "modes", "experiment", "observe", "out"].map(k => [
				k,
				{ type: "string" },
			])
		),
	});
	const m = await freeze(v);
	await save(v.out, m);
	for (const p of m.plans) console.log(p.command);
}
