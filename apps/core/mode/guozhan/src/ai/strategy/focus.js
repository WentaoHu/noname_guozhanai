// No engine callbacks here. Unknown seats and unrelated wilds never form a bloc.
export function assessCamp(rows) {
	const camps = new Map();
	for (const row of rows) {
		if (row.side == null) continue;
		const camp = camps.get(row.side) ?? { size: 0, power: 0 };
		camp.size++;
		camp.power += power(row);
		camps.set(row.side, camp);
	}
	return camps;
}

function power(row) {
	return 3 + 0.65 * row.life + 0.55 * row.cards + row.tempo;
}

// Personal deviations sum to zero within a camp. Rank only uses revealed slots.
export function objective(camps, own, target) {
	const camp = camps.get(target.side);
	const personal = power(target);
	const threat = (camp ? camp.power + personal - camp.power / camp.size : personal) + target.rank;
	const ours = camps.get(own)?.power ?? 0;
	let rival = 0;
	for (const [side, other] of camps) {
		if (side !== own && side !== target.side) rival = Math.max(rival, other.power);
	}
	const preserve = !!camp && rival > 1.2 * ours && rival > 1.5 * camp.power && camp.power <= ours * 1.15;
	const hostility = preserve ? 0.35 : Math.min(6, 1.8 + threat / 6);
	return { threat, hostility, preserve, ours, rival, enemy: camp?.power ?? 0, personal };
}

// Engine totals already contain attitude, status, armor and skill effects.
// Standalone actions (e.g. direct skill damage) need their own immediate value.
export function scoreTarget(goal, action) {
	const { engine, lethal, defense, uncertain, reward, win, counter, support, cost = 0 } = action;
	const certain = lethal && !defense && !uncertain && !action.fatalCounter;
	const chance = !lethal || defense || action.fatalCounter ? 0 : certain ? 1 : 0.3 * (action.unopposed ?? 1);
	const before = goal.ours - Math.max(goal.enemy, goal.rival);
	const after = goal.ours + 0.55 * reward - Math.max(goal.enemy - (lethal ? goal.personal : 0.65 * (action.damage ?? 1)), goal.rival);
	const swing = after - before;
	const cooperate = goal.preserve && action.stance !== "survive";
	const parts = {
		// The engine stacks multipliers for low HP, empty hands and skill threat.
		// Put positive Sha scores on a bounded scale before comparing a draw or kill.
		immediate: action.slash && engine > 0 ? engine / (1 + engine / 8) : engine ?? goal.hostility,
		pressure: action.slash && !lethal ? Math.max(goal.field?.priority ?? 0, action.exposure ?? 0, action.doubleStrike ? 4 : 0) : 0,
		elimination: chance * 5,
		balance: chance * swing,
		// Keep a useful third side unless the actual draw opens an urgent continuation.
		cooperation: action.stance === "protect" ? -8 : cooperate ? -8 * chance : 0,
		reserve: action.stance === "wait" ? -8 : 0,
		survival: action.stance === "survive" && !defense && !action.fatalCounter ? 3 : 0,
		continuation: action.urgent && reward > 0 ? chance * 10 : 0,
		finish: certain && win ? 100 : 0,
		followUp: defense || certain ? 0 : support,
		counter: engine == null && !certain ? -counter : 0,
		cost: -cost,
	};
	const score = Object.values(parts).reduce((a, b) => a + b, 0);
	return { score, parts, certain, before, after,
		reasons: [action.stance ?? (cooperate ? "preserve-third" : "pressure"), certain ? "safe-kill" :
			defense ? "defended" : lethal ? "uncertain" : "attrition",
			...(counter ? ["retaliation"] : []), ...(support ? ["known-follow-up"] : [])] };
}

// A delay denies the next play phase. The engine strongly weights forced
// discards (and thus low HP). In a three-sided fight, also price the usable
// hand that would be locked, not a second copy of camp threat or kill value.
export function scoreDelay(goal, engine, hand, tempo) {
	const before = goal.ours - Math.max(goal.enemy, goal.rival);
	const after = goal.ours - Math.max(goal.enemy - tempo, goal.rival);
	const immediate = engine / (1 + engine / 2);
	const denied = tempo > 0 ? 0.55 * Math.min(hand, 6) * (1 + tempo) / 2 : 0;
	const balance = after - before + (goal.field?.priority ?? 0);
	return {
		goal, before, after, certain: false, parts: { immediate, denied, balance },
		score: immediate + denied + balance,
		reasons: [goal.preserve ? "preserve-third" : "pressure", "delay"],
	};
}
