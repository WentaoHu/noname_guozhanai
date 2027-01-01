import assert from "node:assert/strict";
import test from "node:test";
import { classify,summarizeOpportunities } from "./opportunities.mjs";
import { morning } from "./morning.mjs";

test("blocked and missing events do not become declines or successes", () => {
	const r = { id:"a",family:"f",expectedInput:"x",input:"x",legal:true,accepted:false,
		calls:1,consumer:"test",evidence:"event",settlement:{},verdict:"pass" };
	assert.equal(classify(r),"held");
	assert.equal(classify({...r,legal:false}),"no-opportunity");
	assert.equal(classify({...r,error:"timeout"}),"execution-failure");
	assert.equal(classify({...r,input:"y"}),"input-drift");
	assert.equal(classify({...r,calls:0}),"unresolved");
	assert.equal(classify({...r,forced:true}),"unresolved");
	const [group] = Object.values(summarizeOpportunities([r,{...r,id:"b",accepted:true},{...r,id:"c",legal:false}]));
	assert.deepEqual([group.groups,group.opportunities,group.pass],[1,2,2]);
});

test("empty checkpoint does not report a complete result", () => {
	const report = morning({ state:{ rounds:[],weights:{},probes:{},parent:"p" },
		log:{meta:{profile:"pilot",parallel:5,identity:{engine:"demo"}},sessions:[],entries:[]} });
	assert.match(report,/未完成轮次不计分/);
	assert.doesNotMatch(report,/最终保留/);
});
