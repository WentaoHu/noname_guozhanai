import test from "node:test";
import assert from "node:assert/strict";
import { assessCamp, objective, scoreTarget } from "../../apps/core/mode/guozhan/src/ai/strategy/focus.js";

const seed = 521;
test("AI-07 randomized public positions preserve information boundaries and score invariants", () => {
	let state = seed;
	const int = n => Math.floor(((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296) * n);
	const near = (x, y) => assert.ok(Number.isFinite(x) && Math.abs(x - y) < 1e-8, x + " vs " + y);
	const sides = ["shu", "wei", "wu", "qun", "han", "jin", null];
	for (let sample = 1; sample <= 5000; sample++) {
		const n = 2 + int(7);
		const rows = Array.from({ length: n }, (_, i) => Object.freeze({
			side: i < 2 ? sides[i] : sides[int(sides.length)],
			life: 1 + int(7), cards: int(13), tempo: int(4) ? 1.5 - i / n : 0, rank: int(9) * 0.45,
		}));
		const victim = rows[1];
		const action = Object.freeze({
			engine: (int(10000) + 1) / 100, slash: true, support: int(n - 1), counter: int(4),
			damage: 1, lethal: victim.life === 1, defense: !int(4), uncertain: !int(2),
			fatalCounter: !int(6), win: n === 2, reward: int(6), urgent: !int(2), cost: int(10),
		});
		try {
			const camps = assessCamp(rows);
			const goal = objective(camps, "shu", victim);
			const hit = args => scoreTarget(goal, { ...action, ...args });
			const plan = hit();
			near(plan.score, Object.values(plan.parts).reduce((x, y) => x + y, 0));
			assert.ok([plan.before, plan.after, goal.hostility, goal.threat].every(Number.isFinite));
			assert.equal(camps.has(null), false);
			if (camps.size === 2) assert.equal(goal.preserve, false);
			// Permuting storage must not change seat order already encoded in tempo.
			const other = objective(assessCamp([...rows].reverse()), "shu", victim);
			near(goal.threat, other.threat);
			near(scoreTarget(other, action).score, plan.score);
			// The aggregate personal deviation is zero. One extra card changes
			// camp power exactly once, independently of size and owner.
			const team = rows.filter(row => row.side === victim.side);
			const aggregate = team.map(row => objective(camps, "shu", row).threat - row.rank);
			near(aggregate.reduce((x, y) => x + y, 0), team.length * camps.get(victim.side).power);
			const extra = { ...victim, cards: victim.cards + 1 };
			const richer = assessCamp(rows.map(row => row === victim ? extra : row));
			near(richer.get(victim.side).power - camps.get(victim.side).power, 0.55);
			assert.ok(objective(richer, "shu", extra).threat > goal.threat);
			// Rebuilding after elimination must remove the seat entirely.
			const remaining = assessCamp(rows.filter(row => row !== victim));
			assert.equal(remaining.get(victim.side)?.size ?? 0, team.length - 1);
			near((remaining.get(victim.side)?.power ?? 0) + goal.personal, goal.enemy);
			near(hit({ cost: action.cost + 1 }).score, plan.score - 1);
			near(hit({ counter: action.counter + 5 }).score, plan.score);
			for (const reason of ["defense", "uncertain", "fatalCounter"]) {
				const blocked = hit({ lethal: true, win: true, [reason]: true });
				assert.equal(blocked.certain, false);
				assert.equal(blocked.parts.finish, 0);
			}
			if (plan.certain || action.defense) near(hit({ support: 0 }).score, plan.score);
			if (action.reward === 0) near(hit({ urgent: false }).score, plan.score);
		} catch (error) {
			throw Error(JSON.stringify({ seed, sample, rows, action }), { cause: error });
		}
	}
});
