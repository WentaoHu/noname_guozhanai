import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { limited, limitedReview } from "./limited.mjs";
import { defaults } from "./policy.mjs";
import { verifyRows, compare, rank, proposeTiming } from "./search.mjs";
import { digest, identity, read, save } from "./collect.mjs";

const [mode, dir, parallel] = process.argv.slice(2);
const protocol = "loop01-player-v1";
const axes = ["reserve", "urgent", "full", "opening"];
assert.ok(dir && ["run", "check"].includes(mode));
const file = dir + "/audit.json";
const browser = mode === "run" ? await (await import("../harness/browser.mjs")).launchBrowser() : null;
try {
	const data = browser ? { protocol, meta: await identity(browser), stages: {} } : read(file);
	if (browser) mkdirSync(dir);
	const { stages, meta } = data;
	async function sample(name, cases, weights, baseline) {
		if (browser) {
			mkdirSync(dir + "/" + name);
			const { run } = await import("./runner.mjs");
			stages[name] = await run(browser, cases, weights, !baseline, dir + "/" + name, Number(parallel));
		}
		const rows = stages[name];
		verifyRows(cases, rows, weights, baseline);
		for (const [i,r] of rows.entries()) {
			const attack = cases[i].skill === "gz_qun_xiaoni";
			assert.equal(r.perspective, attack ? "player" : "target");
			assert.ok(attack ? Number.isFinite(r.order) : r.order === null);
		}
		return rows;
	}
	const before = await sample("base", limited, defaults);
	const plan = proposeTiming(limited, before, defaults, axes);
	const changed = limited.flatMap((q,i) => rank(before[i], plan.weights) !== before[i].selected ? [i] : []);
	const after = before.slice();
	const replay = await sample("changed", changed.map(i => limited[i]), plan.weights, changed.map(i => before[i]));
	changed.forEach((i,j) => after[i] = replay[j]);
	const control = await sample("control", limitedReview, defaults);
	const candidate = await sample("candidate", limitedReview, plan.weights, control);
	const summary = { plan, dev: compare(limited,before,after), review: compare(limitedReview,control,candidate),
		input: digest([limited, limitedReview]), raw: digest([meta, stages]) };
	if (browser) save(file, { ...data, summary });
	else assert.deepEqual(data, { protocol, meta, stages, summary });
	console.log(JSON.stringify(summary));
} finally { await browser?.close(); }
