import { get } from "noname";
import { attitudeOf, hasActionWindow, ownOverflow } from "./queries.js";

export const supportEnabled = player => get.guozhanStrategyEnabled?.(player, "AI-SUPPORT") !== false;

// Need applies to recovery too. Only card delivery is sensitive to nogain,
// a skipped play phase or the giver's own discard pressure.
export function aidNeed(player, target) {
	if (player !== target && attitudeOf(player, target) <= 0) return 0;
	const danger = target.hp <= 1 ? 5 : target.hp === 2 ? 2 : 0;
	return 1 + danger + Math.max(0, 3 - target.countCards("h"));
}

export function cardSupport(player, target, amount, need = aidNeed(player, target)) {
	if (!need || !(amount > 0) || target.hasSkillTag("nogain")) return 0;
	const self = target === player;
	const overflow = self ? ownOverflow(player, amount) : 0;
	// A healthy delayed recipient can still use cards for responses.
	// Keep emergency defense at full value even when the seat is face down.
	const timely = self || target.hp <= 2 || hasActionWindow(target);
	const value = need * amount * (timely ? 1 : 0.5) / (1 + 0.25 * overflow);
	get.guozhanRecordSupport?.(player, target, { need, amount, timely, overflow, value });
	return value;
}
