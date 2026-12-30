import { benchmarkPolicies } from "./benchmark-cases.mjs";
import { strategyFor } from "./ai-experiment.mjs";

// Integration controls use only the current legal candidate. They have no
// fixture, role, hand of another player, or access to the offline evaluator.
export function teamPolicies() {
	const registry = benchmarkPolicies();
	for (const [name, direction] of [["early-seat", -1], ["late-seat", 1]]) {
		registry.registerPolicy(name, "1", (kind, score, item) => {
			if (!Number.isFinite(score)) return score;
			if (kind === "chooseTarget" && item?.seat) return 10 + direction * item.seat;
			if (kind === "chooseCard" && item?.value === "gz_rende") return 100;
			if (kind === "chooseCard" && item?.name === "guohe") return 20;
			if (kind === "chooseCard" && item?.type === "ownCard" && item.skill === "gz_rende") return 20;
			return score;
		});
	}
	registry.registerPolicy("hold", "1", (kind, score, item) => {
		if (kind !== "chooseCard" || !Number.isFinite(score)) return score;
		return item?.value === "gz_rende" || ["sha", "tao", "guohe"].includes(item?.name) ? -100 : score;
	});
	return registry;
}

export const templates = {
	"1v2": ["A", "B", "B"],
	"1v1v1": ["A", "B", "C"],
	"2v2": ["A", "A", "B", "B"],
};

const sha = "sha:spade:7", second = "sha:spade:8", dodge = "shan:diamond:8";
const burst = [second, "sha:club:3", "sha:club:4", "sha:club:5", "sha:club:8", "sha:club:9", "sha:spade:9"];

function player(identity, main, vice, hand = [], extra = {}) {
	return { identity, main: "gz_" + main, vice: "gz_" + vice, hand, shown: 1, ...extra };
}

// Roles are stable across seat rotations. No annotations are sent to the adapters.
export const windows = {
	"1v2": ["lethal", "control"],
	"1v1v1": ["balance", "reversal"],
	"2v2": ["give", "save", "ally-delay", "blocked", "empty", "enemy-delay"],
};

function lineup(key) {
	const liu = player("shu", "liubei", "weiyan");
	const fei = player("shu", "zhangfei", "huangzhong");
	const cao = player("wei", "caocao", "xuzhu");
	const guo = player("wei", "guojia", "caoren");
	const liao = player("wei", "zhangliao", "xiahoudun", [], { hp: 1 });
	const control = "lebu:club:6";
	switch (key) {
		case "lethal":
			return [{ ...fei, hand: [sha, second] }, guo, liao];
		case "control":
			return [{ ...fei, hand: [control] }, { ...cao, hand: burst, equip: ["zhuge:diamond:1"], reveal: true },
				{ ...liao, hand: [dodge], reveal: true }];
		case "balance":
		case "reversal": {
			const strong = key === "balance" ? 1 : 2;
			const wei = player("wei", "zhangliao", "xuzhu");
			const wu = player("wu", "ganning", "sunjian");
			return [{ ...fei, hp: 3, hand: [control, dodge, "shan:diamond:9"] },
				...[wei, wu].map((p, i) => i + 1 === strong ? { ...p, hp: 4, hand: burst } : { ...p, hp: 1, hand: [dodge] })];
		}
		case "give":
		case "blocked":
			return [{ ...liu, hand: [sha] }, { ...fei, turned: key === "blocked" }, cao,
				{ ...guo, equip: ["jueying:spade:5"] }];
		case "save":
		case "empty":
			// Both legs must respond to the volley even when there is no rescue decision.
			return [{ ...liu, hand: key === "save" ? [dodge, "tao:heart:4"] : [dodge] }, { ...fei, hp: 1 },
				{ ...cao, hand: ["wanjian:heart:1"] }, { ...guo, hand: ["shan:diamond:9"] }];
		case "ally-delay":
		case "enemy-delay": {
			const judge = ["lebu:heart:6"];
			return [player("shu", "machao", "zhaoyun", ["guohe:spade:3"]),
				{ ...fei, judge: key === "ally-delay" ? judge : [] }, cao,
				{ ...guo, judge: key === "enemy-delay" ? judge : [] }];
		}
		default: throw Error("Unknown window " + key);
	}
}

export function runScenario({ mode, key, group, leg, seed, strategy, compare, rotation = 0 }) {
	if (!Object.hasOwn(windows, mode) || !windows[mode].includes(key)) throw Error("Window outside mode");
	const roles = lineup(key);
	const generals = roles.flatMap(p => [p.main, p.vice]);
	if (new Set(generals).size !== generals.length) throw Error("Duplicate general");
	const order = roles.map((_, i) => (i + rotation) % roles.length);
	const players = order.map(i => roles[i]);
	const focus = order.indexOf(0) + 1;
	const firstSeat = ["save", "empty"].includes(key) ? order.indexOf(2) + 1 : focus;
	const groups = order.map(i => templates[mode][i]);
	const options = { seed, group, leg, strategy, compare, focus };
	const versions = teamPolicies().versions();
	const expected = players.map((_, i) => strategyFor(options, i + 1, versions));
	return {
		name: "AI-02C " + key + " " + expected[focus - 1].id, seed, players,
		benchmark: { options, expected, order, team: { mode, key, groups, focus, firstSeat, maxRounds: 1 } },
		bots: "all", commanders: false, inpile: true,
	};
}
