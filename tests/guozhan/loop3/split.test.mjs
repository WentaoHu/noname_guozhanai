import test from "node:test";
import assert from "node:assert/strict";
import { bank } from "../loop/bank.mjs";
import { freeze,openVolume } from "./split.mjs";

test("linked variants, reseeds, wrong stages and changed labels fail closed", () => {
	const [a,b,c] = [0,20,50].map(i => ({ q:bank[i],mother:"m"+i,family:bank[i].group }));
	const manifest = freeze({ dev:[a],"screen-1":[b],holdout:[c] });
	assert.equal(openVolume(manifest,"dev",[a],"search")[0],a.q);
	assert.throws(() => openVolume(manifest,"holdout",[c],"search"));
	assert.throws(() => openVolume(manifest,"screen-1",[{ ...b,q:{ ...b.q,answer:9 } }],"review"));
	for (const change of [{mother:a.mother},{family:a.family},{related:[a.mother]},{q:{ ...a.q,id:"other" }}]) {
		assert.throws(() => freeze({dev:[a],holdout:[{...c,...change}]}));
	}
});

test("all historical groups and both deck realizations stay in their volume", async () => {
	const { volumes } = await import("./volumes.mjs");
	const book = volumes("legacy");
	assert.equal(Object.values(book.manifest).flat().length,1062);
	assert.deepEqual(book.open("dev","search").map(d => d.cases.length),[1000,558]);
	assert.throws(() => book.open("screen-1","search"));
	assert.throws(() => book.open("holdout","final"));
});

test("blind review excludes answer and private state and quarantines disagreement", async () => {
	const { blind,adjudicate } = await import("./split.mjs");
	const q = bank[0], manifest = freeze({dev:[{ q,mother:"a",family:"b" }]});
	const form = blind(manifest,"dev",q,[{known:[],equip:[],hidden:"private"}],["a","b"]);
	assert.ok(!JSON.stringify(form).includes("private"));
	const vote = (reviewer,answers) => ({reviewer,answers,token:form.token});
	assert.equal(adjudicate(form,[vote(1,["a"]),vote(2,["b"])]).status,"unresolved");
	assert.deepEqual(adjudicate(form,[vote(1,["a","b"]),vote(2,["b","a"])]).accepted,["a","b"]);
});
