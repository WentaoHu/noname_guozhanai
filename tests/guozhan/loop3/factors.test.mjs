import assert from "node:assert/strict";
import test from "node:test";
import { zero,values,vectors } from "./factors.mjs";
import { defaults,features,scores } from "../loop/policy.mjs";

test("zero preserves native scores, only public tagged dodges on HanJin", () => {
	const p = { hp:1,bow:false,count:1,known:["shan"],equip:[] };
	const choices = [1,2].map(base => ({ base,view:p,f:features("sha",p) }));
	const row = { choices,taggedDodge:[true,false],card:"sha",deck:"normal" };
	assert.deepEqual(values(row,zero),scores(choices,defaults));
	assert.equal(vectors(row)[0].extraDodge,0);
	row.deck = "hanjin";
	assert.equal(vectors(row)[0].extraDodge,1);
	assert.deepEqual(values(row,{...zero,extraDodge:4}),[3,2]);
});
