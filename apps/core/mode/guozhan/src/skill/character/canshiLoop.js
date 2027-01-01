import { game, _status } from "noname";

// One short record per skill owner. A round trip is two actual transfers,
// and four consecutive alternating transfers are needed before changing a choice.
const transfers = new WeakMap();
const sameCards = (a, b) => a.length === b.length && a.every(card => b.includes(card));

function repeats(previous, actor, target, cards) {
	if (!previous || previous.actor !== target || previous.target !== actor || !sameCards(previous.cards, cards)) return false;
	if (game.roundNumber > previous.round + 1) return false;

	// Only inspect new events. Ignore deck reordering such as 观星 and the
	// transfer and re-equipping of the two already public physical cards.
	const history = _status.globalHistory;
	for (let i = previous.phase; i < history.length; i++) {
		const events = history[i].everything;
		const start = i === previous.phase ? previous.cursor : 0;
		for (let j = start; j < events.length; j++) {
			const event = events[j];
			if (event.name === "changeHp" || event.name === "die") return false;
			if (["gain", "lose", "useCard"].includes(event.name) &&
				event.cards?.some(card => !cards.includes(card))) return false;
			if (event.name === "useCard" &&
				(event.cards?.length !== 1 || event.card?.name !== event.cards[0].name)) return false;
		}
	}
	return true;
}

export function canshiLoop(owner, actor, target) {
	// Match the two-player, empty-hand position where those two equipments
	// are the entire offer. In richer positions normal valuation still applies.
	const cards = target.getGainableCards(actor, "e");
	if (game.players.length !== 2 || actor.countCards("hej") || target.countCards("hj") ||
		cards.length !== 2 || target.countCards("e") !== 2) return null;
	const previous = transfers.get(owner);
	const streak = repeats(previous, actor, target, cards) ? previous.streak : 0;
	return {
		// Take the cursor before resolving this replacement so any side effects
		// of removing the equipment count as progress.
		actor, target, cards, streak, round: game.roundNumber,
		phase: _status.globalHistory.length - 1,
		cursor: game.getGlobalHistory("everything").length,
	};
}

export function recordCanshiTransfer(owner, attempt, gained) {
	if (attempt && gained && sameCards(attempt.cards, gained)) {
		transfers.set(owner, { ...attempt, streak: Math.min(4, attempt.streak + 1) });
	} else transfers.delete(owner);
}
