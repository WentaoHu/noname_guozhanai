import { seat, deck } from "./ai14.test.mjs";

const sha = "sha:spade:7";
const peaches = ["tao:heart:4", "tao:heart:6"];
const wei = [seat("wei","caopi","dianwei"), seat("wei","zhangliao","xuzhu", { hp: 1 }),
	seat("wei","zhanghe","yuejin"), seat("wei","caocao","xiahouyuan")];
const shu = [seat("shu","weiyan","huangzhong"), seat("shu","liubei","machao"), seat("shu","zhaoyun","pangtong")];
const wu = [seat("wu","sunjian","lvmeng"), seat("wu","sunquan","ganning")];
const qun = seat("qun","re_yuanshao","yanwen");
export const scenarios = [];
function add(name, players, probeIndex) {
	scenarios.push({ name: "AI-15 " + name, players, bots: "all", seed: 521, decisions: [], inpile: true, commanders: false, deck,
		action: { type: "balance", player: 1, probeIndex }, expect: { main: players[0].main } });
}
for (const shape of ["431","422","321","211"]) {
	const [leader, ours, third] = Array.from(shape, Number);
	for (const variant of ["save","skip", ...(shape === "431" ? ["last","threat","short","ban"] : shape === "422" ? ["swap"] : [])]) {
		const [friends, rivals] = variant === "swap" ? [wu,shu] : [shu,wu];
		const helper = { ...friends[0], hand: variant === "last" ? peaches.slice(0,1) : peaches, hp: variant === "threat" ? 1 : 3 };
		const victim = { ...rivals[0], hp: 1, hand: [sha] };
		add(shape + " " + variant, [wei[0], helper, victim, ...wei.slice(1,leader), ...friends.slice(1,ours), ...rivals.slice(1,third)], { variant });
	}
}
const rewardDeck = ["wuxie:spade:13", "wuxie:club:13", "wuxie:diamond:12", ...deck];
for (const split of [true,false]) {
	for (const harvest of [true,false]) {
		const actor = seat("shu","guanyu","zhangfei", { identity: "unknown", hidden: ["main","vice"], shown: 0,
			hand: harvest ? [sha, "sha:club:4"] : ["wuxie:spade:11"] });
		add((split ? "3221" : "332") + (harvest ? " 亮将收割" : " 藏将蓄牌"),
			[actor, wei[1], wei[0], shu[1], shu[2], split ? qun : wei[2], wu[1], wu[0]], { reveal: true, harvest });
		scenarios.at(-1).deck = rewardDeck;
	}
}

for (const [shape, extra] of [["331",[wei[2], shu[2], shu[1]]], ["321",[wei[2], shu[1]]], ["211",[]], ["111",[]]]) {
	for (const danger of [false,true]) {
		const actor = { ...wu[0], hp: danger ? 1 : 3, hand: [sha] };
		const prey = { ...shu[0], hp: shape === "331" ? 3 : 1, hand: shape === "331" ? [] : ["sha:club:3"] };
		const rival = { ...wei[1], hp: 3, ...(shape === "111" && { hand: ["sha:club:4", "sha:club:5", "sha:club:8", "sha:club:9"], equip: ["zhuge:diamond:1"] }) };
		const center = shape === "111" ? [] : [wei[0], ...extra];
		if (shape === "321") center.reverse();
		add(shape + (danger ? " 自保" : " 制衡"), [actor, rival, ...center, prey], { shape, danger });
	}
}

// Both adjacent enemies can be eliminated. Rotate the larger opposing
// faction, leaving the actor, hand, distance and life unchanged.
for (const reverse of [false, true]) {
	const actor = { ...wu[0], hand: [sha] };
	const left = wei[1], right = { ...shu[0], hp: 1 };
	const seats = reverse ? [right, left] : [left, right];
	add("三对五 双收割点 " + reverse, [actor, seats[0], wei[0], wu[1], wei[2],
		seat("wu","huanggai","luxun"), shu[1], seats[1]], { simplify: true });
}


for (const front of [true, false]) {
	for (const mode of ["armed", "blocked", "replacement"]) {
		const actor = { ...wu[0], hand: [sha] };
		const first = { ...wei[1], hp: 3 }, last = shu[0];
		const weapon = { equip: ["zhuge:diamond:1"], hand: mode === "replacement" ?
			["sha:club:8", "sha:club:9", "sha:spade:8", "sha:spade:9"] :
			["sha:club:3", "sha:club:4", "sha:club:5", "sha:spade:10"] };
		add("暗手压力 " + front + " " + mode, [actor, { ...first, ...(front && weapon) }, wei[0], wei[2],
			shu[1], shu[2], { ...last, ...(!front && weapon) }], { pressure: mode, front });
	}
}

for (const row of scenarios.slice()) {
	const q = row.action.probeIndex;
	if (q.simplify || q.variant === "save" && row.players.length === 8 || q.reveal && !q.harvest
		|| ["331", "321"].includes(q.shape) && !q.danger || q.shape === "211" && q.danger) {
		scenarios.push({ ...row, name: row.name + " 回退", action: { ...row.action, probeIndex: { ...q, legacy: true } } });
	}
}

export async function verify({ pressure, front, simplify, legacy, variant, reveal, harvest, shape, danger }) {
	const { game, get, lib, _status } = await import("noname");
	if (legacy) get.guozhanStrategyEnabled = (_, key) => key !== "AI-15";
	const [a,b,c,d] = game.players;
	if (pressure) {
		const armed = front ? b : game.players.at(-1);
		if (pressure === "blocked") await armed.turnOver();
		if (armed.getKnownCards(a).length) throw Error("初始暗牌泄露");
		const before = get.guozhanFocus(a, armed, { card: a.getCards("h")[0] });
		const hidden = armed.getCards("h")[0];
		const original = hidden.name;
		try {
			hidden.name = "shan";
			const next = get.guozhanFocus(a, armed, { card: a.getCards("h")[0] });
			if (JSON.stringify(before) !== JSON.stringify(next)) throw Error("未知响应改变评分");
		} finally { hidden.name = original; }
		await a.phaseUse();
		const target = a.getHistory("useCard").find(e => e.card.name === "sha")?.targets[0];
		if (pressure === "blocked" ? target === armed : target !== armed || armed.hp !== 2) {
			throw Error(JSON.stringify({ hit: target?.identity, hp: armed.hp, action: before?.action, score: before?.score }));
		}
		return;
	}
	if (simplify) {
		const alternatives = [b, game.players.at(-1)];
		const high = alternatives.find(p => p.identity === "wei");
		const low = alternatives.find(p => p !== high);
		const card = a.getCards("h")[0];
		const scores = alternatives.map(p => get.guozhanFocus(a, p, { card }));
		if (!alternatives.every(p => a.canUse(card, p)) || !scores.every(r => r?.action.lethal)) throw Error("未形成两个击杀点");
		await a.phaseUse();
		if (!high.isDead() || !low.isAlive()) throw Error(JSON.stringify({ hit: a.getHistory("useCard")[0]?.targets[0]?.identity, scores: scores.map(r => r.score) }));
		const next = get.guozhanFocus(a, low, { card: { name: "sha" } });
		if (next?.goal.field.sides.find(s => s.side === "wei")?.size !== 2) throw Error("减员后仍按三人方计算");
		return;
	}
	if (shape) {
		const prey = game.players.at(-1);
		if (prey.countCards("h")) await prey.addShownCards(prey.getCards("h"), "visible_threat");
		if (shape === "111") await b.addShownCards(b.getCards("h"), "visible_leader");
		const scores = [];
		get.guozhanRecordFocus = (actor, t, r) => { if (actor === a) scores.push([t.identity, r.score, r.reasons]); };
		await a.phaseUse();
		const target = a.getHistory("useCard").find(e => e.card.name === "sha")?.targets[0];
		let expected;
		if (legacy) expected = shape === "321" ? prey.isDead() : b.hp === 2;
		else if (shape === "331") expected = danger ? !!target : !target;
		else expected = danger ? prey.isDead() : prey.isAlive() && b.hp === 2;
		if (!expected) throw Error(JSON.stringify({ hit: target?.identity, scores, hp: prey.hp }));
		return;
	}
	if (reveal) {
		for (const slot of [0,1]) for (const skill of get.character(a["name" + (slot + 1)], 3)) {
			a.skills.remove(skill);
			a.hiddenSkills.add(skill);
			a.addSkillTrigger(skill, true);
		}
		a.group = a.name = a.sex = "unknown";
		a.trueIdentity = "shu";
		_status.guozhanActiveFactions = ["wei","shu","wu","qun"];
		_status.initshown = true;
		game.roundNumber = a.phaseNumber = harvest ? 3 : 1;
		const trigger = game.createEvent("trigger", false);
		trigger.player = a;
		trigger.skill = "_mingzhi1";
		trigger._trigger = { name: "phase", player: a };
		trigger.setContent(lib.skill._mingzhi1.content);
		await trigger;
		const shown = a.identity;
		await a.phaseUse();
		if (legacy ? shown !== "shu" : harvest ? shown !== "shu" || !b.isDead() : !a.isUnseen() || a.countCards("h") !== 1) {
			throw Error(JSON.stringify({ shown, hp: b.hp, hand: a.countCards("h") }));
		}
		return;
	}
	if (variant === "skip") await c.turnOver();
	if (variant === "ban") {
		lib.skill.test_ban = { mod: { cardSavable(card) { if (card.name === "tao") return false; } } };
		b.addSkill("test_ban");
	}
	await c.addShownCards(c.getCards("h"), "visible_cross");
	c.guozhanSeatOwner = "human";
	const trace = [];
	get.guozhanRecordSave = (p, t, r) => { if (p === b && t === c) trace.push(r); };
	await c.damage(a, variant === "short" ? 3 : 1);
	const used = b.getHistory("useCard").filter(e => e.card.name === "tao").length;
	const save = !legacy && ["save","swap"].includes(variant);
	if (c.isAlive() && !c.isTurnedOver()) {
		_status.currentPhase = c;
		await c.phaseUse();
	}
	if (trace.some(r => r.fallback) || (variant === "ban" ? trace.length : !trace.length)) throw Error("求桃机会 " + JSON.stringify(trace));
	if (save ? used !== 1 || !c.isAlive() || !d.isDead() || b.isFriendOf(c) : used || c.isAlive()) {
		throw Error(JSON.stringify({ used, alive: c.isAlive(), leaderHp: d.hp, trace }));
	}
}
