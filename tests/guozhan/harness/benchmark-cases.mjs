import { testPolicies, strategyFor } from "./ai-experiment.mjs";

export function benchmarkPolicies() {
	const registry = testPolicies();
	// A deliberately weak ordering for testing the evaluator. Keep the sign
	// and legality of each candidate. No access to the fixture or the answer.
	registry.registerPolicy("low-card", "1", (kind, score) =>
		kind === "chooseCard" && score > 0 ? 1 / (1 + score) : score);
	return registry;
}

const X = ["gz_guanyu", "gz_zhangfei", "shu"];
const Y = ["gz_caocao", "gz_guojia", "wei"];
const attacker = ["gz_liubei", "gz_zhangfei", "shu"];
const defender = ["gz_caocao", "gz_xuzhu", "wei"];
const sha = "sha:spade:7", red = "shan:diamond:8";
const fire = "sha:heart:4:fire", wine = "jiu:club:9";
const armor = "tengjia:club:2";

function unit([main, vice, identity], extras = {}) {
	return { main, vice, identity, shown: 1, ...extras };
}

function question(id, hand, hp, accepted, { actor = attacker, equip = [], selfHp } = {}) {
	return {
		id, accepted,
		players: [unit(actor, { hand, hp: selfHp }), unit(defender, { hp, equip, hand: id === 4 ? [sha] : [] })],
	};
}

// Labels are frozen independently of the two engine runs. Only the first
// phaseUse is scored. A lethal line also requires the engine to confirm death.
export const questions = [
	question(1, [wine, sha], 2, [["jiu", "sha"]]),
	question(2, ["guohe:spade:3", wine, fire], 3, [["jiu", "fire-sha"]], { equip: [armor] }),
	question(3, [sha, red], 2, [["sha", "wusheng"], ["wusheng", "sha"]], { actor: X }),
	question(4, [red], 4, [["keep-shan"]], { actor: X, selfHp: 1 }),
	question(5, [fire], 2, [["fire-sha"]], { equip: [armor] }),
	question(6, [sha], 1, [["sha"]]),
];

export function grade(input, actual) {
	const matched = input.accepted.some(line => JSON.stringify(line) === JSON.stringify(actual.actions));
	const lethal = input.id !== 4;
	const reason = !matched ? "unexpected-sequence" : lethal && !actual.killed ? "missed-lethal" :
		!lethal && !actual.retained ? "last-dodge-spent" : null;
	return { id: input.id, missedLethal: lethal && !actual.killed, accepted: input.accepted, actual, reason, pass: !reason };
}

export function scenario(options, question, order = "XY") {
	const players = question?.players ?? (order === "XY" ? [unit(X), unit(Y)] : [unit(Y), unit(X)]);
	const versions = benchmarkPolicies().versions();
	const expected = players.map((_, i) => strategyFor(options, i + 1, versions));
	return {
		name: "AI-02B-" + (question?.id ?? order) + " " + expected[0].id, seed: options.seed, players,
		benchmark: { options, expected, id: question?.id, order },
		bots: "all", commanders: false, inpile: true,
	};
}
