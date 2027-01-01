import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { launchBrowser } from "../harness/browser.mjs";
import { run } from "../loop/runner.mjs";
import { defaults } from "../loop/policy.mjs";
import { bank } from "../loop/bank.mjs";
import { verifyRows } from "../loop/search.mjs";
import { grade } from "../loop/grade.mjs";
import { adapt } from "./decks.mjs";
import { windowCase } from "./windows.mjs";

const [, , dir, parallel] = process.argv;
mkdirSync(dir);
const browser = await launchBrowser();
try {
	const cases = ["canqu","kongchao","fujia","zhuzhan"].map(c => windowCase(c));
	cases.push(windowCase("zhuzhan",true));
	const rows = await run(browser,cases,defaults,false,dir,+parallel);
	console.log(rows);
	const [fire,empty,rich,assist,scarce] = rows;
	assert.equal(scarce.triggered,false);
	assert.equal(scarce.hands[2],1);
	assert.deepEqual(scarce.hp,[4,3,4,4]);
	assert.ok(rows.slice(0,4).every(r => r.triggered));
	assert.equal(fire.hp[1],2);
	assert.deepEqual(empty.hp,[4,3,4,3]);
	assert.ok(rich.hit.every(Boolean));
	assert.equal(assist.hands[2],2);
	assert.deepEqual(assist.hp,[4,3,4,3]);
	for (const deck of ["normal","hanjin"]) {
		const qs = ["Q101","Q1001","Q1041","Q1071"].map(id => adapt(bank.find(q => q.id === id),deck));
		mkdirSync(dir + "/" + deck);
		const results = await run(browser,qs,defaults,true,dir + "/" + deck,+parallel);
		verifyRows(qs,results,defaults);
		console.log(deck,qs.map((q,i) => [q.id,grade(q,results[i])]));
	}
} finally { await browser.close(); }
