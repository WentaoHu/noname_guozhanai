import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { bank, panels } from "./bank.mjs";
import { defaults } from "./policy.mjs";
import { fingerprint } from "../web-build.mjs";

export const digest = value => createHash("sha256").update(JSON.stringify(value)).digest("hex");
export const read = path => JSON.parse(readFileSync(path));
export const save = (path, value) => writeFileSync(path, JSON.stringify(value), { flag: "wx" });
export async function identity(browser) {
	const files = ["loop/curriculum", "loop/limited", "loop/timing", "loop/families", "loop/bank", "loop/grade", "loop/policy", "loop/play", "loop/runner", "harness/game", "harness/scenario-page", "harness/player", "harness/browser", "harness/cards"];
	return { web: await fingerprint("dist/web"), engine: read("dist/web/build-version.json").commit,
		browser: browser.version(), bank: digest(bank), panels: panels.map(digest),
		source: digest(files.map(f => readFileSync(new URL("../" + f + ".mjs", import.meta.url), "utf8"))) };
}
export async function collect(dir, parallel) {
	mkdirSync(dir, { recursive: true });
	mkdirSync(dir + "/reference");
	const { run } = await import("./runner.mjs");
	const { launchBrowser } = await import("../harness/browser.mjs");
	const browser = await launchBrowser();
	try {
		const meta = await identity(browser);
		save(dir + "/freeze.json", meta);
		console.log("冻结题库和判据", meta);
		const rows = await run(browser, bank, defaults, true, dir + "/reference", parallel);
		save(dir + "/ready.json", { reference: digest(rows), meta: digest(meta) });
	} finally { await browser.close(); }
}
