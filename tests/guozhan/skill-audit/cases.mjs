import { scenarios } from "../skills/lingtongGuanxingAI.test.mjs";
import { questions } from "../harness/benchmark-cases.mjs";

// Freeze before collecting. An acceptable decision is a set, not a reference move.
// Retain #208 verbatim. No extra entries in the regular scenario runner.
const known = ["G1", "Y1", "G2", "Y2", "Y3", "G3", "G4", "G5"];
const zhuge = scenarios[0].players[0];
const enemy = scenarios[0].players[1];
const lingtong = scenarios[1].players[1];
const cao = { main: "gz_caohong", vice: "gz_xuhuang", identity: "wei", shown: 1 };
const end = { type: "phaseJieshu", player: 1 };
const prepare = { type: "phaseZhunbei" };
const draw = { type: "phaseDraw" };
const next = { type: "phaseJudge", player: 2, turn: 2 };
const sequence = (...plays) => ({ type: "sequence", player: 1, plays });
const peach = "tao:heart", black = "sha:spade", club = "sha:club", red = "shan:diamond";
const holdout = [
	["Y4", [lingtong, { ...enemy, equip: ["dilu:club"] }, zhuge], { type: "phaseUse", player: 1 }],
	["G6", [{ ...zhuge, judge: ["bingliang:spade"] }, enemy, lingtong],
		{ type: "turn", player: 1, phases: ["phaseZhunbei", "phaseJudge", "phaseDraw"] },
		[black, red, peach, club, black]],
	["G7", [zhuge, { ...enemy, judge: ["lebu:club"] }, lingtong, scenarios[0].players[2]],
		sequence(prepare, draw, next), [peach, club, "wuzhong:heart", black, red, black]],
	["G8", [zhuge, { ...enemy, judge: ["lebu:club"] }, lingtong, scenarios[0].players[2]],
		sequence(prepare, draw, { type: "draw", amount: 1 }, next), [peach, club, "wuzhong:heart", black, red, black]],
	["H1", [{ ...cao, hand: ["qinggang:spade"] }, { ...zhuge, equip: ["bagua:club"] }, enemy], end],
	["H2", [{ ...cao, equip: ["bagua:club"] }, zhuge, lingtong], end],
	["H3", [cao, zhuge, enemy], end],
	// Post-pilot diagnostic only: same input as H1 without Cangji.
	["H4", [{ ...cao, hand: ["qinggang:spade"] }, { ...zhuge, vice: "gz_zhangfei", equip: ["bagua:club"] }, enemy], end],
];

export const cases = new Map([
	...scenarios.map((s, i) => [known[i], s]),
	...holdout.map(([name, players, action, deck]) => [name, {
		name, players, action, deck: deck ?? questions[0].players.flatMap(p => p.hand ?? []),
		seed: 802, decisions: [], bots: "all", expect: name === "G6" ? { hand: [], judge: [] } : { inGame: true },
	}]),
]);
export const skills = { Y: "yongjin", G: "gz_guanxing", H: "fake_huyuan" };
