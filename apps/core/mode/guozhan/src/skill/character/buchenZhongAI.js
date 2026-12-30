import { keepBasic, knownCards } from "../../ai/tactical.js";
import { attitudeOf, isAlly, viewFor } from "../../ai/queries.js";
import { game, get, lib } from "noname";
import { protectsLife } from "./bianAI.js";
import { publicRevival } from "./shiRescue.js";
import { canSwap, generalSlots } from "../../generalSwap.js";

const enemy = (p, x) => !isAlly(p, x) && attitudeOf(p, x) < 0;
const rescueName = (hp, name) => name === "tao" || (hp <= 1 && name === "jiu");
const rescue = (p, c) => rescueName(p.hp, get.name(c, p));

export function cancelAlliance(t, p) {
	const user = t.player;
	if (!enemy(p, user) || user.hasSkillTag("nogain")) return false;
	// 取消会退杀。让一血空手友军先拿到远交的牌，避免直接退杀造成击杀。
	return !t.targets.some(x => isAlly(p, x) && x.hp <= 1 && !x.countCards("h") &&
		!publicRevival(p, x) && user.canUse({ name: "sha", isCard: true }, x));
}

export function intercept(t, p) {
	if (!isAlly(p, t.target)) return false;
	return t.target.hp <= 1 || get.effect(t.target, t.card, t.player, p) < 0;
}

export function cover(p, t) {
	const target = t.player;
	if (!isAlly(p, target)) return false;
	const fatal = target.hp + (target.hujia || 0) <= t.num && !publicRevival(p, target);
	if (p.hp + (p.hujia || 0) <= t.num) return fatal && publicRevival(p, p);
	if (fatal) return true;
	return p.hp > target.hp + 1 || (p.hp >= target.hp && p.hasSkillTag("maixie"));
}

export function attack(p, x) {
	if (!enemy(p, x)) return -1;
	return get.effect(x, { name: "sha", isCard: true }, p, p);
}

export function allowRaid(p, victim, list, canGain) {
	if (!enemy(p, victim)) return false;
	// 受伤者能指定出杀分支，不能假定对方会交牌。
	return list.length ? list.some(x => attack(p, x) > 0) : canGain;
}

export function raidAnswer(p, victim, list) {
	const best = list.slice().sort((a, b) => attack(p, b) - attack(p, a))[0];
	if (!best || isAlly(victim, best)) return 0;
	if (enemy(victim, best)) return 1;
	return victim.getCards("he").every(c => rescue(victim, c)) ? 1 : 0;
}

export function rescueTrick(t, p) {
	if (isAlly(p, t.target)) {
		if (get.is.damageCard(t.card)) return get.damageEffect(t.target, t.player, p, t.card.nature) < 0;
		return get.effect(t.target, t.card, t.player, p) < 0;
	}
	return enemy(p, t.target) && !get.is.damageCard(t.card) && get.effect(t.target, t.card, t.player, p) < 0;
}

export function slotValue(p, slot, viewer) {
	const id = p["name" + (slot + 1)];
	const skills = get.character(id, 3);
	const limited = skills.some(s => lib.skill[s]?.limited && !p.awakenedSkills.includes(s));
	return get.guozhanRemovalCost(p, slot, viewer) + (limited || protectsLife(p, id) ? 8 : 0);
}

export function swapPlan(p, slot, other) {
	const slots = generalSlots(other).filter(i => canSwap(p, slot, other, i));
	const second = slots.sort((a, b) => slotValue(other, a, other) - slotValue(other, b, other) || b - a)[0];
	if (second == null) return null;
	const ready = p.getExpansions("gz_bc_jianshu").length >= other.hp;
	// 交换出去的武将仍归队友。忠勤可立即救命时，优先保留全队的疏。
	const value = get.guozhanReplacementValue(other, second, "gz_xf_huangquan", other) + (ready ? 4 : 1);
	return slotValue(other, second, other) <= value ? { second } : null;
}

export function recommend(p, x, pool) {
	if (!pool.length || (!x.isUnseen(0) && get.is.jun(x.name1))) return enemy(p, x) ? 10 / x.hp : -1;
	if (isAlly(p, x) && !x.isUnseen(0)) {
		const gain = Math.max(...pool.map(id => get.guozhanReplacementValue(x, 0, id, p))) - slotValue(x, 0, p);
		return gain > 0 ? gain : -1;
	}
	return -1;
}

export function material(p, c) {
	if (rescue(p, c) || keepBasic(viewFor(p), get.name(c, p), { peach: false })) return -20;
	return 6 - get.value(c, p);
}

export function recastTarget(p, x) {
	if (x === p) return Math.max(...p.getCards("he").map(c => material(p, c)));
	if (x.hp <= 2 && x.countCards("he") <= 1) return -1;
	const view = viewFor(p, x);
	const known = knownCards(view, x.playerid).concat(view.equipment(x.playerid));
	if (known.length === x.countCards("he") && known.every(c => rescueName(x.hp, c.name))) return -1;
	return Math.min(3, x.countCards("he") - 1);
}

export function safeDiscard(p, t, c) {
	const use = t.getParent();
	if (t.target !== p || use.directHit === true || use.directHit?.includes?.(p) || p.hp > (use.baseDamage || 1) || !lib.filter.cardDiscardable(c, p)) return false;
	return !rescue(p, c) && get.value(c, p) < 6 && p.hasCard(x =>
		x !== c && get.name(x, p) === "shan" && get.suit(x, p) !== get.suit(c, p) &&
		!p.getStorage("gz_bc_weigu_ban").includes(get.suit(x, p)), "hs");
}

export function pathValue(p, path) {
	return path.reduce((n, x) => n + (isAlly(p, x) ? 1 : enemy(p, x) ? -1 : 0), 0);
}

const directions = ["getNext", "getPrevious"];
// 按真实收牌者计分。仅使用手牌数、自己手牌和公开状态。
function delivery(p, x, o) {
	if (!x.countCards("h")) return 0;
	if (isAlly(p, o) && !o.hasSkillTag("nogain")) {
		if (enemy(p, x)) return 3;
		if (x === p && p.hasCard(c => o.hasUseTarget(c) && !rescue(p, c), "h")) return 1;
		return o.hp < x.hp && x.countCards("h") > 1 ? 0.5 : 0;
	}
	return isAlly(p, x) ? -5 : 0;
}

export function transport(p, fixed) {
	let best = { score: 0, targets: [], dir: 0 };
	const starts = fixed ? [fixed[0]] : game.filterPlayer();
	const deliveries = new Map();
	const scoreFor = (x, dir) => {
		if (!deliveries.has(x)) deliveries.set(x, directions.map(key => delivery(p, x, x[key]())));
		return deliveries.get(x)[dir];
	};
	for (const start of starts) {
		const targets = [];
		for (let x = start; x && !targets.includes(x); x = x.getNext()) {
			targets.push(x);
			const list = fixed || targets;
			if (list.length >= 2) directions.forEach((_, dir) => {
				const score = list.reduce((n, giver) => n + scoreFor(giver, dir), 0);
				if (score > best.score) best = { score, targets: list.slice(), dir };
			});
			if (fixed) break;
		}
	}
	return best;
}

export function removeTarget(p, x) {
	if (isAlly(p, x) && p.hasCard(c => ["nanman", "wanjian"].includes(get.name(c, p)) && p.canUse(c, x) && get.effect(x, c, p, p) < 0, "h")) return 2;
	if (!enemy(p, x) || ![p.getNext(), p.getPrevious()].includes(x)) return -1;
	const next = x === p.getNext() ? x.getNext() : x.getPrevious();
	if (!enemy(p, next) || next.hp > x.hp || p.inRange(next)) return -1;
	if (get.distance(p, next) > p.getAttackRange() + 1) return -1;
	// 同血量时比较这张杀的实际效果。前座的藤甲能挡普通杀，不能据此假设它能挡属性杀。
	const reaches = p.getCards("h", "sha").some(card => p.canUse(card, next, false)
		&& get.effect(next, card, p, p) > 0 && (next.hp < x.hp || get.effect(x, card, p, p) <= 0));
	return reaches ? 1 : -1;
}

export function buildValue(p, c) {
	const equipped = get.position(c) === "e";
	if (equipped && p.hasSkill("gz_xiaoji")) return 8;
	const onlyArmor = get.subtype(c) === "equip2" && !p.hasCard(x => x !== c && get.subtype(x) === "equip2", "he");
	if (onlyArmor && p.hp <= 2) return -1;
	if (onlyArmor && equipped && !p.hasCard(x => get.nature(x, p) && get.is.damageCard(x), "h")) return -1;
	return 7 - get.value(c, p);
}
