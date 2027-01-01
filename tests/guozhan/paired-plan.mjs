import { DEFAULT_MS, NODE_LIMIT } from "../../apps/core/mode/guozhan/src/ai/planner/search.js";
import { commonPolicy } from "./common-refs.mjs";
import { resolveFocus } from "./paired-refs.mjs";
import { createHash } from "node:crypto";
import { gameExperiment } from "./ai-report.mjs";
import { createRandomStreams } from "./harness/ai-experiment.mjs";
import { pairedPolicies } from "./harness/paired-policies.mjs";
import { publicPacks, loadPublicRoster } from "./public-roster.mjs";

export function assignmentsForMode(mode, seed, group) {
	const seats = Array.from({ length: 8 }, (_, i) => i + 1);
	if (mode === "focal") {
		const focus = (group - 1) % 8 + 1;
		return [seats.map(() => "A"), seats.map(s => s === focus ? "B" : "A")];
	}
	if (mode !== "mixed") throw Error("Expected focal or mixed");
	// Sample without replacement, independently of the engine streams.
	const random = createRandomStreams(seed).random;
	const first = seats.map(() => "A");
	for (let n = 0; n < 4; n++) first[seats.splice(Math.floor(random() * seats.length), 1)[0] - 1] = "B";
	return [first, first.map(side => side === "A" ? "B" : "A")];
}

export async function pairedPlan(values, parallel) {
	const { mode, stage = "play", deck = "normal", aa = false } = values;
	const refs = values.baseline != null || values.candidate != null;
	if (refs && (!values.baseline || !values.candidate || values.strategy || values.compare || stage !== "play")) {
		throw Error("Use both --baseline and --candidate for scoreTarget, without adapter flags");
	}
	const revisions = refs && { A: resolveFocus(values.baseline), B: resolveFocus(values.candidate) };
	const strategy = revisions?.A?.id ?? values.strategy ?? "baseline";
	const compare = revisions?.B?.id ?? values.compare ?? (aa ? strategy : stage === "draft" ? "draft-base" : "low-positive");
	const games = Number(values.games), offset = Number(values.offset ?? 0), seed = Number(values.seed ?? 521);
	const timeout = Number(values.timeout ?? 180000);
	if (values.only != null || !Number.isSafeInteger(games) || games < 2 || games % 2 ||
		!Number.isSafeInteger(offset) || offset < 0 || offset + games / 2 > 2 ** 32 ||
		seed !== (seed >>> 0) || !Number.isSafeInteger(timeout) || timeout < 1 || timeout > 2147483647) {
		throw Error("Expected an even --games count, uint32 seed, valid offset and timeout");
	}
	if (!["normal", "hanjin", "hanjin_shibei"].includes(deck) || (values["no-adaptation"] && deck !== "hanjin")) throw Error("Invalid deck or adaptation");
	const adaptation = deck === "hanjin" && !values["no-adaptation"];
	const packs = values.packs ?? "public";
	if (!["public", "public-jin"].includes(packs) || (packs === "public-jin" && !adaptation)) throw Error("public-jin requires hanjin with adaptation");
	const selected = publicPacks.filter(id => packs === "public-jin" || id !== "guozhan_hanjin_jin");
	const roster = await loadPublicRoster();
	const pool = roster.filter(r => packs === "public-jin" || ![r.group, ...r.doubleGroup].includes("jin")).map(r => r.id).sort();
	const b2Host = values["b2-host"] || compare === "B2";
	const common = [strategy, compare].some(id => ["A0", "B1", "B2"].includes(id));
	if (b2Host && (!common || (aa ? !["B1", "B2"].includes(strategy) : strategy !== "B1" || compare !== "B2"))) {
		throw Error("Integrated host requires B1 vs B2 or same-version checks");
	}
	if (common && (stage !== "play" || refs)) throw Error("Common AI requires paired play");
	const registry = pairedPolicies();
	const ids = { A: strategy, B: compare };
	const policies = revisions || Object.fromEntries(Object.entries(ids).map(([side, id]) => {
		if (common) return [side, commonPolicy(id, b2Host, values.previousPilot)];
		const { version, decide } = registry.resolvePolicy(id);
		if (!(stage === "draft" ? ["baseline", "draft-base"] : stage === "play" ? ["baseline", "low-positive", "low-card"] : []).includes(id)) {
			throw Error("Unsupported stage or missing strategy adapter for " + stage + ": " + id);
		}
		return [side, { id, version, source: createHash("sha256").update(decide.toString()).digest("hex") }];
	}));
	const same = b2Host ? strategy === compare : policies.A.source === policies.B.source;
	if (same !== aa || (aa && strategy !== compare)) throw Error("Expected distinct implementations or explicit --aa");
	const shadow = !common && !values["no-shadow"];
	const plannerClock = values["wall-clock"] ? "wall" : "frozen";
	const config = { ...(b2Host && (values.previousPilot ? { plannerMs: 20, nodes: 768, speed: "vvfast", aiPlayDelay: "off" } :
		{ plannerMs: DEFAULT_MS, nodes: NODE_LIMIT, speed: "vvfast", aiPlayDelay: "instant" })), ...(common && { common: true }), plannerClock, mode, stage, strategy, compare, aa, shadow, games, offset, seed, deck, adaptation, packs, selected, pool, timeout, parallel, policies };
	const versions = refs ? " --baseline " + policies.A.commit + " --candidate " + policies.B.commit
		: " --strategy " + strategy + " --compare " + compare + (b2Host ? " --b2-host" : "");
	const fixtures = [];
	for (let group = offset + 1; group <= offset + games / 2; group++) {
		const groupSeed = gameExperiment({ seed }, group).seed;
		const rerun = "node tests/guozhan/benchmark.mjs --mode " + mode + " --games 2 --offset " + (group - 1) +
			" --stage " + stage + " --seed " + seed + versions +
			" --deck " + deck + " --packs " + packs + (values["no-adaptation"] ? " --no-adaptation" : "") +
			(aa ? " --aa" : "") + (shadow ? "" : " --no-shadow") + (values["wall-clock"] ? " --wall-clock" : "") + " --timeout " + timeout + " --parallel " + parallel;
		for (const [leg, sides] of assignmentsForMode(mode, groupSeed, group).entries()) {
			fixtures.push({ group, leg, seed: groupSeed, sides, assignments: sides.map(s => ids[s]), rerun });
		}
	}
	return { config, fixtures };
}
