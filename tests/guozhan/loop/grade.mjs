// Lock decision labels and the minimum observed effect before any search.
export function accepts(q, i) {
	return q.rule === "=" || q.rule === "kill" || q.answer === i;
}
export function grade(q, r) {
	const i = r.selected, old = r.before[i], now = r.after[i];
	const hit = accepts(q, i);
	if (q.skill) return hit && settled(q, r);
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

// Check both sides, even when the timing decision itself was incorrect.
export function settled(q, { skill, before, after, spent, selected }) {
	if (skill !== q.skill || spent !== Boolean(selected) || before.length !== 4 || after.length !== 4) return false;
	if (!selected) return JSON.stringify(before) === JSON.stringify(after);
	const draw = i => after[i].cards.length - before[i].cards.length;
	if (skill === "xiongyi") return draw(0) === 3 && draw(2) === 3 && after[0].hp === Math.min(before[0].hp + 1, 4);
	if (skill === "gz_bq_chiyuan") return draw(2) === 2;
	return skill === "gz_qun_xiaoni" && [1,3].every(i => {
		const p = before[i];
		if (!p.cards.includes("shan")) return after[i].hp === p.hp - 1;
		return after[i].hp === p.hp && draw(i) === -Math.min(3, p.cards.length);
	});
}
