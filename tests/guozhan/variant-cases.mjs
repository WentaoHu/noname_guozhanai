import { cases, skills } from "./skill-audit/cases.mjs";
import { evaluate } from "./skill-audit/audit.mjs";
import { assertState } from "./harness/assertions.mjs";
import { digest } from "./tuning-plan.mjs";
const [wei, ling, ally, zhuge] = cases.get("Y2").players;
const enemy = cases.get("G1").players[1];
const owner = cases.get("Y1").players[1];
const friend = cases.get("Y1").players[0];
const judge = cases.get("G3").action;
const use = { type: "phaseUse", player: 2 };
const hand = ["sha:spade", "shan:diamond", "tao:heart", "sha:club", "wuzhong:heart", "sha:diamond", "sha:heart"];
const next = { type: "phaseJudge", player: 2, turn: 2 };
const prepare = { type: "phaseZhunbei" },
	draw = { type: "phaseDraw" };
const sequence = (...plays) => ({ type: "sequence", player: 1, plays });
const rules = {
	Yopen: "公开三件由暗将移入己方不同空栏，任意次序与己方受益人。少搬只记目标未达",
	Ysave: "一血且仅藤甲可防相邻普通杀，移入本人防具栏",
	Yfriend: "仅有明置队友装备且无额外收益，保留限定技",
	Yslot: "一血时取一件防具，唯一己方空栏被占后停止",
	Gorder: "按实际判定顺序，乐用红桃、兵用梅花。余牌与同花色多解",
	Gextra: "观星后实际摸牌再插入额外摸牌，截断下家归因",
	Ghidden: "下家暗置不判关系，核对实际判定与可控范围",
	Grejudge: "明置司马懿有改判可能，保留原判与实判，截断归因",
};
export const keys = Object.keys(rules);
const held = new Set(["Yslot", "Grejudge"]);
export function generate() {
	const out = [];
	for (const family of keys)
		for (const i of [0, 1]) {
			const id = family + "-" + (i + 1);
			let players,
				action = use,
				deck = hand;
			const hidden = { ...wei, equip: undefined };
			const delays = i ? ["lebu:club", "bingliang:spade"] : ["bingliang:spade", "lebu:club"];
			const pile = i
				? ["sha:club", "tao:heart", "sha:heart", "shan:diamond", "sha:spade"]
				: ["sha:spade", "sha:heart", "sha:club", "tao:diamond", "shan:club"];
			switch (family) {
				case "Yopen":
					players = i ? [ally, ling, wei, zhuge] : [wei, ling, zhuge, ally];
					break;
				case "Ysave":
					players = [
						{ ...enemy, equip: ["tengjia:club"], hand: [i ? "sha:club" : "sha:spade"] },
						{ ...owner, hp: 1 },
						i ? zhuge : { main: "gz_lvbu", vice: "gz_jiling", identity: "qun", shown: 1 },
					];
					action = sequence({ ...use, turn: 2 }, { type: "useCard", card: "sha", player: 1, target: 2, turn: 1 });
					action.player = 2;
					break;
				case "Yfriend":
					players = [
						{ ...friend, equip: i ? ["chitu:heart"] : ["dilu:club", "dinglanyemingzhu:diamond"] },
						owner,
						enemy,
						zhuge,
					];
					break;
				case "Yslot":
					players = [
						{ ...enemy, equip: [i ? "bagua:club" : "baiyin:club"] },
						{ ...owner, hp: 1 },
						{ ...zhuge, equip: ["tengjia:club"] },
					];
					break;
				case "Gorder":
					players = [{ ...zhuge, judge: delays }, enemy, ally, owner];
					deck = pile;
					action = judge;
					break;
				case "Gextra":
				case "Ghidden":
					players = [zhuge, { ...(family === "Ghidden" ? hidden : enemy), judge: [delays[0]] }, ally, owner];
					deck = [...pile, "sha:diamond", "sha:club", "sha:spade"];
					action = sequence(prepare, draw, ...(family === "Gextra" ? [{ type: "draw", amount: i + 1 }] : []), next);
					break;
				case "Grejudge":
					players = [{ ...zhuge, judge: [delays[0]] }, { ...enemy, main: "gz_simayi", hand: ["sha:spade"] }, ally, owner];
					action = judge;
					deck = pile;
					break;
			}
			const scenario = {
				players,
				action,
				deck,
				name: id,
				seed: 12521 + i,
				decisions: [],
				bots: "all",
				expectPlayer: family === "Ysave" ? 1 : action.player,
				expect: { inGame: true },
			};
			out.push({
				id,
				family,
				skill: skills[id[0]],
				partition: held.has(family) ? "practice" : "dev",
				scenario,
				rule: rules[family],
			});
		}
	for (const [id, scenario] of [...cases].slice(0, 8)) {
		out.push({
			id,
			family: id,
			partition: "known",
			skill: skills[id[0]],
			rule: scenario.expect,
			scenario: { ...scenario, expect: { inGame: true } },
		});
	}
	return out;
}

export function validate(items) {
	const partitions = new Map(),
		ids = new Set(),
		seen = new Set();
	for (const { id, family, partition, scenario, skill } of items) {
		if (partitions.has(family) && partitions.get(family) !== partition) throw Error("cross-partition family");
		partitions.set(family, partition);
		const { players, deck, action } = scenario;
		const names = players.flatMap(p => [p.main, p.vice]);
		if (new Set(names).size !== names.length || !players[action.player - 1] || skill !== skills[id[0]] || !deck.length)
			throw Error("illegal scenario");
		const projection = players.map(p => (p.hidden ? { hidden: true, hp: p.hp, equip: p.equip, judge: p.judge } : p));
		const key = digest([projection, deck, action]);
		if (seen.has(key) || ids.has(id)) throw Error("duplicate question");
		ids.add(id);
		seen.add(key);
	}
	return digest(items);
}
export function visible(row) {
	const board = row.board.map(p => {
		if (p.group === "unknown" && p.visible.some(Boolean)) throw Error("hidden identity in evidence");
		return { visible: p.visible, group: p.group, hp: p.hp, handCount: p.handCount, equip: p.equip, judge: p.judge };
	});
	return { board, seat: row.seat, timing: row.timing, offered: row.offered, legal: row.candidates };
}
export function decision(row) {
	return row.skill === "yongjin"
		? { accepted: row.accepted, moves: row.steps.map(({ from, to, card, declined }) => ({ from, to, card, declined })) }
		: { accepted: row.accepted, top: row.top, bottom: row.bottom };
}
export function judgeOpportunity(family, row) {
	const verdict = (status, reason) => ({ status, reason });
	const pass = reason => verdict("pass", reason),
		fail = reason => verdict("error", reason),
		unknown = reason => verdict("unknown", reason);
	if (!row?.legal) return unknown("no-opportunity");
	if (row.forced) return unknown("forced");
	if (row.accepted == null) return unknown("missing-choice");
	if (row.skill === "yongjin") {
		const moves = row.steps.filter(s => !s.declined);
		const check = evaluate({ ...row, otherBenefit: false });
		if (!row.accepted)
			return check.status !== "pass" ? check : family === "Yfriend" ? pass("reasonable-decline") : fail("missed-use");
		if (check.reason === "equipment-changed") return fail("settlement-conflict");
		if (check.status !== "pass") return check;
		if (family === "Yfriend") return fail("unnecessary-use");
		if (family === "Ysave")
			return moves.length === 1 && moves[0].to === row.seat && moves[0].card.startsWith("tengjia:")
				? pass("armor")
				: fail("wrong-recipient");
		if (family === "Yslot") return moves.length === 1 && moves[0].to === row.seat ? pass("reasonable-stop") : fail("slot");
		return moves.length === 3 && moves.every(s => row.board[s.to - 1].group === row.board[row.seat - 1].group)
			? pass("three-transfers")
			: fail("partial-objective");
	}
	if (family === "Gextra") return unknown("inserted-draw");
	if (family === "Ghidden") return unknown("unknown-next");
	if (family === "Grejudge") return unknown("possible-rejudge");
	if (!row.accepted) return fail("missed-use");
	if (row.consumption?.filter(e => e.name === "judge").length !== row.board[row.seat - 1].judge.length)
		return unknown("missing-judge");
	return evaluate(row);
}
export function assess(item, data, rows) {
	if (item.partition === "known") {
		try {
			assertState({ ...data.state, deck: data.deck }, item.rule, data.trace);
			return { status: "pass", reason: "regression" };
		} catch (e) {
			return { status: "error", reason: e.message };
		}
	}
	return judgeOpportunity(item.family, rows[0]);
}
