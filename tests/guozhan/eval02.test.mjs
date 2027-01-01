import test from "node:test";
import assert from "node:assert/strict";
import { createRandomStreams } from "./harness/ai-experiment.mjs";
import { example } from "./paired-example.mjs";

async function fixture() {
	const exp = await example("mixed");
	exp.manifest.config.diagnostics = 2;
	for (const row of exp.rows) {
		row.trace = { draws: [], actions: [], opening: [], ambient: [], plans: [] };
		for (const d of row.decisions) Object.assign(d, {
			index: d.seat, decisionSequence: 1, eventIndex: d.seat, event: "chooseTarget", parent: "phaseUse", parentIndex: 0,
			visible: "same", actionStart: 0, drawStart: 0, drawEnd: 0, stream: "ai:" + d.seat + ":1",
			policy: exp.manifest.config.policies[row.sides[d.seat - 1]],
			candidates: [2, 3].map((seat, i) => ({ type: "target", seat, pass: "rank", components: { engineTotal: 2 - i, policyTotal: 2 - i } })),
			selected: [{ type: "target", seat: 2 }], accepted: true,
		});
	}
	return exp;
}

test("EVAL-02 constructed #313 group 5, Junling is a semantic button, not a local number", async () => {
	const { rows, report } = await fixture();
	for (const [i, r] of rows.entries()) Object.assign(r.decisions[0], {
		kind: "chooseButton", parent: "chooseJunlingFor", candidates: [{ id: 1, type: "order", value: "junling" + (i + 1) }],
	});
	const s = report();
	assert.equal(s.groups[0].diagnosis.issue, "candidate-order");
	assert.equal(s.validPairs, 0);
	assert.equal(s.sensitivity.n, 1);
});

test("EVAL-02 constructed #313 group 8, Guangao forks before a later score change", async () => {
	const { rows, report } = await fixture();
	for (const r of rows) r.decisions[0].parent = "gz_guangao";
	rows[1].decisions[0].selected[0].seat = 3;
	rows[1].decisions[5].candidates[1].components.policyTotal = 3;
	const s = report();
	assert.equal(s.reasons["unexplained-drift"], 1);
	assert.equal(s.groups[0].diagnosis.firstAction.index, 1);
	assert.equal(s.groups[0].diagnosis.firstScore, null);
	assert.equal(s.groups[0].diagnosis.firstAdapterChange[1].index, 6);
	assert.equal(s.sensitivity.n, 1);
});

test("EVAL-02 score-only, then an explained action permits an arbitrary suffix", async () => {
	const { rows, report } = await fixture();
	const d = rows[1].decisions;
	d[0].candidates[1].components.policyTotal = 1.5;
	assert.equal(report().groups[0].diagnosis.status, "score-only");
	d[2].candidates[1].components.policyTotal = 4;
	d[2].selected[0].seat = 3;
	d[3].parent = "unrelated";
	rows[1].remaining.digest = "other";
	const s = report();
	assert.equal(s.groups[0].diagnosis.firstAction.index, 3);
	assert.equal(s.groups[0].diagnosis.status, "explained");
	assert.equal(s.validPairs, 1);
});

test("EVAL-02 drift, fallback, missing evidence and changes to actual version", async () => {
	for (const [issue, change] of [
		["random", (r, d) => { r.trace.draws.push([1, "ai:1:1", 1]); d.drawEnd++; }],
		["engine-action", (r, d) => { r.trace.actions.push([1, "useCard"]); d.actionStart++; }],
		["visible-input", (_, d) => d.visible = "different"],
		["event", (_, d) => d.parentIndex++],
		["policy", (_, d) => d.policy = { id: "wrong" }],
		["planner-or-adapter", (_, d) => d.plan = { fallback: "timeout" }],
		["missing-trace", r => delete r.trace],
		["opening-mismatch", r => r.opening.firstSeat++],
	]) {
		const { rows, report } = await fixture();
		change(rows[1], rows[1].decisions[0]);
		assert.equal(report().groups[0].diagnosis.issue, issue);
	}
	const { rows, report } = await fixture();
	rows[1].status = "timeout";
	assert.equal(report().sensitivity.n, 0);
	assert.equal(report().groups[0].diagnosis.status, "fallback");
});

test("EVAL-02 menu timing cannot move world, deck or decision streams", () => {
	function run(extra) {
		const draws = [];
		const r = createRandomStreams(521, Math.random, { world: () => "event:5", draw: (name, state) => draws.push([name, state]) });
		if (extra) r.scope("menu", () => Array.from({ length: 84 }, r.random));
		r.random();
		r.scope("ai:2:1", r.random, true);
		r.scope("deck", r.random);
		return draws.filter(d => d[0] !== "menu");
	}
	assert.deepEqual(run(true), run(false));
});
