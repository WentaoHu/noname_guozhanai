import { game, get, lib } from "noname";

const element = c => c.name === "sha" && ["fire","thunder"].includes(c.nature);
const area = { wanjian: "shan", nanman: "sha" };

// One play window ahead. Count only a pair in hand, never a prospective
// draw. Public removal and overflow can erase the value of waiting.
export function reserve(p, card, window) {
	if (!["sha","tiesuo","jiu","nanman","wanjian"].includes(card?.name) ||
		get.guozhanStrategyEnabled?.(p,"AI-17A") === false) return;
	const hand = p.getCards("h");
	if (!hand.includes(card) || card.name !== get.name(card,p)) return;
	const chain = hand.find(c => c.name === "tiesuo");
	const strike = hand.find(element);
	if (card.name === "sha" && (window === "play" || !chain || !element(card))) return;
	if (card.name === "jiu" && window !== "discard") return;
	if (area[card.name] && window !== "play") return;
	const enemies = game.players.filter(t => t !== p && !t.isUnseen() && !get.guozhanLikelyAlly(p,t));
	const limit = p.getHandcardLimit();
	const risk = !!(chain && strike || area[card.name]) && enemies.some(t => !t.isTurnedOver() && !t.hasJudge("lebu") &&
		t.getKnownCards(p).some(c => c.name === "guohe" || c.name === "shunshou" && get.distance(t,p) <= 1));
	const danger = p.hp + (p.hujia || 0) <= 1;
	// A card carried through the last own turn cannot renew the delay.
	const last = p.actionHistory.slice(0,-1).findLast(h => h.isMe);
	const expired = !!last && !p.actionHistory.slice(p.actionHistory.indexOf(last)+1)
		.some(h => h.gain.some(event => event.cards?.includes(card)));
	const waitCost = Number(expired) + Number(hand.length > limit) + Number(risk) + Number(danger || p.isTurnedOver() || p.hasJudge("lebu"));
	const future = chain && strike && enemies.filter(t => !t.isLinked() && !t.hasSkillTag("noLink")).length >= 2 &&
		enemies.some(t => p.inRange(t)) && limit >= 2 ? 2 : 0;
	const value = future && !risk && !danger && !expired ? 5 : 0;
	let hold = false, recast = false;
	if (window === "play" && card === chain && !game.players.some(t => t.isLinked() && get.guozhanLikelyAlly(p,t))) {
		hold = !!future && !waitCost && p.getCardUsable("sha") <= 0;
		recast = !strike && hand.length === 1 && !p.isLinked() && p.canRecast(card,null,true) &&
			!enemies.some(t => t.isLinked()) && !game.players.some(t => t !== p && get.guozhanLikelyAlly(p,t) && t.getKnownCards(p).some(element));
	}
	if (area[card.name] && !waitCost && enemies.length >= 2) {
		hold = enemies.every(t => t.getKnownCards(p).some(c => get.name(c,t) === area[card.name] && lib.filter.cardRespondable(c,t)));
	}
	return { window, card: card.name, hold, recast, waitCost, future, limit, risk,
		cost: card === chain || card === strike ? value : card.name === "jiu" && danger ? 4 : 0,
		expires: "next-play", reason: hold ? "wait" : recast ? "cycle" : value ? "pair" : "available" };
}

export function adjust(p, item, window, original) {
	try {
		const card = item === "_recasting" && p.countCards("h") === 2 ? p.getCards("h","tiesuo")[0] : item;
		const r = reserve(p, card, window);
		if (!r) return original;
		get.guozhanRecordReserve?.(p, r);
		if (window === "discard") return original - r.cost;
		// Never make the last legal response non-positive.
		if (window === "respond") return original > 0 ? original / (1 + r.cost) : original;
		if (item === "_recasting" && p.getCards("he").some(c => c !== card && p.canRecast(c,null,true))) return original;
		if (r.hold || r.recast && item === card) return Math.min(0, original);
	} catch (error) {
		get.guozhanRecordReserve?.(p, { fallback: String(error) });
	}
	return original;
}
