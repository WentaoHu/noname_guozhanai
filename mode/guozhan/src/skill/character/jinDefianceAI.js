import { get, game } from "noname";
import { isAlly, isEnemy, attitudeOf, ownCount } from "../../ai/queries.js";
import { response } from "../../ai/knowledge/index.js";
import { lethal } from "./bianAI.js";
import { keepCost } from "./quanAI.js";

export function hostile(player, target) {
	return target === player ? -1 : -attitudeOf(player, target);
}

export function prevent(player, target, amount) {
	if (attitudeOf(player, target) <= 0) return 0;
	return lethal(player, target, amount) ? 12 : 4 + 2 * amount;
}

export function screenCost(card) {
	const { player, patient, amount } = get.event();
	const benefit = prevent(player, patient, amount);
	if (lethal(player, patient, amount)) return benefit - Math.min(11, keepCost(card, player));
	if (get.name(card, player) === "tao" && ownCount(player, "tao") === 1) return -1;
	if (patient.isLinked()) return benefit - keepCost(card, player);

	// 取消当前伤害不会传导。新横置的代价来自后续属性伤害。
	const exposed = game.filterPlayer(target => target !== patient && target.isLinked() && isAlly(player, target));
	const fragile = exposed.some(target => lethal(player, target, 1));
	return benefit - keepCost(card, player) - (fragile ? 4 : Math.min(exposed.length, 2));
}

export function protectTarget(target) {
	const { use } = get.event();
	return -get.effect(target, use.card, use.player, get.player());
}

export function saveFaction(player, killer) {
	const friends = game.filterPlayer(t => t === player || (player.identity !== "unknown" && t.identity === player.identity));
	const healing = friends.reduce((n, t) => n + (t.isDamaged() ? (t.hp === 1 ? 3 : 1) : 0), 0);
	const tribute = killer?.isIn() && attitudeOf(player, killer) < 0 ? friends.filter(t => t.countCards("he")).length : 0;
	return healing > tribute;
}

export function volley(player, actor, damage = 1) {
	const card = { name: "sha", isCard: true };
	let best = 0;
	for (const target of game.players) {
		if (!isEnemy(player, target) || !actor.canUse(card, target, true, false)) continue;
		const effect = get.damageEffect(target, actor, player);
		if (effect <= 0) continue;
		const hit = 1 - (response(player, target, "shan")?.pLegal ?? 0.35);
		const value = hit * (damage + Math.min(effect, 2) / 4 + (lethal(player, target, damage) ? 1 : 0));
		best = Math.max(best, value);
	}
	// 首次出杀须有足够把握才花限定技，后续已无这项成本。
	return best > (damage === 1 ? 0.65 : 0) ? best : 0;
}

export function exchange(player) {
	const after = player.countCards("h") + 2;
	return player.hp < 2 || after <= player.hp + 1 || !game.hasPlayer(t => hostile(player, t) > 0 && t.countCards("h") + 1 < player.countCards("h"));
}

export function pickMaterial(card) {
	const p = get.owner(card) || get.player();
	if (get.name(card, p) === "tao" || (p.hp <= 2 && get.name(card, p) === "shan")) return -1;
	return 5.5 - get.value(card, p);
}

export function clearTarget(card, player, target) {
	if (target === player || attitudeOf(player, target) >= 0) return 0;
	return Math.max(0, get.effect(target, { name: "juedou", isCard: true }, player, player));
}

export function helpCard(card) {
	const { actor } = get.event();
	if (actor !== get.player() && attitudeOf(get.player(), actor) <= 0) return -1;
	return pickMaterial(card);
}

export function deathTrick(button) {
	const p = get.player();
	const trick = { name: button.link[2], isCard: true };
	return p.getUseValue(trick) - (p.isLinked() || p.hp <= 2 ? 1 : 3);
}

export function comparePrize(card) {
	const p = get.owner(card) || get.player();
	// 展示后赢家直接拿走，无法保证自己胜出。
	return 5 - get.value(card, p);
}

export function keepHand(player) {
	const limit = player.getHandcardLimit();
	const stored = player.getExpansions("gz_bc_huomai").length;
	return limit > Math.max(1, stored) || player.countCards("h") <= 1;
}

export function retaliate(player, target) {
	const att = hostile(player, target);
	return att > 0 ? att + (target.countCards("h") === 0 ? 2 : 0) : 0;
}
