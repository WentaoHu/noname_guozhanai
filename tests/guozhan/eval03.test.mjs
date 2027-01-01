import test from "node:test";
import assert from "node:assert/strict";
import { commonPolicy, commonSources, validateCommon } from "./common-refs.mjs";
import { additions, commonRouter, dispatch, enabledFor } from "./harness/common-router.mjs";
import { pairedPlan } from "./paired-plan.mjs";
import { freeze, integratedDesign, previousDesign } from "./common-pilot.mjs";

const plan = { mode: "mixed", games: 2, strategy: "B1", compare: "B2" };
test("EVAL-03 rejects unreviewed hosts, combinations and incomplete rollback", async () => {
	const { config: { policies } } = await pairedPlan(plan, 5);
	assert.equal(policies.A.host, policies.B.host);
	assert.notEqual(policies.A.host, commonPolicy("B1").host);
	assert.deepEqual(policies.A.disabled, additions);
	assert.deepEqual(policies.B.modules, [...policies.A.modules, ...additions]);
	assert.throws(() => commonSources({ ...policies, A: commonPolicy("B1") }, "wall"), /Unreviewed/);
	assert.throws(() => commonSources({ ...policies, A: { ...policies.A, disabled: [] } }, "frozen"), /Unreviewed/);
	for (const extra of [{ strategy: "A0" }, { stage: "draft" }, { compare: "A0", "b2-host": true },
		{ strategy: "B2", compare: "B1" }, { aa: true }, { compare: "B1", "b2-host": true }]) {
		await assert.rejects(pairedPlan({ ...plan, ...extra }, 5));
	}
});

test("EVAL-03 frozen and wall cells preserve seats, pools, reruns and sample budget", async () => {
	const { batches } = await freeze({}, "test", integratedDesign);
	const cells = Object.values(batches);
	const old = Object.values((await freeze({}, "test", previousDesign)).batches);
	assert.ok(old.every(({ config }) => config.plannerMs === 20 && config.aiPlayDelay === "off"));
	assert.ok(cells.every(({ config }, i) => config.plannerMs === 100 && config.nodes === 768 &&
		config.aiPlayDelay === "instant" && config.policies.A.host !== old[i].config.policies.A.host &&
		config.policies.A.host === config.policies.B.host));
	assert.equal(cells.length, 16);
	assert.ok(cells.every(({ config: c }, i) => c.aa === (i < 8) && c.parallel === 5 && !c.shadow &&
		c.diagnostics === 4 && c.pool.length === (c.deck === "normal" ? 190 : 238)));
	const legs = cells.flatMap(b => b.fixtures);
	assert.equal(legs.length, 80);
	assert.equal(new Set(legs.map(f => f.seed)).size, 28);
	for (const [key, { fixtures, config }] of Object.entries(batches)) {
		const wall = config.plannerClock === "wall";
		assert.equal(fixtures.length, wall ? 2 : config.aa ? 4 : config.mode === "mixed" ? 8 : 16);
		assert.ok(fixtures.every(f => f.rerun.includes("--b2-host") && f.rerun.includes("--wall-clock") === wall));
		if (wall) assert.deepEqual(fixtures.map(f => f.assignments),
			batches[key.replace("wall", "frozen")].fixtures.slice(0, 2).map(f => f.assignments));
		if (!wall && config.mode === "focal") assert.deepEqual(fixtures.filter(f => f.leg).map(f => f.assignments.indexOf("B2")),
			[0, 1, 2, 3, 4, 5, 6, 7]);
	}
});

test("EVAL-03 uses the deciding seat for every switch and rejects cross-seat leaks", async () => {
	const { fixtures: [job], config } = await pairedPlan(plan, 5);
	const players = job.sides.map(() => ({ guozhanSeatOwner: "bot" }));
	const a = job.sides.indexOf("A"), b = job.sides.indexOf("B");
	let active;
	const get = {};
	const router = commonRouter(job.assignments, () => active, get);
	router.start(players);
	assert.equal(get.guozhanStrategyEnabled, undefined);
	for (const [i, j] of [[a, b], [b, a]]) {
		active = { seat: i + 1 };
		for (const key of additions) assert.equal(enabledFor(players[j], key), i === b);
		assert.equal(active.common, undefined);
		dispatch("relay", [players[j]], null, () => false);
	}
	get.guozhanRecordSupport(players[a], players[b], { value: 3 });
	assert.deepEqual(active.common.at(-1), ["AI-SUPPORT", a + 1, [b + 1, 3]]);
	active = null;
	players.reverse();
	assert.equal(enabledFor(players[7 - a], "AI-17A"), false);
	const row = { ...job, common: router.snapshot() };
	assert.equal(validateCommon(row, config), null);
	const gate = row.common.seats[a].switches["AI-17A"];
	gate.enabled++;
	assert.equal(validateCommon(row, config), "common-switch");
	gate.enabled--;
	get.guozhanRecordReserve(players[7 - a], { window: "play", cost: 1 });
	assert.equal(validateCommon(row, config), "common-leak");
	assert.throws(() => enabledFor(players[0], "unknown"));
	assert.equal(validateCommon(row, config), "common-incomplete");
});

test("EVAL-03 separates a Basic retry from the first engine event without publishing private details", async () => {
	const { ledger, factions } = await import("./common-pilot-report.mjs");
	const group = { group: 1, firstAction: 12, engineEvent0: 314, engineEvent1: 314, hand: "private" };
	const report = { design: integratedDesign, batches: { mixed: { groups: [group],
		byFaction: { jin: { A: { n: 2 }, B: { n: 3 } } } } } };
	const [header, values] = ledger(report).trim().split("\n").map(row => row.split(","));
	assert.equal(values[header.indexOf("firstAction")], "12");
	assert.equal(values[header.indexOf("engineEvent0")], "314");
	assert.doesNotMatch(ledger(report), /private|exploratory/);
	assert.match(factions(report), /jin,B1,,2/);
	assert.match(factions(report), /jin,B2,,3/);
});
