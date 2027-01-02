import { response } from "../../ai/knowledge/index.js";
import { recruitmentGain } from "../../commanders.js";
import { isEnemy, attitudeOf, ownCount } from "../../ai/queries.js";
import { game, get, ui } from "noname";
import { protectsLife, reservePeach } from "./bianAI.js";
import { publicRevival } from "./shiRescue.js";
import { canSwap } from "../../generalSwap.js";

export function leaveScore(target) {
	const player = get.player();
	const score = -attitudeOf(player, target);
	if (score <= 0) return 0;
	// 拆掉防具后仍有杀可用时，先保留进攻窗口。
	if (player.isPhaseUsing() && player.hasCard(card => get.name(card, player) === "sha"
		&& player.canUse(card, target, null, true) && get.effect(target, card, player, player) > 0, "hs")) return 0;
	return score;
}

function orderScore(player, receiver, victim) {
	if (victim === receiver || attitudeOf(player, victim) >= 0) return 0;
	const known = receiver.getKnownCards(player);
	const black = known.some(card => get.color(card, receiver) === "black");
	const gift = ui.selected.cards[0];
	const defended = (gift && get.name(gift, receiver) === "shan") || response(player, receiver, "shan")?.pLegal === 1;
	const risk = response(player, victim, "sha")?.expected ?? victim.countCards("h");
	if (risk && !black && !publicRevival(player, receiver)) {
		if (receiver.hp === 1 && (!defended || risk > 1)) return 0;
		if (!receiver.countCards("h") && !defended && player.countCards("h") <= 2) return 0;
	}
	return (black ? 3 : 1) / (1 + risk);
}

export function orderTarget(player, target) {
	const receiver = ui.selected.targets[0];
	if (receiver) return -orderScore(player, receiver, target);
	if (attitudeOf(player, target) <= 0) return 0;
	return Math.max(0, ...game.filterPlayer().map(other => orderScore(player, target, other)));
}

export function acceptOrder(receiver, victim) {
	if (attitudeOf(receiver, victim) >= 0) return false;
	return get.effect(victim, { name: "sha" }, receiver, receiver) > 0;
}

export function courageChoice(player, source, diff) {
	if (!player.canRemoveCharacter()) return 0;
	const enemy = source?.isIn() && isEnemy(player, source);
	const urgent = player.hp === 1 && !ownCount(player, "tao");
	const cheap = get.guozhanRemovalCost(player, 1, player) - recruitmentGain(player, 1) < 3.5;
	if (!protectsLife(player, player.name2) && (urgent || (enemy && cheap && diff >= 3))) return diff > 0 ? 1 : 0;
	return diff > 0 ? 0 : 1; // 可摸则摸，否则取消
}

// 脱先只在有明确救援或保将收益时交换。决策者看不到的槽位不参与估值。
export function rescueSwap(viewer, dying, donor) {
	let best;
	if (publicRevival(viewer, dying)) return;
	for (const first of [0, 1]) {
		if (viewer !== dying && dying.isUnseen(first)) continue;
		for (const second of [0, 1]) {
			if (viewer !== donor && donor.isUnseen(second)) continue;
			const given = donor["name" + (second + 1)];
			if (!canSwap(dying, first, donor, second)) continue;
			const rescue = protectsLife(donor, given);
			const cost = get.guozhanRemovalCost(donor, second, viewer);
			const gain = get.guozhanRemovalCost(dying, first, viewer) - cost;
			const score = rescue ? 20 + gain : cost < 3.5 && gain >= 3 ? gain : 0;
			if (score > (best?.score ?? 0)) best = { first, second, score };
		}
	}
	return best;
}

export function rankScore(player, target) {
	if (attitudeOf(player, target) >= 0) return 1;
	if (!target.countCards("he")) return 0;
	const cost = ui.selected.cards[0];
	if (cost && get.name(cost, player) === "shan" && player.hp <= 2 && ownCount(player, "shan") === 1) return 0;
	const armor = target.getEquip(2);
	if (armor && get.equipValue(armor, target) > 4 && !target.countCards("h")) return -1.5;
	return player.getStorage("gz_bq_pindi_targets").length && target.countCards("he") >= 2 ? -1 : 0;
}

export function assaultCost(card) {
	const player = get.player();
	if (get.name(card, player) === "tao" && (player.isDamaged() || reservePeach(player))) return 0;
	const attack = player.hasCard(other => other !== card && get.tag(other, "damage")
		&& player.hasUseTarget(other), "h");
	const equipment = !attack && game.hasPlayer(other => isEnemy(player, other)
		&& other.countDiscardableCards(player, "e"));
	if (!attack && (!equipment || get.tag(card, "damage") || get.name(card, player) === "tao")) return 0;
	return 6 - get.value(card, player);
}

export function allowDiscard(target, attacker) {
	if (!attacker.countCards("h") || target.countCards("he") <= 1) return false;
	if (target.hp === 1 && ownCount(target, "tao") && !ownCount(target, "shan")) return false;
	return ownCount(target, "shan") > 0 || target.hp < 2;
}

export function listenScore(player, owner, card) {
	const value = get.equipValue(card, player);
	if (attitudeOf(player, owner) > 0) {
		const heal = card.name === "baiyin" && owner.isDamaged();
		if (!heal && get.equipValue(card, owner) >= 0) return 0;
	}
	const current = player.getEquip(get.subtype(card));
	return value - Math.max(4, current ? get.equipValue(current, player) : 0);
}

export function provinceScore(player, recipient) {
	const count = player.countCards("e");
	const heal = Math.min(count, player.getDamagedHp());
	const friend = attitudeOf(player, recipient) > 0;
	// 收到的装备进入手牌，不延长这一次的攻击范围。
	const victims = game.filterPlayer(other => recipient.inRange(other)
		&& get.damageEffect(other, recipient, recipient) > 0);
	if (!friend) {
		if (victims.includes(player) || player.hp > 1 || heal < count) return 0;
		return -0.5;
	}
	const hits = victims.filter(other => get.damageEffect(other, recipient, player) > 0).length;
	return heal + 2 * Math.min(count, hits);
}
