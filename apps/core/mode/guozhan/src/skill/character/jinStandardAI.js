import { game, get, lib, ui } from "noname";
import { isAlly, isEnemy } from "../../ai/queries.js";
import { response } from "../../ai/knowledge/index.js";
import { lethal } from "./bianAI.js";
import { keepCost } from "./quanAI.js";

// 每次选目标重新读取当前可见信息。敌方判断与技能本身的合法目标相互独立。
const opponent = isEnemy;
const keqing = "gz_hanjin_jin_keqing_discard";
const shunliu = "gz_hanjin_jin_shunliu";

export function contestTarget(p, x) {
	if (!opponent(p, x)) return -1;
	// 拼点后还要分回自己的一半。只有大点且对方剩余手牌足够多时才争夺。
	const high = p.getCards("h").some(c => get.number(c, p) >= 11 && keepCost(c, p) < 8);
	const surplus = x.countCards("h") - p.countCards("h");
	return high && surplus >= 2 ? 1 + surplus : -1;
}

export function levyCard(c) {
	const p = get.player();
	// 每张基本牌都必须再选一人。不要为凑第二项耗尽响应和救命牌。
	if (ui.selected.cards.length >= 2) return -1;
	const name = get.name(c, p);
	if (name === "tao" || (["shan", "jiu"].includes(name) && p.countCards("h", name) <= 1)) return -1;
	return 5.5 - keepCost(c, p);
}

export function levyTarget(p, x) {
	if (!opponent(p, x)) return -1;
	return 1 + Number(x.countCards("e") > 0) + Number(x.countCards("h") === 1);
}

export function linkedTarget(p, x) {
	if (!x?.isLinked() || !opponent(p, x)) return -1;
	const old = p.storage[keqing];
	const value = taxValue(x);
	const incumbent = old?.isIn() && old.isLinked() && opponent(p, old) ? taxValue(old) : 0;
	return value - incumbent;
}

function taxValue(target) {
	// 手牌支持连续使用和响应。装备只作为可能被弃的资源。
	const equip = target.countCards("e", card => lib.filter.cardDiscardable(card, target, keqing));
	const value = 0.5 + Math.min(4, target.countCards("h")) + Math.min(2, equip) / 4;
	return target.isTurnedOver() ? value / 2 : value;
}

export function chengliuTarget(player, target) {
	if (!opponent(player, target)) return -1;
	const fragileLink = game.hasPlayer(x => x !== target && x.isLinked() && isAlly(player, x) && lethal(player, x, 1));
	return fragileLink ? -1 : 1;
}

export function chengliuOrder(player, card, order) {
	if (order <= 0 || !player.isPhaseUsing() || !get.tag(card, "damage") || get.tag(card, "multitarget")
		|| game.hasNature(card, "linked", player)) return;

	const materials = get.itemtype(card) === "card" ? [card] : card.cards || [];
	const hand = player.getCards("h");
	if (materials.filter(item => hand.includes(item)).length !== 1) return;
	const seats = game.filterPlayer(x => x !== player);
	const max = Math.max(0, ...seats.map(x => x.countCards("h")));
	// 富甲在实体牌离手后判断。仅在再少一张就失效的窗口改变顺序。
	if (hand.length !== max + 1) return;

	const linked = game.filterPlayer(x => x.isLinked());
	const canStrip = player.hasSkill(shunliu) && player.checkViceSkill(shunliu, false);
	if (canStrip && linked.some(x => isAlly(player, x) && x.countCards("he"))) return;
	const profitable = seats.some(target => {
		if (!opponent(player, target) || !player.canUse(card, target, true, true)) return false;
		if (get.effect(target, card, player, player) <= 0) return false;
		if (get.name(card, player) === "sha" && response(player, target, "shan")?.pLegal === 1) return false;
		const spread = target.isLinked() && linked.some(x => x !== target && opponent(player, x));
		if (target.isLinked() && linked.some(x => isAlly(player, x))) return false;
		return spread || (canStrip && [target, ...linked].some(x => opponent(player, x) && x.countCards("he")));
	});
	if (profitable) return order + 7;
}

export function extraUseTarget(p, x) {
	if (p === x) return 3;
	return p.isFriendOf(x) ? 1 + Math.min(4, x.countCards("h")) : -1;
}

export function conscriptionTarget(p, x) {
	const actor = ui.selected.targets[0];
	if (actor) {
		if (!opponent(p, x) || !actor.canUse({ name: "sha" }, x)) return -1;
		return get.effect(x, { name: "sha" }, actor, p);
	}
	if (!opponent(p, x)) return -1;
	const surplus = x.countCards("h") - Math.max(0, x.hp);
	return surplus > 0 || game.hasPlayer(y => y !== x && opponent(p, y) && x.canUse({ name: "sha" }, y))
		? 1 + Math.max(0, surplus) : -1;
}

export function bloodCost(e, p) {
	// 不能回复时，整手牌只换来一次空手。也不要为了少量回复丢掉救命牌。
	const cards = p.getCards("h");
	if (cards.length < p.hp) return true;
	if (cards.length <= p.hp || !p.isDamaged() || p.hasSkillTag("noRecover")) return false;
	const healing = Math.min(p.getDamagedHp(), cards.length - p.hp);
	return cards.every(c => get.name(c, p) !== "tao") && (p.hp === 1 || healing * 2 >= cards.length);
}

export function aidCost(c) {
	const { player, recipient } = get.event();
	if (player === recipient || !player.isFriendOf(recipient)) return -1;
	return (recipient.hp <= 2 ? 8 : 6) - keepCost(c, player);
}

export function deflectCost(c) {
	const { player, use } = get.event();
	if (get.effect(player, use.card, use.player, player) >= 0) return -1;
	// 取消后未反伤会失去体力。若弃掉这张牌会失去最后一张杀，按无杀估算。
	const lacksSlash = !player.countCards("h", x => x !== c && get.name(x, player) === "sha");
	if (lacksSlash && (player.hp <= 1 || !get.tag(use.card, "damage") || player.countCards("h", "shan"))) return -1;
	return 7 - keepCost(c, player);
}

export function counterCost(c) {
	const { player, use } = get.event();
	if (!["basic", "trick"].includes(get.type(use.card))) {
		if (use.player.isLinked() || !opponent(player, use.player)) return -1;
		return 4 - keepCost(c, player);
	}
	const benefit = (use.targets || []).filter(x => !use.excluded?.includes(x)).reduce((sum, x) =>
		sum + Math.max(0, -get.effect(x, use.card, use.player, player)), 0);
	return benefit > 0 ? Math.min(9, 4 + benefit) - keepCost(c, player) : -1;
}
