import assert from "node:assert/strict";
import test from "node:test";
import { assessCamp, objective, scoreDelay, scoreTarget } from "../../apps/core/mode/guozhan/src/ai/strategy/focus.js";

const seat = (side, life, cards = 0, tempo = 1, rank = 4) => ({ side, life, cards, tempo, rank });
const ours = seat("shu", 3, 1);
const leader = seat("wei", 4, 6);
const weak = seat("wei", 1);
const third = seat("qun", 1);
const goal = (rows, target) => objective(assessCamp(rows), ours.side, target);
const hit = (g, options) => scoreTarget(g, { support: 0, reward: 0, counter: 0, ...options });

test("AI-07 hand contribution is counted once, personal differences cancel", () => {
	const rows = [ours, weak, leader];
	const team = assessCamp(rows).get("wei");
	const total = rows.slice(1).reduce((n, p) => n + goal(rows, p).threat - p.rank, 0);
	assert.ok(Math.abs(total - 2 * team.power) < 1e-10);
	assert.equal(goal(rows, ours).threat, assessCamp(rows).get("shu").power + ours.rank);
	assert.equal(assessCamp([seat(null, 3)]).size, 0);
});

test("AI-07-1 safe elimination beats raw threat, public defense reverses it", () => {
	const rows = [ours, weak, leader];
	const high = goal(rows, leader), low = goal(rows, weak);
	assert.ok(high.threat > low.threat);
	assert.ok(hit(low, { lethal: true }).score > hit(high).score);
	for (const reason of ["fatalCounter", "defense"]) {
		const blocked = hit(low, { lethal: true, [reason]: true });
		assert.ok(!blocked.certain && blocked.score < hit(high).score);
	}
	assert.ok(goal([ours, leader], leader).threat < high.threat);
});

test("AI-07-2/3 preserve a weaker camp only while a leader exists and no continuation pays", () => {
	const rows = [ours, ours, leader, leader, leader, leader, third, seat("wu", 2)];
	const prey = goal(rows, third);
	const pressure = hit(goal(rows, leader)).score;
	assert.ok(prey.preserve && hit(prey, { lethal: true, urgent: true }).score < pressure);
	assert.ok(hit(prey, { lethal: true, urgent: true, reward: 1 }).score > pressure);
	assert.ok(hit(prey, { lethal: true, urgent: true, reward: 1, cost: 10 }).score < pressure);
	assert.equal(goal([ours, third], third).preserve, false);
});

test("AI-07-4 retaliation reverses equal candidates without multiplying the engine total", () => {
	const rows = [ours, leader, weak];
	const target = goal(rows, leader);
	assert.ok(hit(target, { counter: 2 }).score < hit(target).score);
	assert.equal(hit(target, { engine: 7, counter: 2 }).score, 7);
});

test("AI-07-5 order and known follow-up apply separately", () => {
	const early = seat("wei", 2, 2, 1.5), late = seat("wei", 2, 2, 0);
	const rows = [ours, early, late];
	const first = goal(rows, early), last = goal(rows, late);
	assert.ok(first.threat > last.threat);
	assert.ok(hit(last, { support: 1 }).score > hit(first).score);
	assert.equal(hit(last, { support: 1, defense: true }).score, hit(last).score);
});

test("AI-07-6 no victory bonus from hidden rescue, redirects or lethal retaliation", () => {
	const g = goal([ours, third], third);
	const end = { win: true, lethal: true };
	assert.ok(hit(g, end).parts.finish > 0);
	for (const key of ["uncertain", "defense", "fatalCounter"]) {
		assert.equal(hit(g, { ...end, [key]: true }).parts.finish, 0);
	}
});

test("AI-07 delay discounts discard pressure and rechecks skipped phases", () => {
	const opponent = seat("wu", 1, 1, 1.2);
	const loaded = seat("wei", 4, 3, 0.8);
	const rows = [ours, opponent, loaded];
	const weakDelay = scoreDelay(goal(rows, opponent), 34, 1, 1.2);
	const delay = scoreDelay(goal(rows, loaded), 2.6, 3, 0.8);
	assert.ok(delay.score > weakDelay.score && delay.after > delay.before);
	const skipped = scoreDelay(goal(rows, loaded), 2.6, 3, 0);
	assert.equal(skipped.parts.denied, 0);
	assert.equal(skipped.after, skipped.before);
	assert.ok(skipped.score < weakDelay.score);
});

test("AI-07 keeps at least 100 uniquely named integration scenarios", async () => {
	const cases = [];
	for (const file of ["rules/ai07", "rules/ai07-matrix", "skills/ai07"]) {
		const { scenarios } = await import("./" + file + ".test.mjs");
		cases.push(...scenarios);
	}
	assert.ok(cases.length >= 100);
	assert.equal(new Set(cases.map(s => s.name)).size, cases.length);
	assert.ok(cases.every(s => s.name.includes("AI-07") && s.bots === "all"));
});
