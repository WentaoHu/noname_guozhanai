import { game, get, lib, ui } from "noname";

const sha = { name: "sha", isCard: true };
const friend = (p, x) => p === x || p.isFriendOf(x);
const enemy = (p, x) => !friend(p, x) && get.attitude(p, x) < 0;
const rescue = p => p.hasCard(c => ["tao", "jiu"].includes(get.name(c, p)), "h");
export const blocked = x => x.getEquip("tengjia") && !x.hasSkillTag("unequip2");

export function bloodOrder(p, card) {
	if (card?.name !== "guohe" || p.countCards("he") !== 2 || !p.countCards("h", "sha")) return;
	if (game.hasPlayer(x => enemy(p, x) && !x.countCards("h") && x.countCards("e") && !blocked(x) &&
		p.canUse(sha, x) && get.effect(x, sha, p, p) > 0)) return 1;
}

export function bloodCost(p, c) {
	const name = get.name(c, p);
	const keep = name === "tao" || (p.hp <= 2 && (name === "jiu" || (name === "shan" && p.countCards("h", "shan") === 1)));
	const replace = get.type(c) === "basic" && get.color(c, p) === "red";
	return 6 - get.value(c, p) + (keep ? -8 : replace ? 4 : 0);
}

export function protect(t, p) {
	const x = t.target, user = t.player;
	if (!friend(p, x) || get.effect(x, t.card, user, p) >= 0) return false;
	if (enemy(p, user) && get.effect(user, sha, p, p) > 0 &&
		p.hasCard(c => get.name(c, p) === "sha" && p.canUse(c, user), "hs")) return true;
	return p.hp > 1 && x !== p && x.hp === 1;
}

export function convert(p, name) {
	if (p.hp <= 1 && (!rescue(p) || p.countCards("he") < 2)) return -1;
	return p.getUseValue({ name, isCard: true });
}

// 盛宴先由刘表分配摸牌与回复，再按座次展示。只估计自己的压顶牌与公开手牌。
export function banquetScore(p, first, hand) {
	const targets = [first];
	lib.card.lianjunshengyan.changeTarget(p, targets);
	targets.remove(p);
	targets.sortBySeat(p);
	const heal = Math.min(p.getDamagedHp(), targets.length);
	const draw = targets.length - heal;
	let score = 2 * heal + draw - hand.length;
	for (const [i, x] of targets.entries()) {
		const known = x.getKnownCards(p);
		const dealt = hand[draw + i];
		const certain = dealt === "sha" || known.some(c => get.name(c, x) === "sha");
		const unknown = x.countCards("h") - known.length + Number(!dealt);
		// 每张未知牌按约三分之一机会提供杀估算。
		const chance = certain ? 1 : 1 - Math.pow(2 / 3, unknown);
		score -= dealt === "tao" ? 2 : 1;
		if (get.damageEffect(x, p, p) > 0) score += 2 * chance;
	}
	return score;
}

export function banquet(p) {
	const hand = p.getCards("h").map(c => get.name(c, p));
	if (hand.includes("tao") || (p.hp <= 2 && hand.includes("shan") && !p.isDamaged())) return 0;
	const card = { name: "lianjunshengyan", isCard: true };
	return Number(game.hasPlayer(x => p.canUse(card, x) && banquetScore(p, x, hand) > 0));
}

export function challenge(p, x) {
	if (x.getKnownCards(p).some(c => get.name(c, x) === "sha")) return -5;
	if (!x.countDiscardableCards(p, "he")) return -2;
	return x.countCards("h") ? -1 : 3;
}

export function extraSha(p, user, x) {
	const even = p.countCards("h") % 2 === 0;
	if (friend(user, x)) return even && friend(user, p) ? 1 : -1;
	if (!enemy(user, x) || (p !== user && even)) return -1;
	return get.effect(x, sha, user, user);
}

export function convertHand(t, p) {
	if (p.hp <= 2 && (rescue(p) || p.countCards("h", "shan"))) return false;
	return p.hasCard(c => get.value(c, p) < 6, "h");
}

export function extraTrick(p, x, card) {
	if (card.name === "wuzhong") return friend(p, x) && !x.hasSkillTag("nogain") ? 3 : -1;
	if (get.is.damageCard(card) && !enemy(p, x)) return -1;
	if (enemy(p, x) && x.countCards("h") && (p.hp <= 1 || x.countCards("h") === 1)) return -1;
	return get.effect(x, card, p, p);
}

export function refuseTrick(p, x, card) {
	if (card.name === "wuzhong" || get.effect(x, card, p, x) >= 0) return false;
	const cost = x.getCards("h").reduce((sum, c) => sum + Math.max(0.5, get.value(c, x) / 5), 0);
	const saved = get.is.damageCard(card) ? (x.hp === 1 ? 8 : 2) : 1;
	return saved + (enemy(x, p) ? 2 : -2) > cost;
}

export function executeOrder(p, x, j, card) {
	if (p === x) {
		if (j.junling === "junling1") return j.targets.some(t => enemy(p, t));
		if (j.junling === "junling2") return true;
		if (j.junling === "junling3") return false;
		if (j.junling === "junling5") return p.isTurnedOver();
		if (j.junling === "junling6") return p.countCards("h") <= 1 && p.countCards("e") <= 1;
		return !rescue(p);
	}
	if (j.junling === "junling3" && x.hp <= 1) return false;
	return get.effect(p, card, x, x) + get.junlingEffect(p, j.junling, x, j.targets, x) > 0;
}

export function rush(p, x, draw) {
	if (!enemy(p, x) || blocked(x) || get.effect(x, sha, p, p) <= 0) return -1;
	if (p.hp === 1 && !rescue(p) && (x.countCards("h") || x.hasSkillTag("respondShan") || x.getEquip("bagua"))) return -1;
	return draw + (x.countCards("h") ? 0 : 2);
}

export function collect(p, n) {
	const card = { name: "wuzhong", isCard: true };
	return game.countPlayer(x => friend(p, x) && !x.hasSkillTag("nogain") && lib.filter.targetEnabled2(card, p, x)) > n + ui.selected.buttons.length ? 1 : -1;
}

// 黩武结算期间进入濒死后存活，会使诸葛恪失去体力。
export function duwuRisk(p, x) {
	return p.hp === 1 && !rescue(p) && x.hp === 1 &&
		((x.hasSkill("gz_niepan") && !x.storage.gz_niepan && !x.awakenedSkills.includes("gz_niepan")) || x.hasSkill("gz_buqu") ||
			x.getKnownCards(p).some(c => ["tao", "jiu"].includes(get.name(c, x))));
}
