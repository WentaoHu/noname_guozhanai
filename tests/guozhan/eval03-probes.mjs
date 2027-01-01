// Exercise the real callers. Each invocation gets a fresh page. The native
// control has no source overlay and disables the additions via the engine hook.
import assert from "node:assert/strict";
import { parseArgs } from "node:util";
import { launchBrowser } from "./harness/browser.mjs";
import { createDiagnostics } from "./harness/diagnostics.mjs";
import { runPage } from "./harness/scenario-page.mjs";
import { parseParallel, runInSlots } from "./harness/slots.mjs";
import { commonSources, commonPolicy, serveCommon } from "./common-refs.mjs";

const { values } = parseArgs({ options: { parallel: { type: "string" } } });
const policies = { A: commonPolicy("B1", true), B: commonPolicy("B2") };
const sources = commonSources(policies, "frozen");
const cases = [
	["AI-16A", "back"], ["AI-16B", "protect"],
	["AI-17A", "hold"], ["AI-17A", "discard"], ["AI-17A", "respond"], ["AI-17B", "protect"],
	["AI-18A", "lionDamaged"], ["AI-18B", "spare"],
	["AI-19A", "peach", "legacy", 2],
	["AI-SUPPORT", "rende ready", "rende legacy"], ["AI-SUPPORT", "chiyuan ready", "chiyuan legacy"],
	["AI-SUPPORT", "overflow limit", "overflow limitLegacy"],
];
const browser = await launchBrowser();
try {
	const jobs = cases.flatMap(c => ["B1", "off", "B2"].map(version => [version, ...c]));
	// AI-19B's follow-up requires AI-19A. The old per-feature control
	// disables only 19B and keeps 19A, so it is not a B1 seat.
	jobs.push(["B2", "AI-19B", "future", null, 2], ["native", "AI-19B", "legacyB", null, 2]);
	const rows = await runInSlots(jobs.length, parseParallel(values.parallel), async index => {
		const [version, key, name, old = name + " 回退", seat = 1] = jobs[index];
		const support = key === "AI-SUPPORT";
		const file = support ? "support" : key.startsWith("AI-19") ? "ai19" : key.toLowerCase().replace("-", "");
		const { scenarios } = await import("./rules/" + file + ".test.mjs");
		const enabled = version === "B2";
		const full = (support ? "CommonSupport" : key) + " " + (enabled || version === "native" ? name : old);
		const scenario = scenarios.find(s => s.name === full);
		assert.ok(scenario, full);
		const overlay = enabled || version === "B1";
		const commonProbe = scenario.players.map((_, i) => enabled && i === seat - 1 ? "B2" : "B1");
		const page = await browser.newPage({ serviceWorkers: "block" });
		try {
			const data = { ...scenario, commonProbe, b2Host: true, nativeOff: version === "off" };
			const { audit, final } = await runPage(page, data, [], createDiagnostics(100), 60000, false, true,
				overlay ? (page, origin) => serveCommon(page, sources, origin) : undefined).catch(async error => {
					// Still compare snapshots after a failed performance check.
					// Never turn a failed scenario into a successful exit.
					console.error(full, version, error);
					process.exitCode = 1;
					return page.evaluate(() => window.report);
				});
			assert.deepEqual(audit.errors, []);
			const gate = audit.seats[seat - 1].switches[key];
			if (overlay) {
				assert.ok(gate.calls > 0);
				for (const row of audit.seats) for (const g of Object.values(row.switches)) {
					assert.equal(g.enabled, row.seat === seat && enabled ? g.calls : 0);
				}
			}
			console.log(full, version, seat, gate, final[seat - 1].useTargets);
			return final;
		} catch (error) {
			console.error(full, version, error);
			return null;
		} finally { await page.close(); }
	});
	assert.ok(rows.every(Boolean));
	for (let i = 0; i < cases.length * 3; i += 3) {
		assert.deepEqual(rows[i], rows[i + 1], jobs[i].join(" "));
		assert.notDeepEqual(rows[i], rows[i + 2], jobs[i].join(" "));
	}
	assert.notDeepEqual(rows.at(-2), rows.at(-1));
	console.log("Compared snapshots for", cases.length, "B1 / native off / B2 triples and AI-19B follow-up");
} finally { await browser.close(); }
