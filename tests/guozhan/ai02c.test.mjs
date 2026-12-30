import test from "node:test";
import assert from "node:assert/strict";
import { fixtures } from "./benchmark-report.mjs";
import { templates } from "./harness/team-cases.mjs";
import { evaluate, teamReport } from "./team-report.mjs";

const config = { mode: "1v2", games: 6, seed: 521, strategy: "baseline", compare: "low-positive" };

for (const [mode, groups] of Object.entries(templates)) {
	test("AI-02C " + mode + " rotates every seat, changes only focus and can replay any pair", () => {
		const jobs = fixtures({ ...config, mode, games: groups.length * 2 });
		const focuses = new Set();
		for (let i = 0; i < groups.length; i++) {
			const [a, b] = jobs.slice(i * 2, i * 2 + 2);
			assert.deepEqual([a, b], fixtures({ ...config, mode, games: 2, offset: i }).map(s => {
				s.benchmark.options.group = i + 1;
				return s;
			}));
			const { team, order, expected } = a.benchmark;
			focuses.add(team.focus);
			assert.deepEqual(order.map(i => groups[i]), team.groups);
			assert.deepEqual(a.players, b.players);
			assert.equal(a.seed, b.seed);
			assert.equal(order[team.firstSeat - 1], team.key === "save" ? 2 : 0);
			assert.deepEqual(expected.map(p => p.id), a.players.map(() => "baseline"));
			assert.deepEqual(b.benchmark.expected.map(p => p.id), a.players.map((_, j) => j + 1 === team.focus ? "low-positive" : "baseline"));
		}
		assert.equal(focuses.size, groups.length);
	});
}

test("AI-02C validates templates, complete pairs and distinct strategies", () => {
	for (const bad of [{ games: 3 }, { games: 0 }, { offset: -1 }, { only: 1 }, { compare: "baseline" }, { strategy: "unknown" }]) {
		assert.throws(() => fixtures({ ...config, ...bad }));
	}
	assert.equal(teamReport([], config).invalidGames, 6);
});

const play = (name, seat) => ({ name, targets: [seat], material: true });
function score(key, changes) {
	const actual = { legal: [2, 3, 4], plays: [], allyPlays: [], delayed: [false, false, false, false],
		alive: [true, true, true, true], ...changes };
	return evaluate({ team: { key }, actual, order: [0, 1, 2, 3] }).map(e => e.hit);
}

test("AI-02C-1: lethal requires removal, then a new reachable target", () => {
	const alive = [true, true, false];
	assert.deepEqual(score("lethal", { plays: [play("sha", 3), play("sha", 2)], alive, followTarget: 2 }), [true, true]);
	assert.deepEqual(score("lethal", { plays: [play("sha", 3)], alive, followTarget: 2 }), [true, false]);
	assert.deepEqual(score("lethal", { plays: [play("sha", 2), play("sha", 3)], alive }), [false, null]);
	assert.deepEqual(score("lethal", { plays: [play("sha", 3)] }), [false, null]);
});

test("AI-02C-2/3: rank the threat, changing the label after the reversal", () => {
	for (const key of ["control", "balance", "reversal"]) {
		for (const target of [2, 3]) {
			assert.deepEqual(score(key, { plays: [play("lebu", target)], delayed: [false, target === 2, target === 3] }),
				[target === (key === "reversal" ? 3 : 2)]);
		}
		assert.deepEqual(score(key, { legal: [] }), [null]);
	}
});

test("AI-02C-4: legal transfer, physical reuse, range and skipped phase", () => {
	const actual = { transferable: true, canAct: true, reachable: [3], received: true, recipient: 2, allyPlays: [play("sha", 3)] };
	assert.deepEqual(score("give", actual), [true]);
	assert.deepEqual(score("blocked", { ...actual, canAct: false, received: false, recipient: 3 }), [false]);
	assert.deepEqual(score("give", { ...actual, allyPlays: [play("sha", 4)] }), [false]);
	assert.deepEqual(score("give", { ...actual, received: false }), [false]);
	assert.deepEqual(score("blocked", { ...actual, canAct: false }), [false]);
	assert.deepEqual(score("blocked", { ...actual, canAct: false, received: false, recipient: null }), [true]);
});

test("AI-02C-5: no save opportunity without dying, legal resource and a teammate", () => {
	const actual = { dying: true, resource: true, plays: [play("tao", 2)] };
	assert.deepEqual(score("save", actual), [true]);
	assert.deepEqual(score("save", { ...actual, plays: [] }), [false]);
	assert.deepEqual(score("empty", { ...actual, resource: false }), [null]);
	assert.deepEqual(score("save", { ...actual, dying: false }), [null]);
});

test("AI-02C-6: removing an ally's delay and preserving the enemy's are distinct", () => {
	assert.deepEqual(score("ally-delay", { plays: [play("guohe", 2)] }), [true]);
	assert.deepEqual(score("ally-delay", { delayed: [false, true, false, false] }), [false]);
	assert.deepEqual(score("enemy-delay", { delayed: [false, false, false, true] }), [true]);
	assert.deepEqual(score("enemy-delay", { plays: [play("guohe", 4)] }), [false]);
});

function sample(options) {
	return fixtures(options).map(({ players, benchmark }) => {
		const { options, team, order, expected } = benchmark;
		const { groups, firstSeat } = team;
		const seats = expected.map((strategy, i) => ({ seat: i + 1, main: players[i].main, strategy, hand: { count: 1, digest: "h" } }));
		const relations = groups.map((g, i) => groups.map((h, j) => i === j ? "self" : g === h ? "ally" : "enemy"));
		const metrics = expected.map((policy, i) => ({ seat: i + 1, policy, effectiveCalls: 1, alive: true, changed: 0 }));
		const actual = { firstSeat, turns: [firstSeat], lost: [], legal: [2, 3], plays: [], alive: [true, true, true], delayed: [false, false, false] };
		return { ...options, team, expected, order, actual, metrics, status: "ok", stop: "window-limit",
			labels: evaluate({ order, team, actual }), actionSequence: { count: 1, digest: "d" },
			opening: { firstSeat, seats, relations, pile: { count: 1, digest: "p" } } };
	});
}

test("AI-02C excludes both legs on asymmetric failures and keeps window limits out of losses", () => {
	const options = { ...config, games: 2 };
	const good = teamReport(sample(options), options);
	assert.equal(good.validGames, 2);
	assert.equal(good.policies[0].truncated, 1);
	assert.equal(good.policies[0].quality.retarget.rate, null);
	assert.equal(good.policies[0].quality.target.rate, 0);
	for (const corrupt of [
		r => r.status = "timeout", r => r.opening.pile.digest = "other", r => r.metrics[0].effectiveCalls = 0,
		r => r.opening.firstSeat = 3, r => r.opening.relations[2][1] = "enemy",
		r => r.metrics[0].policy = { id: "baseline", version: "0" }, r => r.opening.seats[1].hand.digest = "other",
	]) {
		const rows = sample(options);
		corrupt(rows[1]);
		assert.equal(teamReport(rows, options).validGames, 0);
	}
	const aa = { ...options, aa: true, compare: "baseline" };
	const rows = sample(aa);
	assert.equal(teamReport(rows, aa).validGames, 2);
	rows[1].actionSequence.digest = "different";
	assert.equal(teamReport(rows, aa).validGames, 0);
});
