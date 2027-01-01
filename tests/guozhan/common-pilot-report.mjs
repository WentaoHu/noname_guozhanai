// Offline only. Read the unfiltered legs. Freeze and compare every fixture
// before emitting any aggregates. No training or holdout inputs.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { design, integratedDesign, previousDesign, freeze } from "./common-pilot.mjs";
import { replayBatch } from "./paired-replay.mjs";
import { createRandomStreams } from "./harness/ai-experiment.mjs";
import { compact } from "./paired-report.mjs";
import { loadPublicRoster } from "./public-roster.mjs";
import { precision, scenario } from "./budget-model.mjs";
import { protocol, summarize } from "./paired-stats.mjs";

const json = async path => JSON.parse(await readFile(path, "utf8"));
const count = (map, key, n = 1) => map[key] = (map[key] ?? 0) + n;
const digest = bytes => createHash("sha256").update(bytes).digest("hex");
const sides = fn => Object.fromEntries(["A", "B"].map(side => [side, fn()]));

export function pilotBudget(deltas, elapsedMs, bytes, assigned) {
	const p = precision(deltas, { ...scenario, ...design });
	const cost = ({ planned, valid }) => ({
		planned, valid, games: 2 * planned,
		hours: +(elapsedMs / assigned * planned / 3600000).toFixed(2),
		megabytes: Math.ceil(bytes / assigned * planned / 1e6),
	});
	return {
		n: p.n, sd: p.sd, mean: p.mean, halfWidth: p.margin,
		target: p.needed && cost(p.needed), reason: p.reason,
		zeroEventUpper95: p.n && deltas.every(d => d === 0) ? 1 - .05 ** (1 / p.n) : null,
		scenarios: p.sensitivity.map(row => ({ sigma: row.sigma, ...cost(row) })),
	};
}

function tallySeat(bucket, audit, metric, seat, small) {
	bucket.seats++;
	for (const [key, stats] of Object.entries(audit.modules)) {
		const m = bucket.modules[key] ??= { calls: 0, applied: 0, noCallSeats: 0 };
		m.calls += stats.calls;
		m.applied += stats.applied;
		if (!stats.calls) m.noCallSeats++;
	}
	for (const key of ["field", "stance", "doubleStrike", "delay", "crossView"]) count(bucket, key, audit[key]);
	if (audit.switches) {
		const switches = bucket.switches ??= {};
		for (const [key, gate] of Object.entries(audit.switches)) {
			const m = switches[key] ??= { calls: 0, enabled: 0, noCallSeats: 0 };
			m.calls += gate.calls;
			m.enabled += gate.enabled;
			if (!gate.calls) m.noCallSeats++;
		}
		for (const [key, n] of Object.entries(audit.outputs)) count(bucket.outputs ??= {}, key, n);
	}
	if (small) {
		bucket.small.seats++;
		bucket.small.alive += Number(metric.alive);
		bucket.small.wins += Number(seat.outcome === "win");
	}
}

const bucket = () => ({ seats: 0, modules: {}, small: { seats: 0, wins: 0, alive: 0 }, planner: {} });

// Descriptive only. Identity at the end may itself change with strategy.
// Sample whole assigned groups including those with zero exposure. Do not
// invent a rate when any bootstrap replicate has no seats of a given camp.
export function factionRates(seats, groups) {
	const labels = new Set([...seats.A, ...seats.B].map(s => s.identity));
	const output = {};
	for (const label of [...labels].sort()) {
		const table = {};
		for (const side of ["A", "B"]) {
			const rows = seats[side].filter(s => s.identity === label);
			const byGroup = Object.groupBy(rows, s => s.group);
			const rng = createRandomStreams(protocol.bootstrapSeed);
			const draws = [];
			for (let i = 0; i < protocol.resamples; i++) {
				let n = 0, wins = 0;
				for (let j = 0; j < groups.length; j++) {
					const g = groups[Math.floor(rng.random() * groups.length)];
					for (const seat of byGroup[g] ?? []) {
						n++;
						wins += Number(seat.outcome === "win");
					}
				}
				if (n) draws.push(wins / n);
			}
			draws.sort((a, b) => a - b);
			const wins = rows.filter(s => s.outcome === "win").length;
			table[side] = {
				n: rows.length, groups: Object.keys(byGroup).length, wins, rate: rows.length ? wins / rows.length : null,
				interval: draws.length === protocol.resamples ? [.025, .975].map(q => draws[Math.floor(q * (draws.length - 1))]) : null,
			};
		}
		output[label] = table;
	}
	return output;
}

async function analyse(dir, expected, jin) {
	const historical = expected.config.diagnostics === 2;
	const { manifest, summary: original, deckAudit: summary = original, exploratory = original } =
		await replayBatch(dir, expected, { auditDeck: historical });
	const { config, fixtures } = manifest;
	const report = await json(join(dir, "benchmark.json"));
	assert.deepEqual(JSON.parse(JSON.stringify(original)), report.summary, "offline replay mismatch: " + dir);
	const { validPairs, missing, reasons, biased, verified, delta, sensitivity, intervals, totals, conclusion } = summary;
	const observations = sides(bucket), complete = sides(bucket), seats = sides(() => []);
	const audit = { planner: {}, deckSizes: {}, status: {}, diagnoses: {}, errors: 0, overFour: 0, jinLegSeats: 0, changedWinners: 0, changedOutcomes: 0 };
	const groups = [];
	const hashes = createHash("sha256");
	let bytes = 0;
	for (const name of ["manifest.json", "benchmark.json"]) bytes += (await stat(join(dir, name))).size;
	for (const [i, g] of summary.groups.entries()) {
		const { group, seed, diagnosis: d } = g;
		const initial = original.groups[i], extra = exploratory.groups[i];
		assert.equal(extra.assignedDelta, g.assignedDelta);
		if (extra.reason !== g.reason) assert.equal(extra.diagnosis.issue, "reveal-tie");
		assert.equal(g.assignedDelta, initial.assignedDelta);
		if (initial.reason !== g.reason) assert.equal(initial.diagnosis.issue, "opening-random");
		count(audit.diagnoses, d.status);
		const legs = [], points = sides(() => []);
		for (const leg of [0, 1]) {
			const fixture = fixtures[2 * i + leg];
			const name = "leg-" + group + "-" + leg + ".json";
			const raw = await readFile(join(dir, name));
			hashes.update(name + "\0" + digest(raw));
			bytes += raw.byteLength;
			const row = compact(JSON.parse(raw), config.stage);
			assert.equal(row.seed, seed);
			assert.deepEqual(row.assignments, fixture.assignments);
			count(audit.status, row.status);
			legs.push(row);
			audit.errors += (row.common?.errors.length ?? 0) + (row.errors?.length ?? 0);
			if (row.status !== "ok") continue;
			count(audit.deckSizes, row.deck.actual);
			for (const plan of row.trace.plans) count(audit.planner, plan.fallback ?? "planned");
			for (const seat of row.opening.seats) {
				if (jin.has(seat.main) || jin.has(seat.deputy)) audit.jinLegSeats++;
			}
			const factions = Object.groupBy(row.ending.seats, s => s.identity);
			if (Object.entries(factions).some(([side, seats]) => !["ye", "unknown"].includes(side) && seats.length > 4)) audit.overFour++;
			if (g.assignedDelta == null) continue;
			const counted = seat => config.mode !== "focal" || seat === (group - 1) % 8 + 1;
			for (const [j, seat] of row.ending.seats.entries()) {
				if (!counted(seat.seat)) continue;
				const side = row.sides[j];
				points[side].push(protocol[seat.outcome]);
				seats[side].push({ ...row.metrics[j], ...seat, group, points: protocol[seat.outcome] });
				const small = !["ye", "unknown"].includes(seat.identity) && factions[seat.identity].length <= 2;
				for (const table of g.reason ? [complete] : [complete, observations]) {
					tallySeat(table[side], row.common.seats[j], row.metrics[j], seat, small);
				}
			}
			for (const plan of row.trace.plans) {
				if (!counted(plan.seat)) continue;
				for (const table of g.reason ? [complete] : [complete, observations]) {
					count(table[row.sides[plan.seat - 1]].planner, plan.fallback ?? "planned");
				}
			}
		}
		const mean = list => list.length ? list.reduce((sum, x) => sum + x, 0) / list.length : null;
		const assignedA = mean(points.A), assignedB = mean(points.B);
		if (g.assignedDelta != null) assert.equal(assignedB - assignedA, g.assignedDelta);
		const changed = g.assignedDelta == null ? null : legs[0].ending.seats.flatMap((s, j) =>
			s.outcome === legs[1].ending.seats[j].outcome ? [] : [j + 1]);
		if (changed?.length) audit.changedWinners++;
		if (g.assignedDelta) audit.changedOutcomes++;
		const [l, r] = legs.map(row => row.decisions?.find(v => v.index === d.firstAction?.index)?.common ?? []);
		const differences = new Set();
		for (let j = 0; j < Math.max(l.length, r.length); j++) {
			if (JSON.stringify(l[j]) !== JSON.stringify(r[j])) {
				for (const item of [l[j], r[j]]) if (item) differences.add(item[0]);
			}
		}
		groups.push({
			group, seed, consumers: [...differences].sort().join("|"), leg0: fixtures[i * 2].sides.join(""),
			...(historical ? {
				exploratoryIssue: extra.diagnosis.issue, exploratoryStatus: extra.diagnosis.status,
				originalIssue: initial.diagnosis.issue, originalReason: initial.reason, originalStatus: initial.diagnosis.status, originalDelta: initial.delta,
			} : {
				seat: d.firstAction?.seat, event: d.firstAction?.eventIndex, round: d.firstAction?.round,
				leg0Status: legs[0].status, leg1Status: legs[1].status,
				fallbackAt: d.firstFallback?.index ?? (d.status === "fallback" ? d.detail?.at?.index : undefined),
				engineEvent0: d.firstEngineDifference?.[0]?.[0], engineEvent1: d.firstEngineDifference?.[1]?.[0],
			}),
			reason: g.reason, status: d.status, issue: d.issue,
			firstModule: d.firstModule?.index, firstScore: d.firstScore?.index, firstAction: d.firstAction?.index,
			changed, assignedA, assignedB, delta: g.delta, assignedDelta: g.assignedDelta,
		});
	}
	assert.equal(observations.A.seats, totals.A.n);
	assert.equal(observations.B.seats, totals.B.n);
	assert.ok(config.adaptation || !audit.jinLegSeats);
	const completeTotals = { A: summarize(seats.A), B: summarize(seats.B) };
	if (sensitivity.n) {
		assert.ok(Math.abs(completeTotals.B.points - completeTotals.A.points - sensitivity.delta) < 1e-10);
	}
	const deltas = groups.filter(g => !g.reason).map(g => g.delta);
	const budget = config.aa ? null : pilotBudget(deltas, report.elapsedMs, bytes, groups.length);
	const originalDeltas = original.groups.filter(g => !g.reason).map(g => g.delta);
	const completeBudget = config.aa ? null : pilotBudget(groups.filter(g => g.assignedDelta != null).map(g => g.assignedDelta),
		report.elapsedMs, bytes, groups.length);
	const primary = {
		validPairs: original.validPairs, missing: original.missing, reasons: original.reasons, delta: original.delta,
		interval: original.intervals?.points.interval, totals: original.totals, conclusion: original.conclusion,
		budget: config.aa ? null : pilotBudget(originalDeltas, report.elapsedMs, bytes, groups.length),
	};
	assert.deepEqual(original.sensitivity, sensitivity);
	return {
		config: { mode: config.mode, deck: config.deck, seed: config.seed, aa: config.aa, games: config.games },
		validPairs, missing, reasons, biased, verified, conclusion, delta, interval: intervals?.points.interval,
		byFaction: config.aa ? null : factionRates(seats, groups.filter(g => g.assignedDelta != null).map(g => g.group)),
		primary, sensitivity, completeBudget, complete, completeTotals, audit, observations, totals, budget, groups, bytes,
		...(historical ? { postHoc: { n: exploratory.validPairs, delta: exploratory.delta, interval: exploratory.intervals?.points.interval,
			reasons: exploratory.reasons, totals: exploratory.totals } } : { clock: config.plannerClock }),
		elapsedMs: report.elapsedMs,
		manifestSha256: digest(await readFile(join(dir, "manifest.json"))), legsSha256: hashes.digest("hex"),
	};
}

export async function summarizePilot(root) {
	const plan = await json(join(root, "plan.json"));
	const study = [design, integratedDesign, previousDesign].find(d => d.id === plan.design.id);
	assert.ok(study, "Unknown pilot design");
	const current = study !== design;
	const { build, browser } = Object.values(plan.batches)[0];
	assert.ok(!build.dirty && build.commit === build.buildCommit && build.fingerprint);
	assert.deepEqual(plan, await freeze(build, browser, study));
	const roster = await loadPublicRoster();
	const jin = new Set(roster.filter(r => [r.group, ...r.doubleGroup].includes("jin")).map(r => r.id));
	const batches = {};
	for (const [key, manifest] of Object.entries(plan.batches)) {
		batches[key] = await analyse(join(root, key), manifest, jin);
	}
	if (current) {
		const aaPass = {};
		for (const clock of ["frozen", "wall"]) {
			aaPass[clock] = Object.entries(batches).filter(([key, b]) => b.config.aa && key.endsWith(clock))
				.every(([, b]) => b.audit.diagnoses.identical === b.config.games / 2 && b.validPairs === b.config.games / 2);
		}
		return { design: study, build, browser, protocol, aaPass, batches };
	}
	const originalAAPass = Object.values(batches).filter(b => b.config.aa).every(b => b.primary.validPairs === design.aaMinimum);
	const aaPass = Object.values(batches).filter(b => b.config.aa).every(b =>
		b.audit.diagnoses.identical === design.aaMinimum && b.validPairs === design.aaMinimum);
	return { design, build, browser, protocol, originalAAPass, aaPass, batches };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
	const csv = process.argv[3] === "--ledger", camps = process.argv[3] === "--factions";
	if (process.argv.length !== (csv || camps ? 4 : 3)) throw Error("Expected one complete pilot directory and optional --ledger or --factions");
	const report = await summarizePilot(process.argv[2]);
	if (csv) process.stdout.write(ledger(report));
	else if (camps) process.stdout.write(factions(report));
	else console.log(JSON.stringify(report, null, 2));
}

// Safe for version control. No hands, unrevealed general IDs, event payloads
// or machine paths. Capture all assignments, including refused pairs.
export function ledger(report) {
	const current = [integratedDesign.id, previousDesign.id].includes(report.design?.id);
	const fields = ["group", "seed", "leg0",
		...(current ? ["leg0Status", "leg1Status"] : ["originalReason", "originalIssue", "originalStatus", "originalDelta"]),
		"reason", "status", "issue", "firstModule", "firstScore", "firstAction",
		...(current ? ["seat", "round", "event", "fallbackAt", "engineEvent0", "engineEvent1"] : []),
		"consumers", "changed", "assignedA", "assignedB", "delta", "assignedDelta",
		...(current ? [] : ["exploratoryStatus", "exploratoryIssue"])];
	const rows = [["batch", ...fields].join(",")];
	for (const [batch, { groups }] of Object.entries(report.batches)) {
		for (const group of groups) {
			const data = fields.map(key => key === "changed" ? group.changed?.join("|") : group[key]);
			rows.push([batch, ...data].join(","));
		}
	}
	return rows.join("\n") + "\n";
}

export function factions(report) {
	const ids = [integratedDesign.id, previousDesign.id].includes(report.design?.id) ? { A: "B1", B: "B2" } : { A: "A0", B: "B1" };
	const rows = ["batch,faction,strategy,groups,seats,wins,rate,low,high"];
	for (const [batch, result] of Object.entries(report.batches)) {
		for (const [name, sides] of Object.entries(result.byFaction ?? {})) {
			for (const [key, s] of Object.entries(sides)) {
				rows.push([batch, name, ids[key], s.groups, s.n, s.wins, s.rate,
					s.interval?.[0], s.interval?.[1]].join(","));
			}
		}
	}
	return rows.join("\n") + "\n";
}
