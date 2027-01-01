import { scenario, wei, shu, center, sha } from "./strategy-window.mjs";
const fire = "sha:heart:4:fire", thunder = "sha:spade:6:thunder", wine = "jiu:club:9";
const chain = "tiesuo:club:10", remove = "guohe:spade:3", wx = "wuxie:spade:11";
export const scenarios = [];
for (const [key, hand, extra, solo] of [
	["fire",[wine,fire,chain]], ["thunder",[wine,thunder,chain]],
	["break",[remove,wine,thunder,chain],{ equip: ["renwang:club:2"] }],
	["counter",[remove,wine,sha],{ equip: ["tengjia:club:2"], hand: [wx] },true],
	["shield",[remove,wine,sha],{ equip: ["tengjia:club:2"] },true],
	["unlink",[chain,fire]], ["spent",[wine,fire]], ["finish",[wine,sha],{ hp: 1 }],
	["vine",[wine,fire,chain],{ equip: ["tengjia:club:2"] }],
	["duo",[wine,fire,chain],{hp: 2}],
	["remove",[remove,chain,wine,fire],{hand: ["shan:heart:2"]}],
	["lion",[remove,sha],{hp: 1,equip: ["baiyin:club:1"]}],
	["lionDamaged",[remove,sha],{hp: 2,equip: ["baiyin:club:1"]},true],
]) {
	const enemies = [{ ...shu, ...extra }];
	if (!solo) enemies.push(key === "vine" ? {...center[2], hp:4} : center[2]);
	scenarios.push(scenario("AI-18A",key,[{ ...wei, hand },...enemies],{ key }));
}
for (const s of scenarios.slice(-2)) {
	const { key } = s.action.probeIndex;
	scenarios.push(scenario("AI-18A",key,s.players,{ key },true));
}
export async function check({ key, legacy }, { game }) {
	const [a,b,c] = game.players;
	if (key === "unlink") for (const t of [a,b]) await t.link(true);
	if (key === "spent") {
		await a.useCard(a.getCards("h","jiu")[0],a);
		await a.gain(game.createCard("jiu","diamond",9));
	}
	await a.phaseUse();
	const cards = a.getHistory("useCard").map(e => e.card.name);
	const counter = b.getHistory("useCard").some(e => e.card.name === "wuxie");
	const hp = [a.hp,b.hp,c?.hp];
	const links = [a,b,c].map(t => t?.isLinked());
	const ok = {
		fire: b.hp === 1 && c?.hp === 1,
		thunder: b.hp === 1 && c?.hp === 1,
		break: b.hp === 1 && c?.hp === 1,
		counter: counter && cards.join() === "guohe" && b.hp === 3,
		shield: cards.join() === "guohe,jiu,sha" && b.hp === 1,
		unlink: a.hp === 3 && !a.isLinked() && b.hp === 2,
		spent: cards.filter(k => k === "jiu").length === 1 && Math.min(b.hp,c?.hp) === 1,
		vine: b.isDead() && c?.hp === 1,
		duo: b.isDead() && c?.hp === 1,
		lion: b.isDead() && cards[0] === "sha",
		lionDamaged: b.hp === 1 && cards.join() === "sha",
		remove: b.hp === 1 && c?.hp === 1 && !cards.includes("guohe"),
		finish: b.isDead() && cards.join() === "sha",
	}[key];
	// Report the unresolved conservation objective independently of damage.
	const conserved = key === "remove" ? ok : undefined;
	return { conserved, ok: key === "remove" ? b.hp === 1 && c.hp === 1 : legacy ? b.hp === (key === "lion" ? 1 : 2) && cards.includes("guohe") : ok, key, cards, hp, links, counter };
}
