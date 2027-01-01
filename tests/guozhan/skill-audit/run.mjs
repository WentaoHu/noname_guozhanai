import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { launchBrowser, origin, serveGuozhan } from "../harness/browser.mjs";
import { publicPacks } from "../public-roster.mjs";
import { cases, skills } from "./cases.mjs";

const dir = "test-results/ai-02e";
const perspectivePacks = new Set([
	"guozhan_default", "guozhan_han", "guozhan_hanjin_jin", "guozhan_zhen", "guozhan_shi", "guozhan_bian", "guozhan_quan",
]);

function perspectiveTotals(generals, registry) {
	const reached = new Set();
	function visit(id) {
		if (reached.has(id)) return;
		reached.add(id);
		const skill = registry[id];
		for (const child of [...skill.children, ...(skill.derived ?? []), ...(skill.inherit ? [skill.inherit] : [])]) visit(child);
	}
	for (const general of generals) general.skills.forEach(visit);
	const scores = [...reached].flatMap(id => registry[id].scores ?? []);
	return {
		generals: generals.length, skills: reached.size,
		scoredSkills: scores.filter(score => score.player != null || score.target != null || score.dynamicResult).length,
		targetFunctions: scores.filter(score => score.targetType === "function").length,
		playerFunctions: scores.filter(score => score.playerType === "function").length,
		dynamicBackups: scores.filter(score => score.dynamicBackup).length,
	};
}

await mkdir(dir, { recursive: true });
const browser = await launchBrowser();
async function run(scenario, skill, includeScores = false) {
	const page = await browser.newPage({ serviceWorkers: "block" });
	const errors = [];
	try {
		await serveGuozhan(page, "skill-audit/entry.mjs");
		page.on("pageerror", e => errors.push(e.stack));
		page.on("dialog", async dialog => { errors.push(dialog.message()); await dialog.dismiss(); });
		await page.addInitScript(({ scenario, skill, packs, includeScores }) => {
			localStorage.setItem("gplv3_noname_alerted", "true");
			localStorage.setItem("noname_0.9_loadtime", "60000");
			window.scenario = scenario;
			window.packs = packs;
			window.includeScores = includeScores;
			window.observeSkill = skill;
			let state = scenario?.seed ?? 0;
			window.resetRandom = () => { state = scenario?.seed ?? 0; window.calls = 0; };
			window.resetRandom();
			Math.random = () => {
				window.calls++;
				state = (Math.imul(1664525, state) + 1013904223) >>> 0;
				return state / 4294967296;
			};
		}, { scenario, skill, includeScores, packs: scenario ? null : publicPacks });
		await page.goto(origin + "/");
		await page.locator('#splash > div[link="guozhan"]').click();
		await page.waitForFunction(() => window.audit, null, { timeout: 45000 });
		const data = await page.evaluate(() => window.audit);
		assert.deepEqual(errors, []);
		if (data.error) throw Error(data.error);
		return data;
	} catch (error) {
		console.error(scenario?.name, errors);
		throw error;
	} finally {
		await page.close();
	}
}

try {
	const selected = process.argv.slice(2);
	const times = {};
	if (selected.includes("perspective")) {
		const registry = await run(null, null, true);
		const totals = {
			publicPool: perspectiveTotals(registry.generals, registry.skills),
			standardAndFormation: perspectiveTotals(registry.generals.filter(general => perspectivePacks.has(general.pack)), registry.skills),
		};
		await writeFile(dir + "/perspective.json", JSON.stringify({ ...registry, totals }, null, 2));
		console.log(totals);
	}
	if (!selected.length || selected.includes("index")) {
		const registry = await run();
		await writeFile(dir + "/registry.json", JSON.stringify(registry));
		console.log("Registered", registry.generals.length, Object.keys(registry.skills).length);
	}
	for (const [id, scenario] of cases) {
		if (selected.length && !selected.includes(id)) continue;
		const start = performance.now();
		const plain = await run(scenario);
		const middle = performance.now();
		const { events, ...observed } = await run(scenario, skills[id[0]]);
		assert.deepEqual(observed, plain, id);
		await writeFile(dir + "/" + id + ".json", JSON.stringify({ events, ...observed }, null, 2));
		times[id] = [Math.round(middle - start), Math.round(performance.now() - middle)];
		console.log(id, "matched, ms off/on", ...times[id]);
	}
	if (!selected.length) await writeFile(dir + "/times.json", JSON.stringify(times));
} finally {
	await browser.close();
}
