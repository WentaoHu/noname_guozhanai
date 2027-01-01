import { launchBrowser, origin, serveGuozhan } from "../harness/browser.mjs";
import { publicPacks } from "../public-roster.mjs";
const browser = await launchBrowser();
try {
	const page = await browser.newPage({ serviceWorkers: "block" });
	await serveGuozhan(page, "skill-audit/entry.mjs");
	await page.addInitScript(packs => {
		localStorage.setItem("gplv3_noname_alerted", "true");
		localStorage.setItem("noname_0.9_directstart", "true");
		window.packs = packs;
	}, publicPacks);
	await page.goto(origin + "/");
	await page.waitForFunction(() => window.audit);
	const data = await page.evaluate(async () => {
		const { lib, get } = await import("/noname.js");
		const { generals, error } = window.audit;
		if (error) throw Error(error);
		const skills = generals.flatMap(g => g.skills.filter(id => lib.skill[id]?.limited).map(id =>
			[g.id, get.translation(g.id), id, get.translation(id), lib.skill[id].enable || "trigger", g.pack]));
		return { count: generals.length, skills };
	});
	console.log(JSON.stringify(data, null, 2));
} finally { await browser.close(); }
