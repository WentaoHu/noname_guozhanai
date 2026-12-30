import { isEnemy, attitudeOf, ownCount } from "../../ai/queries.js";
import { game, get } from "noname";

// 只用自己的牌、公开装备和其他角色的手牌数。濒危队友拿到防御牌的收益优先于座次。
export function aidNeed(player, target) {
	if (player !== target && attitudeOf(player, target) <= 0) return 0;
	const hand = target.countCards("h");
	const danger = target.hp <= 1 ? 5 : target.hp === 2 ? 2 : 0;
	return 1 + danger + Math.max(0, 3 - hand);
}

function lionHeal(target, card) {
	return card.name === "baiyin" && target.isDamaged() && target.getEquip(2) === card && !target.hasSkillTag("unequip2");
}

export function carriageScore(player, from, card) {
	const enemy = isEnemy(player, from);
	let score = get.equipValue(card, player);
	const old = player.getEquip(card);
	if (old && old !== card) score -= get.equipValue(old, player);
	if (from !== player) {
		score += (enemy ? 1 : -1) * (3 - (lionHeal(from, card) ? 9 : 0));
	}
	return score;
}

export function carriageReplacement(player, card) {
	const shared = player.storage.gz_bq_bajia;
	if (!shared || !player.getCards("e").includes(shared) || get.type(card) !== "equip") return false;
	if (get.subtype(card) !== get.subtype(shared)) return false;
	const cost = 5 + game.countPlayer(t => t !== player && player.sameIdentityAs(t));
	return player.hp <= 1 || get.equipValue(card, player) - get.equipValue(shared, player) <= cost;
}

export function borrowScore(player, other, card, use) {
	const attack = use.player === player;
	const armor = get.subtype(card) === "equip2";
	const old = player.getEquip(card);
	const fire = get.natureList(use.card).includes("fire");
	const boosted = use.getParent().baseDamage > 1;
	// 原装备会被顶掉，借到的装备通常也会归还。
	let score = old ? -Math.max(0, get.equipValue(old, player)) : 0;
	if (old && old === player.storage.gz_bq_bajia) return 0;
	if (attack) {
		if (attitudeOf(player, other) >= 0) return 0;
		if (lionHeal(other, card)) return 0;
		if (armor && card.name === "tengjia" && fire) return 0;
		if (armor && card.name === "baiyin" && boosted) score += 6;
		if (armor && (card.name === "bagua" || (card.name === "tengjia" && !get.nature(use.card)))) score += 6;
	} else if (armor) {
		if (card.name === "tengjia") {
			if (fire) return 0;
			if (!get.nature(use.card)) score += 8;
		} else if (card.name === "bagua" || (card.name === "baiyin" && boosted)) {
			score += 4;
		}
	}
	if (lionHeal(other, card)) score += attitudeOf(player, other) > 0 ? 4 : -6;
	return score;
}

// 评估自己为闪击付出的牌，和敌方被拆的牌分开算。
export function strikeCost(c) {
	const player = get.player();
	const gain = Math.max(0, ...game.filterPlayer().map(t => discardGain(player, t)));
	if (!gain) return 0;
	const dodge = get.name(c, player) === "shan";
	if (player.hp <= 1) {
		const dodges = ownCount(player, "shan");
		if (dodge && dodges === 1) return 0;
		// 白银狮子离场可回血。普通防具只有在装备区、有效且没有闪时才需要保留。
		if (!dodges && player.getEquip(2) === c && !player.hasSkillTag("unequip2")
			&& !lionHeal(player, c)) return 0;
	}
	// 暗手不估具体牌名，只有用闪作代价时才能预期回收。
	return gain + (dodge ? Math.min(5, gain) : 0) - get.value(c, player);
}

// 暗手牌给固定估值，同一目标有多张装备时沿用选人时的评分。
export function discardValue(target, card) {
	if (!target.getCards("e").includes(card)) return 3;
	if (lionHeal(target, card)) return -5;
	return get.equipValueNumber(card) || 4;
}

export function discardGain(player, target) {
	if (player === target || !target.countDiscardableCards(player, "he")) return 0;
	if (attitudeOf(player, target) >= 0) return 0;
	const hand = target.countDiscardableCards(player, "h");
	const equipment = target.getDiscardableCards(player, "e");
	return Math.max(hand ? 3 : 0, ...equipment.map(c => discardValue(target, c)));
}

export function bowCost(player, card) {
	const equip = get.type(card) === "equip";
	let gain = 0;
	if (equip) {
		gain = Math.max(0, ...game.filterPlayer().map(t => discardGain(player, t)));
		// 弃装备后必须拆牌，避免被迫拆队友。
		if (!gain) return 0;
	}
	// 弃武器会改变起始射程，低体力时也不拿防具换射程。
	const equipped = get.position(card) === "e";
	const attack = player.getCards("hs", c => c !== card && get.name(c, player) === "sha").some(sha =>
		game.hasPlayer(t => {
			if (attitudeOf(player, t) >= 0 || player.inRange(t)) return false;
			if (get.distance(player, t) > player.getAttackRange() + 4) return false;
			return player.canUse(sha, t, false, true) && get.effect(t, sha, player, player) > 0;
		}));
	if (!attack && !gain) return 0;
	if (["tao", "jiu"].includes(get.name(card)) || (get.name(card) === "shan" && ownCount(player, "shan") === 1)) return 0;
	if (equipped && (get.subtype(card) === "equip1" || (get.subtype(card) === "equip2" && player.hp <= 2))) return 0;
	return gain + (attack ? 7 : 0) - get.value(card, player);
}

export function reliefScore(player, target) {
	const need = aidNeed(player, target);
	if (!need) return 0;
	const draws = game.filterPlayer(t => t.inRange(target)).reduce((sum, t) => {
		const mightPay = attitudeOf(t, target) <= 0 && (t.getEquip(1) || t.countCards("h"));
		return sum + (mightPay ? 0.65 : 1);
	}, 0);
	if (!draws || (draws < 1.5 && target.hp > 2)) return 0;
	const overflow = target === player ? Math.max(0, player.needsToDiscard(Math.ceil(draws), undefined, true)) : 0;
	return need * draws / (1 + 0.25 * overflow);
}

export function kangruiChoice(player, target, phase) {
	if (player === target || player.sameIdentityAs(target)) return 0;
	// phaseDiscard 在内容第一步写入 num，之后的上限变化不会重算这次弃牌数。
	if (!phase || phase.name === "phaseJieshu" || target.skipList.includes("phaseDiscard")) return 2;
	if (phase.name === "phaseDiscard" && phase.num != null) return 2;
	if (attitudeOf(player, target) >= 0) return 2;
	const pressure = Math.min(target.getHandcardLimit(), target.countCards("h"));
	if (phase.name === "phaseDiscard") return pressure > 0 ? 1 : 2;
	return pressure >= 2 && target.countCards("h") >= target.hp + 1 ? 1 : 2;
}
