import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { opportunities } from "./skill-audit/audit.mjs";
import { assess, visible, decision } from "./variant-cases.mjs";
import { digest } from "./tuning-plan.mjs";

const sources = {
	before: ["1a2f08252643e3ddad3e7bbd0e8be0e3fe410c8c", "7a62de25b0feb369565b176baa682d851b12e99c"],
	after: ["e07835f20dbcc9d99063663fb33c2f38db83aa5b", "be3f9a16770b8aa92118020c0e338d56e896bf3b"],
};
export const versions = ["before", "after", "current"];
// Only the audited literals from the two parents of the #208 comparison.
// Preserve the running engine's skill registration, translations and rules.
export function adapter(skill, version) {
	const y = skill === "yongjin";
	let init = "",
		blob = "host";
	if (version !== "current") {
		blob = sources[version][y ? 0 : 1];
		const raw = execFileSync("git", ["cat-file", "blob", blob], { encoding: "utf8", maxBuffer: 4e6 });
		const start = raw.indexOf("\n\t" + skill + ": {"),
			end = raw.indexOf("\n\t" + (y ? "decadexuanfeng" : "gz_cangji") + ":", start);
		if (start < 0 || end <= start) throw Error("Missing reviewed skill");
		init =
			"const original={" +
			raw.slice(start, end) +
			"}." +
			skill +
			"; target.content=original.content;" +
			(y
				? "target.ai.result.player=original.ai.result.player;target.planMoves=original.planMoves;"
				: "target.arrange=original.arrange;");
	}
	const code = `import {lib,game,get,ui,ai,_status} from "noname";
 import {isAlly} from "/mode/guozhan/src/ai/queries.js";
 export function install(){
 const target=lib.skill.${skill};
 ${init}
 window.policyCalls=0;
 const holder=${y ? "target.ai.result" : "target"}, key="${y ? "player" : "content"}", run=holder[key];
 holder[key]=${y ? "" : "async "}function(...args){window.policyCalls++;return run.apply(this,args)};
 }`;
	return { blob, code, hash: digest(code) };
}
export async function play(browser, item, version) {
	const { serveGuozhan, origin } = await import("./harness/browser.mjs");
	const page = await browser.newPage({ serviceWorkers: "block" }),
		errors = [];
	const { scenario, skill, id } = item;
	const { blob, code, hash } = adapter(skill, version);
	try {
		const entry = await readFile(new URL("./skill-audit/entry.mjs", import.meta.url), "utf8");
		await serveGuozhan(page, "skill-audit/entry.mjs");
		await page.route(origin + "/tests/skill-audit/entry.mjs", route =>
			route.fulfill({
				contentType: "text/javascript",
				body:
					'import {install} from "./adapter.mjs";\n' +
					entry.replace("window.resetRandom();", "install(); window.resetRandom();"),
			})
		);
		await page.route(origin + "/tests/skill-audit/adapter.mjs", route =>
			route.fulfill({ contentType: "text/javascript", body: code })
		);
		page.on("pageerror", e => errors.push(e.stack));
		page.on("dialog", async d => {
			errors.push(d.message());
			await d.dismiss();
		});
		await page.addInitScript(
			({ scenario, skill }) => {
				localStorage.setItem("gplv3_noname_alerted", "true");
				localStorage.setItem("noname_0.9_loadtime", "90000");
				window.scenario = scenario;
				window.observeSkill = skill;
				let state;
				window.resetRandom = () => {
					state = scenario.seed;
					window.calls = 0;
				};
				window.resetRandom();
				Math.random = () => {
					window.calls++;
					state = (Math.imul(1664525, state) + 1013904223) >>> 0;
					return state / 4294967296;
				};
			},
			{ scenario, skill }
		);
		await page.goto(origin + "/");
		await page.locator('#splash > div[link="guozhan"]').click();
		await page.waitForFunction(() => window.audit, null, { timeout: 60000 });
		const { data, calls } = await page.evaluate(() => ({ data: window.audit, calls: window.policyCalls }));
		if (data.error || errors.length || !calls) throw Error(data.error || errors.join("\n") || "No policy calls");
		const rows = opportunities(id, skill, data.events);
		if (!rows[0]?.legal) throw Error("Missing legal window");
		return {
			version,
			blob,
			hash,
			calls,
			rows,
			visible: visible(rows[0]),
			action: decision(rows[0]),
			verdict: assess(item, data, rows),
			data,
		};
	} finally {
		await page.close();
	}
}
