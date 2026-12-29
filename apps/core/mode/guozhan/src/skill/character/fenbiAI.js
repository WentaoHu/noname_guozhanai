import { game, get, lib, ui } from "noname";
import { visibleSkill } from "./shiRescue.js";
import { reservePeach } from "./bianAI.js";
import { keepCost } from "./quanAI.js";

function protect(player, card) {
	const name = get.name(card, player);
	if (name === "tao") return player.hp <= 2 || reservePeach(player);
	return name === "shan" && player.hp <= 2 && player.countCards("h", "shan") <= 1;
}

function handAfterGift(player) {
	return player.countCards("h") - ui.selected.cards.filter(card => get.position(card) === "h").length;
}

export function minzeCard(card) {
	const player = get.player();
	if (protect(player, card)) return 0;
	const hand = get.position(card) === "h";
	const remaining = handAfterGift(player);
	if (hand && remaining <= 1 && player.hp <= 2) return 0;
	if (ui.selected.cards.length && !player.needsToDiscard() && remaining <= 2) return 0;
	return 9 - keepCost(card, player);
}

export function minzeTarget(player, target) {
	if (!player.isFriendOf(target)) return 0;
	const left = handAfterGift(player);
	const draw = target.isMinHandcard() || !game.hasPlayer(other => other !== player &&
		other.countCards("h") + (other === target ? ui.selected.cards.length : 0) < left);
	const need = Math.max(0, 3 - target.countCards("h")) + Math.max(0, 3 - target.hp);
	return 1 + need + (draw ? 2 : 0) + (target.hp === 1 && !target.countCards("h") ? 4 : 0);
}

export function canUseJiebing(player) {
	const hand = player.getCards("h");
	return hand.some(card => get.color(card, player) === "red") && hand.some(card => get.color(card, player) === "black")
		&& game.hasPlayer(owner => owner.isFriendOf(player) && visibleSkill(player, owner, "gz_han_jiebing") && owner.hasSkill("gz_han_jiebing"));
}

export function jiebingButton(button) {
	const player = get.player();
	const event = get.event().getParent("chooseToUse", true);
	const name = button.link[2];
	const cards = player.getCards("h");
	const cost = cards.reduce((sum, card) => sum + Math.max(0, keepCost(card, player)), 0);
	const surplus = Math.max(0, cards.length - player.getHandcardLimit());
	if (name === "wuxie") {
		const victim = event?.info_map?.target || event?.getParent("wuxie", true)?.target;
		// 是否值得抵消由原无懈事件判断。这里处理整手转化的额外成本。
		if (victim && victim.hp <= 1 && (victim === player || victim.isFriendOf(player))) return 1;
		return 14 - cost + 3 * surplus;
	}
	if (event?.type !== "phase") return 1;
	const attack = { name: "sha", isCard: true, storage: { gzHanJiebing: true } };
	const finish = game.hasPlayer(enemy => enemy.hp === 1 && get.attitude(player, enemy) < 0 &&
		player.canUse(attack, enemy, false) && get.effect(enemy, attack, player, player) > 0);
	if (finish && !cards.some(card => get.name(card, player) === "tao" && protect(player, card))) return 1;
	if (player.hp <= 1 || cards.some(card => protect(player, card))) return 0;
	// 普通的一点伤害只值得支付少量闲牌，溢出的牌也可能在本阶段继续使用。
	return 13 - cost - 4 * Math.max(0, cards.length - 2);
}

// 拼点双方只读取自己的手牌和自己确实看过的牌。平点时发起者没赢。
function rank(card, player) {
	return Math.max(1, Math.min(13, get.number(card, player) || 1));
}

// 发起者必须严格大于才算赢，响应者平点也按赢处理。
function chance(player, opponent, card, needWin, strict) {
	const known = opponent.getKnownCards(player);
	const unknown = opponent.countCards("h") - known.length;
	const point = rank(card, player);
	const acceptable = n => needWin ? n < point || (!strict && n === point) : n > point || (strict && n === point);
	// 队友会配合选择有利点数。对敌手则按其可能拿出最有利的牌估计。
	const ally = player.isFriendOf(opponent);
	if (ally) {
		if (known.some(item => acceptable(rank(item, opponent)))) return 1;
	} else if (known.some(item => !acceptable(rank(item, opponent)))) return 0;
	const favorable = needWin ? point - Number(strict) : 13 - point + Number(strict);
	const samples = Math.min(4, Math.max(0, unknown));
	const single = favorable / 13;
	return ally ? 1 - (1 - single) ** samples : single ** samples;
}

function benefit(loser, winner) {
	const draw = Math.min(5, winner.countCards("h") - 1) - (loser.countCards("h") - 1);
	if (draw > 0) return 2 * draw;
	return loser.isDamaged() ? (loser.hp === 1 ? 8 : 5) : 0;
}

function shuishanScore(player, target, card, starting) {
	const canHeal = player.isDamaged() && player.countCards("h") === target.countCards("h");
	if (protect(player, card) && !(canHeal && get.name(card, player) === "shan")) return -20;
	const win = benefit(target, player);
	const lose = benefit(player, target);
	const preferWin = win > lose;
	const odds = chance(player, target, card, preferWin, starting);
	const cost = Math.max(0, keepCost(card, player)) / 3;
	return (preferWin ? lose : win) + Math.abs(win - lose) * odds - cost - 0.5;
}

export function shuishanTarget(player, target) {
	if (!player.isFriendOf(target)) return 0;
	if (!benefit(target, player) && !benefit(player, target)) return 0;
	return Math.max(0, ...player.getCards("h").map(card => shuishanScore(player, target, card, true)));
}

export function compareCard(card) {
	if (typeof card === "string") return lib.skill[card]?.check?.() || 0;
	const event = get.event();
	const player = event.player;
	const starting = event.source === player;
	const target = starting ? event.compareTarget : event.source;
	if (!target || !player.isFriendOf(target)) return rank(card, player) - keepCost(card, player) / 2;
	return shuishanScore(player, target, card, starting);
}

function hiddenBonus() {
	let count = 0;
	for (const player of game.filterPlayer()) {
		if (player.isUnseen(0)) count++;
		if (player.name2 && player.isUnseen(1)) count++;
	}
	return Math.max(1, count);
}

function yajunScore(player, target, card) {
	if (protect(player, card)) return -20;
	const odds = chance(player, target, card, true, true);
	// 询问时普通摸牌还没入手。额外一张与自己的拼点消耗抵消。
	const overflow = Math.max(0, player.countCards("h") + 2 - player.getHandcardLimit());
	const gain = Math.min(overflow, hiddenBonus());
	const denial = target.countCards("h") === 1 ? 2 : 1;
	return odds * (denial + gain) - (1 - odds) - Math.max(0, keepCost(card, player)) / 5;
}

export function yajunTarget(target) {
	const player = get.player();
	if (player.isFriendOf(target) || get.attitude(player, target) >= 0) return 0;
	return Math.max(0, ...player.getCards("h").map(card => yajunScore(player, target, card)));
}

export function yajunCard(card) {
	if (typeof card === "string") return lib.skill[card]?.check?.() || 0;
	const { player, source, compareTarget } = get.event();
	if (player === source && compareTarget) return yajunScore(player, compareTarget, card);
	return rank(card, player) - keepCost(card, player) / 2;
}

export function beiwuCost(card) {
	const player = get.player();
	const name = get.name(card, player);
	if (name === "baiyin" && player.isDamaged() && !player.hasSkillTag("noRecover")) return 10;
	const armor = get.subtype(card) === "equip2";
	if ((armor && player.hp <= 2) || name === "yuxi") return 0;
	const room = player.getHandcardLimit() - player.countCards("h");
	const draw = get.event().skill === "gz_hj_beiwu_wuzhong";
	if (draw && room <= 0 && get.value(card, player) > 1) return 0;
	return (draw ? 6 + Math.min(2, room) : 5) - get.value(card, player);
}

// 两种技能都要计算装备离开原主时的收益。只读场上明牌。
function healsOwner(owner, card) {
	return get.name(card, owner) === "baiyin" && owner.isDamaged() && owner.hp <= 2 && !owner.hasSkillTag("noRecover");
}

export function liuzhuPlan(player, sources) {
	let best = 0;
	let choice;
	for (const owner of sources) {
		for (const card of owner.getCards("e")) {
			if (!player.canEquip(card, false)) continue;
			const ally = owner.isFriendOf(player);
			const heal = healsOwner(owner, card);
			const defense = get.subtype(card) === "equip2" && player.hp <= 1;
			const gain = Math.max(0, get.value(card, player)) + (defense ? 4 : 0);
			const loss = Math.max(0, get.value(card, owner)) - (heal ? 10 : 0);
			if (heal && !ally && player.hp > 1) continue;
			const score = gain + (ally ? -loss : loss);
			if (score > best) {
				best = score;
				choice = { owner, card };
			}
		}
	}
	return choice;
}

export function sidaoScore(player, target, material) {
	const trick = get.autoViewAs({ name: "shunshou" }, [material]);
	if (!player.canUse(trick, target, false) || get.effect(target, trick, player, player) <= 0) return 0;
	if (protect(player, material)) return 0;
	const equips = target.getCards("e");
	// 留住下一张能打空手残敌的杀。破防后仍有别的杀可用时可以先顺。
	if (get.name(material, player) === "sha" && target.hp === 1 && !target.countCards("h") &&
		!target.getEquip(2) && player.countCards("h", "sha") === 1 && player.canUse(material, target, true, true)
		&& get.effect(target, material, player, player) > 0) return 0;
	const safer = equips.some(card => !healsOwner(target, card));
	if (!safer && !target.countCards("h") && equips.some(card => healsOwner(target, card))) return 0;
	const price = keepCost(material, player);
	const gear = Math.max(0, ...equips.filter(card => !healsOwner(target, card)).map(card => get.value(card, player)));
	return 7 + gear / 3 - price;
}
