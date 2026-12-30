import { randomBytes, createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { strategies, strategyFor } from "./harness/ai-experiment.mjs";

export function parseExperiment(values, count) {
	const strategy = values.strategy ?? "baseline";
	const compare = values.compare ?? null;
	if (!Object.hasOwn(strategies, strategy) || (compare !== null && !Object.hasOwn(strategies, compare))) {
		throw Error("Unknown strategy; available: " + Object.keys(strategies).join(", "));
	}
	if (compare && (compare === strategy || count % 2)) throw Error("--compare requires distinct strategies and an even game count");
	if (values.seed != null && (!/^\d+$/.test(values.seed) || Number(values.seed) > 0xffffffff)) {
		throw Error("--seed must be an unsigned 32-bit integer");
	}
	if (values.seed == null && !values["trace-ai"] && values.strategy == null && !compare) return null;
	return {
		seed: values.seed == null ? randomBytes(4).readUInt32LE() : Number(values.seed),
		strategy, compare, trace: Boolean(values["trace-ai"] || compare),
	};
}

// Derive independent game seeds from index rather than execution order.
export function gameExperiment(experiment, index) {
	if (!experiment) return null;
	const pair = experiment.compare ? Math.ceil(index / 2) : index;
	const seed = (experiment.seed + Math.imul(pair - 1, 0x9e3779b9)) >>> 0;
	return { ...experiment, seed, pair, leg: experiment.compare ? (index - 1) % 2 : 0 };
}

// The build fingerprint covers executable JS in the built tree, not images/audio.
// SHA may be absent in an exported checkout. A dirty checkout is explicitly flagged.
export async function experimentBuild(root = "dist/web") {
	const digest = createHash("sha256");
	const files = (await readdir(root, { recursive: true, withFileTypes: true }))
		.filter(file => file.isFile() && /\.(?:m?js|json|html)$/.test(file.name))
		.map(file => join(file.parentPath, file.name)).sort();
	for (const file of files) {
		digest.update(file.slice(root.length).replaceAll("\\", "/") + "\0");
		digest.update(await readFile(file));
		digest.update("\0");
	}
	let commit = null, dirty = null;
	try {
		commit = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
		dirty = Boolean(execFileSync("git", ["status", "--porcelain"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim());
	} catch { /* An exported checkout has no Git metadata. */ }
	const manifest = await readFile(join(root, "build-version.json"), "utf8").then(JSON.parse).catch(() => null);
	return { commit, dirty, buildCommit: manifest?.commit ?? null, fingerprint: digest.digest("hex"), files: files.length };
}

export function openingKey(opening) {
	if (!opening?.seats?.length || !opening.pile || opening.firstSeat == null || opening.seats.some(seat => !seat.hand || !Array.isArray(seat.candidates))) return null;
	return JSON.stringify({
		seats: opening.seats.map(({ seat, main, deputy, hand, candidates }) => [seat, main, deputy, hand, candidates]),
		firstSeat: opening.firstSeat, activeFactions: opening.activeFactions, pile: opening.pile,
	});
}

// Compare choices, rather than score/timing/strategy tags, which are expected
// to differ. A missing suffix in a partial or truncated trace is not divergence.
function decisionKey(d) {
	return JSON.stringify([d.seat, d.kind, d.event, d.eventIndex, d.skill, d.parent, d.round, d.phase, d.accepted ?? null, d.selected]);
}

export function firstDivergence(a, b) {
	const aKey = openingKey(a.opening), bKey = openingKey(b.opening);
	if (!aKey || !bKey) return { status: "unknown-opening" };
	if (aKey !== bKey) return { status: "opening-mismatch", a: a.opening, b: b.opening };
	const left = a.decisions ?? [], right = b.decisions ?? [];
	if (!a.options.trace || !b.options.trace) return { status: "untraced" };
	const shared = Math.min(left.length, right.length);
	for (let i = 0; i < shared; i++) {
		if (decisionKey(left[i]) !== decisionKey(right[i])) {
			return { status: "decision", index: i + 1, a: left[i], b: right[i] };
		}
	}
	if (!a.clean || !b.clean || a.omitted || b.omitted) return { status: "partial" };
	if (left.length !== right.length) return { status: "decision", index: shared + 1, a: left[shared] ?? null, b: right[shared] ?? null };
	return { status: "no-recorded-difference" };
}

function normalizeGame(report, options) {
	const experiment = report.experiment ?? {};
	const clean = report.status === "finished" && !report.errors?.length && !report.exceptionCount;
	// Result from the local player's point of view is not an all-seat result.
	const ending = experiment.ending;
	const assignments = experiment.opening?.seats ?? Array.from({ length: 8 }, (_, i) => ({ seat: i + 1, main: null, deputy: null, strategy: strategyFor(options, i + 1) }));
	const seats = assignments.map(seat => ({
		...seat, identity: ending?.seats.find(s => s.seat === seat.seat)?.identity ?? null,
		calls: (experiment.calls ?? []).filter(call => call.seat === seat.seat),
		assignedEffectiveCalls: (experiment.calls ?? []).filter(call => call.seat === seat.seat &&
			call.stage === "in-game" && call.policy.id === seat.strategy.id && call.policy.version === seat.strategy.version &&
			["chooseButton", "chooseCard", "chooseTarget"].includes(call.kind)).reduce((sum, call) => sum + call.effectiveCalls, 0),
		outcome: clean ? ending?.seats.find(s => s.seat === seat.seat)?.outcome ?? "unknown" : "unknown",
	}));
	const policyChecks = [...new Set(seats.map(seat => seat.strategy.id))].map(id => ({ id,
		effectiveCalls: seats.filter(seat => seat.strategy.id === id).reduce((sum, seat) => sum + seat.assignedEffectiveCalls, 0),
	}));
	return {
		index: report.index, options, status: report.status, clean, policyChecks,
		engineVersion: experiment.engineVersion ?? null, packs: experiment.packs ?? null, pool: experiment.pool ?? null,
		opening: experiment.opening ?? null,
		winnerSeat: clean ? ending?.winnerSeat ?? null : null, seats,
		decisions: experiment.decisions ?? [], omitted: experiment.omitted ?? 0,
		actionSequence: experiment.actionSequence ?? null,
		playDigest: createHash("sha256").update(JSON.stringify(report.cardHistory ?? [])).digest("hex"),
		calls: experiment.calls ?? [], errors: report.errors ?? [],
		errorContexts: report.experimentErrors ?? [], lastAudit: report.state ?? null, deckAudit: report.deck ?? null,
		errorCount: report.errors?.reduce((sum, e) => sum + e.count, 0) ?? 0,
		exceptionCount: report.exceptionCount ?? 0,
	};
}

function distribution(values) {
	const sorted = values.slice().sort((a, b) => a - b);
	const percentile = p => sorted.length ? sorted[Math.ceil(sorted.length * p) - 1] : null;
	return { samples: sorted.length, p50: percentile(0.5), p95: percentile(0.95), max: sorted.at(-1) ?? null };
}

export function summarizeExperiment(experiment, build, settings, reports) {
	const games = reports.map(report => normalizeGame(report, gameExperiment(experiment, report.index))).sort((a, b) => a.index - b.index);
	const pairs = [];
	if (experiment.compare) {
		const groups = new Map();
		for (const game of games) {
			if (!groups.has(game.options.pair)) groups.set(game.options.pair, []);
			groups.get(game.options.pair).push(game);
		}
		for (const [pair, group] of groups) {
			const [a, b] = group;
			if (!b) {
				pairs.push({ pair, games: [a.index], comparable: false, firstDivergence: { status: "missing-leg" } });
				continue;
			}
			const divergence = firstDivergence(a, b);
			const comparable = Boolean(a.clean && b.clean && openingKey(a.opening) && openingKey(a.opening) === openingKey(b.opening));
			pairs.push({ pair, games: [a.index, b.index], comparable, firstDivergence: divergence });
		}
	}
	const elapsed = games.flatMap(game => game.decisions.map(entry => entry.elapsedMs)).filter(Number.isFinite);
	const recording = games.flatMap(game => game.decisions.map(entry => entry.recordingMs)).filter(Number.isFinite);
	const completeOpenings = pairs.filter(pair => !["missing-leg", "unknown-opening"].includes(pair.firstDivergence.status));
	const matchedOpenings = completeOpenings.filter(pair => pair.firstDivergence.status !== "opening-mismatch");
	const localized = pairs.filter(pair => pair.firstDivergence.status === "decision" && pair.firstDivergence.a && pair.firstDivergence.b);
	const metrics = {
		openings: { matched: matchedOpenings.length, comparable: completeOpenings.length, pairs: pairs.length,
			rate: completeOpenings.length ? matchedOpenings.length / completeOpenings.length : null },
		divergences: { localized: localized.length, observed: pairs.filter(pair => pair.firstDivergence.status === "decision").length },
		decisionMs: distribution(elapsed), recordingMs: distribution(recording),
	};

	return {
		schemaVersion: 1, replay: "same-build-rerun-only", build, settings, experiment, games, pairs, metrics,
		notes: [
			"Seat is the original game.players index (1-based), not turn order.",
			"Only original engine score callbacks are recorded; unsupported direct AI paths may be absent.",
			"Per-seat outcomes are diagnostic data only, not a win-rate comparison; unknowns are not losses.",
			"Recorded timing includes real engine selection; recordingMs measures only instrumented trace construction, not disk I/O.",
			"Comparisons are within the same build and opening only, not cross-version replays.",
		],
	};
}

