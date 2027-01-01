// Synthetic eight-seat records for denominator, replay and guard tests.
import { pairedPlan } from "./paired-plan.mjs";
import { compact, pairedReport, protocol } from "./paired-report.mjs";

export async function example(mode, options = {}) {
	const manifest = { ...await pairedPlan({ mode, games: 2, ...options }, 5), protocol };
	const { config, fixtures } = manifest;
	const rows = fixtures.map(job => {
		const seats = job.sides.map((side, i) => {
			const [main, deputy] = config.pool.slice(i * 2, i * 2 + 2);
			return { seat: i + 1, strategy: config.policies[side], candidates: [main, deputy, config.pool[18 + i]],
				main, deputy, hp: 3, maxHp: 3, hand: { count: 4, digest: "hand" + i } };
		});
		const draft = config.stage === "draft";
		return {
			...job, status: "ok", engineVersion: "test", pool: config.pool, packs: config.selected,
			opening: { firstSeat: 1, pile: { count: 160, digest: "pile" }, seats, activeFactions: ["wei", "shu"] },
			deck: { exact: true, actual: 160, mode: config.deck, adaptation: config.adaptation },
			actionSequence: { count: 8, digest: "same" }, remaining: { digest: "same" },
			ending: { winnerSeat: 1, seats: seats.map(({ seat }) => ({
				seat, identity: seat < 5 ? "wei" : "shu", outcome: seat < 5 ? "win" : "loss",
			})) },
			calls: seats.map(({ seat, strategy }) => ({ seat, policy: strategy, effectiveCalls: 1,
				kind: draft ? "chooseCharacter" : "chooseTarget", stage: draft ? "draft" : "in-game" })),
			decisions: seats.map(({ seat }) => ({ seat, kind: draft ? "chooseCharacter" : "chooseTarget",
				...(draft ? { scores: [{ total: 1, engine: 1 }] } : {}), elapsedMs: 2, candidates: [], selected: [] })),
			metrics: seats.map(({ seat }) => ({ seat, spent: 0, discarded: 1, turns: 1, kills: 0, damage: 1,
				alive: seat !== 4, rescues: 0, friendlyReview: 0, reveals: 0, unknownDamage: 0 })),
		};
	});
	const report = () => pairedReport(manifest, rows.map(r => compact(r, config.stage)));
	return { manifest, rows, report };
}
