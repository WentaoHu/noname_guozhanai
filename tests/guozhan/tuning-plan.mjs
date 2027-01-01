import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { isDeepStrictEqual as equal } from "node:util";
import { defaults, policyFor } from "./harness/tuning-policy.mjs";
import { pairedPlan } from "./paired-plan.mjs";
import { protocol } from "./paired-stats.mjs";
import { DEFAULT_MS, NODE_LIMIT } from "../../apps/core/mode/guozhan/src/ai/planner/search.js";
import { splitSeeds } from "./tuning.mjs";

export const digest = value => createHash("sha256").update(JSON.stringify(value)).digest("hex");
export const read = async file => JSON.parse(await readFile(file, "utf8"));
export const save = (file, value) => writeFile(file, JSON.stringify(value, null, 2) + "\n", { flag: "wx" });

// Re-audit the parameter map and planner budget if the built modules change.
const reviewed = {
	"strategy/focus": "903223a60bd703af8068a06c791c4d6c580bd9c1e2ce9d109a5762c90df02223",
	"draft/selection": "f8270ca65bc06ad57b1ab5823583fbee6ad1e89f23489eff854b7f9ded34c32f",
	"planner/index": "4da5f2b07d9eb9a32f9656d5fabb9ff3dd1d2550eb2e129ffafd279f15bbc31a",
	"planner/search": "e388e4e6402987a9c025d91a6fe2841ab9eba70577a3ab80092a614881fabb51",
};

export async function checkDefaults(root) {
	for (const [path, expected] of Object.entries(reviewed)) {
		const code = await readFile(join(root, path + ".js"), "utf8");
		const actual = createHash("sha256").update(code.replaceAll("\r\n", "\n")).digest("hex");
		if (actual !== expected) throw Error("Review AI-12 defaults and budgets for " + path);
	}
}

export async function plan(options, build, browser, source) {
	const { groups, stage, axes, rounds, parallel, seed, deck, packs } = options;
	if (!Number.isSafeInteger(groups) || groups < 5 || groups % 5) throw Error("Expected groups divisible by 5");
	if (!Number.isInteger(rounds) || rounds < 1 || rounds > 10) throw Error("Expected 1 to 10 rounds");
	for (const key of axes) policyFor(stage, { [key]: defaults[stage]?.[key] });
	// Generate the opening schedule once. Assignment IDs are bound only
	// when an actual challenger has been selected for this partition.
	const { config, fixtures } = await pairedPlan({ mode: "mixed", aa: true, games: groups * 2, seed, stage,
		deck, packs, "no-adaptation": options["no-adaptation"], timeout: 600000 }, parallel);
	const schedule = fixtures.map(({ group, leg, seed, sides }) => ({ group, leg, seed, sides }));
	const split = splitSeeds(schedule);
	return { schema: "AI-12/1", build, browser, source, protocol, options, config, schedule, split,
		frozen: { reviewed, baseline: defaults[stage], difficulty: 2, depth: 2, beam: 4, setupDepth: 4, setupNodeLimit: NODE_LIMIT, deadlineMs: DEFAULT_MS, plannerClock: "frozen",
			step: 0.1, range: [0.5, 1.5], shortlist: 2, objective: "paired points, safety and p95 veto",
			guards: "no confirmed B errors, minGroups paired labels per metric on holdout" } };
}

export function batchFor(manifest, partition, seeds, candidate) {
	if (!Object.hasOwn(manifest.split, partition) || !equal(seeds, manifest.split[partition])) throw Error("Wrong partition");
	const { build, browser, source, schedule, config: template } = manifest;
	if (!equal(policyFor(template.stage, candidate.weights), candidate) || equal(candidate.weights, defaults[template.stage])) throw Error("Invalid challenger");
	const policies = { A: template.policies.A, B: { ...candidate, source: source.adapter } };
	const selected = new Set(seeds);
	const fixtures = schedule.filter(f => selected.has(f.seed)).map(f => ({
		...f, assignments: f.sides.map(side => policies[side].id),
		rerun: "node tests/guozhan/tune.mjs --replay <experiment> # " + partition + "/" + candidate.id + " group " + f.group,
	}));
	const config = { ...template, games: fixtures.length, policies, compare: candidate.id, aa: false,
		difficulty: manifest.frozen.difficulty, experiment: digest(manifest), partition };
	return { schema: "AI-02D/1", build, browser, config, protocol, fixtures };
}

// An exclusive per-seed ledger prevents reusing a holdout across invocations,
// including a changed offset, group count or partition boundary.
export async function reserve(root, split, experiment) {
	const dir = join(root, "tuning-seeds");
	await mkdir(dir, { recursive: true });
	for (const [partition, seeds] of Object.entries(split)) {
		for (const seed of seeds) {
			try {
				await save(join(dir, seed + ".json"), { partition, experiment });
			} catch (error) {
				if (error.code !== "EEXIST") throw error;
				const previous = await read(join(dir, seed + ".json"));
				if (partition === "holdout" || previous.partition === "holdout") throw Error("Previously used seed " + seed + ", choose a fresh holdout");
			}
		}
	}
}
