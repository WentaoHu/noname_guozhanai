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

test("EVAL-02 initial deck built on either side of gameDraw, never erase a later wash or altered state", async () => {
	const { manifest, rows, report } = await fixture();
	const [a, b] = rows;
	const init = Array.from({ length: 319 }, (_, i) => [0, "deck", i]);
	const wash = [[8, "deck", 900]];
	a.trace.opening = init;
	a.trace.draws = wash;
	b.trace.draws = [...structuredClone(init), ...structuredClone(wash)];
	for (const d of b.decisions) d.drawStart = d.drawEnd = init.length;
	assert.equal(report().groups[0].diagnosis.issue, "opening-random");
	manifest.config.diagnostics = 3;
	assert.equal(report().groups[0].diagnosis.status, "identical");
	assert.equal(b.trace.draws.length, 320);
	b.trace.draws.at(-1)[2]++;
	assert.equal(report().groups[0].diagnosis.issue, "random");
	b.trace.draws[1][2]++;
	assert.equal(report().groups[0].diagnosis.issue, "opening-random");
	b.trace.draws[1][1] = "ai:2:1";
	assert.equal(report().groups[0].diagnosis.issue, "invalid-deck-stream");
});

test("EVAL-02 conditional reveal tie needs a matching real control and correct RNG state", async () => {
	const { revealTie } = await import("./paired-diagnosis.mjs");
	const order = ["bumingzhi", "明置甲", "明置乙", "tongshimingzhi"];
	const decisions = ["A0", "B1"].map((id, i) => ({
		policy: { id }, parent: "_mingzhi1", eventIndex: 42, seat: 2, kind: "chooseControl",
		stream: "ai:2:1", decisionSequence: 1, drawStart: 0, drawEnd: 1 - i, actionStart: 0,
		common: [["reveal", 2, i ? 0 : .6, i ? -1 : 0]], selected: [order[1 - i]], evidence: { order },
	}));
	const rows = decisions.map(d => ({ seed: 521, trace: {
		actions: [[42, 42, d.kind, 2, null, null, d.selected[0]]], draws: [],
	} }));
	const rng = createRandomStreams(521, null, { draw: (key, state) => rows[0].trace.draws.push([42, key, state]) });
	rng.scope("ai:2:1", rng.random);
	assert.ok(revealTie(rows, decisions));
	assert.ok(revealTie(rows.toReversed(), decisions.toReversed()));
	decisions[0].drawEnd = 0;
	decisions[1].drawEnd = 1;
	rows[1].trace.draws = [...rows[0].trace.draws];
	assert.ok(!revealTie(rows, decisions));
	decisions[0].drawEnd = 1;
	decisions[1].drawEnd = 0;
	rows[1].trace.draws = [];
	decisions[0].common[0][2] = .25;
	assert.ok(!revealTie(rows, decisions));
	decisions[0].common[0][2] = .6;
	rows[0].trace.draws[0][2]++;
	assert.ok(!revealTie(rows, decisions));
	rows[0].trace.draws[0][2]--;
	rows[1].trace.actions[0][6] = "明置乙";
	assert.ok(!revealTie(rows, decisions));
});

test("EVAL-02 an earlier planner failure blocks attribution even if a later pass succeeded", async () => {
	const { manifest, rows, report } = await fixture();
	manifest.config.diagnostics = 4;
	for (const r of rows) r.trace.opening = Array.from({ length: 319 }, (_, i) => [0, "deck", i]);
	const d = rows[1].decisions[2];
	d.candidates[1].components.policyTotal = 4;
	d.selected[0].seat = 3;
	const failure = { index: 2, eventIndex: 2, fallback: "timeout" };
	rows[1].trace.plans.push(failure, { index: 2, eventIndex: 2, fallback: null });
	assert.equal(report().groups[0].diagnosis.status, "fallback");
	failure.index = failure.eventIndex = 4;
	assert.equal(report().groups[0].diagnosis.status, "explained");
});
