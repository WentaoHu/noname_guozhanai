// Lock decision labels and the minimum observed effect before any search.
export function accepts(q, i) {
	return q.rule === "=" || q.rule === "kill" || q.answer === i;
}
export function grade(q, r) {
	const i = r.selected, old = r.before[i], now = r.after[i];
	const hit = accepts(q, i);
	if (q.card === "lebu") return hit && !old.delay && now.delay;
	if (["sha", "fire", "juedou"].includes(q.card)) {
		if (q.rule === "double") return hit && old.hp - now.hp === 2;
		if (q.rule === "!" || q.rule === "kill") return hit && now.dead;
		if (q.rule === "=" && (old.cards.includes("shan") || old.hp === 1 && old.cards.includes("jiu"))) {
			return now.cards.length < old.cards.length;
		}
		return hit && (now.hp < old.hp || (old.hp === 1 && old.cards.includes("jiu") && !now.cards.includes("jiu")));
	}
	return hit && old.cards.length === 1 && !now.cards.length && (q.card !== "shunshou" || r.own.includes(old.cards[0]));
}
