import { seat } from "./ai14.test.mjs";
import { scenario, wu, shu, sha, center } from "./strategy-window.mjs";

export const scenarios = [];
for (const key of ["pair","miss","removal","lost","control","gone","urgent"]) {
	const a = seat("shu","guanyu","zhangfei",{ hand: [sha] });
	const b = seat("wei","caopi","dianwei",{ hp: 2 });
	const table = [a,b,seat("wei","xuzhu","guojia"),key === "removal" ? seat("wei","xiahouyuan","caoren") : seat("wei","caocao","xiahoudun"),shu,center[3],wu,seat("wu","dingfeng","zhoutai")];
	const s = scenario("AI-17B", key, table, { key });
	s.deck = Array(36).fill("wuxie:club:13");
	if (key === "removal") s.deck[16] = "sha:club:4";
	if (key === "pair") s.deck[14] = "sha:club:4";
	scenarios.push(s);
}
const rollback = scenario("AI-17B", "pair", scenarios[0].players, { key: "pair" }, true);
rollback.deck = scenarios[0].deck;
scenarios.push(rollback);
for (const key of ["protect","rescue"]) scenarios.push(scenario("AI-17B", key, [
	{ ...wu, hp: key === "protect" ? 3 : 1, hand: ["tiesuo:club:10","sha:heart:4:fire","wuxie:spade:11"] },
	{ ...shu, hand: [key === "protect" ? "guohe:spade:3" : "wanjian:heart:1"] }, center[2]], { key }));
scenarios.at(-1).deck = Array(12).fill("sha:club:4");
scenarios.push(scenario("AI-17B", "protect", scenarios.at(-2).players, { key: "protect" }, true));
export async function check({ key, legacy }, { game, get, _status }, measure) {
	const [a,b,c,d,e,f,g,h] = game.players;
	if (key === "protect" || key === "rescue") {
		_status.currentPhase = b;
		await b.useCard(b.getCards("h")[0], key === "protect" ? [a] : [a,c]);
		const used = a.getHistory("useCard").map(e => e.card.name);
		return { ok: legacy ? !used.length : used.includes("wuxie") && a.hp > 0 && a.countCards("h") === 2, used, hp: a.hp };
	}
	const held = a.getCards("h")[0];
	const history = () => a.getAllHistory("useCard").filter(evt => evt.card.name === "sha");
	game.roundNumber = a.phaseNumber = 1;
	const reasons = [];
	if (key === "control") {
		const { storeAttack } = await import("/mode/guozhan/src/ai/planner/reserve.js");
		measure(() => storeAttack(a, held));
	}
	get.guozhanRecordReserve = (p,r) => { if (p === a) reasons.push(r.reason); };
	await a.phaseUse();
	const first = history().length;
	const turns = [];
	if (["pair","miss","removal"].includes(key)) {
		for (const player of [b,c,d,e,f,g,h,a]) {
			if (player.isAlive()) {
				await player.phase();
				turns.push([player.phaseNumber,player.getHistory("gain").flatMap(e => e.cards.map(c => c.name))]);
			}
		}
	} else if (!first) {
		_status.currentPhase = b;
		if (key === "lost") {
			const remove = game.createCard("guohe","spade",3);
			await b.gain(remove);
			await b.useCard(remove,a);
		} else if (key === "control") {
			await a.turnOver();
			await a.phase();
		} else if (key === "gone") {
			await b.loseHp(b.hp);
			_status.currentPhase = a;
			await a.phaseUse();
		} else {
			await a.loseHp(2);
			const attack = game.createCard("nanman","spade",7);
			await b.gain(attack);
			await b.useCard(attack,game.players.filter(p => p !== b));
		}
	}
	const hits = history().map(evt => evt.targets[0].getSeatNum());
	const keep = a.getCards("h").includes(held);
	const ok = !first && {
		pair: b.isDead() && hits.length >= 2 && !keep,
		miss: hits.length === 1 && !keep,
		lost: !keep && !hits.length,
		control: keep && !hits.length && !a.isTurnedOver(),
		gone: !keep && hits.length === 1 && !hits.includes(2),
		urgent: !keep && a.hp === 1,
	}[key];
	const draw = a.getAllHistory("gain").some(e => e.getParent("gz_paoxiao")?.name === "gz_paoxiao");
	return { ok: key === "removal" ? first === 1 && b.isDead() : legacy ? first === 1 && !draw : ok && (key !== "pair" || draw), draw, reasons, key, first, hits, keep, turns, hp: [a.hp,b.hp], hand: a.getCards("h").map(card => card.name) };
}
