import { attitudeOf, isAlly } from "../../ai/queries.js";
import { game, get, lib } from "noname";
import { keepCost, orderValue } from "./quanAI.js";

// 国战交换基准：一点体力约值两张普通牌。濒死、救命牌和无效伤害另算。
const cardsPerHp = 2;

// 雉盗选人后只能对自己和该角色用牌。距离会变为一，优先选手中杀能打到并夺牌的敌人。
export function focusTarget(player, target) {
	const hostility = -attitudeOf(player, target);
	if (hostility <= 0) return hostility;
	const canHit = player.getCards("h", "sha").some(card => player.canUse(card, target, false)
		&& get.effect(target, card, player, player) > 0);
	return hostility + (canHit ? 2 + Number(target.countGainableCards(player, "e") > 0) : 0);
}

export function xingwu(event, player) {
	const target = event.player;
	if (attitudeOf(player, target) <= 2 || player.countCards("h") > 3) return false;
	if (player.hp > 1 || !player.countCards("h", card => ["tao", "shan", "jiu"].includes(get.name(card, player)))) return true;
	// 只能用自己能交给队友的牌和已知手牌判断，不能看队友的暗牌。
	return player.getCards("h").concat(target.getKnownCards(player)).some(card =>
		get.tag(card, "damage") && game.hasPlayer(t => attitudeOf(player, t) < 0 && target.canUse(card, t)));
}

export function yixieCard(button) {
	const card = button.link;
	const pile = get.player().getExpansions("gz_bc_zilei");
	const breaksGuard = new Set(pile.map(c => get.type2(c))).size >= 3 &&
		!pile.some(c => c !== card && get.type2(c) === get.type2(card));
	return 12 - get.value(card, get.player()) - (card.name === "tao" ? 6 : 0) - (breaksGuard ? 4 : 0);
}

export function mijiaoTarget(player, target) {
	const diff = player.countCards("h") - target.countCards("h");
	if (!diff) return 0;
	if (isAlly(player, target)) {
		if (diff > 0) return diff;
		if (!target.isDamaged() || -diff >= cardsPerHp || get.recoverEffect(target, player, player) <= 0) return 0;
		const known = target.getKnownCards(player);
		// 已知只能弃救命牌时，优先留给队友自己使用。
		if (known.length === target.countCards("h") && known.every(card =>
			["tao", "jiu"].includes(get.name(card, target)) || get.value(card, target) >= 7)) return 0;
		return cardsPerHp + diff;
	}
	if (attitudeOf(player, target) >= 0) return 0;
	if (diff < 0) return diff;
	if (get.damageEffect(target, player, player, "thunder") <= 0) return 0;
	return -Math.max(0, cardsPerHp - diff);
}

export function wenjiTarget(target) {
	const player = get.player();
	const hostility = -attitudeOf(player, target);
	if (hostility <= 0 || !player.countCards("he")) return hostility;
	const cards = player.getCards("he");
	const cost = Math.min(...cards.map(c => keepCost(c, player)));
	if (cost >= 9 || (player.isDamaged() && cards.every(c => get.name(c, player) === "tao"))) return 0;
	return hostility - Math.max(0, cost - 4);
}

export function lixiaCard(button) {
	const player = get.player();
	if (player.hp <= 1) return 0;
	const value = get.buttonValue(button);
	return player.hp === 2 ? value - 2 : value;
}

export function yichiTarget(player, target) {
	if (attitudeOf(player, target) >= 0) return 0;
	const known = target.getKnownCards(player);
	const high = Math.max(0, ...known.map(card => get.number(card, target)));
	const unknown = target.countCards("h") - known.length;
	const stakes = player.countCards("he") > 1 ? 1 : 0;
	return -Math.max(0, ...player.getCards("h").map(card => {
		const point = get.number(card, player);
		if (point <= high) return 0;
		const odds = ((point - 1) / 13) ** Math.min(unknown, 4);
		const draw = !unknown && known.every(c => get.color(c, target) !== get.color(card, player)) ? 1 : 0;
		return odds + draw - (1 - odds) * stakes - keepCost(card, player) / 14;
	}));
}

export function fuxiaoChoice() {
	const order = get.event().getParent();
	const { source, player } = order;
	const limit = Math.min(5, Math.max(...game.players.map(t => t.countCards("h"))));
	const refill = Math.max(0, ...game.players.filter(t => isAlly(source, t)).map(t => limit - t.countCards("h")));
	return orderValue(order) >= (isAlly(player, source) ? refill : -refill) ? 0 : 1;
}

export function daoyunTarget(player, target) {
	if (get.damageEffect(target, player, player) <= 0) return 0;
	const n = Math.max(0, get.distance(player, target) - 1);
	const costs = player.getCards("he", c => lib.filter.cardDiscardable(c, player, "gz_bc_daoyun"))
		.map(c => Math.max(1, keepCost(c, player))).sort((a, b) => a - b);
	if (costs.length < n) return 0;
	// 支付后还留有杀，拉近距离才可能带来追击收益。
	const cost = costs.slice(0, n).reduce((sum, v) => sum + v, 0);
	const followUp = n > 0 && !player.inRange(target) && player.getCards("h", "sha").some(card =>
		keepCost(card, player) > costs[n - 1] && player.canUse(card, target, false, true));
	// result.target is multiplied by attitude later. Supply only local damage and cost.
	const focus = get.guozhanFocus(player, target, { direct: true, engine: 8, cost });
	return -Math.max(0, (focus?.score ?? 8 - cost) + (followUp && !focus?.certain ? 2 : 0));
}

export function zhuhaiCost(card) {
	const player = get.player();
	const dodge = player.getCards("hs").some(c => c !== card && get.name(c, player) === "shan" &&
		lib.filter.cardEnabled(c, player, "forceEnable"));
	if (!dodge) return 0;
	return (player.hp <= 1 ? 24 : 8) - keepCost(card, player);
}
