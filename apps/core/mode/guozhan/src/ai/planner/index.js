import { game, get, lib, ui, _status } from "noname";
import { responseView } from "../knowledge/index.js";
import { publicRevival } from "../../skill/character/shiRescue.js";
import { plan } from "./search.js";

const choices = new WeakMap();
const supported = new Set(["sha", "guohe", "jiu", "tiesuo", "lebu"]);
const conversions = new Set(["gz_wusheng", "gz_longdan_sha"]);
const probability = estimate => estimate.pPlay ?? 0.5;
const unused = { pPlay: 0, expected: 0, evidence: { substitute: 0 } };
const remaining = estimate => Math.max(estimate.evidence.substitute, Math.min(1, Math.max(0, estimate.expected - 1)));

// One visible snapshot for the entire ranking pass. Never retain live players
// in search nodes, nor run engine callbacks from a hypothetical position.
function decide(event, cards, start) {
	const actor = event.player;
	const seats = game.players.slice();
	const timeout = () => performance.now() - start >= 20;
	const fail = fallback => ({ fallback, nodes: 0 });
	const hand = actor.getCards("h");
	const plays = [];
	for (const item of cards) {
		if (conversions.has(item)) {
			const skill = lib.skill[item];
			// Material selection stays with #228 and Longdan. Only project a
			// unique, positive hand material; never assume a hidden reveal.
			if (!actor.hasSkill(item)) continue;
			if (actor.isUnseen(2)) {
				const slot = get.guozhanView(actor, actor).findIndex(s => s?.active.includes(item.split("_sha")[0]));
				if (slot < 0 || actor.isUnseen(slot) && get.guozhanReveal(actor, [-1, slot],
					{ skill: item, benefit: 1, random: () => 0 }).slot !== slot) continue;
			}
			const options = actor.getCards(skill.position).filter(c => item === "gz_wusheng" ?
				skill.filterCard(c, actor) : get.name(c, actor) === "shan");
			if (options.length !== 1 || !hand.includes(options[0]) || skill.check(options[0]) <= 0) continue;
			const card = get.autoViewAs(skill.viewAs, options);
			plays.push({ item, card, material: hand.indexOf(options[0]), kind: "sha" });
		} else if (hand.includes(item)) {
			const kind = get.name(item, actor);
			if (supported.has(kind) && kind === item.name) plays.push({ item, kind, card: item, material: hand.indexOf(item) });
		}
	}
	const burst = get.guozhanStrategyEnabled?.(actor, "AI-18A") !== false;
	const attacks = plays.filter(p => p.kind === "sha");
	const tricks = plays.filter(p => ["tiesuo", "guohe", "lebu"].includes(p.kind));
	// No amplifiable hit and no alternative Guohe target. Exclude only
	// this trick from the pass, including when the last attack is spent.
	if (burst && tricks[0]?.kind === "guohe" && tricks.length === 1 && !actor.storage.jiu &&
		!plays.some(a => a.kind === "jiu") && attacks.every(a => !a.card.nature) && seats.some(t => t.getEquip("baiyin"))) {
		const trick = tricks[0];
		const legal = seats.filter(t => t !== actor && t.countCards("hej") && actor.canUse(trick.card,t));
		if (legal.length && legal.every(t => !t.isUnseen() && !get.guozhanLikelyAlly(actor,t) &&
			t.isDamaged() && t.countCards("hej") === 1 && t.getEquip("baiyin") && !t.hasSkillTag("unequip2"))) {
			return { first: { kind: "stop" }, eligible: new Set([trick.item]), reason: "lion-heal", nodes: 1 };
		}
	}
	if (!attacks.length && tricks.length < 2) return null;
	if (plays.length < 2 && !attacks.some(p => conversions.has(p.item) ||
		p.card.nature && seats.some(t => t.isLinked()))) return null;
	// Forced additional payments, suit streaks and skill-specific order
	// overrides have a richer state than the two-step model.
	if (["gz_bc_xuelu", "gz_bc_zhuliu", "gz_han_cuipo", "gz_han_botong"].some(s => actor.hasSkill(s))) return fail("skill-order");
	// Prefer a clean one-hit opportunity. Unresolved skills still preclude certainty.
	if (burst && plays.length === 2 && attacks.length === 1 && !attacks[0].card.nature && plays.some(a => a.kind === "jiu")) {
		const { item, card } = attacks[0];
		const victims = seats.filter(t => t !== actor && t.hp === 1 && !t.hujia && !t.isUnseen() &&
			!get.guozhanLikelyAlly(actor,t) && actor.canUse(card,t));
		if (victims.length === 1) {
			const hit = get.guozhanFocus(actor,victims[0],{ card });
			if (hit && !hit.action.defense && !hit.action.fatalCounter && !victims[0].countCards("hs") && hit.score > 0 && !hit.goal.preserve && hit.action.stance !== "protect") {
				return { first: { kind: "sha" }, item, eligible: new Set(plays.map(a => a.item)),
					targets: victims, nodes: 1, reason: "save-wine" };
			}
		}
	}
	const view = responseView(actor);
	let counter = 0, again = 0;
	const rows = [];
	for (const t of seats) {
		if (timeout()) return fail("timeout");
		const ally = get.guozhanLikelyAlly(actor, t);
		const enemy = !ally && get.guozhanPublicGroup(actor, t) !== "unknown" && get.attitude(actor, t) < 0;
		const dodge = burst && (!enemy || !attacks.length) ? unused : view.estimate(t, "shan");
		const bare = dodge !== unused && t.getEquip("bagua") ? view.estimate(t, "shan", { ignoreArmor: true }) : dodge;
		if (enemy && tricks.length && (!burst || t.countCards("hes"))) {
			const wx = view.estimate(t, "wuxie");
			again = Math.max(again, remaining(wx), counter * probability(wx));
			counter = 1 - (1 - counter) * (1 - probability(wx));
		}
		const focus = enemy ? get.guozhanFocus(actor, t, { card: { name: "sha" } }) : null;
		if (enemy && !focus) return fail("strategy");
		const armor = t.getEquip(2);
		// A public death replacement can keep the target in play and change
		// max HP, cards or retaliation. A two-step lethal branch cannot model it.
		const revival = enemy && publicRevival(actor, t);
		if (revival && attacks.length && t.hp <= 3 + (actor.storage.jiu || 0)) return fail("revival");
		let rescue = revival ? 1 : 0;
		if (enemy && t.hp <= 3) {
			for (const other of seats) {
				if (other === actor || burst && !other.countCards("hes") || (other !== t && get.guozhanPublicGroup(actor, other) !== get.guozhanPublicGroup(actor, t))) continue;
				rescue += (1 - rescue) * probability(view.estimate(other, "tao", { dying: t }));
			}
		}
		rows.push({
			hp: t.hp + (t.hujia || 0), max: t.maxHp + (t.hujia || 0), linked: t.isLinked(), hand: t.countCards("h"),
			armor: armor && !t.hasSkillTag("unequip2") ? armor.name : null,
			weight: enemy ? 1.5 + focus.goal.hostility / 6 : ally ? -2.5 : -0.5,
			preserve: !!focus?.goal.preserve, counter: focus?.action.fatalCounter ? 5 : focus?.action.counter || 0,
			rescue, dodge: probability(dodge), bare: probability(bare), again: remaining(dodge), againBare: remaining(bare),
			certain: !!focus?.certain,
		});
	}
	const actions = [];
	const names = hand.map(c => get.name(c, actor));
	const range = actor.getAttackRange();
	const quota = actor.getCardUsable("sha");
	if (attacks.length && !(quota > 0)) return fail("special-quota");
	for (const { item, card, kind, material } of plays) {
		if (timeout()) return fail("timeout");
		const source = names[material];
		const last = names.indexOf(source) === names.lastIndexOf(source);
		const reserve = last && (source === "shan" || source === "jiu") && actor.hp <= 2;
		const cost = (kind === "jiu" ? 0.65 : 0.45) + (reserve ? actor.hp === 1 ? 5 : 1 : 0);
		const base = { kind, material, cost, index: cards.indexOf(item) };
		if (kind === "jiu") {
			actions.push(base);
			continue;
		}
		const links = [];
		for (const [i, t] of seats.entries()) {
			if (timeout()) return fail("timeout");
			const row = rows[i];
			if (!t.isIn() || (row.weight < 0 && !(kind === "tiesuo" && row.linked)) || !actor.canUse(card, t)) continue;
			const a = { ...base, targets: [i] };
			if (kind === "sha") {
				const nature = get.nature(card, actor);
				if (nature && !["fire", "thunder"].includes(nature)) continue;
				const pierce = actor.hasSkillTag("unequip", false, { name: kind, card, target: t });
				actions.push({ ...a, nature, black: get.color(card, actor) === "black", pierce,
					distance: get.distance(actor, t), rangeOverride: !actor.inRange(t), certain: row.certain && !nature });
			} else if (kind === "tiesuo") {
				if (t.hasSkillTag("noLink") || row.linked === (row.weight > 0)) continue;
				for (const j of links) actions.push({ ...a, targets: [j, i] });
				links.push(i);
				actions.push(a);
			} else if (kind === "guohe") {
				const armor = t.getEquip(2);
				if (row.armor && lib.filter.canBeDiscarded(armor, actor, t)) actions.push({ ...a, armor: true });
				else if (row.hand && !t.countCards("ej")) actions.push(a);
			} else if (kind === "lebu" && !t.hasJudge("lebu")) actions.push(a);
		}
	}
	if (!actions.some(a => a.kind === "sha" || a.kind === "lebu")) return fail("no-target");
	const result = plan({ rows, range, quota, burst,
		wine: actor.storage.jiu || 0, counter, again }, actions, { start });
	if (result.fallback) return result;
	const first = result.first;
	return { ...result, item: cards[first.index], eligible: new Set(actions.map(a => cards[a.index])),
		targets: first.targets?.map(i => seats[i]) };
}

// Basic.chooseCard passes the same candidate array to each score, and no
// array to the final sign check. A retry after exclusion always gets a new
// array. No queue survives a response, a nested prompt or a new event.
export function plannedOrder(item, cards, original) {
	const event = _status.event;
	if (event?.name !== "chooseToUse" || event.type !== "phase" || event.forced || event.skill ||
		event.player !== _status.currentPhase || event.getParent()?.name !== "phaseUse" || get.guozhanPlannerDisabled) return original(item);
	let pass = choices.get(event);
	if (Array.isArray(cards) && pass?.cards !== cards) {
		pass = { cards };
		choices.set(event, pass);
		const start = performance.now();
		try {
			const result = decide(event, cards, start);
			if (result && !result.fallback) {
				const orders = new Map();
				for (const c of result.eligible) {
					if (performance.now() - start >= 20) break;
					orders.set(c, original(c));
				}
				const top = Math.max(...orders.values());
				if (performance.now() - start >= 20) result.fallback = "timeout";
				else if (!Number.isFinite(top) || (result.item && !(orders.get(result.item) > 0))) result.fallback = "priority";
				else Object.assign(pass, { result, orders, top });
			}
			if (result && get.guozhanRecordPlan) {
				const { item, targets, eligible, ...summary } = result;
				get.guozhanRecordPlan(event.player, summary, performance.now() - start);
			}
		} catch (error) {
			get.guozhanRecordPlan?.(event.player, { fallback: "error", error: String(error) }, performance.now() - start);
		}
	}
	if (!pass?.orders?.has(item)) return original(item);
	const order = pass.orders.get(item);
	if (!pass.result.item) return Math.min(0, order);
	if (item === pass.result.item) return pass.top;
	return order === pass.top ? order - 0.01 : order;
}

export function plannedTarget(event, target, score) {
	const choice = choices.get(event)?.result;
	if (!choice?.targets || (event.skill || ui.selected.cards[0]) !== choice.item) return score;
	if (choice.targets.some(t => !t.isIn())) return score;
	if (choice.first.kind === "tiesuo") return choice.targets.includes(target) ? 1 : 0;
	return score > 0 && choice.targets.includes(target) ? score + 100 : score;
}
