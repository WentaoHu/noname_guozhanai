import { get } from "noname";
import { createDecisionContext } from "./context.js";
import { friend, knownCards } from "./tactical.js";

// These one-target queries never use the table size to infer hostility.
// For enemy() always construct the full view with game.players.
export function viewFor(observer, target = observer) {
	return createDecisionContext(observer, get, [target]);
}

export function isAlly(observer, target) {
	return !!target && friend(viewFor(observer, target), target.playerid);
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
