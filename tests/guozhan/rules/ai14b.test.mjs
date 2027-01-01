import { seat, deck } from "./ai14.test.mjs";

const peach = "tao:heart:4";
const enemy = seat("wei", "zhangliao", "xuzhu", { hand: ["juedou:spade:1"] });
const rescuer = seat("shu", "zhaoyun", "pangtong", { hp: 1 });
const spent = seat("shu", "wangping", "shibing1shu", { hp: 1 });
const liu = seat("shu", "liubei", "weiyan", { hand: ["shan:heart:2"] });
const pair = seat("shu", "guanyu", "zhangfei", { hand: ["sha:club:3"] });
const other = seat("wu", "sunjian", "lvmeng", { hp: 2 });
export const scenarios = [];
function add(name, players, probeIndex, commanders = false) {
	scenarios.push({ name: "AI-14B " + name, players, bots: "all", seed: 521, decisions: [], inpile: true, commanders, deck,
		action: { type: "teamRescue", player: 1, probeIndex }, expect: { main: players[0].main } });
}
for (const kind of ["human", "bot", "unknown", "relay", "ordinary", "forbidden", "enemy", "insufficient"]) {
	const target = kind === "enemy" ? { ...other, hp: 1 } : spent;
	const helper = kind === "relay" ? { ...liu, hand: ["tao:heart:6"] } : { ...liu, hand: [] };
	add(kind, [enemy, { ...rescuer, hand: [peach], hp: kind === "ordinary" ? 3 : 1 }, target, helper, seat("wei", "caopi", "dianwei")], { kind });
}
for (const kind of ["spent", "ready", "physical", "revived"]) {
	add("印无懈 " + kind, [enemy, { ...rescuer, hand: kind === "physical" ? ["wuxie:spade:11"] : [] }, spent, other], { kind, print: true }, true);
}
for (const blocked of [true, false]) add("仁德转杀 " + blocked, [liu, pair, other, enemy], { kind: "feed", blocked });

// A full response -> gift -> two attacks path. Rotate the ally ahead of Liu
// Bei without changing anyone's cards. A future gift cannot supply that turn.
for (const early of [true, false]) {
	const source = { ...enemy, hand: [] };
	const giver = { ...liu, hp: 1 };
	const core = { ...pair, equip: ["qinglong:spade:5"] };
	const seats = early ? [giver, core] : [core, giver];
	add("接力供牌 " + early, [source, { ...rescuer, hand: [peach] }, ...seats, other, seat("wei","zhanghe","yuejin")], { kind: "chain", early });
}

for (const row of scenarios.slice()) {
	const probe = row.action.probeIndex;
	if (["bot", "relay", "spent", "feed", "chain"].includes(probe.kind) && !probe.blocked) {
		scenarios.push({ ...row, name: row.name + " 回退", action: { ...row.action, probeIndex: { ...probe, legacy: true } } });
	}
}

export async function verify({ kind, print, blocked, legacy, early }) {
	const { game, get, lib, _status } = await import("noname");
	if (legacy && !window.scenario?.commonProbe) get.guozhanStrategyEnabled = (_, key) => key !== "AI-14B";
	const [a,b,c,d] = game.players;
	const check = (ok, detail) => { if (!ok) throw Error(JSON.stringify(detail)); };
	if (kind === "chain") {
		const [giver, core] = early ? [c,d] : [d,c];
		const foe = game.players[4];
		giver.guozhanSeatOwner = "bot";
		await core.addShownCards(core.getCards("h"), "visible_chain");
		await giver.damage(a);
		check(giver.hp === 1 && b.countCards("h") === 0, "供牌者失救");
		for (const actor of [c,d]) {
			_status.currentPhase = actor;
			await actor.phaseUse();
		}
		const attacks = core.getHistory("useCard").filter(e => e.card.name === "sha").length;
		check(early && !legacy ? foe.isDead() && attacks >= 2 : foe.isAlive() && attacks <= 1, { attacks, hp: foe.hp, given: giver.countCards("h"), plays: core.getHistory("useCard").map(e => [e.card.name, e.targets[0]?.identity]) });
		return;
	}
	if (kind === "feed") {
		if (blocked) await b.turnOver();
		await b.addShownCards(b.getCards("h"), "visible_team");
		await a.phaseUse();
		const given = b.countCards("h") === 2;
		if (!blocked) {
			_status.currentPhase = b;
			await b.phaseUse();
		}
		const attacks = b.getHistory("useCard").filter(e => e.card.name === "sha").length;
		check(legacy ? !given && attacks === 1 : blocked ? !given : given && attacks >= 2 && c.isDead(), { given, attacks, hp: c.hp });
		return;
	}
	c.guozhanSeatOwner = ["human","relay","enemy","insufficient","forbidden"].includes(kind) ? "human" : kind === "unknown" ? "unknown" : "bot";
	if (kind !== "ready" && kind !== "enemy") c.awakenSkill("gz_hj_jianglue");
	if (print) {
		if (kind === "revived") b.awakenSkill("gz_niepan");
		await a.useCard(a.getCards("h")[0], c);
		const paid = b.name2 !== "gz_pangtong";
		check(kind === "spent" && !legacy ? !paid && c.isDead() : c.hp === 1 && paid === (kind !== "physical"),
			{ paid, hp: c.hp, vice: b.name2, hand: b.countCards("h") });
		return;
	}
	b.awakenSkill("gz_niepan");
	await a.addShownCards(a.getCards("h"), "visible_team");
	if (kind === "forbidden") {
		lib.skill.test_no_peach = { mod: { cardSavable(card) { if (card.name === "tao") return false; } } };
		b.addSkill("test_no_peach");
	}
	const deep = ["relay", "insufficient"].includes(kind);
	await c.damage(a, deep ? 2 : 1);
	const used = b.getHistory("useCard").some(e => e.card.name === "tao");
	const keep = legacy ? kind === "relay" : ["bot","enemy","insufficient","forbidden"].includes(kind);
	check(keep ? !used && c.isDead() : used && c.hp === 1, { used, hp: c.hp, alive: c.isAlive(), other: d.countCards("h") });
}
