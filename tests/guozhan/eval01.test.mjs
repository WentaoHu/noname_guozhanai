import test from "node:test";
import assert from "node:assert/strict";
import { pairedPlan } from "./paired-plan.mjs";
import { commonRouter, dispatch } from "./harness/common-router.mjs";
import { validateCommon } from "./common-refs.mjs";

const plan = { mode: "mixed", games: 2, strategy: "A0", compare: "B1" };
test("EVAL-01 only frozen combinations in play, no live shadow or draft", async () => {
	const { config, fixtures } = await pairedPlan(plan, 5);
	assert.equal(config.shadow, false);
	assert.equal(config.common, true);
	assert.deepEqual(config.policies.B.modules, ["AI-14", "AI-14B", "AI-15"]);
	assert.ok(fixtures.every(f => f.rerun.includes("--strategy A0 --compare B1") && f.rerun.includes("--no-shadow")));
	for (const extra of [{ stage: "draft" }, { compare: "baseline" }, { compare: "A0" }, { strategy: "B2" }, { aa: true }]) {
		await assert.rejects(pairedPlan({ ...plan, ...extra }, 5));
	}
	for (const id of ["A0", "B1"]) {
		const aa = await pairedPlan({ ...plan, strategy: id, compare: id, aa: true }, 5);
		assert.ok(aa.fixtures.every(job => job.assignments.every(v => v === id)));
	}
});

test("EVAL-01 physical seat, nested observer, no opportunity, failed or wrong dispatch", async () => {
	const { config, fixtures: [job] } = await pairedPlan(plan, 5);
	const players = job.assignments.map(() => ({ guozhanSeatOwner: "bot" }));
	let context;
	const router = commonRouter(job.assignments, () => context);
	router.start(players);
	const a = job.sides.indexOf("A"), b = job.sides.indexOf("B");
	const fail = () => { throw Error("unexpected execution"); };
	assert.equal(dispatch("relay", [players[a]], () => false, fail), false);
	context = { seat: b + 1 };
	assert.equal(dispatch("relay", [players[a]], fail, () => true), true);
	assert.deepEqual(Object.keys(players[a]), ["guozhanSeatOwner"]);
	const row = { ...job, common: router.snapshot() };
	assert.equal(validateCommon(row, config), null);
	const module = row.common.seats[b].modules.relay;
	module.actual = "A0";
	assert.equal(validateCommon(row, config), "common-module");
	module.actual = "B1";
	assert.throws(() => dispatch("evaluate", [players[b]], fail, fail));
	assert.equal(validateCommon(row, config), "common-incomplete");
});
