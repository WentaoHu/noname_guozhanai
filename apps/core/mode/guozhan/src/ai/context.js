// A decision view contains only scalar values, immutable value records and query
// functions. Player/Card handles live exclusively in this adapter's closure.
// Instantiate per synchronous evaluation (including nested responses); never retain
// the view on a player/event or cross an await.
export function createDecisionContext(observer, get, subjects = []) {
	if (!observer || observer.playerid == null) throw new TypeError("A decision observer with an ID is required");
	const observerId = observer.playerid;
	const byId = new Map([...subjects, observer].map(player => [player.playerid, player]));
	const playerFor = id => {
		const player = byId.get(id);
		if (!player) throw new TypeError("Unknown decision subject: " + id);
		return player;
	};
	const caches = new Map(), counters = new Map(), pending = new Map();
	function read(kind, key, load) {
		if (!caches.has(kind)) {
			caches.set(kind, new Map());
			counters.set(kind, { requests: 0, reads: 0, hits: 0 });
			pending.set(kind, new Set());
		}
		const cache = caches.get(kind), count = counters.get(kind), active = pending.get(kind);
		count.requests++;
		if (cache.has(key)) {
			count.hits++;
			return cache.get(key);
		}
		// No half-populated cache on error, or if an engine query re-enters itself.
		if (active.has(key)) throw Error("Recursive decision query: " + kind);
		active.add(key);
		try {
			const value = load();
			cache.set(key, value);
			count.reads++;
			return value;
		} finally {
			active.delete(key);
		}
	}
	const cards = (items, owner) => Object.freeze(items.map(card => Object.freeze({
		name: get.name(card, owner),
		number: get.number(card, owner),
	})));
	const ownHand = () => read("ownHand", observerId, () => cards(observer.getCards("h"), observer));
	const knownHand = id => id === observerId ? ownHand() : read("knownHand", id, () => {
		const target = playerFor(id);
		return cards(target.getKnownCards(observer), target);
	});
	const handCount = id => read("handCount", id, () => playerFor(id).countCards("h"));
	const publicIdentity = id => read("publicIdentity", id, () => {
		const target = playerFor(id);
		return target.isUnseen() ? "unknown" : target.identity;
	});
	return Object.freeze({
		observerId,
		hp: id => read("hp", id, () => playerFor(id).hp),
		handCount,
		equipment: id => read("equipment", id, () => {
			const target = playerFor(id);
			return cards(target.getCards("e"), target);
		}),
		publicIdentity,
		// A public group hint is not a confirmed identity. Do not inspect dark
		// general definitions or another observer's own faction.
		publicGroup: id => read("publicGroup", id, () => get.guozhanPublicGroup(observer, playerFor(id))),
		visibleGenerals: id => read("visibleGenerals", id, () => {
			const target = playerFor(id);
			return Object.freeze([0, 1].map(slot =>
				id === observerId || !target.isUnseen(slot) ? target["name" + (slot + 1)] ?? null : null));
		}),
		ownHand,
		ownCount: name => read("ownCount", name, () => observer.countCards("h", name)),
		knownHand,
		unknownHandCount: id => Math.max(0, handCount(id) - knownHand(id).length),
		friend: id => id === observerId || read("friend", id, () => observer.isFriendOf(playerFor(id))),
		attitude: id => read("attitude", id, () => get.attitude(observer, playerFor(id))),
		// A two-player game has an unambiguous opponent even before reveal.
		duel: subjects.length === 2,
		queryStats: () => Object.freeze(Object.fromEntries(Array.from(counters, ([kind, count]) =>
			[kind, Object.freeze({ ...count })]))),
	});
}
