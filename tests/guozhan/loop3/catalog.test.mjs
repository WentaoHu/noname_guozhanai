import test from "node:test";
import assert from "node:assert/strict";
import { bank } from "../loop/bank.mjs";
import { catalog, visibleKey } from "./catalog.mjs";

test("slots are not executions or independent games", () => {
	const {development,pending} = catalog();
	assert.equal(new Set(development.map(q => q.mother)).size,1000);
	assert.equal(new Set([...development,...pending].map(q => q.id)).size,3000);
	assert.ok(pending.every(q => q.status === "pending" && !q.accepted));
	const count = predicate => pending.filter(predicate).length;
	assert.deepEqual([8,7,6,5,4,3].map(n => count(q => q.alive === n)),[200,200,200,150,150,100]);
	assert.equal(count(q => q.core),100);
	assert.equal(count(q => q.family === "跨势力出桃"),80);
	assert.equal(count(q => q.subject === "蓄爆"),500);
	assert.equal(count(q => q.subject === "不可逆"),500);
	const q = structuredClone(bank[0]);
	q.scenario.seed++;
	q.scenario.deck.reverse();
	const [actor,a,b] = q.scenario.players;
	q.scenario.players = [actor,b,a];
	assert.equal(visibleKey(q),visibleKey(bank[0]));
});
