import { response } from "../../ai/knowledge/index.js";
import { game, get, lib, ui } from "noname";
import { createDecisionContext } from "../../ai/context.js";
import { enemy, friend, keepBasic, rescue } from "../../ai/tactical.js";
import { visibleSkill } from "./shiRescue.js";

const sha = { name: "sha", isCard: true };

export const blocked = x => x.getEquip("tengjia") && !x.hasSkillTag("unequip2");

export function bloodOrder(p, card) {
	if (card?.name !== "guohe" || p.countCards("he") !== 2) return;
	const view = createDecisionContext(p, get, game.players);
	if (!view.ownCount("sha")) return;
	if (game.hasPlayer(x => enemy(view, x.playerid) && !x.countCards("h") && x.countCards("e") && !blocked(x) &&
		p.canUse(sha, x) && get.effect(x, sha, p, p) > 0)) return 1;
}

export function bloodCost(p, c) {
	const view = createDecisionContext(p, get, game.players);
	const keep = keepBasic(view, get.name(c, p), { wine: true });
	const replace = get.type(c) === "basic" && get.color(c, p) === "red";
	return 6 - get.value(c, p) + (keep ? -8 : replace ? 4 : 0);
}

export function protect(t, p) {
	const view = createDecisionContext(p, get, game.players);
	const x = t.target, user = t.player;
	if (!friend(view, x.playerid) || get.effect(x, t.card, user, p) >= 0) return false;
	if (enemy(view, user.playerid) && get.effect(user, sha, p, p) > 0 &&
		p.hasCard(c => get.name(c, p) === "sha" && p.canUse(c, user), "hs")) return true;
	return p.hp > 1 && x !== p && x.hp === 1;
}

export function convert(p, name) {
	const view = createDecisionContext(p, get, game.players);
	if (p.hp <= 1 && (!rescue(view) || p.countCards("he") < 2)) return -1;
	return p.getUseValue({ name, isCard: true });
}

// 潘濬不能替队友用其私有视角评分。只在已知有实际用途的牌时给出牌阶段。
export function guanweiPhase(viewer, actor) {
	if (actor.countCards("h") < 3) return 0;
	return Number(actor.getKnownCards(viewer).some(card => {
		const name = get.name(card, actor);
		if (name === "wuzhong" || name === "tao" && actor.isDamaged()) return actor.canUse(card, actor);
		if (get.type(card) === "equip") return !actor.getEquip(get.subtype(card)) && actor.canEquip(card);
		return get.tag(card, "damage") && game.hasPlayer(target => target !== actor &&
			get.attitude(viewer, target) < 0 && actor.canUse(card, target));
	}));
}

// 盛宴先由刘表分配摸牌与回复，再按座次展示。只估计自己的压顶牌与公开手牌。
export function banquetScore(p, first, hand, view = createDecisionContext(p, get, game.players)) {
	const targets = [first];
	lib.card.lianjunshengyan.changeTarget(p, targets);
	targets.remove(p);
	targets.sortBySeat(p);
	const heal = Math.min(p.getDamagedHp(), targets.length);
	const draw = targets.length - heal;
	let score = 2 * heal + draw - hand.length;
	for (const [i, x] of targets.entries()) {
		const dealt = hand[draw + i];
		// 展示检查实体杀，转化技能不能触发伤害。
		const chance = dealt === "sha" ? 1 : response(p, x, "sha", { extraDraw: Number(!dealt) })?.pHeld ?? 0;
		score -= dealt === "tao" ? 2 : 1;
		// 全部展示也使后续队友获得原先未知的手牌信息，只计原有暗牌。
		if (get.damageEffect(x, p, p) > 0) score += 2 * chance + 0.15 * Math.min(2, view.unknownHandCount(x.playerid));
	}
	return score;
}

export function banquet(p) {
	const view = createDecisionContext(p, get, game.players);
	const hand = view.ownHand().map(card => card.name);
	if (hand.includes("tao") || (p.hp <= 2 && hand.includes("shan") && !p.isDamaged())) return 0;
	const card = { name: "lianjunshengyan", isCard: true };
	return Number(game.hasPlayer(x => p.canUse(card, x) && banquetScore(p, x, hand, view) > 0));
}

export function challenge(p, x) {
	const risk = response(p, x, "sha")?.pLegal ?? 1;
	if (risk === 1) return -5;
	if (!x.countDiscardableCards(p, "he")) return -2;
	return risk > 0 ? -1 : 3;
}

export function extraSha(p, user, x) {
	// chooseTarget is performed by the attacker, even when another player owns
	// the skill. Their hand parity is public; the view belongs to the chooser.
	const view = createDecisionContext(user, get, game.players);
	const even = view.handCount(p.playerid) % 2 === 0;
	if (friend(view, x.playerid)) return even && friend(view, p.playerid) ? 1 : -1;
	if (!enemy(view, x.playerid) || (p !== user && even)) return -1;
	return get.guozhanAttackScore(user, x, sha);
}

export function convertHand(t, p) {
	const view = createDecisionContext(p, get, game.players);
	if (p.hp <= 2 && (rescue(view) || view.ownCount("shan"))) return false;
	return p.hasCard(c => get.value(c, p) < 6, "h");
}

export function extraTrick(p, x, card) {
	const view = createDecisionContext(p, get, game.players);
	if (card.name === "wuzhong") return friend(view, x.playerid) && !x.hasSkillTag("nogain") ? 3 : -1;
	if (get.is.damageCard(card) && !enemy(view, x.playerid)) return -1;
	if (enemy(view, x.playerid) && view.handCount(x.playerid) && (view.hp(p.playerid) <= 1 || view.handCount(x.playerid) === 1)) return -1;
	return get.effect(x, card, p, p);
}

export function refuseTrick(p, x, card) {
	if (card.name === "wuzhong" || get.effect(x, card, p, x) >= 0) return false;
	const view = createDecisionContext(x, get, game.players);
	const cost = x.getCards("h").reduce((sum, c) => sum + Math.max(0.5, get.value(c, x) / 5), 0);
	const saved = get.is.damageCard(card) ? (x.hp === 1 ? 8 : 2) : 1;
	return saved + (enemy(view, p.playerid) ? 2 : -2) > cost;
}

export function executeOrder(p, x, j, card) {
	if (p === x) {
		const view = createDecisionContext(p, get, game.players);
		if (j.junling === "junling1") return j.targets.some(t => enemy(view, t.playerid));
		if (j.junling === "junling2") return true;
		if (j.junling === "junling3") return false;
		if (j.junling === "junling5") return p.isTurnedOver();
		if (j.junling === "junling6") return p.countCards("h") <= 1 && p.countCards("e") <= 1;
		return !rescue(view);
	}
	if (j.junling === "junling3" && x.hp <= 1) return false;
	return get.effect(p, card, x, x) + get.junlingEffect(p, j.junling, x, j.targets, x) > 0;
}

export function rush(p, x, draw) {
	const view = createDecisionContext(p, get, game.players);
	if (!enemy(view, x.playerid) || blocked(x) || get.effect(x, sha, p, p) <= 0) return -1;
	const risk = response(p, x, "shan")?.pLegal ?? 1;
	if (p.hp === 1 && !rescue(view) && risk > 0) return -1;
	return draw + (risk ? 0 : 2);
}

export function collect(p, n) {
	const view = createDecisionContext(p, get, game.players);
	const card = { name: "wuzhong", isCard: true };
	return game.countPlayer(x => friend(view, x.playerid) && !x.hasSkillTag("nogain") && lib.filter.targetEnabled2(card, p, x)) > n + ui.selected.buttons.length ? 1 : -1;
}

// 黩武结算期间进入濒死后存活，会使诸葛恪失去体力。
export function duwuRisk(p, x) {
	const view = createDecisionContext(p, get, game.players);
	return p.hp === 1 && !rescue(view) && x.hp === 1 &&
		((visibleSkill(p, x, "gz_niepan") && !x.storage.gz_niepan && !x.awakenedSkills.includes("gz_niepan")) || visibleSkill(p, x, "gz_buqu") ||
			response(p, x, "tao", { dying: x })?.pLegal === 1);
}
