import { test } from "node:test";
import assert from "node:assert/strict";
import { fixtures, checkGroup, duelReport, fixedReport } from "./benchmark-report.mjs";
import { questions, grade } from "./harness/benchmark-cases.mjs";

const config = { mode: "1v1", games: 4, strategy: "baseline", compare: "low-card", seed: 521 };

test("AI-02B-1..4: independent labels, both legal orders, outcome and material checks", () => {
	const score = (id, actions, killed = true, retained = false) =>
		grade(questions[id - 1], { actions, killed, retained }).pass;
	assert.ok(score(1, ["jiu", "sha"]));
	assert.ok(!score(1, ["sha"]));
	assert.ok(!score(1, ["jiu", "sha"], false));
	assert.ok(score(2, ["jiu", "fire-sha"]));
	assert.ok(!score(2, ["guohe", "jiu", "fire-sha"]));
	assert.ok(score(3, ["sha", "wusheng"]));
	assert.ok(score(3, ["wusheng", "sha"]));
	assert.ok(!score(3, ["sha", "sha"]));
	assert.ok(score(4, ["keep-shan"], false, true));
	assert.ok(!score(4, ["wusheng"], false));
	assert.ok(!score(4, ["keep-shan"], false));
});

test("AI-02B-5: group rotation and one seed per group", () => {
	const rows = fixtures({ ...config, games: 20 }).map(s => s.benchmark);
	assert.equal(rows.length, 20);
	assert.equal(new Set(rows.map(r => r.options.seed)).size, 5);
	assert.deepEqual(rows.slice(0, 4).map(r => [r.order, ...r.expected.map(p => p.id)]), [
		["XY", "low-card", "baseline"], ["XY", "baseline", "low-card"],
		["YX", "low-card", "baseline"], ["YX", "baseline", "low-card"],
	]);
	assert.throws(() => fixtures({ ...config, compare: "baseline" }));
	assert.throws(() => fixtures({ ...config, compare: "unknown" }));
	assert.throws(() => fixtures({ ...config, aa: true }));
});

function samples(options) {
	return fixtures(options).map(({ benchmark }) => {
		const { id, order, expected, options: { seed, leg, group } } = benchmark;
		const seats = expected.map((strategy, i) => ({ seat: i + 1, strategy, hand: { count: 4, digest: String(i) } }));
		const metrics = expected.map((policy, i) => ({
			policy, seat: i + 1, effectiveCalls: 1, changed: 0, damage: 1, spent: 0, turns: 0,
			discarded: 0, dodged: 0, alive: true, timings: [],
		}));
		return {
			id, group, order, leg, expected, seed, status: "ok", metrics,
			opening: { firstSeat: 1, pile: { count: 100, digest: "pile" }, seats },
			actionSequence: { count: 2, digest: order },
			ending: { seats: [{ outcome: "win" }, { outcome: "loss" }] },
		};
	});
}

test("AI-02B-5: identical actions per direction, a decisive win is valid", () => {
	const aa = { ...config, aa: true, compare: config.strategy };
	const rows = samples(aa);
	assert.equal(checkGroup(rows, true), null);
	rows[1].actionSequence.digest = "different";
	assert.equal(checkGroup(rows, true), "action-mismatch");
	assert.equal(duelReport(rows, aa).validGames, 0);
});

test("AI-02B-6: fixed before/after uses observed actions and actual adapter version", () => {
	const rows = samples({ ...config, mode: "fixed", games: undefined });
	for (const row of rows) {
		const hit = row.leg ? [1, 2] : [2, 3];
		const killed = hit.includes(row.id);
		row.result = grade(questions[row.id - 1], { actions: killed ? questions[row.id - 1].accepted[0] : [], killed });
	}
	const { changes } = fixedReport(rows);
	assert.deepEqual(changes.lost, [1]);
	assert.deepEqual(changes.gained, [3]);
	assert.deepEqual(changes.retained, [2]);
	assert.deepEqual(changes.stillFailing, [4, 5, 6]);
	rows[1].metrics[0].policy = { id: "low-card", version: "unknown" };
	assert.deepEqual(fixedReport(rows).changes.invalid, [1]);
});

test("AI-02B-7: invalid requests and zero denominators", () => {
	for (const games of [0, -4, 2, 5, 6, 4.1, NaN]) assert.throws(() => fixtures({ ...config, games }));
	const report = duelReport(samples(config), config);
	for (const policy of report.policies) {
		assert.equal(policy.overall.n, 4);
		assert.equal(policy.first.wins, 2);
		assert.equal(policy.second.losses, 2);
		assert.equal(policy.overall.damagePerCard, null);
		assert.equal(policy.overall.damagePerTurn, null);
		assert.equal(policy.overall.decisionMs.p95, null);
	}
});

test("AI-02B-7: exclude a whole group on timeout, exception, missing version evidence or unknown result", () => {
	for (const [reason, mutate] of [
		["timeout", r => r.status = "timeout"],
		["exception", r => r.status = "exception"],
		["unknown", r => r.ending = null],
		["opening-mismatch", r => r.opening.pile.digest = "other"],
		["uncalled-policy", r => r.metrics[1].effectiveCalls = 0],
	]) {
		const rows = samples(config);
		mutate(rows[3]);
		const report = duelReport(rows, config);
		assert.equal(report.validGames, 0);
		assert.equal(report.excluded[reason], 1);
		assert.equal(report.policies[0].overall.points, null);
	}
	assert.equal(checkGroup(samples(config).slice(1)), "incomplete");
});

test("AI-02B-7: draws split points and missing games retain distinct error counts", () => {
	const rows = samples(config);
	rows[0].ending.seats.forEach(s => s.outcome = "draw");
	const report = duelReport(rows, config);
	assert.equal(report.validGames, 4);
	assert.ok(report.policies.every(p => p.overall.draws === 1));
	rows[1].status = "timeout";
	rows[2].status = "exception";
	assert.deepEqual(duelReport(rows, config).anomalies, { timeout: 1, exception: 1 });
});

test("AI-02B: reject changed hand or same-seat A/B assignment before scoring", () => {
	const rows = samples(config);
	const hand = rows[1].opening.seats[1].hand;
	const original = hand.digest;
	hand.digest = "other";
	assert.equal(checkGroup(rows, false), "opening-mismatch");
	hand.digest = original;
	rows[1].expected = rows[0].expected;
	rows[1].opening = rows[0].opening;
	rows[1].metrics = rows[0].metrics;
	assert.equal(checkGroup(rows, false), "assignment-mismatch");
});
