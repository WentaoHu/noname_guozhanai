import { mkdirSync } from "node:fs";
import { launchBrowser } from "../harness/browser.mjs";
import { run } from "../loop/runner.mjs";
import { defaults } from "../loop/policy.mjs";
import { save } from "../loop/collect.mjs";
import { verifyRows } from "../loop/search.mjs";
import { sample } from "./sample.mjs";
import { zero } from "./factors.mjs";
import { evidence } from "./probe.mjs";

const [, , dir, parallel] = process.argv;
mkdirSync(dir);
const browser = await launchBrowser();
try {
	for (const deck of ["normal","hanjin"]) {
		const cases = sample(deck,process.argv[4]);
		for (const q of cases) q.scenario.loop3 = deck;
		mkdirSync(dir + "/" + deck);
		const rows = await run(browser,cases,zero,true,dir + "/" + deck,+parallel);
		verifyRows(cases,rows,defaults);
		const report = evidence(cases,rows);
		save(dir + "/" + deck + ".json",report);
		console.log(deck,Object.keys(report).filter(k => report[k].changed.length));
	}
} finally { await browser.close(); }
