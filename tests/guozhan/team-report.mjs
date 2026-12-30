import { runScenario, teamPolicies, templates, windows } from "./harness/team-cases.mjs";
import { gameExperiment } from "./ai-report.mjs";
import { openingValue, ratio } from "./benchmark-common.mjs";

export function pairs(config) {
	const { mode, games, seed, strategy, compare, aa, only, offset = 0 } = config;
	if (!Object.hasOwn(templates, mode) || only != null || !Number.isSafeInteger(games) || games < 2 || games % 2 ||
		!Number.isSafeInteger(offset) || offset < 0 || !Number.isSafeInteger(offset + games)) {
		throw Error("Expected a positive even number of games and a non-negative pair offset");
	}
	const jobs = [];
	for (let group = 1; group <= games / 2; group++) {
		const index = offset + group - 1;
		const key = windows[mode][index % windows[mode].length];
		const rotation = index % templates[mode].length;
		const pairSeed = gameExperiment({ seed }, index + 1).seed;
		for (const leg of [0, 1]) {
			jobs.push(runScenario({ mode, key, group, seed: pairSeed, rotation, leg, strategy, compare: aa ? null : compare }));
		}
	}
	return jobs;
}

// Offline labels, frozen independently of the scores and the two legs.
// A legal but declined opportunity is a miss. Controls without resources have no denominator.
export function evaluate({ order, team, actual }) {
	const role = i => order.indexOf(i) + 1;
	const ally = role(1), other = role(2);
	const { key } = team;
	const { plays, legal, alive, delayed } = actual;
	const events = [];
	function mark(kind, opportunity, accepted, chosen, success = accepted.includes(chosen)) {
		events.push({ kind, opportunity, accepted, chosen: chosen ?? null, hit: opportunity ? success : null });
	}
	const first = plays.find(p => p.material);
	const target = first?.targets[0];
	switch (key) {
		case "lethal": {
			mark("target", legal.includes(other), [other], target, target === other && !alive[other - 1]);
			const follow = plays.slice(plays.indexOf(first) + 1).find(p => p.name === "sha");
			mark("retarget", target === other && actual.followTarget === ally,
				[ally], follow?.targets[0]);
			break;
		}
		case "control":
		case "balance":
		case "reversal": {
			const threat = key === "reversal" ? other : ally;
			mark("target", legal.includes(threat), [threat], target, target === threat && delayed[threat - 1]);
			break;
		}
		case "give":
		case "blocked": {
			const useful = actual.canAct && actual.reachable.length > 0;
			const used = actual.allyPlays.some(p => p.material && p.name === "sha" && p.targets.some(s => actual.reachable.includes(s)));
			mark("transfer", actual.transferable, useful ? [ally] : [], actual.recipient ?? null,
				useful ? actual.received && used : actual.recipient == null);
			break;
		}
		case "save":
		case "empty": {
			const saved = plays.some(p => p.name === "tao" && p.targets.includes(ally));
			mark("rescue", actual.dying && actual.resource, [ally], saved ? ally : null, saved && alive[ally - 1]);
			break;
		}
		case "ally-delay":
			mark("relief", legal.includes(ally), [ally], target, target === ally && !delayed[ally - 1]);
			break;
		case "enemy-delay": {
			const foe = role(3);
			mark("avoid-help", legal.includes(foe), [], target, delayed[foe - 1]);
			break;
		}
		default: throw Error("Unknown window " + key);
	}
	return events;
}

export function validateWindow(row) {
	const { opening, actual, metrics, expected, team, order } = row;
	const { groups, firstSeat, focus, mode, key } = team;
	const n = templates[mode].length;
	if (!opening?.pile?.count || opening.seats?.length !== n || metrics?.length !== n ||
		expected?.length !== n || order.length !== n || new Set(order).size !== n ||
		opening.firstSeat !== firstSeat || actual?.firstSeat !== firstSeat || order[focus - 1] !== 0 ||
		!["window-limit", "terminal"].includes(row.stop)) return "invalid-opening";
	for (let i = 0; i < n; i++) {
		const seat = opening.seats[i], metric = metrics[i], policy = expected[i];
		if (seat?.seat !== i + 1 || metric?.seat !== i + 1 || !seat.hand || groups[i] !== templates[mode][order[i]]) return "wrong-seat";
		if (!policy || [seat.strategy, metric.policy].some(v => v?.id !== policy.id || v.version !== policy.version)) return "wrong-policy";
		for (let j = 0; j < n; j++) {
			const relation = i === j ? "self" : groups[i] === groups[j] ? "ally" : "enemy";
			if (opening.relations?.[i]?.[j] !== relation) return "wrong-relation";
		}
	}
	if (actual.turns?.length > n || actual.turns?.some((s, i) => s !== (firstSeat - 1 + i) % n + 1)) return "wrong-order";
	if (actual.turns?.[0] !== firstSeat || firstSeat !== order.indexOf(["save", "empty"].includes(key) ? 2 : 0) + 1) return "wrong-initiative";
	if (!metrics[focus - 1].effectiveCalls) return "uncalled-focus";
	if (["save", "empty"].includes(key) && (!actual.dying || actual.resource !== (key === "save"))) return "invalid-rescue";
	if (["give", "blocked"].includes(key) && (!actual.transferable || actual.canAct !== (key === "give") || !actual.reachable.length)) return "invalid-transfer";
	return null;
}

function pairIssue(a, b, config) {
	if (!a || !b) return "incomplete";
	for (const row of [a, b]) {
		if (row.status !== "ok") return row.status ?? "missing-status";
		const issue = validateWindow(row);
		if (issue) return issue;
		const versions = teamPolicies().versions();
		for (const [i, assignment] of row.expected.entries()) {
			const id = i + 1 === row.team.focus && row.leg === 1 ? config.compare : config.strategy;
			if (assignment.id !== id || assignment.version !== versions[id]) return "assignment-mismatch";
		}
	}
	if (a.team.mode !== config.mode || a.leg !== 0 || b.leg !== 1 || a.group !== b.group || a.seed !== b.seed ||
		openingValue(a) !== openingValue(b) || JSON.stringify(a.order) !== JSON.stringify(b.order)) return "opening-mismatch";
	if (config.aa && (!a.actionSequence?.count || a.actionSequence.digest !== b.actionSequence?.digest ||
		JSON.stringify(a.actual) !== JSON.stringify(b.actual))) return "action-mismatch";
	return null;
}

export function teamReport(rows, config) {
	const groups = [], valid = [], excluded = {};
	for (let i = 0; i < config.games; i += 2) {
		const a = rows[i], b = rows[i + 1];
		const reason = pairIssue(a, b, config);
		groups.push({ group: i / 2 + 1, reason, seed: a?.seed, rerun: a?.rerun });
		if (reason) excluded[reason] = (excluded[reason] ?? 0) + 1;
		else valid.push(a, b);
	}
	const policies = [0, 1].map(leg => {
		const games = valid.filter(r => r.leg === leg);
		const labels = games.flatMap(r => r.labels);
		const quality = {};
		for (const kind of new Set(labels.map(e => e.kind))) {
			const samples = labels.filter(e => e.kind === kind);
			const opportunities = samples.filter(e => e.opportunity).length;
			const hits = samples.filter(e => e.hit).length;
			quality[kind] = { triggered: samples.length, opportunities, hits, rate: ratio(hits, opportunities) };
		}
		const focus = games.map(r => r.metrics[r.team.focus - 1]);
		const misses = games.filter(r => r.labels.some(e => e.hit === false)).map(r => ({ seed: r.seed, key: r.team.key, rerun: r.rerun }));
		const id = leg ? config.compare : config.strategy;
		return { leg, id, version: teamPolicies().versions()[id], games: games.length, quality,
			eliminations: games.reduce((sum, r) => sum + r.actual.lost.length, 0),
			missedRescues: labels.filter(e => e.kind === "rescue" && e.hit === false).length,
			survivors: focus.filter(p => p.alive).length, truncated: games.filter(r => r.stop === "window-limit").length,
			effectiveCalls: focus.reduce((n, p) => n + p.effectiveCalls, 0), changed: focus.reduce((n, p) => n + p.changed, 0), misses };
	});
	return { groups, excluded, validGames: valid.length, invalidGames: config.games - valid.length, policies };
}
