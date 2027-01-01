import { deck, seat } from "./ai14.test.mjs";

const duel = "juedou:spade:1";
const peach = "tao:heart:4";
const enemy = seat("wei", "zhangliao", "xuzhu", { hand: [duel] });
const wang = seat("shu", "wangping", "shibing1shu", { hp: 1 });
const other = seat("wu", "sunjian", "lvmeng");
export const scenarios = [];

function add(name, players, probeIndex) {
	scenarios.push({ name, players, bots: "all", seed: 521, decisions: [], inpile: true, commanders: true, deck,
		action: { type: "commanderDecision", player: 1, probeIndex }, expect: { main: players[0].main } });
}
for (const [kind, result, hp = 1, hand = []] of [
	["reserve", "pass"], ["spent", "print"], ["safe", "print", 3], ["human", "print"],
	["core", "print"], ["light", "pass"], ["physical", "physical", 1, ["wuxie:spade:11"]],
	["peach", "save", 3, [peach]], ["blocked", "print", 3, [peach]],
	["legacy", "print", 3, [peach]], ["cheap", "print", 3, [peach]],
	["pair", "save", 3, [peach]], ["boost", "print", 3, [peach]],
]) {
	const target = kind === "light" ? { ...wang, hp: 2 } : wang;
	add("AI-19A " + kind, [enemy, seat("shu", "zhaoyun", kind === "pair" ? "zhangfei" : "pangtong", { hp, hand }), target, other], { kind, result });
}

export async function verify({ kind, result }) {
	const { game, get, lib } = await import("noname");
	const [source, actor, ally] = game.players;
	const check = (ok, data) => { if (!ok) throw Error(JSON.stringify({ kind, ...data })); };
	if (kind === "legacy") get.guozhanStrategyEnabled = (_, key) => key !== "AI-19A";
	ally.guozhanSeatOwner = kind === "human" ? "human" : "bot";
	if (kind !== "core") ally.awakenSkill("gz_hj_jianglue");
	const original = actor.name2;
	let trace;
	get.guozhanRecordPrint = (p, detail) => { if (p === actor) trace = detail; };
	if (kind === "boost") source.addSkill("gz_luoyi_buff");
	if (kind === "spent" || kind === "cheap") actor.awakenSkill("gz_niepan");
	if (kind === "blocked") {
		lib.skill.test_no_save = { mod: { cardSavable(card) { if (card.name === "tao") return false; } } };
		actor.addSkill("test_no_save");
	}
	const canPrint = () => lib.skill._gz_commander.hiddenCard(actor, "wuxie");
	check(canPrint(), { error: "没有合法印牌来源" });
	await source.useCard(source.getCards("h")[0], ally);
	const used = actor.getHistory("useCard").map(e => e.card.name);
	const paid = result === "print";
	if (result === "save" || kind === "cheap") {
		check(trace?.version === "AI-19A" && trace.defer === !paid && trace.plans.length === 1
			&& trace.plans[0].slot === 1 && (kind !== "pair" || trace.plans[0].loss > 5), { trace });
	} else check(!trace, { trace });
	check(actor.name1 === "gz_zhaoyun" && actor.name2 === (paid ? "gz_shibing_baima" : original)
		&& actor.hasSkill("gz_niepan") === (!paid && original === "gz_pangtong") && canPrint() === !paid
		&& (kind === "reserve" ? ally.isDead() : ally.isAlive() && ally.hp === 1)
		&& used.includes("tao") === (result === "save")
		&& used.includes("wuxie") === (paid || result === "physical"),
	{ used, vice: actor.name2, hp: ally.hp, canPrint: canPrint(), niepan: actor.hasSkill("gz_niepan") });
}
