import { benchmarkPolicies, questions, scenario } from "./harness/benchmark-cases.mjs";
import { gameExperiment } from "./ai-report.mjs";
import { ratio, openingValue } from "./benchmark-common.mjs";
import { pairs } from "./team-report.mjs";
import { teamPolicies, templates } from "./harness/team-cases.mjs";

export function fixtures(config) {
	const { mode, games, seed, strategy, compare, aa, only } = config;
	const registry = Object.hasOwn(templates, mode) ? teamPolicies() : benchmarkPolicies();
	const policies = [strategy, compare].map(id => registry.resolvePolicy(id));
	if (aa ? strategy !== compare : policies[0].decide === policies[1].decide || strategy === compare) {
		throw Error("Use distinct adapters for A/B and the same adapter for --aa");
	}
	if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) throw Error("Invalid seed");
	const base = { seed, strategy, compare: aa ? null : compare };
	if (Object.hasOwn(templates, mode)) return pairs(config);
	if (config.offset != null) throw Error("--offset requires a multi-player mode");
	if (mode === "fixed") {
		const selected = questions.filter(q => only == null || q.id === only);
		if (!selected.length || games != null || aa) throw Error("Expected a fixed question ID and two policies");
		return selected.flatMap(q => [1, 0].map(leg => scenario({ ...base, leg }, q)));
	}
	if (mode !== "1v1" || only != null || !Number.isSafeInteger(games) || games <= 0 || games % 4) {
		throw Error("1v1 requires a positive multiple of four games");
	}
	const rows = [];
	for (let group = 1; group <= games / 4; group++) {
		const groupSeed = gameExperiment({ seed }, group).seed;
		for (const order of ["XY", "YX"]) {
			for (const leg of [0, 1]) rows.push(scenario({ ...base, seed: groupSeed, group, leg }, null, order));
		}
	}
	return rows;
}

export { ratio } from "./benchmark-common.mjs";

function summarize(rows) {
	const sum = key => rows.reduce((total, row) => total + row[key], 0);
	const count = outcome => rows.filter(row => row.outcome === outcome).length;
	const damage = sum("damage"), turns = sum("turns"), spent = sum("spent");
	const times = rows.flatMap(row => row.timings).sort((a, b) => a - b);
	const percentile = p => times[Math.ceil(times.length * p) - 1] ?? null;
	return {
		n: rows.length, wins: count("win"), losses: count("loss"), draws: count("draw"),
		winRate: ratio(count("win"), rows.length), points: ratio(count("win") + count("draw") / 2, rows.length),
		damage, turns, spent, discarded: sum("discarded"), dodged: sum("dodged"), survivors: rows.filter(row => row.alive).length,
		damagePerTurn: ratio(damage, turns), damagePerCard: ratio(damage, spent),
		effectiveCalls: sum("effectiveCalls"), changedScores: sum("changed"),
		decisionMs: { n: times.length, p50: percentile(.5), p95: percentile(.95), max: times.at(-1) ?? null },
	};
}

function invalid(row) {
	if (row.status !== "ok") return row.status ?? "missing-status";
	const { opening, metrics, ending, result } = row;
	if (!row.expected || row.expected.length !== 2) return "missing-policy";
	if (!opening?.pile?.count || opening.firstSeat !== 1 || opening.seats?.length !== 2 ||
		!metrics || metrics.length !== 2) return "invalid-opening";
	for (const [i, policy] of row.expected.entries()) {
		const actual = opening.seats[i], player = metrics[i];
		if (actual?.seat !== i + 1 || player?.seat !== i + 1) return "wrong-seat";
		if (!actual.hand || (!row.id && actual.hand.count !== 4)) return "invalid-hand";
		if ([actual.strategy, player.policy].some(p => p?.id !== policy.id || p.version !== policy.version)) return "wrong-policy";
		if ((!row.id || i === 0) && !(player.effectiveCalls > 0)) return "uncalled-policy";
	}
	if (row.id) return result?.id === row.id ? null : "missing-answer";
	const outcomes = ending?.seats?.map(s => s.outcome).join("/");
	return ["win/loss", "loss/win", "draw/draw"].includes(outcomes) ? null : "unknown";
}

export function checkGroup(rows, aa) {
	if (rows.length !== 4 || rows.some(row => !row)) return "incomplete";
	const failure = rows.map(invalid).find(Boolean);
	if (failure) return failure;
	if (rows.some(r => r.seed !== rows[0].seed || r.group !== rows[0].group)) return "group-mismatch";
	for (const i of [0, 2]) {
		const a = rows[i], b = rows[i + 1];
		if (a.order !== (i ? "YX" : "XY") || a.order !== b.order || a.leg !== 0 || b.leg !== 1 ||
			openingValue(a) !== openingValue(b)) return "opening-mismatch";
		if (aa && [...a.expected, ...b.expected].some(p => p.id !== a.expected[0].id)) return "assignment-mismatch";
		if (!aa && a.expected.some((p, index) => p.id !== b.expected[1 - index].id || p.id === b.expected[index].id)) {
			return "assignment-mismatch";
		}
		if (aa && (!a.actionSequence?.count || !b.actionSequence?.count)) return "missing-actions";
		if (aa && (a.actionSequence.count !== b.actionSequence.count || a.actionSequence.digest !== b.actionSequence.digest)) {
			return "action-mismatch";
		}
	}
	return null;
}

export function duelReport(rows, config) {
	const groups = [], valid = [], excluded = {};
	const anomalies = {};
	for (let i = 0; i < config.games; i += 4) {
		const batch = rows.slice(i, i + 4);
		for (const row of batch) {
			const issue = invalid(row);
			if (issue) anomalies[issue] = (anomalies[issue] ?? 0) + 1;
		}
		const reason = checkGroup(batch, config.aa);
		groups.push({ group: i / 4 + 1, reason });
		if (reason) {
			excluded[reason] = (excluded[reason] ?? 0) + 1;
			continue;
		}
		for (const row of batch) {
			for (const [index, metric] of row.metrics.entries()) {
				valid.push({ ...metric, order: row.order[index], outcome: row.ending.seats[index].outcome });
			}
		}
	}
	const policies = [...new Set([config.strategy, config.compare])].map(id => {
		const matches = valid.filter(metric => metric.policy.id === id);
		return {
			id, overall: summarize(matches),
			first: summarize(matches.filter(m => m.seat === 1)), second: summarize(matches.filter(m => m.seat === 2)),
			X: summarize(matches.filter(m => m.order === "X")), Y: summarize(matches.filter(m => m.order === "Y")),
		};
	});
	return { groups, excluded, anomalies, validGames: valid.length / 2, policies };
}

export function fixedReport(rows) {
	const changes = { gained: [], lost: [], stillFailing: [], retained: [], invalid: [] };
	const include = [];
	for (let i = 0; i < rows.length; i += 2) {
		const [a, b] = rows.slice(i, i + 2);
		if (!b || invalid(a) || invalid(b) || a.id !== b.id || a.seed !== b.seed ||
			a.expected[0].id === b.expected[0].id || openingValue(a) !== openingValue(b)) {
			changes.invalid.push(a.id);
			continue;
		}
		include.push(a, b);
		const bucket = a.result.pass ? (b.result.pass ? "retained" : "lost") : (b.result.pass ? "gained" : "stillFailing");
		changes[bucket].push(a.id);
	}
	const policies = [...new Set(rows.map(row => row.expected[0].id))].map(id => {
		const valid = include.filter(row => row.expected[0].id === id);
		const passed = valid.filter(row => row.result.pass).length;
		const missedLethal = valid.filter(row => row.result.missedLethal).map(row => row.id);
		const effectiveCalls = valid.reduce((n, row) => n + row.metrics[0].effectiveCalls, 0);
		return { id, missedLethal, passed, total: valid.length, rate: ratio(passed, valid.length), effectiveCalls };
	});
	return { changes, policies };
}
