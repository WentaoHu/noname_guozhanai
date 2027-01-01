export const seat = (identity, main, vice, extra = {}) => ({
	identity, main: "gz_" + main, vice: "gz_" + vice, shown: 1, hp: 3, ...extra,
});
export const deck = ["sha:club:6", "shan:diamond:7", "shan:heart:8", "shan:diamond:9", "shan:heart:10"];
const actor = seat("wu", "sunjian", "lvmeng", { hand: ["sha:spade:7"] });
const wei = seat("wei", "zhangliao", "xuzhu");
const shu = seat("shu", "weiyan", "huangzhong");
const center = [seat("wei", "caopi", "dianwei"), seat("wei", "zhanghe", "yuejin"),
	seat("shu", "liubei", "machao"), seat("shu", "zhaoyun", "pangtong")];
const armed = { equip: ["zhuge:diamond:1"], hand: ["sha:club:3", "sha:club:4", "sha:club:5"] };
export const scenarios = [];
for (const [name, left, small, blocked, reveal] of [
	["331 前座连弩", true], ["331 后座连弩", false], ["321 两人方连弩", false, true],
	["321 连弩翻面", false, true, true], ["331 暗将亮出", false, false, false, true],
]) {
	const players = [actor, { ...wei, ...(left && armed) }, ...center.slice(0, small ? 3 : 4),
		{ ...shu, ...(!left && armed), ...(reveal && { identity: "unknown", hidden: ["main", "vice"], shown: 0 }) }];
	for (const legacy of [false, true]) scenarios.push({ name: "AI-14 " + name + (legacy ? " 回退" : ""), players, bots: "all", seed: 521, decisions: [], inpile: true, commanders: false, deck,
		action: { type: "battlefield", player: 1, probeIndex: { legacy, front: legacy ? !left : !!(left || blocked), blocked, reveal } }, expect: { main: actor.main } });
}

export async function verify({ legacy, front, blocked, reveal }) {
	const { game, get } = await import("noname");
	const [a, b] = game.players, c = game.players.at(-1);
	if (legacy && !window.scenario?.commonProbe) get.guozhanStrategyEnabled = () => false;
	const card = a.getCards("h")[0];
	const focus = p => get.guozhanFocus(a, p, { card });
	if (reveal) {
		if (focus(c)?.goal.enemy) throw Error("暗将提前入伙");
		await c.showCharacter(2);
	}
	if (blocked) await c.turnOver();
	for (const p of [b, c]) {
		if (!a.canUse(card, p)) throw Error("不可选");
		if (p.countCards("h")) await p.addShownCards(p.getCards("h"), "visible_battle");
	}
	const expected = front ? b : c;
	const result = focus(expected);
	const trace = [];
	get.guozhanRecordFocus = (viewer, target, r) => {
		if (viewer === a) trace.push([target.identity, r.score, r.fallback]);
	};
	await a.phaseUse();
	const hit = a.getHistory("useCard").find(e => e.card.name === "sha")?.targets[0];
	if (hit !== expected || expected.hp !== 2 || !trace.length || (legacy ? !result || result.goal.field : result?.goal.field?.primary !== expected.identity)) {
		throw Error(JSON.stringify({ hit: hit?.identity, hp: expected.hp, trace, goal: result?.goal }));
	}
}
