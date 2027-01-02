import { CacheContext } from "../../../../../noname/library/cache/cacheContext.js";
import { visibleSkill } from "../knowledge/index.js";
import { game, get, lib } from "noname";

const element = c => c.name === "sha" && ["fire","thunder"].includes(c.nature);
const area = { wanjian: "shan", nanman: "sha" };

// Basic.chooseCard already scopes engine queries to a ranking pass. A
// standalone response or reserve query needs the same reuse for the repeated
// skill/modifier lookups inside hand limit, inRange and canUse.
function withOrderCache(fn) {
	if (CacheContext.getCacheContext()) return fn();
	CacheContext.setCacheContext(new CacheContext());
	CacheContext.setInCacheEnvironment(true);
	try { return fn(); }
	finally {
		CacheContext.setInCacheEnvironment(false);
		CacheContext.removeCacheContext();
	}
}

// One play window ahead. Count only a pair in hand, never a prospective
// draw. Public removal and overflow can erase the value of waiting.
export function reserve(p, card, window) {
	if (!["sha","tiesuo","jiu","nanman","wanjian"].includes(card?.name) ||
		get.guozhanStrategyEnabled?.(p,"AI-17A") === false) return;
	if (window === "play" && card.name === "sha") return storeAttack(p, card);
	if (card.name === "jiu" && window !== "discard" || area[card.name] && window !== "play") return;
	if (card.name === "sha" && !element(card)) return;
	return withOrderCache(() => pairReserve(p, card, window));
}

function pairReserve(p, card, window) {
	const hand = p.getCards("h");
	if (!hand.includes(card) || card.name !== get.name(card,p)) return;
	const chain = hand.find(c => c.name === "tiesuo");
	const strike = hand.find(element);
	if (card.name === "sha" && !chain) return;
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
	const future = chain && strike && limit >= 2 && enemies.filter(t => !t.isLinked() && !t.hasSkillTag("noLink")).length >= 2 &&
		enemies.some(t => p.inRange(t)) ? 2 : 0;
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
// The extra attack and second-use draw require two uses in the same phase.
// Wait at most through the first turn. No target survives this decision.
export function storeAttack(p, card) {
	if (card?.name !== "sha" || card.nature || p.phaseNumber !== 1 || p.hp <= 1 || p.storage.jiu ||
		get.guozhanStrategyEnabled?.(p,"AI-17B") === false) return;
	const hand = p.getCards("h");
	if (hand.length !== 1 || hand[0] !== card) return;
	return withOrderCache(() => storePair(p, card));
}

function storePair(p, card) {
	if (get.name(card,p) !== "sha" || !p.hasSkill("gz_paoxiao") || !p.hasSkill("gz_wusheng") ||
		p.isUnseen() || p.hasJudge("lebu") || p.isTurnedOver() || p.getHandcardLimit() < 1) return;
	const foes = game.players.filter(t => t !== p && !get.guozhanLikelyAlly(p,t));
	if (new Set(foes.map(t => t.identity)).size < 2 || foes.some(t => t.isUnseen() || t.hp + (t.hujia || 0) <= 1 ||
		!t.isTurnedOver() && (t.hp > 1 && visibleSkill(p,t,"gz_weikui") || visibleSkill(p,t,"gz_tuxi") ||
			t.countCards("h") && t.getKnownCards(p).some(c => ["guohe","shunshou","lebu","juedou","sha"].includes(c.name))))) return;
	const target = foes.find(t => t.hp === 2 && !t.hujia && !t.countCards("h") && !t.getEquip(2) && p.canUse(card,t));
	if (!target || game.players.some(t => t !== p && !foes.includes(t) && t.countCards("h") &&
		t.getKnownCards(p).some(c => c.name === "sha") && t.inRange(target))) return;
	return { mode: "store", window: "play", hold: true, reason: "second-use-draw", expires: "next-play" };
}
