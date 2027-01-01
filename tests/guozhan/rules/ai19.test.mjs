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

export async function verify({ kind, result, batch }) {
	if (batch) return followUp(kind);
	const { game, get, lib } = await import("noname");
	const [source, actor, ally] = game.players;
	const check = (ok, data) => { if (!ok) throw Error(JSON.stringify({ kind, ...data })); };
	if (kind === "legacy" && !window.scenario?.commonProbe) get.guozhanStrategyEnabled = (_, key) => key !== "AI-19A";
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

const sha = "sha:spade:7";
for (const kind of ["future", "legacyB", "spare", "hidden", "defense", "revive"]) {
	const hand = kind === "defense" ? [sha] : kind === "revive" ? [] : kind === "spare" ? [peach, "tao:heart:6"] : [peach];
	const source = { ...enemy, hand: kind === "defense" ? [duel, sha, "shan:heart:3"] : [duel, sha] };
	const later = seat("shu", "weiyan", "shibing1shu", { hp: 1 });
	add("AI-19B " + kind, [source, seat("shu", "zhaoyun", "pangtong", { hp: kind === "revive" ? 1 : 3, hand }), wang, other, later], { kind, batch: true });
}
for (const kind of ["recruit", "soldier", "spentPrint", "peachInstead"]) {
	const source = seat("shu", "liubei", "weiyan", { hand: [duel] });
	const payer = seat("wei", "caoren", "xiahoudun", { hand: kind === "soldier" || kind === "spentPrint" ? [] : [peach, "shan:heart:3"] });
	const ally = seat("wei", "zhanghe", "shibing1wei", { hp: 1 });
	add("AI-19B " + kind, [source, payer, ally, other, seat("wei", "caopi", "guojia")], { kind, batch: true });
}

add("AI-19B slots", [enemy, seat("shu", "wangping", "pangtong", { hp: 1 }),
	seat("shu", "zhaoyun", "shibing1shu", { hp: 1 }), other], { kind: "slots", batch: true });

for (const kind of ["finish", "finishGuard"]) add("AI-19B " + kind, [enemy, seat("shu", "zhaoyun", "pangtong", { hp: 1 }),
	seat("shu", "guanyu", "zhangfei", { hp: 1, hand: [sha, kind === "finish" ? "sha:club:6" : "shan:heart:3"] }), { ...other, hp: 2 }],
{ kind, batch: true });

async function followUp(kind) {
	const { game, get, lib, _status } = await import("noname");
	const [source, actor, ally, , later] = game.players;
	const check = (ok, data) => { if (!ok) throw Error(JSON.stringify({ kind, ...data })); };
	const used = () => actor.getHistory("useCard").map(e => e.card.name);
	const canPrint = () => lib.skill._gz_commander.hiddenCard(actor, "wuxie");
	ally.guozhanSeatOwner = "bot";
	let trace;
	get.guozhanRecordPrint = (p, data) => { if (p === actor) trace = data; };
	const play = (name, target) => source.useCard(source.getCards("h", name)[0], target);
	if (kind.startsWith("finish")) {
		const foe = game.players[3];
		await ally.addShownCards(ally.getCards("h"), "visible_finish");
		await play("juedou", ally);
		check(actor.name2 === "gz_shibing_baima" && ally.hp === 1 && ally.countCards("h") === 2,
			{ vice: actor.name2, hp: ally.hp, hand: ally.countCards("h") });
		_status.currentPhase = ally;
		await ally.phaseUse();
		const attacks = ally.getHistory("useCard").filter(e => e.card.name === "sha");
		check(kind === "finish" ? foe.isDead() && attacks.length >= 2
			: foe.hp === 1 && attacks.length === 1 && ally.countCards("h", "shan") === 1, { hp: foe.hp, attacks: attacks.length });
		return;
	}
	if (kind === "slots") {
		actor.awakenSkill("gz_hj_jianglue");
		await play("juedou", ally);
		check(actor.name1 === "gz_shibing_baima" && actor.name2 === "gz_pangtong" && ally.hp === 1,
			{ main: actor.name1, vice: actor.name2, hp: ally.hp });
		await actor.damage(source);
		check(actor.hp === 3 && actor.storage.gz_niepan, { hp: actor.hp });
		return;
	}
	if (actor.name1 === "gz_caoren") {
		const id = "gz_shibing_niujin";
		if (kind === "spentPrint") _status.guozhanCommanderLimits = { recruited: [], printed: [id] };
		if (kind === "soldier" || kind === "peachInstead") {
			await later.removeCharacter(1);
			check(later.name2 === id, { later: later.name2 });
		}
		check(canPrint() === (kind !== "spentPrint"), { canPrint: canPrint() });
		await play("juedou", ally);
		const limits = _status.guozhanCommanderLimits;
		const pay = kind === "recruit" || kind === "soldier";
		if (kind === "recruit" || kind === "peachInstead") {
			check(trace?.plans[0].gain === (pay ? 4 : 0) && trace.defer === !pay, { trace });
		}
		check(actor.name1 === "gz_caoren" && (pay ? actor.name2.startsWith("gz_shibing") : actor.name2 === "gz_xiahoudun")
			&& actor.hasSkill("gz_niujin") === (kind === "recruit") && actor.hasSkill("gz_ganglie") === !pay
			&& limits.printed.includes(id) === (kind !== "peachInstead") && limits.recruited.includes(id) === (kind !== "spentPrint")
			&& used().includes("tao") === (kind === "peachInstead") && ally.isAlive() === (kind !== "spentPrint"),
		{ vice: actor.name2, limits, used: used(), hp: ally.hp, skills: actor.skills });
		return;
	}
	ally.awakenSkill("gz_hj_jianglue");
	later.guozhanSeatOwner = "human";
	if (kind === "legacyB") get.guozhanStrategyEnabled = (_, key) => key !== "AI-19B";
	if (kind !== "hidden") await source.addShownCards(source.getCards("h", "sha"), "visible_next");
	await play("juedou", ally);
	if (kind === "revive") {
		check(ally.isDead() && actor.name2 === "gz_pangtong", { hp: ally.hp });
		await actor.damage(source);
		check(actor.isAlive() && actor.hp === 3 && actor.storage.gz_niepan, { hp: actor.hp });
		return;
	}
	if (kind === "defense") {
		check(actor.name2 === "gz_shibing_baima" && !actor.hasSkill("gz_niepan") && !canPrint(), { vice: actor.name2 });
		await play("sha", actor);
		check(actor.hp === 3 && source.countCards("h") === 0 && actor.countCards("h", "shan") === 1,
			{ hp: actor.hp, used: used(), source: source.countCards("h") });
		return;
	}
	const paid = kind === "future";
	check(trace?.reserve === paid && trace.followUp === (["future", "hidden"].includes(kind) ? "AI-19B" : null), { trace });
	check(ally.hp === 1 && (actor.name2 === "gz_shibing_baima") === paid && used().includes("tao") === !paid,
		{ hp: ally.hp, vice: actor.name2, used: used() });
	check(source.canUse({ name: "sha", isCard: true }, later), { error: "不可达" });
	await play("sha", later);
	const saved = paid || kind === "spare";
	check(later.isAlive() === saved && (!saved || later.hp === 1) && used().filter(name => name === "tao").length === (kind === "spare" ? 2 : 1),
		{ hp: later.hp, used: used() });
}
