import { knownCards } from "../../ai/tactical.js";
import { isEnemy, attitudeOf, ownCount, viewFor } from "../../ai/queries.js";
import { game, get } from "noname";

const friend = (p, t) => p === t || p.sameIdentityAs(t);
const rescue = c => ["tao", "jiu"].includes(get.name(c));
const sha = { name: "sha", isCard: true };

function lastSave(player, card) {
	return player.hp <= 1 && rescue(card) && player.countCards("hs", rescue) === 1;
}

// 只将本次已看过、替换后的点数传给下一次决策，不读取未观看一方的拼点牌。
export function compareSwap(player, participant, point, seen, card) {
	if (lastSave(player, card)) return 0;
	const side = Math.sign(attitudeOf(player, participant));
	const next = get.number(card, player);
	const change = side * (next - point);
	if (change <= 0) return 0;
	const cost = get.value(card, player) / 2;
	if (seen.length) {
		const improvement = seen.reduce((sum, n) => sum + side * (Math.sign(next - n) - Math.sign(point - n)), 0);
		if (improvement <= 0) return 0;
		return improvement * 6 - cost;
	}
	return change - cost;
}

export function comparePartner(player, source, target, damage) {
	const attitude = attitudeOf(player, target);
	if (attitude <= 0 || attitudeOf(player, source) >= 0) return 0;
	const view = viewFor(player, target);
	const hand = view.handCount(target.playerid);
	const known = knownCards(view, target.playerid);
	const high = Math.max(0, ...known.map(c => c.number));
	const onlySave = hand === 1 && known.some(c => ["tao", "jiu"].includes(c.name));
	const use = typeof damage === "number" ? null : damage.getParent();
	const incoming = use ? (use.baseDamage || 1) + (use.customArgs?.[player.playerid]?.extraDamage || 0) : damage;
	if (target === player && player.hp <= incoming && player.countCards("h", rescue) === 1) {
		// 自己能决定是否参加拼点，只有一张救命牌且它是最高点时避免自动出掉。
		const save = player.getCards("h", rescue)[0];
		if (get.number(save, player) >= high) return 0;
	}
	if (target.hp <= 1 && hand === 1 && (onlySave || !high)) return 0;
	// 未知牌按 1~13 点均匀分布近似估计最大点数。明牌则直接用其点数。
	const hidden = view.unknownHandCount(target.playerid);
	const estimate = Math.max(high, 13 * hidden / (hidden + 1));
	const cost = (hand === 1 ? 2 : 0) + (onlySave ? 6 : 0);
	return estimate + Math.min(3, source.countCards("he")) - cost;
}

// 有人已经横置时，即使只接受一次邀请也可能连到队友。
export function safeLink(player, inviter, viewer = player) {
	if (!friend(player, inviter)) return false;
	const group = game.filterPlayer(t => t.isLinked() || t === player);
	const atRisk = group.filter(t => friend(player, t) && t.hp <= 1);
	if (!atRisk.length) return true;
	const fireThreat = game.hasPlayer(t => {
		if (attitudeOf(viewer, t) >= 0) return false;
		return t.getKnownCards(viewer).some(c => {
			if (get.name(c) === "sha" && get.natureList(c).length) return group.some(v => t.inRange(v));
			return get.name(c) === "huogong" && group.some(v => v.countCards("h"));
		});
	});
	if (fireThreat) return false;
	return atRisk.length < 2;
}

export function recoveryTarget(player, target) {
	if (!friend(player, target)) return 0;
	// 满体力时判定两面都没有直接收益；已公开的天妒仍能拿到判定牌。
	if (!target.isDamaged()) return target.hasSkill("tiandu") ? 0.5 : 0;
	const missing = target.getDamagedHp();
	const shortage = Math.max(0, 3 - target.countCards("h"));
	return missing + shortage + (target.hp === 1 ? 6 : target.hp === 2 ? 2 : 0);
}

function lion(target, card) {
	return card.name === "baiyin" && target.isDamaged() && !target.hasSkillTag("unequip2");
}

function visibleValue(target, card) {
	if (get.position(card) === "j") {
		const name = card.viewAs || card.name;
		return ["lebu", "bingliang"].includes(name) ? -5 : 0;
	}
	if (get.position(card) === "e") {
		if (lion(target, card)) return -5;
		return get.equipValueNumber(card) || 4;
	}
	return 3;
}

// 只评估明牌。隐藏手牌按钮的分值固定，不能从 link 取出颜色或牌名。
function visibleRemovals(player, target) {
	const options = target.getDiscardableCards(player, "e").map(c => ({ card: c, value: visibleValue(target, c) }));
	if (target.countDiscardableCards(player, "h")) options.push({ card: null, value: 3 });
	return options;
}

export function inverseChoice(player, target, others) {
	if (target === player) return 0;
	const hostile = isEnemy(player, target);
	const options = visibleRemovals(player, target);
	if (!options.length) return 0;
	const risk = player.hp <= 1 && !player.hasShan() && !player.countCards("hs", rescue);
	const pile = player.getExpansions("gz_bq_xiansi");
	const score = ({ card, value }) => {
		const gain = hostile ? value : -value;
		if (gain <= 0 || !risk) return gain;
		const color = card && get.color(card);
		// 若刘封下一轮已面对可用同色组，避免再送一组新机会。
		if (pile.some(c => !color || get.color(c) === color)) return 0;
		for (const other of others) {
			const choices = visibleRemovals(player, other);
			// 先手若拿暗牌，只有排在后面的人能提供两种公开颜色时才能保证拆开。
			if (!color) {
				const colors = new Set(choices.filter(o => o.card).map(o => get.color(o.card)));
				if (colors.size < 2 || [target, other].sortBySeat()[0] !== target) return 0;
			} else if (!choices.some(o => o.card && get.color(o.card) !== color)) return 0;
		}
		return gain;
	};
	return Math.max(...options.map(score));
}

export function inverseCard(player, target, card) {
	if (!target.getCards("e").includes(card)) return 3;
	const value = visibleValue(target, card);
	const repeats = player.getExpansions("gz_bq_xiansi").some(c => get.color(c) === get.color(card));
	return (friend(player, target) ? -value : value) - (repeats && player.hp <= 2 ? 6 : 0);
}

export function inverseAttack(player, target) {
	if (friend(player, target) || !isEnemy(player, target)) return 0;
	return Math.max(0, get.guozhanAttackScore(player, target, sha));
}

export function drawReplacement(actor, target, count) {
	const help = friend(actor, target);
	if (!help && attitudeOf(actor, target) >= 0) return 0;
	const visible = target.getGainableCards(actor, "ej");
	const hand = target.countGainableCards(actor, "h");
	const scores = visible.map(c => {
		const value = visibleValue(target, c);
		return help ? -value : value;
	});
	for (let i = 0; i < Math.min(hand, 2); i++) scores.push(help ? -3 : 3);
	const [first, second] = scores.sort((a, b) => b - a);
	if (second == null) return 0;
	// 帮队友解除判定、卸白银，或拆敌方装备。多摸时保留原摸牌收益。
	// 两件关键装备最高折合约五张普通摸牌，保留装备间的相对价值。
	const gain = Math.min(10, first + second);
	if (help && gain <= 0) return 0;
	return gain + 2 - 2.5 * count;
}

export function drawButton(actor, target, card) {
	if (!target.getCards("ej").includes(card)) return friend(actor, target) ? -3 : 3;
	return (friend(actor, target) ? -1 : 1) * visibleValue(target, card);
}

export function acceptDraw(actor, owner, count) {
	if (friend(actor, owner)) {
		const cures = owner.getGainableCards(actor, "ej").some(c => visibleValue(owner, c) < 0);
		if (cures) return drawReplacement(actor, owner, count) > 0;
		return count === 1 && actor.hp === 1 && owner.hp > 2 && owner.countGainableCards(actor, "h") >= 2;
	}
	if (attitudeOf(actor, owner) >= 0) return false;
	// 空手者共用一次机会，普通的一张摸牌先留给后续角色。
	if (count === 1 && actor.hp > 1 && owner.hp > 1 && !owner.countCards("e")) return false;
	return drawReplacement(actor, owner, count) > 0;
}

function turnValue(player, card) {
	const name = get.name(card, player);
	if (name === "tao") return player.isDamaged() ? 8 : 0;
	if (name === "shan" || name === "wuxie") return 0;
	if (!player.hasUseTarget(card, true, true)) return 0;
	if (name === "wuzhong") return 6;
	return player.hasValueTarget(card) ? 4 : 0;
}

// 摸牌前只看已有行动。既没有廉价代价也没机会连续出牌时，保留原来的出牌自由。
export function startNeifa(player) {
	const hand = player.getCards("h");
	if (!hand.length) return false;
	const useful = hand.filter(card => turnValue(player, card) > 0);
	const basics = useful.filter(c => get.type(c) === "basic");
	const tricks = useful.length - basics.length;
	// 只有一张可用基本牌时，走任一分支都容易把另一类的现成行动锁掉。
	if (basics.length === 1 && tricks && useful.length >= hand.length - 1) return false;
	return hand.length > 1 || !useful.length;
}

// 摸牌后才把新牌纳入计算。弃牌类型决定接下来能用的整组牌。
export function neifaDiscard(player, card) {
	const takeBasic = get.type(card) === "basic";
	const remaining = player.getCards("h", c => c !== card && (get.type(c) === "basic") === takeBasic);
	const urgent = player.hp === 1 && ownCount(player, "tao") && player.hasUseTarget("tao");
	if (urgent && !remaining.some(c => get.name(c, player) === "tao")) return -20 - get.value(card, player);
	let value = 0, attacks = 0, heals = 0, equipment = 0;
	for (const current of remaining) {
		const name = get.name(current, player);
		if (name === "tao") {
			if (++heals <= player.getDamagedHp()) value += 8;
		} else if (name === "sha") {
			if (++attacks > player.getCardUsable(current) + 1) continue;
			const hits = game.countPlayer(t => player.canUse(current, t, false) &&
				get.distance(player, t) <= player.getAttackRange() + 1 && get.effect(t, current, player, player) > 0);
			value += 4 * Math.min(2, hits);
		} else {
			const use = turnValue(player, current);
			value += use;
			if (use && get.type(current) === "equip" && ++equipment <= 2) value += 4;
		}
	}
	return 5 + value - get.value(card, player) - (lastSave(player, card) ? 12 : 0);
}
