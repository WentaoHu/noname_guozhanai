// Shared predicates consume a decision view plus value inputs, never Player/Card.
export const friend = (view, id) => view.friend(id);
export const enemy = (view, id) => !friend(view, id) &&
	(view.duel || view.publicGroup(id) !== "unknown") && view.attitude(id) < 0;
export const rescue = view => view.ownHand().some(card => ["tao", "jiu"].includes(card.name));
export const knownCards = (view, id) => view.knownHand(id);
export const unknownCards = (view, id) => view.unknownHandCount(id);

// The packs deliberately differ in peach policy and handling of a dodge
// outside the hand. Keep these parameters explicit; never confuse a policy
// preference with a card's legality.
export function keepBasic(view, name, {
	peach = true, wine = false, atMostOneDodge = false,
} = {}) {
	if (name === "tao") return peach;
	if (view.hp(view.observerId) > 2) return false;
	if (name === "jiu") return wine;
	if (name !== "shan") return false;
	const count = view.ownCount("shan");
	return atMostOneDodge ? count <= 1 : count === 1;
}
