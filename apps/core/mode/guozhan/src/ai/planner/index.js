import { game, get, lib, ui, _status } from "noname";
import { responseView } from "../knowledge/index.js";
import { publicRevival } from "../../skill/character/shiRescue.js";
import { groupPlan, noMaterial } from "./group.js";
import { deadline, DEFAULT_MS, LEGACY_MS, plan } from "./search.js";

const choices = new WeakMap();
const supported = new Set(["sha", "guohe", "jiu", "tiesuo", "lebu"]);
const conversions = new Set(["gz_wusheng", "gz_longdan_sha"]);
const probability = estimate => estimate.pPlay ?? 0.5;
const unused = { pPlay: 0, expected: 0, evidence: { substitute: 0 } };
const remaining = estimate => Math.max(estimate.evidence.substitute, Math.min(1, Math.max(0, estimate.expected - 1)));

// One visible snapshot for the entire ranking pass. Never retain live players
// in search nodes, nor run engine callbacks from a hypothetical position.
function decide(event, cards, budget) {
	const actor = event.player;
	const seats = game.players.slice();
	const timeout = deadline(budget);
	const fail = fallback => ({ fallback, nodes: 0 });
	const hand = actor.getCards("h");
	const area = cards.filter(c => ["nanman","wanjian","lulitongxin"].includes(c?.name) &&
		hand.includes(c) && get.name(c,actor) === c.name);
	const expanded = get.guozhanStrategyEnabled?.(actor, "AI-18B") !== false;
	const group = area.length && expanded ? groupPlan(actor, area, seats, timeout, publicRevival) : null;
	if (group?.fallback) return group;
	const search = (view, actions) => {
		if (!get.guozhanRecordPlan) return plan(view, actions, budget);
		const begin = performance.now();
		const result = plan(view, actions, budget);
		result.searchMs = performance.now() - begin;
		return result;
	};
	const line = tactical(actor, seats, cards, hand, search, timeout, fail, expanded);
	if (!group) return line;
	if (!line) return group;
	if (line.fallback && line.fallback !== "timeout" && line.fallback !== "node-limit") return group;
	// Each score replaces only its own card family. A retained area card
	// must not bypass the separate safety check for a linked attack.
	return { ...line, group };
}

function tactical(actor, seats, cards, hand, search, timeout, fail, expanded) {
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
	// When the only removable card amplifies the only available attack,
	// postpone removal for this pass. Reconsider it after the fire hit.
	// Keep linked damage and conflicting targets in the full search.
	if (expanded && burst && attacks.length === 1 && attacks[0].card.nature === "fire" &&
		tricks.length === 1 && tricks[0].kind === "guohe" && actor.getCardUsable("sha") > 0) {
		const trick = tricks[0], fire = attacks[0].card;
		const legal = seats.filter(t => t !== actor && t.countCards("hej") && actor.canUse(trick.card, t));
		const t = legal[0];
		if (legal.length === 1 && !t.isUnseen() && !get.guozhanLikelyAlly(actor, t) &&
			!t.isLinked() && t.countCards("hej") === 1 && t.getEquip("tengjia") &&
			!t.hasSkillTag("unequip2") && !t.hasSkillTag("nofire") && actor.canUse(fire, t) &&
			!actor.hasSkillTag("unequip", false, { name: "sha", card: fire, target: t })) {
			return { first: { kind: "stop" }, eligible: new Set([trick.item]), reason: "fire-bonus", nodes: 1 };
		}
	}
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
	let view;
	const responses = () => view ??= responseView(actor);
	let counter = 0, again = 0;
	const rows = [];
	for (const t of seats) {
		if (timeout()) return fail("timeout");
		const ally = get.guozhanLikelyAlly(actor, t);
		const enemy = !ally && get.guozhanPublicGroup(actor, t) !== "unknown" && get.attitude(actor, t) < 0;
		const dodge = burst && (!enemy || !attacks.length || expanded && noMaterial(actor, t, "shan"))
			? unused : responses().estimate(t, "shan");
		const bare = dodge !== unused && t.getEquip("bagua") ? responses().estimate(t, "shan", { ignoreArmor: true }) : dodge;
		if (enemy && tricks.length && (!burst || t.countCards("hes"))) {
			const wx = responses().estimate(t, "wuxie");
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
		const saviors = [];
		if (enemy && t.hp <= 3) {
			for (const other of seats) {
				if (other === actor || burst && !other.countCards("hes") || (other !== t && get.guozhanPublicGroup(actor, other) !== get.guozhanPublicGroup(actor, t))) continue;
				const chance = probability(responses().estimate(other, "tao", { dying: t }));
				if (expanded && chance > 0) saviors.push([seats.indexOf(other),chance]);
				rescue += (1 - rescue) * chance;
			}
		}
		rows.push({
			hp: t.hp + (t.hujia || 0), max: t.maxHp + (t.hujia || 0), linked: t.isLinked(), hand: t.countCards("h"),
			armor: armor && !t.hasSkillTag("unequip2") ? armor.name : null,
			weight: enemy ? 1.5 + focus.goal.hostility / 6 : ally ? -2.5 : -0.5,
			preserve: !!focus?.goal.preserve, counter: focus?.action.fatalCounter ? 5 : focus?.action.counter || 0,
			ally, rescue, saviors, dodge: probability(dodge), bare: probability(bare), again: remaining(dodge), againBare: remaining(bare),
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
	const result = search({ rows, range, quota, burst,
		order: expanded ? seats.slice().sortBySeat(actor).map(t => seats.indexOf(t)) : undefined,
		wine: actor.storage.jiu || 0, counter, again }, actions);
	if (result.fallback) return result;
	const first = result.first;
	return { ...result, item: cards[first.index], eligible: new Set(actions.map(a => cards[a.index])),
		targets: first.targets?.map(i => seats[i]) };
}

// These exclusions are complete before priority comparisons start. They
// never promote a card, force a target, or survive a new candidate array.
function veto(line, card) {
	return line.reason === "hold" || line.reason === "fire-bonus" || line.reason === "lion-heal" ||
		line.reason === "save-wine" && card.name === "jiu";
}

function rank(pass, result, original, expired) {
	const { group } = result;
	if (group) result.area = { order: group.order, lines: group.lines, reason: group.reason };
	const orders = new Map();
	for (const line of group ? [result, group] : [result]) {
		let top = -Infinity;
		for (const c of line.eligible) {
			if (expired()) return "timeout";
			const value = veto(line, c) ? 0 : original(c);
			orders.set(c, value);
			top = Math.max(top, value);
		}
		if (expired()) return "timeout";
		if (!Number.isFinite(top) || (line.item && !(orders.get(line.item) > 0))) {
			if (line === result) return "priority";
			continue;
		}
		if (line === result) pass.top = top;
		else pass.area = { result: line, top, orders };
	}
	Object.assign(pass, { result, orders });
	return result.fallback;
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
		const ms = get.guozhanPlannerBudgetMs === LEGACY_MS ? LEGACY_MS : DEFAULT_MS;
		const now = () => performance.now();
		const budget = { start, now, ms };
		try {
			const result = decide(event, cards, budget);
			const rankedAt = get.guozhanRecordPlan && performance.now();
			if (result && !result.fallback) result.fallback = rank(pass, result, original, deadline(budget));
			if (result?.fallback === "timeout" || result?.fallback === "node-limit") {
				pass.interrupted = true;
				for (const line of [result, result.group]) {
					for (const c of line?.eligible ?? []) {
						if (veto(line, c)) (pass.blocked ??= new Set()).add(c);
					}
				}
			}
			if (result && get.guozhanRecordPlan) {
				const { item, targets, eligible, group, ...summary } = result;
				summary.budgetMs = ms;
				summary.rankMs = performance.now() - rankedAt;
				get.guozhanRecordPlan(event.player, summary, performance.now() - start);
			}
		} catch (error) {
			get.guozhanRecordPlan?.(event.player, { fallback: "error", error: String(error) }, performance.now() - start);
		}
	}
	if (pass?.blocked?.has(item)) return 0;
	if (pass?.orders && pass.area?.result.eligible.has(item)) pass = pass.area;
	if (!pass?.result?.eligible.has(item)) {
		// The fallback order must still respect a visible lethal ally
		// veto. This check needs neither search nor response estimates.
		if (item?.name === "nanman" || item?.name === "wanjian") {
			try {
				const p = event.player;
				if (get.guozhanStrategyEnabled?.(p, "AI-18B") !== false && get.name(item,p) === item.name &&
					game.players.some(t => t !== p && t.hp === 1 &&
					!t.hujia && !t.isUnseen() && t.isFriendOf(p) && !t.countCards("hes") &&
					p.canUse(item,t))) return 0;
			} catch (error) {
				get.guozhanRecordPlan?.(event.player,{ fallback: "error", error: String(error) },0);
			}
		}
		return original(item);
	}
	const order = pass.orders.get(item);
	if (!pass.result.item) return Math.min(0, order);
	if (item === pass.result.item) return pass.top;
	return order === pass.top ? order - 0.01 : order;
}

export function plannedTarget(event, target, score) {
	const pass = choices.get(event);
	// An interrupted projection has no reliable target ranking. Keep the
	// original score for unlinked alternatives and veto visible ally spread.
	const card = ui.selected.cards[0];
	if (pass?.interrupted && !event.skill && card?.name === "sha" && target.isLinked() &&
		get.guozhanStrategyEnabled?.(event.player, "AI-18B") !== false &&
		["fire", "thunder"].includes(get.nature(card, event.player)) &&
		game.players.some(p => p !== event.player && p !== target && p.isLinked() &&
			!p.isUnseen() && p.isFriendOf(event.player))) return Math.min(0, score);
	const choice = pass?.orders && pass.area && pass.area.result.item === ui.selected.cards[0] ? pass.area?.result : pass?.result;
	if (!choice?.targets || (event.skill || ui.selected.cards[0]) !== choice.item) return score;
	if (choice.targets.some(t => !t.isIn())) return score;
	if (choice.first.kind === "tiesuo" || choice.first.kind === "lulitongxin") return choice.targets.includes(target) ? 1 : 0;
	return score > 0 && choice.targets.includes(target) ? score + 100 : score;
}
