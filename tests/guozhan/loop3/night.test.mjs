import test from "node:test";
import assert from "node:assert/strict";
import { decision,search } from "./search.mjs";
import { zero } from "./factors.mjs";
import { volumes } from "./volumes.mjs";
import { rebuild } from "./ledger.mjs";

test("no compensation across decks or protected actions", () => {
	const row = (deck,start,end,unsafe=[]) => ({ deck,result:{total:10,start,end,unsafe,sections:{ card:{ start,end } }} });
	const gain = row("normal",1,6);
	assert.deepEqual(decision([gain],[row("hanjin",2,2)]),[]);
	assert.ok(decision([gain],[row("hanjin",3,2)]).length);
	assert.ok(decision([gain],[row("normal",1,2,["Q108"])]).length);
	assert.deepEqual(search([],zero,0).weights,zero);
});

test("missing batches stop at a boundary, reordered batches fail", async () => {
	const book = volumes("pilot"),log = {meta:{parallel:5},entries:[]};
	const state = await rebuild(book,log);
	assert.deepEqual(state.weights,zero);
	assert.equal(state.rounds.length,0);
	log.entries.push({key:"wrong",rows:[]});
	await assert.rejects(rebuild(book,log),/drift/);
});
