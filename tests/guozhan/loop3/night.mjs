import assert from "node:assert/strict";
import { parseArgs } from "node:util";
import { existsSync,mkdirSync,mkdtempSync,readFileSync,renameSync,writeFileSync } from "node:fs";
import { join } from "node:path";
import { digest,identity,read } from "../loop/collect.mjs";
import { parseParallel } from "../harness/slots.mjs";
import { volumes } from "./volumes.mjs";
import { rebuild } from "./ledger.mjs";

function protocol(book) {
	const files = ["night","ledger","search","volumes","catalog","decks","split","factors","probe",
		"../loop/policy","../loop/grade","../loop/search","../loop/schedule","../loop/runner","../loop/timing",
		"../loop/play","../harness/slots","../harness/game","../harness/cards","../harness/player","../harness/scenario-page","../harness/browser"];
	return digest([book.manifest,files.map(f => readFileSync(new URL(f+".mjs",import.meta.url),"utf8").replaceAll("\r\n","\n"))]);
}

function atomic(file,value) {
	writeFileSync(file+".tmp",value,{ flush:true });
	renameSync(file+".tmp",file);
}

function load(file) {
	const { log,checksum } = read(file);
	assert.equal(digest(log),checksum,"Damaged checkpoint");
	assert.ok(["pilot","legacy"].includes(log.meta.profile));
	parseParallel(log.meta.parallel);
	return log;
}

export async function offline(file) {
	const log = load(file);
	const book = volumes(log.meta.profile);
	assert.equal(log.meta.protocol,protocol(book));
	const state = await rebuild(book,log);
	return { state,log };
}

export async function main(args) {
	const str = {type:"string"};
	const { values:v } = parseArgs({ args, options:{ hours:str,dir:str,profile:str,"check-v3":str,rounds:str } });
	if (v["check-v3"]) {
		assert.equal(Object.keys(v).length,1);
		const { state } = await offline(v["check-v3"]);
		console.log("离线复算通过",state.rounds.length,state.parent,state.exhausted ? "已耗尽" : "部分进度");
		return;
	}
	const hours = Number(v.hours), limit = Number(v.rounds ?? 5);
	assert.ok(Number.isFinite(hours) && hours>0 && Number.isSafeInteger(limit) && limit>0);
	const started = Date.now(), until = started + hours*3600000;
	const profile = v.profile ?? "legacy";
	const parallel = parseParallel(process.env.COMMON_AI_PARALLEL ?? 3);
	const book = volumes(profile);
	const dir = v.dir ?? "test-results/loop3-"+profile;
	mkdirSync(dir,{recursive:true});
	const file = join(dir,"Codex-results.json");
	// SQLite releases this local exclusive lock even after a killed process.
	const { DatabaseSync } = await import("node:sqlite");
	const lock = new DatabaseSync(join(dir,"lock.sqlite"));
	let browser,stop = false;
	const interrupt = () => { stop = true; };
	try {
		lock.exec("BEGIN EXCLUSIVE");
		process.on("SIGINT",interrupt);
		process.on("SIGTERM",interrupt);
		const { launchBrowser } = await import("../harness/browser.mjs");
		const { run } = await import("../loop/runner.mjs");
		browser = await launchBrowser({ drain:true });
		const meta = { profile,parallel,protocol:protocol(book),identity:await identity(browser) };
		const log = existsSync(file) ? load(file) : { meta,entries:[],sessions:[] };
		assert.deepEqual(log.meta,meta,"Build, protocol, profile or parallelism changed");
		const initial = await rebuild(book,log);
		let rounds = 0;
		const session = { started,hours,parent:initial.parent,from:initial.rounds.length };
		log.sessions.push(session);
		const save = () => atomic(file,JSON.stringify({ log,checksum:digest(log) }));
		save();
		const state = await rebuild(book,log,{
			allow:() => !stop && rounds<limit && Date.now()<until,
			execute:async job => {
				const path = mkdtempSync(join(dir,"batch-"));
				return run(browser,job.cases,job.w,job.probe,path,parallel);
			},
			save,finished:() => { rounds++; },
		});
		assert.deepEqual(await identity(browser),meta.identity);
		assert.deepEqual((await offline(file)).state,state);
		session.end = Date.now();
		session.to = state.rounds.length;
		session.reason = state.exhausted ? "复核卷耗尽" : stop ? "收到中断" : rounds>=limit ? "轮数上限" : "时间预算";
		save();
		console.log(session.reason,state.rounds.length,state.parent);
	} finally {
		process.off("SIGINT",interrupt);
		process.off("SIGTERM",interrupt);
		try { await browser?.close(); } finally { lock.close(); }
	}
}
