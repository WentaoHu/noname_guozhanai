import { scenario, wu, wei, shu, sha, center } from "./strategy-window.mjs";
const wx = "wuxie:spade:11";
export const scenarios = ["protect","blocked","safe"].map(key =>
	scenario("AI-16B", key, [{ ...wu, hand: [wx] }, { ...wei, hand: ["wanjian:heart:1"] },
		{ ...shu, hp: key === "safe" ? 3 : 1, hand: [sha] }, center[0]], { key }));
for (const swap of [false,true]) scenarios.push(scenario("AI-16B", "连续转向 " + swap,
	[wu,wei,...(swap ? [center[1],center[0]] : center.slice(0,2)),...center.slice(2),shu], { key: "series" }));

scenarios.push(scenario("AI-16B", "protect", scenarios[0].players, { key: "protect" }, true));
export async function check({ key, legacy }, { game, get, _status }, measure) {
	const [a,b,c,d,e,f,g] = game.players;
	if (key !== "series") {
		if (key === "blocked") await c.turnOver();
		await c.addShownCards(c.getCards("h"), "visible_response");
		_status.currentPhase = b;
		const card = b.getCards("h")[0];
		const responses = [];
		const { intent } = await import("/mode/guozhan/src/ai/strategy/intent.js");
		const field = get.guozhanFocus(a, b, { card: { name: "sha" } }).goal.field;
		measure(() => intent(field, 0));
		get.guozhanRecordIntent = (p, r) => { if (p === a) responses.push(r); };
		await b.useCard(card, game.players.filter(t => t !== b));
		const spent = a.getHistory("useCard").some(ev => ev.card.name === "wuxie" && ev.getParent("_wuxie")?._info_map?.target === c);
		const save = !legacy && key === "protect";
		return { ok: spent === save && c.hp === (save ? 1 : key === "safe" ? 2 : 0), spent, hp: c.hp, responses };
	}
	const nodes = [];
	for (const loser of [null,e,c,d]) {
		if (loser) await loser.loseHp(loser.hp);
		await a.gain(game.createCard("sha","club",5), "gain2");
		const current = get.guozhanFocus(a, b, { card: { name: "sha" } });
		const old = a.getHistory("useCard").length;
		await a.phaseUse();
		const hit = a.getHistory("useCard")[old]?.targets[0];
		nodes.push([current?.goal.field.sides.map(s => s.size).join(""), current?.action.intent?.mode, hit?.identity]);
		if (hit) await hit.recover();
		if (a.countCards("h")) await a.discard(a.getCards("h"));
		a.getStat().card.sha = 0;
	}
	const expected = [["133","wait",undefined],["132","balance","wei"],["122","balance","wei"],["112","balance","shu"]];
	return { ok: JSON.stringify(nodes) === JSON.stringify(expected), nodes };
}
