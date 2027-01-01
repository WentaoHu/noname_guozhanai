import { scenario, wei, shu, center, wu, sha } from "./strategy-window.mjs";

const fire = "sha:heart:4:fire", tie = "lulitongxin:spade:12", arrows = "wanjian:heart:1";
const invasion = "nanman:spade:7", wine = "jiu:club:9";
export const scenarios = [];
for (const [key, hand, seats, links = []] of [
	["arrows",[arrows],[shu,center[2]]],
	["invasion",[invasion],[shu,center[2]]],
	["spare",[arrows],[shu,{ ...center[0],hp:1 },center[2],center[3]]],
	["abstain",[invasion],[shu,{ ...center[0],hp:1 },center[2],center[3]]],
	["ready",[arrows],[shu,{ ...center[0],hp:1, hand:["shan:heart:2"] },center[2]]],
	["enemyDraw",[tie],[shu,center[2]],[1]],
	["ownDraw",[tie],[shu,center[2],center[0],center[1]],[0,3]],
	["link",[tie,fire],[shu,center[2]]],
	["risk",[tie],[shu,center[2],wu],[1,3]],
	["friend",[wine,fire,sha],[shu,{ ...center[0],hp:1 }],[1,2]],
	["pivot",[arrows,sha],[{...shu,hand:["wuxie:spade:11"],hp:1},center[2]]],
]) scenarios.push(scenario("AI-18B",key,[{ ...wei, hand },...seats],{ key, links }));
for (const item of [arrows,invasion]) {
	const hand = [item === arrows ? "shan:heart:2" : sha];
	const key = item === arrows ? "waitArrows" : "waitInvasion";
	scenarios.push(scenario("AI-18B", key, [{ ...wei,hand:[item] },{ ...shu,hand },{ ...center[2],hand }],{ key, links: [] }));
}
for (const legacy of [true,false]) {
	scenarios.push(scenario("AI-18B", "rescueOrder", [{...wei,hand:[arrows]}, {...shu,hp:1},
		{...center[2],hand:["tao:heart:3"]}], { key:"rescueOrder",links:[] }, legacy));
}
for (const i of [2,3,6]) {
	const s = scenarios[i], { key, links } = s.action.probeIndex;
	scenarios.push(scenario("AI-18B",key,s.players,{key,links},true));
}
export async function check({ key, links, legacy }, { game, get }) {
	const seats = game.players.slice(), [a,b,c,d] = seats;
	for (const i of links) await seats[i].link(true);
	if (key === "rescueOrder") await c.addShownCards(c.getCards("h"),"visible_rescue");
	if (key === "ready") await c.addShownCards(c.getCards("h"),"visible_shan");
	if (key.startsWith("wait")) for (const p of [b,c]) await p.addShownCards(p.getCards("h"), "visible_response");
	const choices = [];
	const record = get.guozhanRecordPlan;
	get.guozhanRecordPlan = (p,r,ms) => {
		record(p,r,ms);
		if (p === a) choices.push([r.first?.kind,r.reason,r.order]);
	};
	await a.phaseUse();
	if (key.startsWith("wait")) {
		if (a.getHistory("useCard").length || !a.countCards("h")) throw Error("未等响应消耗");
		for (const p of [b,c]) await p.discard(p.getCards("h"));
		await a.phaseUse();
	}
	const cards = a.getHistory("useCard").map(e => e.card.name);
	const hp = seats.map(t => t.hp), linked = seats.map(t => t.isLinked()), hand = seats.map(t => t.countCards("h"));
	const counter = b.getHistory("useCard").some(e => e.card.name === "wuxie");
	const draws = seats.map(p => p.getHistory("gain").filter(e => e.getParent("lulitongxin")?.name === "lulitongxin").length);
	const rescue = c.getHistory("useCard").find(e => e.card.name === "tao" && e.targets.includes(b));
	const history = game.getGlobalHistory("everything");
	const ok = {
		rescueOrder: cards.includes("wanjian") && b.hp === 1 && c.hp === 2 && !!rescue &&
			history.indexOf(rescue) >= 0 && history.indexOf(rescue) < history.indexOf(c.getHistory("damage")[0]),
		waitArrows: b.hp === 2 && c.hp === 2,
		waitInvasion: b.hp === 2 && c.hp === 2,
		arrows: b.hp === 2 && c.hp === 2,
		invasion: b.hp === 2 && c.hp === 2,
		spare: c.hp === 1 && !cards.includes("wanjian"),
		abstain: c.hp === 1 && !cards.includes("nanman"),
		ready: b.hp === 2 && c.hp === 1 && d?.hp === 2,
		enemyDraw: !hand[1] && !linked[0],
		ownDraw: draws[0] === 1 && draws[3] === 1 && !linked[1],
		link: b.hp === 2 && c.hp === 2,
		risk: !hand[1] && !hand[3] && !linked[0],
		friend: c.hp === 1 && b.hp < 3 && c.isLinked(),
		pivot: counter && cards.join() === "wanjian,sha" && c.hp === 2 && b.isDead(),
	}[key];
	return { ok: legacy && key !== "rescueOrder" ? key === "ownDraw" ? linked[1] && !hand[0] : c.isDead() : !!ok, key, hp, linked, hand, draws, cards, choices, counter };
}
