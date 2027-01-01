// Page-local module closure. Neither player, event nor the public get object
// receives the assignment map. Never invoke a live callback twice.
let route, switchFor;
// Imported only by the reviewed consumers in the served test overlay.
// Before gameDraw both legs use the unmodified draft defaults.
export function enabledFor(player, key) {
	return switchFor ? switchFor(player, key) : true;
}

export function dispatch(name, args, old, current) {
	return route ? route(name, args, old, current) : current(...args);
}

export const additions = Object.freeze(["AI-16A", "AI-16B", "AI-17A", "AI-17B", "AI-18A", "AI-18B", "AI-19A", "AI-19B", "AI-SUPPORT"]);

// Switch reads are exposure, never evidence of a changed score. Keep only
// outputs from production observers, without elapsed time or live entities.
function installSwitches(get, resolve, errors) {
	switchFor = (player, key) => {
		if (["AI-14", "AI-14B", "AI-15"].includes(key)) return true;
		const { row, viewer } = resolve(player);
		const gate = row.switches[key];
		if (!additions.includes(key)) {
			errors.push({ seat: row.seat, key, error: "unknown switch" });
			throw Error("Unknown Common AI switch");
		}
		if (row.seat !== viewer) row.crossView++;
		gate.calls++;
		const enabled = row.requested === "B2";
		if (enabled) gate.enabled++;
		return enabled;
	};
	function observe(key, actor, result, value) {
		const { row, viewer, context } = resolve(actor);
		if (result.fallback) errors.push({ seat: row.seat, key, fallback: result.fallback });
		row.outputs[key] = (row.outputs[key] ?? 0) + 1;
		if (context) (context.common ??= []).push([key, viewer, value]);
	}
	get.guozhanRecordIntent = (p, r) => observe("AI-16B", p, r, r.score);
	get.guozhanRecordReserve = (p, r) => observe(r.mode === "store" || r.window === "counter" ? "AI-17B" : "AI-17A",
		p, r, [r.window, r.card, r.cost, r.reason]);
	get.guozhanRecordPrint = (p, r) => observe(r.followUp || "AI-19A", p, r, [r.defer, r.reserve, r.cost]);
	get.guozhanRecordSupport = (p, target, r) => observe("AI-SUPPORT", p, r, [resolve(target).viewer, r.value]);
	const plan = get.guozhanRecordPlan;
	get.guozhanRecordPlan = (p, r, ms) => {
		plan?.(p, r, ms);
		const { context, viewer } = resolve(p);
		if (context && !r.fallback) (context.common ??= []).push(["planner", viewer,
			[r.first?.kind, r.first?.index, r.first?.targets, r.reason, r.area?.reason]]);
	};
}

const consumers = ["evaluate", "saveScore", "relay", "protectReserve", "reveal"];
export function commonRouter(assignments, active = () => null, get) {
	if (route || !assignments.length || assignments.some(id => !(get ? ["B1", "B2"] : ["A0", "B1"]).includes(id))) throw Error("Invalid Common AI routing");
	let audit;
	const errors = [];
	return {
		start(players) {
			if (audit || players.length !== assignments.length || new Set(players).size !== players.length) throw Error("Invalid Common AI seats");
			const seats = new Map(players.map((p, i) => [p, i + 1]));
			audit = assignments.map((requested, i) => ({
				...(get && { switches: Object.fromEntries(additions.map(k => [k, { calls: 0, enabled: 0 }])), outputs: {} }),
				seat: i + 1, requested, owner: players[i].guozhanSeatOwner,
				modules: Object.fromEntries(consumers.map(k => [k, { calls: 0, applied: 0, actual: null }])),
				field: 0, stance: 0, doubleStrike: 0, delay: 0, crossView: 0,
			}));
			const resolve = player => {
				const context = active();
				const viewer = seats.get(player);
				const row = audit[(context?.seat ?? viewer) - 1];
				if (!row) {
					errors.push({ error: "unassigned", viewer });
					throw Error("Unassigned Common AI decision");
				}
				return { row, viewer, context };
			};
			if (get) installSwitches(get, resolve, errors);
			route = (name, args, old, current) => {
				// A nested valuation can model another player's actions. The
				// decision belongs to the caller, not the modelled player.
				const { context, viewer, row } = resolve(args[0]);
				const seat = row.seat, counter = row.modules[name];
				if (!counter) {
					errors.push({ name, seat, error: "unassigned" });
					throw Error("Unassigned Common AI consumer");
				}
				const legacy = row.requested === "A0";
				counter.actual = row.requested;
				counter.calls++;
				if (seat !== viewer) row.crossView++;
				try {
					const value = (legacy ? old : current)(...args);
					if (value?.fallback) errors.push({ seat, name, fallback: value.fallback });
					if (value != null && value !== false) counter.applied++;
					if (name === "evaluate" && value) {
						if (get && value.action?.intent) row.outputs["AI-16A"] = (row.outputs["AI-16A"] ?? 0) + 1;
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
