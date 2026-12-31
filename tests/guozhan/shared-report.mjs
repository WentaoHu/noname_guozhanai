import { predict } from "../../apps/core/mode/guozhan/src/ai/knowledge/model.js";
import { gameExperiment } from "./ai-report.mjs";
import { readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";
import { isDeepStrictEqual } from "node:util";
import { loadPublicRoster } from "./public-roster.mjs";
import { summarizeCoverage } from "./summary.mjs";
import { predictShan } from "./harness/observe.mjs";

const names = ["stability", "pool", "skills", "reveal", "identity", "response"];
const hash = bytes => createHash("sha256").update(bytes).digest("hex");

export async function sealReports(output, requested, settings) {
	const files = ["summary.json", ...Array.from({ length: requested }, (_, i) => "game-" + (i + 1) + ".json")];
	files.push("ai-report.json");
	const digests = {};
	for (const file of files) digests[file] = hash(await readFile(join(output, file)));
	await writeFile(join(output, "observed.json"), JSON.stringify({ requested, settings, digests }, null, 2));
}

export function evaluate(game, settings, roster) {
	const result = {};
	const obs = game.observations;
	const check = (name, rows, validate) => {
		const failures = [], missing = [];
		const list = Array.isArray(rows) ? rows : [];
		let judged = 0;
		for (const row of list) {
			try {
				const valid = validate(row);
				if (valid == null) missing.push(row.index);
				else {
					judged++;
					if (!valid) failures.push(row.index);
				}
			} catch {
				failures.push(row?.index);
			}
		}
		const status = failures.length ? "fail" : !Array.isArray(rows) || missing.length ? "missing" :
			!list.length ? "no-opportunity" : "pass";
		result[name] = { status, opportunities: list.length, judged, failures, missing };
	};
	check("stability", [game], r => r.status === "finished" && r.state?.over && !!r.state.ending &&
		!r.errors.length && !r.resourceErrors && r.exceptionCount === 0 && r.state.events === obs.events && obs.pending === 0);
	check("pool", [game], r => {
		const jin = settings.packs.includes("guozhan_hanjin_jin");
		const expected = roster.filter(row => settings.packs.includes(row.pack) &&
			(jin || (row.group !== "jin" && !row.doubleGroup.includes("jin")))).map(row => row.id).sort();
		const seats = r.seats.flat();
		return r.deck.exact && r.deck.actual > 0 && r.deck.actual === r.deck.declared &&
			r.deck.mode === settings.deck && obs.mode === settings.deck &&
			obs.adaptation === settings.adaptation && r.deck.adaptation === (settings.deck === "hanjin" && settings.adaptation) &&
			obs.jin === jin && (!jin || settings.deck === "hanjin" && settings.adaptation) &&
			isDeepStrictEqual(obs.packs, settings.packs) && isDeepStrictEqual(obs.pool, expected) &&
			seats.length === 16 && new Set(seats).size === 16 && seats.every(id => expected.includes(id));
	});
	check("skills", game.seats?.flat().map(id => ({ id, index: id })), ({ id }) => {
		const row = roster.find(r => r.id === id);
		if (!row || !game.skills?.[id]) return null;
		return row.skills.every(skill => {
			const sample = game.skills[id][skill.id];
			return sample && Number.isInteger(sample.uses) && sample.uses >= 0 &&
				(sample.offers == null && sample.declines == null || Number.isInteger(sample.offers) &&
					Number.isInteger(sample.declines) && sample.declines >= 0 && sample.offers >= sample.declines);
		});
	});
	check("reveal", obs?.reveals, row => {
		if (row.choice == null) return null;
		return isDeepStrictEqual(row.legal, row.controls) && row.legal.includes(row.choice);
	});
	check("identity", obs?.identities, row => {
		const p = Object.values(row.probabilities);
		if (!row.actual || row.actual === "unknown") return null;
		if (!p.length || !Object.hasOwn(row.probabilities, row.actual)) return false;
		return p.every(x => Number.isFinite(x) && x >= 0 && x <= 1) &&
			Math.abs(p.reduce((a, b) => a + b, 0) - 1) < 1e-6 &&
			(row.group === "unknown" || Object.hasOwn(row.probabilities, row.group));
	});
	check("response", obs?.responses, row => {
		if (typeof row.held !== "boolean" || typeof row.played !== "boolean") return null;
		if (row.model) {
			const { evidence, pHeld, pPlay } = row.model;
			if (!evidence || Object.keys(evidence).some(key =>
				!["n", "physical", "usable", "h", "held", "ready", "substitute", "misses", "blocked", "voluntary", "quietTurns"].includes(key))) return false;
			const replay = predict(evidence);
			if (replay.pHeld !== pHeld || replay.pPlay !== pPlay ||
				![pHeld, pPlay].every(n => Number.isFinite(n) && n >= 0 && n <= 1)) return false;
		}
		return Object.keys(row.visible).sort().join() === "hand,known" && Number.isSafeInteger(row.visible.hand) && Array.isArray(row.visible.known) &&
			row.visible.known.every(name => typeof name === "string") &&
			row.visible.hand >= row.visible.known.length &&
			Number.isFinite(row.forecast) && row.forecast === predictShan(row.visible) &&
			row.forecast >= 0 && row.forecast <= 1;
	});
	return result;
}

export async function inspectBatch(output) {
	const read = async file => readFile(join(output, file));
	const { settings, requested, digests } = JSON.parse(await read("observed.json"));
	async function checked(file) {
		const bytes = await read(file);
		if (hash(bytes) !== digests[file]) throw Error("Report digest mismatch: " + file);
		return JSON.parse(bytes);
	}
	const summary = await checked("summary.json");
	if (!Number.isSafeInteger(requested) || requested < 1 || summary.requested !== requested) throw Error("Incomplete batch");
	const ai = await checked("ai-report.json");
	if (!settings.experiment || ai.games.length !== requested ||
		!settings.build?.commit || !settings.build.fingerprint || settings.build.commit !== settings.build.buildCommit ||
		!isDeepStrictEqual(ai.build, settings.build) || !isDeepStrictEqual(ai.experiment, settings.experiment) ||
		!isDeepStrictEqual(ai.settings.packs, settings.packs) || ai.settings.deck !== settings.deck ||
		ai.settings.adaptation !== settings.adaptation || ai.settings.browser.version !== settings.browserVersion) {
		throw Error("Incompatible batch settings");
	}
	const roster = await loadPublicRoster();
	const ids = new Set(), games = [], checks = [];
	for (let index = 1; index <= requested; index++) {
		const file = "game-" + index + ".json";
		const game = await checked(file);
		if (index !== game.index || !game.reportId || ids.has(game.reportId)) throw Error("Duplicate or mismatched game: " + file);
		ids.add(game.reportId);
		const leg = ai.games[index - 1];
		if (leg.index !== index || !isDeepStrictEqual(leg.options, gameExperiment(settings.experiment, index)) ||
			leg.options.compare || !isDeepStrictEqual(leg.packs, settings.packs) ||
			!isDeepStrictEqual(leg.pool, game.observations?.pool) || !isDeepStrictEqual(leg.deckAudit, game.deck)) {
			throw Error("Incompatible simulation: " + file);
		}
		games.push(game);
		const verdicts = evaluate(game, settings, roster);
		checks.push({ file, reportId: game.reportId, verdicts });
	}
	const coverage = summarizeCoverage(games, roster);
	if (!isDeepStrictEqual(JSON.parse(JSON.stringify(coverage)), summary.coverage)) throw Error("Inconsistent coverage");
	const result = {
		settings, requested, checks, targets: {},
		absent: coverage.unplayed, skills: coverage.statusCounts,
		poolSize: games[0].observations.pool.length,
		played: coverage.played, skillIds: coverage.uniqueRecorded,
	};
	for (const name of names) {
		const rows = checks.map(c => c.verdicts[name]);
		const sum = key => rows.reduce((n, row) => n + row[key], 0);
		const opportunities = sum("opportunities");
		const status = rows.some(r => r.status === "fail") ? "fail" : rows.some(r => r.status === "missing") ?
			"missing" : opportunities ? "pass" : "no-opportunity";
		result.targets[name] = { status, opportunities, judged: sum("judged"),
			failed: rows.flatMap(r => r.failures).length, missing: rows.flatMap(r => r.missing).length,
			noOpportunity: rows.filter(r => r.status === "no-opportunity").length };
	}
	const skills = coverage.rows.filter(row => row.appearances).flatMap(r => r.skills);
	result.activation = {
		used: skills.reduce((n, row) => n + (row.uses ?? 0), 0),
		offered: skills.reduce((n, row) => n + (row.offers ?? 0), 0),
		declined: skills.reduce((n, row) => n + (row.declines ?? 0), 0),
		unmeasured: skills.filter(row => row.offers == null).length,
	};
	const responses = games.flatMap(g => g.observations?.responses ?? []).filter(r => typeof r.played === "boolean");
	const identities = games.flatMap(g => g.observations?.identities ?? []).filter(r => r.actual && !r.known);
	const mean = (rows, score) => rows.length ? rows.reduce((n, row) => n + score(row), 0) / rows.length : null;
	const forecasts = responses.filter(r => r.model);
	result.ai09 = {
		samples: forecasts.length, unavailable: responses.length - forecasts.length,
		handBrier: mean(forecasts, r => (r.model.pHeld - Number(r.held)) ** 2),
		playBrier: mean(forecasts, r => (r.model.pPlay - Number(r.played)) ** 2),
	};
	result.response = { n: responses.length, held: responses.filter(r => r.held).length, played: responses.filter(r => r.played).length,
		handBrier: mean(responses, r => (r.forecast - Number(r.held)) ** 2),
		playBrier: mean(responses, r => (r.forecast - Number(r.played)) ** 2) };
	result.identity = { n: identities.length, estimates: identities.filter(r => r.group !== "unknown").length,
		brier: mean(identities, r => 1 - 2 * (r.probabilities?.[r.actual] ?? 0) + Object.values(r.probabilities ?? {}).reduce((s, p) => s + p * p, 0)) };
	return result;
}

export async function checkBatch(output, target) {
	if (!output || (target != null && !names.includes(target))) throw Error("Expected batch directory and optional target: " + names.join(", "));
	const result = await inspectBatch(output);
	await writeFile(join(output, target ? target + ".json" : "shared.json"), JSON.stringify(result, null, 2));
	for (const [name, row] of Object.entries(result.targets)) {
		if (target && target !== name) continue;
		console.log(name, row);
		if (row.status !== "pass") process.exitCode = 1;
	}
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
	await checkBatch(...process.argv.slice(2));
}
