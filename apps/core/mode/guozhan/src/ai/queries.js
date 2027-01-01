import { game, get, lib, _status } from "noname";
import { createDecisionContext } from "./context.js";
import { enemy, friend, knownCards } from "./tactical.js";

// These one-target queries never use the table size to infer hostility.
// For enemy() always construct the full view with game.players.
export function viewFor(observer, target = observer) {
	return createDecisionContext(observer, get, [target]);
}

export function isAlly(observer, target) {
	return !!target && friend(viewFor(observer, target), target.playerid);
}

// A slightly negative unknown attitude is not an enemy classification.
export function isEnemy(observer, target) {
	if (!observer || !target || observer === target || !game.players.includes(target)) return false;
	return enemy(createDecisionContext(observer, get, game.players), target.playerid);
}

export function attitudeOf(observer, target) {
	// Some engine callbacks run before a seat is assigned or without a source.
	if (observer?.playerid == null || target?.playerid == null) return get.attitude(observer, target);
	return viewFor(observer, target).attitude(target.playerid);
}

export function knownHandOf(observer, target) {
	return knownCards(viewFor(observer, target), target.playerid);
}

export function ownCount(player, name) {
	return viewFor(player).ownCount(name);
}

// Public timing only. A plausible next play phase is not proof of a
// particular legal play. Consumers still check range, cost and targets.
export function hasActionWindow(target) {
	return !target.isTurnedOver() && !target.skipList?.includes("phaseUse") && !target.hasJudge("lebu");
}

// Owner-only: needsToDiscard checks individual hand cards for exemptions.
export function ownOverflow(player, incoming = 0) {
	if (player.skipList?.includes("phaseDiscard")) return 0;
	return Math.max(0, player.needsToDiscard(Math.ceil(incoming), undefined, true));
}

export function savablePeach(player, target, card) {
	return get.name(card, player) === "tao" && lib.filter.cardSavable(card, player, target);
}

// Distinct callers estimate different outcomes. Only the seat order and
// inclusion of the current helper are common to both rescue windows.
export function rescueOrder(target, source, helper) {
	const seats = game.filterPlayer().sortBySeat(_status.currentPhase || source || target);
	if (!helper) return seats;
	const start = seats.indexOf(helper);
	return start < 0 ? [] : seats.slice(start);
}
