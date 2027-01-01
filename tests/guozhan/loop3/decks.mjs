import { normal } from "../../../apps/core/mode/guozhan/src/info/pile.js";
import { buildHanjinPile } from "../../../apps/core/mode/guozhan/src/info/hanjinPile.js";

// Match the scenario harness's active faction list. No Jin general is
// admitted by this adapter. New rosters need their own pool validation.
export const piles = {
	normal,
	hanjin: buildHanjinPile(["wei","shu","wu","qun","han","jin"], false, { hanjinAdaptation: true }),
};

export function physical(deck) {
	const hanjin = deck === "hanjin";
	const remaining = piles[deck].slice();
	function encode([s,n,c,t,tags]) {
		const tag = hanjin && tags?.[0];
		return [c,s,n,...(tag ? [t || "",tag] : t ? [t] : [])].join(":");
	}
	function take(name, nature = "", tag) {
		const match = ([,,c,t,tags]) => c === name && (t || "") === nature && (!tag || tags?.includes(tag));
		let i = remaining.findIndex(row => match(row) && !row[4]?.length);
		if (i < 0) i = remaining.findIndex(match);
		if (i < 0) throw Error("缺少实体牌 " + [deck,name,nature,tag].join("/"));
		return encode(remaining.splice(i,1)[0]);
	}
	return { take, rest: () => remaining.map(encode) };
}

export function adapt(q, deck) {
	if (deck === "normal") return structuredClone(q);
	if (deck !== "hanjin" || !/^[QV]\d+$/.test(q.id)) throw Error("Unsupported projection");
	const { take, rest } = physical(deck);
	const scenario = structuredClone(q.scenario);
	const map = code => {
		const [name,,,nature] = code.split(":");
		return take(name, nature);
	};
	try {
		for (const p of scenario.players) {
			p.hand = p.hand.map(map);
			p.equip = (p.equip ?? []).map(map);
		}
	} catch (error) {
		if (!error.message.startsWith("缺少实体牌")) throw error;
		return { id:q.id, unavailable:error.message };
	}
	scenario.hanjin = true;
	scenario.poolSettings = { packs:{ guozhan_default:true, guozhan_bingqing_nu:true }, hanjinAdaptation:true };
	scenario.deck = rest();
	return { ...q, scenario };
}
