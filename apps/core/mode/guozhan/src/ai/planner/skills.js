import { game, get, lib, ui } from "noname";
import { response } from "../knowledge/index.js";
import { distinctZones } from "../../skill/character/jinArsenalAI.js";
import { keepDefense } from "../../skill/character/hanjinFormationAI.js";

export function pozhuCost(card) {
	const score = keepDefense(card);
	const p = get.owner(card);
	if (score !== 0 || !p || get.name(card, p) !== "sha") return score;
	// A single Sha can be worth exactly five. Preserve the ordinary zero
	// unless an exposed dodge blocks it and a different suit is known.
	return game.hasPlayer(t => t !== p && get.attitude(p, t) < 0 &&
		t.getKnownCards(p).some(c => get.name(c, t) === "shan" && get.suit(c) !== get.suit(card)) &&
		p.canUse(get.autoViewAs({ name: "chuqibuyi" }, [card]), t)) ? 1 : 0;
}

// Do not inspect Du Yu's hand when another player receives the cycle.
export function restoreCycle(actor, chooser) {
	if (actor !== chooser || !actor.hasSkill("gz_hj_pozhu")) return 0;
	const used = actor.getStorage("gz_hj_sanchen_used");
	const cycle = game.hasPlayer(t => !used.includes(t) && get.guozhanLikelyAlly(actor, t));
	const material = actor.getCards("h").filter(c => pozhuCost(c) > 0)
		.sort((a, b) => pozhuCost(b) - pozhuCost(a))[0];
	if (!material) return 0;
	const card = get.autoViewAs({ name: "chuqibuyi" }, [material]);
	const useful = game.hasPlayer(t => t !== actor && get.attitude(actor, t) < 0 && actor.canUse(card, t) &&
		(t.countCards("h") > t.getKnownCards(actor).length || t.getKnownCards(actor).some(c => get.suit(c) !== get.suit(material))) &&
		response(actor, t, "wuxie")?.pLegal !== 1 && (cycle || t.hp === 1 || keepDefense(material) >= 2 ||
			get.name(material, actor) === "sha" && response(actor, t, "shan")?.pLegal === 1));
	return Number(useful);
}

// Once two field counts collide, the whole draw is lost. Recompute with
// targets already selected by the engine, including the original victim.
export function extraAttack(player, trigger, target) {
	const score = get.effect(target, trigger.card, player, player);
	if (!(score > 0)) return score;
	const selected = [...trigger.targets, ...ui.selected.targets];
	if (!distinctZones(selected)) return score;
	const focus = get.guozhanFocus(player, target, { card: trigger.card, engine: score });
	if (focus?.certain) return score + 20;
	if (distinctZones([...selected, target])) return score + 5;
	return (focus?.action.lethal && !focus.action.defense ? score : Math.min(1, score)) - selected.length * 1.2;
}

// Reserve the cheapest reachable distance plus the extra uses we can
// already pay for. No assumption about the next draw. Recheck on phaseUse.
export function allocation(player, points) {
	const attacks = player.getCards("h", "sha").filter(c => lib.filter.cardEnabled(c, player));
	const reach = player.getAttackRange();
	let best = { draw: points, range: 0, score: 0 };
	for (const target of game.players) {
		if (target === player || get.attitude(player, target) >= 0) continue;
		const usable = attacks.filter(c => player.canUse(c, target, false) && get.effect(target, c, player, player) > 0);
		if (!usable.length) continue;
		const distance = usable.some(c => player.canUse(c, target)) ? 0 : Math.max(1, get.distance(player, target) - reach);
		const quota = player.getCardUsable("sha") - points;
		const count = Math.min(usable.length, 2, quota + points - distance);
		if (count < 1 || distance > points) continue;
		const reserve = distance + Math.max(0, count - quota);
		const score = 2 * count - reserve * 0.75;
		if (score > best.score) best = { range: distance, draw: points - reserve, score };
	}
	return best;
}
