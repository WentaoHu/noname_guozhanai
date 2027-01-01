// Run existing positive and rollback fixtures through the paired overlay.
// The tested seat alone changes. Probe the native disabled switches in a
// third fresh page, never by replaying a live action in the same game.
import assert from "node:assert/strict";
import { parseArgs } from "node:util";
import { launchBrowser } from "./harness/browser.mjs";
import { createDiagnostics } from "./harness/diagnostics.mjs";
import { runPage } from "./harness/scenario-page.mjs";
import { parseParallel, runInSlots } from "./harness/slots.mjs";
import { commonSources, commonPolicy, serveCommon } from "./common-refs.mjs";

const { values } = parseArgs({ options: { parallel: { type: "string" } } });
const sources = commonSources({ A: commonPolicy("A0"), B: commonPolicy("B1") });
const cases = [
	["14", "331 前座连弩", 1, "evaluate"],
	["14B", "bot", 2, "saveScore"],
	["14B", "relay", 2, "saveScore"],
	["14B", "印无懈 spent", 2, "protectReserve"],
	["14B", "仁德转杀 false", 1, "relay"],
	["15", "431 save", 2, "saveScore"],
	["15", "332 藏将蓄牌", 1, "reveal"],
	["15", "321 制衡", 1, "evaluate"],
];
const browser = await launchBrowser();
try {
	const rows = await runInSlots(cases.length * 3, parseParallel(values.parallel), async index => {
		const [id, name, seat, key] = cases[Math.floor(index / 3)];
		const version = ["A0", "off", "B1"][index % 3];
		const { scenarios } = await import("./rules/ai" + id.toLowerCase() + ".test.mjs");
		const scenario = scenarios.find(s => s.name === "AI-" + id + " " + name + (version === "B1" ? "" : " 回退"));
		const commonProbe = scenario.players.map((_, i) => i === seat - 1 && version !== "A0" ? "B1" : "A0");
		const page = await browser.newPage({ serviceWorkers: "block" });
		try {
			const { audit, final } = await runPage(page, { ...scenario, commonProbe, disabled: version === "off" },
				[], createDiagnostics(100), 30000, false, false, (page, origin) => serveCommon(page, sources, origin));
			assert.deepEqual(audit.errors, []);
			const call = audit.seats[seat - 1].modules[key];
			assert.equal(call.actual, commonProbe[seat - 1]);
			console.log(id, name, version, seat, key, call.calls, call.applied);
			return final;
		} catch (error) {
			console.error(id, name, version, error);
			return null;
		} finally { await page.close(); }
	});
	for (let i = 0; i < rows.length; i += 3) {
		assert.ok(rows.slice(i, i + 3).every(Boolean), cases[i / 3].join(" "));
		assert.deepEqual(rows[i], rows[i + 1]);
	}
	console.log("Verified", cases.length, "historical / disabled / candidate triples");
} finally { await browser.close(); }
