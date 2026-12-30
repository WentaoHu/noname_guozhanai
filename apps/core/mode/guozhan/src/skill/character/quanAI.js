import { keepBasic } from "../../ai/tactical.js";
import { attitudeOf, isAlly, knownHandOf, ownCount, viewFor } from "../../ai/queries.js";
import { game, get, lib, ui } from "noname";
import { lethal, reservePeach } from "./bianAI.js";
import { publicRevival, rescueEstimate } from "./shiRescue.js";

const hostile = (player, target) => !isAlly(player, target) && attitudeOf(player, target) < 0;

export function keepCost(card, player) {
	const name = get.name(card, player);
	if (name === "tao" && (player.hp <= 1 || reservePeach(player))) return 20;
	if (name === "shan" && keepBasic(viewFor(player), name, { atMostOneDodge: true })) return 10;
	return get.value(card, player);
}

// 军令选择从执行者的角度评分。拒绝的代价由发令的技能决定。
export function orderValue(event) {
	const { player, source, junling, targets = [] } = event;
	if (junling === "junling3" && player.hp <= 1 && !publicRevival(player, player) && rescueEstimate(player, player) < 1) return -100;
	if (junling === "junling1" && targets.length) {
		const victim = targets[0];
		if (victim === player && lethal(player, player, 1) && rescueEstimate(player, player) < 1) return -100;
		return get.damageEffect(victim, player, player);
	}
	return get.junlingEffect(source, junling, player, targets, player);
}

export function buyiChoice() {
	const order = get.event().getParent();
	const patient = order.buyiPatient;
	const viewer = order.player;
	const recovery = Math.sign(get.recoverEffect(patient, order.source, viewer)) * (patient.hp <= 1 ? 2 : 1);
	return orderValue(order) >= recovery ? 0 : 1;
}

export function yongsiChoice() {
	const order = get.event().getParent();
	const { player, source } = order;
	// 袁术没有可调换的牌时，拒绝后只能原样归还。
	const exchange = Math.min(player.countCards("h"), source.countCards("he"));
	const valuable = player.hasCard(card => keepCost(card, player) >= 10, "h");
	const risk = hostile(player, source) && exchange ? Math.min(3, exchange + Number(valuable)) : 0;
	return orderValue(order) >= -risk ? 0 : 1;
}

export function yujueChoice() {
	const order = get.event().getParent();
	const player = order.player;
	let penalty = 2;
	if (player.isUnseen(2)) penalty = player.isLinked() ? 0 : 1;
	const canDamage = player.hasCard(card => get.tag(card, "damage") && player.getUseValue(card) > 0, "hs");
	return orderValue(order) + (canDamage ? 2 : 0) >= -penalty ? 0 : 1;
}

export function yujueCost(card) {
	const player = get.player();
	const target = get.event().yujueTarget;
	const cost = keepCost(card, player);
	if (target === player) {
		const attack = player.hasCard(other => other !== card && get.tag(other, "damage") && player.getUseValue(other) > 0, "hs");
		return attack ? 6 - cost : 0;
	}
	if (!hostile(player, target)) return 0;
	// 已经横置的暗将可以无代价拒绝；明将被拒令后会失去一栏技能。
	if (target.isUnseen(2) && target.isLinked()) return 0;
	const surplus = player.needsToDiscard() > 0 ? 2 : 0;
	return (target.isUnseen(2) ? 3 : 5) + surplus + (target.hp <= 1 ? 2 : 0) - cost;
}

export function jieyueCost(card) {
	const player = get.player();
	const price = keepCost(card, player);
	// 先选牌时还没有选人，按可接受的实际去向评价这张牌。
	return Math.max(...game.filterPlayer(target => target !== player && target.identity !== "wei")
		.map(target => jieyueTarget(target, card, player))) - price;
}

export function jieyueTarget(target, card = ui.selected.cards[0], player = get.player()) {
	if (!card || !target) return 0;
	const friend = isAlly(player, target);
	const draw = player.hasJudge("bingliang") || player.hasSkillTag("skipDraw") ? 0 : 2;
	const benefit = 4 + draw + (friend ? 2 : 0);
	const name = get.name(card, player);
	if (!friend && name === "tao" && (target.hp <= 1 || player.hp <= 2)) return 0;
	if (!friend && name === "shan" && target.hp === 1) return 0;
	if (friend) return benefit + (target.hp === 1 && name === "tao" ? 3 : 0);
	// 避免把救命牌送给残敌。交杀时优先选攻击范围够不到自己的角色。
	if (name === "sha" && !target.inRange(player)) return benefit;
	return benefit - (target.hp <= 1 ? 2 : 1);
}

export function xuanhuDiscard(target) {
	if (!target.isDamaged() || target.countCards("h") !== target.hp + 1) return false;
	return target.hasCard(card => lib.filter.cardDiscardable(card, target, "gz_han_xuanhu") && keepCost(card, target) < 8, "h");
}

export function xuanhuTarget(player, target) {
	if (!isAlly(player, target) && attitudeOf(player, target) <= 0) return 0;
	const difference = Math.abs(target.countCards("h") - target.hp);
	const heal = target.isDamaged() && difference === 1;
	return (heal ? 6 : 1) + (heal && target.hp === 1 ? 4 : 0) + 1 / (1 + target.countCards("h"));
}

export function shouxiCost(hand) {
	const { player, hanOwner: owner, hanEquipment: equip, hanMover: mover } = get.event();
	if (isAlly(player, mover)) return 0;
	const value = get.value(equip, owner);
	if (value <= 0) return 0;
	const protect = get.subtype(equip) === "equip2" && owner.hp <= 2 ? 4 : 0;
	const profit = hostile(player, mover) ? Math.max(1, get.value(equip, mover)) : 0;
	return value + profit + protect - keepCost(hand, player);
}

export function fengyingBenefit(player) {
	const original = player.getCards("h");
	// 转化为锦囊后，毛玠本人已空手，摸牌前还要留出额外回合的弃牌成本。
	const cost = original.reduce((sum, card) => sum + Math.max(0, keepCost(card, player)), 0);
	let refill = player.maxHp;
	for (const ally of game.filterPlayer(target => target !== player && isAlly(player, target))) {
		refill += Math.max(0, ally.maxHp - ally.countCards("h"));
	}
	return 4 * refill - cost + (player.hp <= 1 ? 4 : 0) - 3;
}

// 只看对手公开的牌数与装备。给非基本牌时对方总能退回原牌。
export function zhengbiTarget(player, target) {
	if (!hostile(player, target) || !target.countCards("he")) return 0;
	const basic = player.getCards("he", card => get.type(card) === "basic");
	if (!basic.some(card => keepCost(card, player) < 9)) return 0;
	const value = Math.max(0, ...target.getCards("e").map(card => get.value(card, target)));
	return -1 - (target.countCards("he") === 1 ? 2 : 0) - value / 4;
}

export function zhengbiGift(card) {
	const player = get.player();
	return get.type(card) === "basic" ? 10 - keepCost(card, player) : -20 - keepCost(card, player);
}

export function zhengbiReturn(card) {
	const player = get.player();
	const price = keepCost(card, player);
	// 首张基本牌按一对的总价比较，选中后必须补齐第二张。
	if (ui.selected.cards.length) return 1 / (1 + Math.max(0, price));
	if (get.type(card) !== "basic") return -price;
	const other = player.getCards("he").filter(item => item !== card && get.type(item) === "basic");
	return -price - Math.min(...other.map(item => keepCost(item, player)));
}

// 法正要先决定收牌人，再决定受击者。每次选人都比较同一组合法出杀组合。
function dingjunScore(player, recipient, victim, nature) {
	if (victim === player || victim === recipient || !hostile(player, victim) || !hostile(recipient, victim)) return 0;
	const attack = { name: "sha", nature, isCard: true };
	if (!recipient.canUse(attack, victim, false)) return 0;
	const effect = get.effect(victim, attack, recipient, player);
	if (effect <= 0) return 0;
	const kill = lethal(player, victim, 1) && !knownHandOf(player, victim).some(card => card.name === "shan");
	return effect + (kill ? 10 : 0) + (victim.countCards("h") === 0 ? 2 : 0);
}

export function dingjunVictim(player, recipient, victim) {
	return Math.max(0, ...get.inpileVCardList(link => link[2] === "sha")
		.map(link => dingjunScore(player, recipient, victim, link[3])));
}

export function dingjunRecipient(player, recipient) {
	if (recipient === player || !isAlly(player, recipient)) return 0;
	return Math.max(...game.filterPlayer().map(victim => dingjunVictim(player, recipient, victim)));
}

export function dingjunButton(button) {
	const event = get.event();
	const target = event.dingjunTarget;
	const recipient = event.player;
	const card = { name: "sha", nature: button.link[3], isCard: true };
	const effect = get.effect(target, card, recipient, recipient);
	if (!hostile(recipient, target)) return 0;
	if (effect <= 0) return effect;
	// 对方已明示有闪时，回交廉价牌还能触发恩怨。
	const knownDodge = knownHandOf(recipient, target).some(card => card.name === "shan");
	const spare = recipient.countCards("he", card => keepCost(card, recipient) <= 5);
	if (knownDodge && spare >= 2 && !recipient.hasSkillTag("directHit_ai", false, { card, target })) return 0;
	// 空手残敌可能当场出局，优先于回交两牌让法正摸一张。
	return effect + (lethal(recipient, target, 1) ? 10 : 0);
}

// 决堰的冰杀由陆抗自己支付素材。计算防御与濒死资源时须扣掉该牌。
function iceSurvival(player, cost) {
	const others = player.getCards("hes", card => card !== cost);
	const dodge = others.some(card => get.name(card, player) === "shan" && lib.filter.cardEnabled(card, player, "forceEnable"));
	const heal = others.some(card => ["tao", "jiu"].includes(get.name(card, player)) && player.canSaveCard(card, player));
	if (dodge || !lethal(player, player, 1)) return true;
	if (player.hasSkill("gz_hj_keshou") && others.length >= 2 && lib.filter.cardEnabled({ name: "shan" }, player, "forceEnable")) return true;
	if (heal && !player.hasSkillTag("noSave")) return true;
	return game.hasPlayer(mate => mate !== player && isAlly(player, mate)
		&& mate.getKnownCards(player).some(card => get.name(card, mate) === "tao" && mate.canSaveCard(card, player)));
}

export function jueyanCard(card) {
	const player = get.player();
	if (!iceSurvival(player, card)) return 0;
	if (get.position(card) === "j") {
		const harmful = ["lebu", "bingliang"].includes(get.name(card, player)) || get.effect(player, card, player, player) < 0;
		return harmful ? 14 : 0;
	}
	const cost = keepCost(card, player);
	const risk = player.hp <= 2 && !player.hasCard(other => other !== card && get.name(other, player) === "shan", "hs");
	return (risk ? 4 : 7) - cost;
}

export function jueyanSource(target) {
	const player = get.player();
	const card = ui.selected.buttons[0]?.link;
	if (!card || !iceSurvival(player, card)) return 0;
	// 有队友可配合时优先队友；敌方可以选择拆牌，不主动把高价值装备送入风险中。
	if (isAlly(player, target)) return 5;
	// 候选角色是冰杀的使用者，陆抗是受击者。无双等标签按这次出杀判断。
	const attack = { name: "sha", nature: "ice", isCard: true, cards: [card] };
	if (target.hasSkillTag("unequip", false, { name: attack.name, card: attack, target: player })
		|| target.hasSkillTag("directHit_ai", false, { card: attack, target: player })) return 0;
	return player.hp > 2 && get.position(card) === "j" ? 1 : 0;
}

export function keshouCard(card) {
	const player = get.player();
	const response = get.event().getParent(evt => evt.name === "chooseToUse" || evt.name === "chooseToRespond", true, true);
	const attack = response?.getParent("sha", true);
	const damage = (attack?.baseDamage || 1) + (attack?.extraDamage || 0);
	const name = get.name(card, player);
	if (attack && !lethal(player, player, damage) && damage === 1 && name === "tao"
		&& ownCount(player, "tao") >= 2 && !player.hasSkillTag("noRecover")) return -1;
	return 12 - get.value(card, player);
}
