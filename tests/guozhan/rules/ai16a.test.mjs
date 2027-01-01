import { scenario, wu, wei, shu, sha, center } from "./strategy-window.mjs";
export const scenarios = ["front","back","blocked","finish"].map(key => {
	const armed = { hand: ["sha:club:4"] };
	return scenario("AI-16A", key, [{ ...wu, hand: [sha] }, { ...wei, ...(key === "front" ? armed : {}), hp: key === "finish" ? 1 : 3 },
		...center, { ...shu, ...(key === "front" ? {} : armed) }], { key });
});
scenarios.push(scenario("AI-16A", "back", scenarios[1].players, { key: "back" }, true));
export async function check({ key, legacy }, { game, get }, measure) {
	const [a,b] = game.players, c = game.players.at(-1);
	const enemy = key === "front" ? b : c;
	const card = a.getCards("h")[0];
	if (key === "blocked") await c.turnOver();
	const read = () => get.guozhanFocus(a, enemy, { card });
	const hidden = enemy.getCards("h")[0];
	const before = JSON.stringify(read());
	hidden.name = "shan";
	if (before !== JSON.stringify(read())) throw Error("暗牌泄漏");
	hidden.name = "sha";
	await enemy.addShownCards([hidden], "visible_threat");
	if (![b,c].every(t => a.canUse(card, t))) throw Error("目标不可选");
	const { intent: decide } = await import("/mode/guozhan/src/ai/strategy/intent.js");
	const score = read();
	measure(() => decide(score.goal.field, 0, score.action, game.players.indexOf(enemy)));
	const intent = score.action.intent;
	if (legacy ? intent : !intent) throw Error("意图开关异常");
	await a.phaseUse();
	const hit = a.getHistory("useCard").find(e => e.card.name === "sha")?.targets[0];
	const expected = key === "blocked" ? undefined : key === "back" && !legacy ? c : b;
	return { ok: hit === expected && (key === "finish" ? b.isDead() : expected ? expected.hp === 2 : a.countCards("h") === 1), hit: hit?.identity, intent };
}
