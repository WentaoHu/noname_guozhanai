import { game, get, lib, ui, _status } from "noname";
import { memory, predict } from "./model.js";

let deck, ledger, shuffle, lastChange, started;
const resolving = new Set();
function resetEvidence() {
	ledger = memory();
	lastChange = new WeakMap();
	started = game.phaseNumber || 0;
	shuffle = game.shuffleNumber;
}

// Called at deck construction, before ui.create.cards randomizes the list.
// Retain a histogram only. Never consult the draw pile, even on a wash.
export function startKnowledge(list) {
	resetEvidence();
	deck = new Map();
	const banned = _status.connectMode ? lib.configOL.bannedcards : lib.config.bannedcards;
	for (const item of list) {
		const [suit, , name] = item;
		if (!lib.card[name] || (!item._replaced && (banned?.includes(name) || game.bannedcards?.includes(name)))) continue;
		const key = name + ":" + suit;
		deck.set(key, (deck.get(key) || 0) + 1);
	}
}

// Public information only. Do not ask skillTagFilter about another player's
// response cards: many of those callbacks inspect the actual hand.
export function visibleSkill(viewer, owner, key) {
	if (viewer === owner || !owner.isUnseen(2)) return owner.hasSkill(key);
	return [0, 1].some(slot => !owner.isUnseen(slot) && get.character(owner["name" + (slot + 1)])?.skills.includes(key))
		&& owner.hasSkill(key);
}

function skills(viewer, player) {
	const result = new Set();
	if (viewer === player) return key => player.hasSkill(key);
	for (const slot of [0, 1]) {
		if (player.isUnseen(slot)) continue;
		for (const key of get.character(player["name" + (slot + 1)])?.skills || []) result.add(key);
	}
	return key => result.has(key) && player.hasSkill(key);
}

function voluntary(target, has) {
	return target.hp > 1 && (has("gz_yiji") || has("gz_ganglie") || has("gz_fangzhu"));
}

// Only observe a public response window that actually opened. Simultaneous
// Wuxie prompts do not publicly identify who passed.
export const observation = {
	trigger: { player: ["gainAfter", "loseAfter", "dieAfter", "chooseToRespondAfter"], target: "shaHit" },
	forceDie: true, silent: true, forced: true, popup: false, firstDo: true,
	filter(event) {
		if (!ledger) return false;
		if (event.name === "lose") return !!event.hs?.length;
		if (event.name === "gain" || event.name === "die") return true;
		// Observe the public hit, not whether skip_shan opened a private prompt.
		if (event.name === "sha") return !event.directHit && !event.directHit2 && !event.skipShan;
		return event.result?.bool === false && ["nanman", "wanjian", "juedou"].includes(event.getParent()?.name);
	},
	async content(event, trigger, player) {
		if (shuffle !== game.shuffleNumber) resetEvidence();
		if (trigger.name !== "sha" && trigger.name !== "chooseToRespond") {
			// A public use doesn't refresh the remaining cards. In particular,
			// the Peach being used is already out of hand at recoverBegin.
			if (trigger.name !== "lose" || !trigger.visible || !player.countCards("h")) {
				lastChange.set(player, game.phaseNumber || 0);
			}
			return ledger.clear(player);
		}
		const slash = trigger.name === "sha";
		const name = slash || trigger.getParent().name === "wanjian" ? "shan" : "sha";
		const card = { name, isCard: true };
		if (slash ? !lib.filter.cardEnabled(card, player, "forceEnable")
			: trigger.getParent().directHit || !lib.filter.cardRespondable(card, player, trigger)) return;
		ledger.observe(player, name, { voluntary: voluntary(player, skills(null, player)) });
	},
};

// Reuse within a synchronous decision only. No cached hands across mutations.
// getKnownCards validates ownership, public reveals, private views and transfers;
// a concealed loss clears knowers of the remaining hand in the engine.
export function responseView(viewer) {
	if (!viewer?.playerid) throw TypeError("Missing response observer");
	if (shuffle !== game.shuffleNumber) resetEvidence();
	const pool = new Map(deck);
	const seen = new Set(), hands = new Map();
	function expose(card) {
		if (seen.has(card)) return;
		seen.add(card);
		const key = card.name + ":" + card.suit;
		if (pool.get(key)) pool.set(key, pool.get(key) - 1);
	}
	for (const p of game.players) {
		const known = p === viewer ? p.getCards("h") : p.getKnownCards(viewer);
		const equip = p.getCards("e");
		hands.set(p, { known, equip, h: p.countCards("h") - known.length });
		for (const card of [...known, ...equip, ...p.getCards("j")]) expose(card);
	}
	for (const card of ui.discardPile.childNodes) expose(card);
	// Public cards currently resolving have already left the user's hand.
	// Other ordering cards (e.g. private scrying) must never be enumerated.
	for (let event = _status.event; event; event = event.parent) {
		if (event.name === "useCard" || event.name === "respond") {
			for (const c of event.cards || []) if (c.parentNode === ui.ordering) expose(c);
		}
	}
	const remaining = [];
	let n = 0;
	for (const [key, count] of pool) {
		if (!count) continue;
		const [name, suit] = key.split(":");
		remaining.push({ name, suit, count });
		n += count;
	}
	return Object.freeze({
		estimate(target, name, window = {}) {
			const hand = hands.get(target);
			if (!hand) return null;
			hand.has ??= skills(viewer, target);
			return estimate(hand, target, name, window, remaining, n);
		},
	});
}

function estimate({ known, equip, h, has }, target, name, window, remaining, n) {
	const { dying, ignoreArmor, incomingColor, type = "use", extraDraw = 0 } = window;
	const dodge = name === "shan", attack = name === "sha", basic = dodge || attack;
	const wine = dying === target && name === "tao" && target.canSaveCard({ name: "jiu", isCard: true }, target);
	const enabled = card => dying ? target.canSaveCard(card, dying) : type === "respond"
		? lib.filter.cardRespondable(card, target) : lib.filter.cardEnabled(card, target, "forceEnable");
	const allow = enabled({ name, isCard: true });
	const blocked = !!window.blocked || !(allow || wine);
	const pofu = type === "use" && has("gz_bc_pofu") && ({ shan: "wuxie", wuxie: "shan" })[name];
	const yingshou = attack && has("gz_bc_yingshou") && (game.countPlayer() < 4 || !(target.inline() || target.siege() || target.sieged()));
	const pair = has("gz_longdan") && ({ sha: "shan", shan: "sha", tao: "jiu" })[name];
	const red = attack && has("gz_wusheng") || name === "tao" && dying && has("gz_qun_jishi");
	const black = dodge && has("qingguo") || name === "wuxie" && has("gz_kanpo");
	const opposite = dodge && incomingColor && has("gz_bc_pianan");
	const restricted = (name === "tao" || attack && type === "use") && has("gz_bq_chunzhi") && target.isDamaged() &&
		!target.hasHistory("useCard", e => e.card.name === "tao");
	const heal = name === "tao" && restricted;
	const convert = (key, suit, equipment) => {
		const color = lib.color.red.includes(suit) ? "red" : "black";
		return allow && ((!equipment && (pair === key || black && color === "black")) ||
			pofu === key || yingshou && suit === "heart" && get.type2(key) === "trick" ||
			red && color === "red" || opposite && color !== incomingColor || heal && get.tag({ name: key }, "damage"));
	};
	let physical = 0, usable = 0, held = 0, ready = 0;
	for (const card of remaining) {
		if (card.name === name) physical += card.count;
		if ((card.name === name && allow && !(attack && restricted)) || (wine && card.name === "jiu") || convert(card.name, card.suit)) usable += card.count;
	}
	for (const card of known) {
		const key = get.name(card, target);
		if (card.name === name) held++;
		if (window.ignore?.includes(card)) continue;
		if (((key === name || wine && key === "jiu") && enabled(card)) || convert(key, card.suit)) ready++;
	}
	for (const card of equip) {
		if (!window.ignore?.includes(card) && convert(card.name, card.suit, true)) ready++;
	}
	const available = cards => window.ignore?.length ? cards.filter(c => !window.ignore.includes(c)).length : cards.length;
	const hand = available(known) + h, total = hand + available(equip);
	let substitute = 0;
	if (dodge && !ignoreArmor && (target.getEquip("bagua") || !target.getEquip(2) && has("bazhen"))) {
		const redCards = remaining.reduce((sum, card) => sum + (lib.color.red.includes(card.suit) ? card.count : 0), 0);
		substitute = n ? redCards / n : 0.5;
	}
	if (basic && target.getEquip("gz_hj_zouyu_fan") && _status.currentPhase !== target &&
		!target.hasSkill("gz_hj_zouyu_pending")) substitute = 1;
	if (basic && hand && (has("gz_bq_xiewei") && !target.getStorage("gz_bq_xiewei").includes(name)
		|| type === "use" && has("gz_bc_weijing") && !target.hasMark("gz_bc_weijing_roundcount")
		|| type === "use" && attack && has("gz_bq_dianjun") && !target.hasSkill("gz_bq_dianjun_used"))) substitute = 1;
	if ((dodge || name === "wuxie") && total >= 2 && has("gz_hj_keshou")
		|| attack && total >= 2 && (type === "use" && has("gz_bq_tieji") || target.getEquip("zhangba") && hand >= 2)
		|| name === "wuxie" && has("gz_bc_zhongqin") && target.getExpansions("gz_bc_jianshu").length >= Math.max(1, target.hp)) substitute = 1;
	const misses = extraDraw ? 0 : ledger?.read(target, name) ?? 0;
	return predict({ n, h: h + extraDraw, held, ready, physical, usable, substitute, misses, blocked,
		quietTurns: (game.phaseNumber || 0) - (lastChange?.get(target) ?? started ?? 0),
		voluntary: basic && type !== "attack" && voluntary(target, has) });
}

export function estimateResponse(view, target, name, window) {
	return view.estimate(target, name, window);
}

export function response(viewer, target, name, window) {
	if (resolving.has(viewer)) return null;
	resolving.add(viewer);
	try {
		return estimateResponse(responseView(viewer), target, name, window);
	} catch (error) {
		get.guozhanResponseError?.(error);
		return null;
	} finally {
		resolving.delete(viewer);
	}
}

// 无双是两张响应的估值标签，不影响实际直击或响应次数。
// A public armor roll can complement one known dodge. A single conversion
// material never supplies both answers. Do not query the opponent's real count.
export function doublePressure(player, target, name) {
	const duel = name === "sha";
	// A third party can also be evaluating this effect (e.g. redirect).
	const viewer = _status.event?.player ?? player;
	const estimate = response(viewer, target, name, { type: duel ? "respond" : "use" });
	if (!estimate || estimate.unknown) return false;
	const reserve = duel ? response(viewer, player, "sha", { type: "respond" }) : null;
	if (duel && (!reserve || reserve.unknown)) return false;
	const required = duel ? 2 * (1 + Math.floor(reserve.expected)) : 2;
	const { ready, substitute } = estimate.evidence;
	if (!duel && ready && substitute > 0 && substitute < 1) return false;
	return estimate.expected < required - 0.5;
}
