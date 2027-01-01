import { summarizeOpportunities,variantRecords } from "./opportunities.mjs";
import { mkdirSync } from "node:fs";
import { launchBrowser } from "../harness/browser.mjs";
import { runInSlots,parseParallel } from "../harness/slots.mjs";
import { generate,visible } from "../variant-cases.mjs";
import { play } from "../variant-engine.mjs";
import { save,digest } from "../loop/collect.mjs";
import { catalog } from "./catalog.mjs";

const [, , dir, parallel] = process.argv;
const book = catalog();
mkdirSync(dir);
save(dir + "/catalog.json",book);
console.log("普通",book.development.length,"汉晋可配牌",book.development.filter(q => q.decks.hanjin === "待复核").length);
// Reuse only development opportunities. Existing variants supply window
// evidence, not extra questions for seat rotations or new optimization axes.
const cases = generate().filter(q => q.partition === "dev" && q.skill === "yongjin");
const browser = await launchBrowser();
try {
	const rows = await runInSlots(cases.length,parseParallel(parallel),async i => {
		const q = cases[i];
		const { calls,visible,action,verdict,rows } = await play(browser,q,"current");
		return { id:q.id, family:q.family, objective:q.rule, calls,visible,action,verdict,rows };
	});
	save(dir + "/yongjin.json",rows);
	save(dir + "/opportunities.json",summarizeOpportunities(variantRecords(rows,visible,digest)));
	console.log(rows.map(r => [r.id,r.action.accepted,r.verdict]));
} finally { await browser.close(); }
