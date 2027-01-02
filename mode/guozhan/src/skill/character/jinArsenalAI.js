import { game, get } from "noname";
import { attitudeOf } from "../../ai/queries.js";

export function rotation(player, target) {
	if (player !== target) return 0;
	// 交换后胡奋进入副将位才能使用额外的杀。
	if (player.name1 !== "gz_bq_hufen") return 1;
	const card = { name: "sha", isCard: true, storage: { gzBqLianzhan: true } };
	return player.getUseValue(card) > 0 ? 2 : 0;
}

export function storeCard(card) {
	const player = get.owner(card) || get.player();
	if (get.name(card, player) === "tao") return -1;
	// 扣牌仍可使用，优先保留黑判不可抵消收益高的牌。
	const bonus = get.type(card) === "trick" || card.name === "sha" ? 3 : 0;
	return 5 + bonus - get.value(card, player);
}

export function moveScore(player, card, target) {
	const owner = get.owner(card);
	if (!owner) return 0;
	if (get.position(card) === "j") return attitudeOf(player, owner);
	if (target === owner || !target.canEquip(card, true)) return 0;
	const replaced = target.getEquip(get.subtype(card));
	const delta = get.equipValue(card, target) - (replaced ? get.equipValue(replaced, target) : 0);
	const loss = get.equipValue(card, owner);
	return attitudeOf(player, target) * delta - attitudeOf(player, owner) * loss;
}

export function moveChoice(button) {
	const card = button.link;
	const player = get.player();
	if (get.position(card) === "j") return moveScore(player, card, player);
	return Math.max(0, ...game.filterPlayer().map(target => moveScore(player, card, target)));
}

export function distinctZones(targets) {
	return new Set(targets.map(t => t.countCards("ej"))).size === targets.length;
}

export function swapPayoff(player, choices) {
	if (!choices.length) return 0;
	const cost = Math.min(...player.getCards("hes", c => get.tag(c, "damage")).map(c => get.value(c, player)));
	if (!Number.isFinite(cost)) return 0;
	const best = Math.max(...choices.map(([, , name, nature]) => player.getUseValue({ name, nature, isCard: true })));
	return best - cost / 3;
}
