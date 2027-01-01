import { appendFile, mkdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs, isDeepStrictEqual as equal } from "node:util";
import { randomBytes } from "node:crypto";
import { generate, validate } from "./variant-cases.mjs";
import { adapter, versions, play } from "./variant-engine.mjs";
import { read, save, digest } from "./tuning-plan.mjs";
import { experimentBuild } from "./ai-report.mjs";
import { runInSlots, parseParallel } from "./harness/slots.mjs";

const str = { type: "string" };
const { values: v } = parseArgs({ options: { dir: str, freeze: { type: "boolean" }, set: str, id: str, out: str, parallel: str } });
const root = v.dir,
	manifest = join(root, "freeze.json"),
	items = generate();
const build = await experimentBuild();
const policy = Object.fromEntries(
	["yongjin", "gz_guanxing"].map(skill => [skill, versions.map(version => adapter(skill, version).hash)])
);
const method = digest(
	await Promise.all(
		["variant-cases.mjs", "variant-engine.mjs", "skill-audit/audit.mjs", "skill-audit/observe.mjs", "variants.mjs"].map(name =>
			readFile(new URL(name, import.meta.url), "utf8")
		)
	)
);
const frozen = {
	schema: "AI-12D/1",
	host: build.buildCommit,
	fingerprint: build.fingerprint,
	method,
	policy,
	digest: validate(items),
	inventory: items.map(({ id, family, partition, scenario }) => ({ id, family, partition, seed: scenario.seed })),
	blind: "within skill first 20 divergent common windows by salted hash, random left/right; no preference until independently labelled",
	comparison: "before → after; before → current separately; first common legal window per question; no downstream pairing",
};
if (v.freeze) {
	if (build.dirty || build.commit !== build.buildCommit) throw Error("Build a clean host first");
	await mkdir(root, { recursive: true });
	await save(manifest, { ...frozen, commit: build.commit, salt: randomBytes(24).toString("hex") });
	console.log(frozen.digest);
} else {
	const { salt, commit, ...prior } = await read(manifest);
	if (!equal(frozen, prior)) throw Error("Changed host, policy, cases or criteria");
	const selected = items.filter(q => q.partition === v.set && (!v.id || v.id === q.id));
	if (!selected.length) throw Error("Select dev, known or explicit practice with matching id");
	const dir = v.out ?? join(root, v.set);
	await mkdir(dir);
	await appendFile(join(root, "access.jsonl"), JSON.stringify({ time: new Date(), set: v.set, id: v.id, dir, commit }) + "\n");
	const { launchBrowser } = await import("./harness/browser.mjs");
	const browser = await launchBrowser();
	try {
		const jobs = selected.flatMap(item => versions.map(version => ({ item, version })));
		const records = await runInSlots(jobs.length, parseParallel(v.parallel), async index => {
			const { item, version } = jobs[index];
			let data;
			try {
				data = await play(browser, item, version);
			} catch (e) {
				data = { invalid: e.message };
			}
			const file = item.id + "-" + version + ".json";
			await save(join(dir, file), data);
			console.log(file, data.verdict?.status, data.verdict?.reason ?? data.invalid);
			return { file, data, hash: digest(data) };
		});
		const rows = selected.map((item, i) => {
			const group = records.slice(3 * i, 3 * i + 3);
			const reason =
				group.find(r => r.data.invalid)?.data.invalid ??
				(group.every(r => equal(r.data.visible, group[0].data.visible)) ? null : "different visible input");
			if (reason) process.exitCode = 1;
			const { id, family, partition, skill, rule } = item;
			return {
				id,
				family,
				partition,
				skill,
				rule,
				reason,
				rerun:
					"node tests/guozhan/variants.mjs --dir " +
					root +
					" --set " +
					partition +
					" --id " +
					id +
					" --parallel " +
					parseParallel(v.parallel) +
					" --out " +
					join(root, "replay-" + id),
				arms: group.map(({ file, hash, data }) => ({
					file,
					hash,
					calls: data.calls,
					verdict: data.verdict,
					action: data.action,
				})),
			};
		});
		await save(join(dir, "variants.json"), { frozen: digest(prior), browser: browser.version(), rows });
	} finally {
		await browser.close();
	}
}
