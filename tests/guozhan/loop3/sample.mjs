import { bank } from "../loop/bank.mjs";
import { features } from "../loop/policy.mjs";
import { vectors } from "./factors.mjs";
import { adapt } from "./decks.mjs";

// Select from public features alone, before any decisions are collected.
export function sample(deck,profile) {
	const cases = bank.map(q => adapt(q,deck)).filter(q => !q.unavailable);
	const ids = new Set(["Q101","Q108","Q1001","Q1011","Q1031","Q1041","Q1071","Q1091"]);
	if (profile === "all") return cases;
	if (profile === "contrast") {
		const subset = cases.filter(q => ["Q101","Q253","Q258","Q271","Q272"].includes(q.id));
		if (deck === "hanjin") {
			// Same mother, replace a plain public dodge with a physical
			// tagged dodge. Diagnostic only, never a new scored question.
			const q = subset.find(q => q.id === "Q101");
			const { players,deck:pile } = q.scenario;
			const hand = players.find(p => p.hand[0]?.startsWith("shan:")).hand;
			const i = pile.findIndex(c => c.startsWith("shan:") && c.endsWith(":yingbian_kongchao"));
			if (i < 0) throw Error("Missing tagged dodge");
			[hand[0],pile[i]] = [pile[i],hand[0]];
		}
		return subset;
	}
	if (profile === "cover") {
		const seen = new Set();
		for (const q of cases.filter(q => !q.skill)) {
			const players = q.scenario.players.slice(1);
			const choices = players.map(p => {
				const names = cards => cards.map(c => c.split(":")[0]);
				const equip = names(p.equip);
				const view = { hp:p.hp,turned:p.turned,count:p.hand.length,known:names(p.hand),equip,bow:equip.includes("zhuge") };
				return { view,f:features(q.card,view) };
			});
			const taggedDodge = players.map(p => p.hand.some(c => c.startsWith("shan:") && c.endsWith(":yingbian_kongchao")));
			const [a,b] = vectors({ choices,card:q.card,deck,taggedDodge });
			for (const k of Object.keys(a)) if (a[k] !== b[k] && !seen.has(k)) {
				seen.add(k);
				ids.add(q.id);
			}
		}
	}
	return cases.filter(q => ids.has(q.id));
}
