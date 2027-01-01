import { scenario, wei, shu, sha, center } from "./strategy-window.mjs";
const fire = "sha:heart:4:fire", chain = "tiesuo:club:10", wine = "jiu:club:9", arrows = "wanjian:heart:1";
export const scenarios = [];
for (const [key, hand, hp = 3] of [
	["alone",[chain]],["now",[chain,fire]],["hold",[chain,fire]],["discard",[chain,fire,sha],2],
	["respond",[fire,sha,chain]],["danger",[fire,chain],1],["wine",[wine,sha]],["save",[wine],1],
	["arrows",[arrows]],["exposed",[arrows]],
]) {
	const guard = key === "arrows" ? ["shan:diamond:7"] : [];
	const b = { ...shu, hand: ["respond","danger"].includes(key) ? ["nanman:spade:7"] : guard };
	scenarios.push(scenario("AI-17A", key, [{ ...wei, hp, hand }, b, { ...center[2], hand: guard }], { key }));
}
for (const i of [0,2,3,4,8]) {
	const s = scenarios[i];
	scenarios.push(scenario("AI-17A", s.action.probeIndex.key, s.players, { key: s.action.probeIndex.key }, true));
}
export async function check({ key, legacy }, { game, get, _status }, measure) {
	const [a,b,c] = game.players;
	const kept = a.getCards("h");
	const decisions = [];
	const { reserve } = await import("/mode/guozhan/src/ai/planner/reserve.js");
	if (key === "hold" || key === "respond" || key === "discard") {
		measure(() => reserve(a, kept[0], key === "hold" ? "play" : key));
	}
	get.guozhanRecordReserve = (p, r) => { if (p === a) decisions.push(r); };
	if (key === "hold") a.getStat().card.sha = 1;
	if (key === "arrows") for (const p of [b,c]) await p.addShownCards(p.getCards("h"), "visible_response");
	if (key === "hold") {
		const phase = game.createEvent("phaseUse", false);
		phase.player = a;
		phase.setContent(async () => {
			if (a.getCardUsable("sha") > 0) throw Error("用杀次数未耗");
			await a.chooseToUse().set("type", "phase");
		});
		await phase;
	} else if (key === "discard") await a.phaseDiscard();
	else if (["respond","danger"].includes(key)) {
		_status.currentPhase = b;
		await b.useCard(b.getCards("h")[0], [a,c]);
	} else if (key === "save") await a.damage(b);
	else await a.phaseUse();
	const hand = kept.map(card => a.getCards("h").includes(card));
	const used = a.getHistory("useCard").map(e => e.card.name);
	const hp = [a.hp,b.hp,c.hp];
	const ok = {
		alone: !hand[0] && !b.isLinked() && !c.isLinked(),
		now: b.hp === 2 && c.hp === 2,
		hold: hand.every(Boolean),
		discard: hand[0] && hand[1] && !hand[2],
		respond: hand[0] && !hand[1] && a.hp === 3,
		danger: !hand[0] && a.hp === 1,
		wine: used.join() === "jiu,sha" && Math.min(b.hp,c.hp) === 1,
		save: a.hp === 1 && !hand[0],
		arrows: hand[0], exposed: b.hp === 2 && c.hp === 2,
	}[key];
	const old = { alone: used[0] === "tiesuo", hold: used[0] === "tiesuo", discard: !hand[0], respond: !hand[0] && hand[1], arrows: used[0] === "wanjian" };
	return { ok: legacy ? old[key] : ok, key, hand, hp, used, decisions };
}
