// Offline evidence only. Never feed observations, IDs or strategy labels to
// scoring callbacks. Keep stable physical seats after deaths and conversions.
export function pairedTrace({ game, ui, lib, eventIndex, seatOf }) {
	const ids = new WeakMap();
	const ambient = [], opening = [], draws = [], actions = [], plans = [];
	const card = c => c && [c.name, c.suit, c.number, c.nature ?? null];
	const references = players => Array.from(players ?? [], seatOf);
	const parent = e => [e?.parent?.name, e?.parent?.skill, ids.get(e?.parent)];
	const hash = value => {
		let result = 2166136261;
		for (const char of JSON.stringify(value)) result = Math.imul(result ^ char.charCodeAt(0), 16777619);
		return (result >>> 0).toString(16);
	};
	let started = false;
	lib.announce.subscribe("Noname.Game.Event.Changed", ([event, previous]) => {
		if (started && previous?.parent === event && previous?.name?.startsWith("choose") && previous.result) {
			const r = previous.result;
			actions.push([eventIndex(), ids.get(previous), previous.name, seatOf(previous.player), parent(previous),
				r.bool, r.control, r.skill, card(r.card), Array.isArray(r.cards) ? r.cards.map(card) : null,
				Array.isArray(r.targets) ? references(r.targets) : null]);
		}
		if (!event || ids.has(event)) return;
		ids.set(event, eventIndex());
		if (event.name === "gameDraw") started = true;
		if (!started || !["useCard", "respond", "useSkill", "showCharacter", "damage", "recover", "die"].includes(event.name)) return;
		actions.push([eventIndex(), ids.get(event), event.name, seatOf(event.player), parent(event),
			event.skill, card(event.card), seatOf(event.source), references(event.targets), event.num]);
	});
	return {
		// Scope world randomness to the causative event. Deck creation
		// can interleave with draft, so audit opening streams separately.
		world: () => eventIndex() ? "event:" + eventIndex() : "startup",
		draw(name, state) {
			const log = ["menu", "startup"].includes(name) ? ambient : started ? draws : opening;
			log.push([eventIndex(), name, state]);
		},
		begin(entry, event, context) {
			const viewer = game.players.find(p => seatOf(p) === context.seat);
			entry.parentIndex = ids.get(event?.parent) ?? null;
			entry.stream = context.stream;
			entry.drawStart = draws.length;
			entry.actionStart = actions.length;
			// Public board plus the deciding player's own cards. No hidden
			// identities, future cards or evaluations of real skills.
			entry.visible = hash([event?.forced, event?.type, card(event?.card), seatOf(event?.target),
				references(ui.selected?.targets), Array.from(ui.selected?.cards ?? [], card),
				game.players.map(p => [seatOf(p), p.identity, p.hp, p.maxHp, p.hujia, p.isLinked(), p.isTurnedOver(),
					[0, 1].map(i => p === viewer || !p.isUnseen(i) ? p["name" + (i + 1)] : null),
					p.countCards("h"), (p === viewer ? p.getCards("h") : viewer ? p.getKnownCards(viewer) : []).map(card),
					p.getCards("ej").map(card)])]);
		},
		end(entry) { entry.drawEnd = draws.length; },
		plan(context, actor, result, ms) {
			plans.push({ index: context?.id, seat: seatOf(actor), eventIndex: eventIndex(), ms,
				fallback: result.fallback ?? null, error: result.error, nodes: result.nodes });
		},
		snapshot: () => ({ draws, actions, plans, ambient, opening }),
	};
}
