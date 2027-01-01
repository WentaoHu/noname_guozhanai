// Page-local module closure. Neither player, event nor the public get object
// receives the assignment map. Never invoke a live callback twice.
let route;
export function dispatch(name, args, old, current) {
	return route ? route(name, args, old, current) : current(...args);
}

const consumers = ["evaluate", "saveScore", "relay", "protectReserve", "reveal"];
export function commonRouter(assignments, active = () => null) {
	if (route || !assignments.length || assignments.some(id => !["A0", "B1"].includes(id))) throw Error("Invalid Common AI routing");
	let audit;
	const errors = [];
	return {
		start(players) {
			if (audit || players.length !== assignments.length || new Set(players).size !== players.length) throw Error("Invalid Common AI seats");
			const seats = new Map(players.map((p, i) => [p, i + 1]));
			audit = assignments.map((requested, i) => ({
				seat: i + 1, requested, owner: players[i].guozhanSeatOwner,
				modules: Object.fromEntries(consumers.map(k => [k, { calls: 0, applied: 0, actual: null }])),
				field: 0, stance: 0, doubleStrike: 0, delay: 0, crossView: 0,
			}));
			route = (name, args, old, current) => {
				// A nested valuation can model another player's actions. The
				// decision belongs to the caller, not the modelled player.
				const context = active();
				const viewer = seats.get(args[0]);
				const seat = context?.seat ?? viewer;
				const row = audit[seat - 1], counter = row?.modules[name];
				if (!counter) {
					errors.push({ name, seat, error: "unassigned" });
					throw Error("Unassigned Common AI consumer");
				}
				const legacy = row.requested === "A0";
				counter.actual = legacy ? "A0" : "B1";
				counter.calls++;
				if (seat !== viewer) row.crossView++;
				try {
					const value = (legacy ? old : current)(...args);
					if (value?.fallback) errors.push({ seat, name, fallback: value.fallback });
					if (value != null && value !== false) counter.applied++;
					if (name === "evaluate" && value) {
						if (value.goal?.field) row.field++;
						if (value.action?.stance || value.action?.exposure) row.stance++;
						if (value.action?.doubleStrike) row.doubleStrike++;
						if (args[2]?.card?.name === "lebu") row.delay++;
					}
					if (context) {
						const evidence = context.common ??= [];
						evidence.push([name, viewer, value?.score ?? value ?? null, value?.slot ?? null]);
					}
					return value;
				} catch (error) {
					errors.push({ seat, name, error: String(error) });
					throw error;
				}
			};
		},
		snapshot: () => ({ seats: audit, errors }),
	};
}
