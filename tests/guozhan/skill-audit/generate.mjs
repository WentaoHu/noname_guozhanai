import { readFile, writeFile, readdir, mkdir } from "node:fs/promises";
import { join } from "node:path";
import assert from "node:assert/strict";
import { loadPublicRoster, publicPacks } from "../public-roster.mjs";
import { summarizeCoverage } from "../summary.mjs";
import { reviews } from "../../../docs/ai/ranking-data.mjs";
import { validate } from "../../../docs/ai/ranking-tools.mjs";
import { cases, skills } from "./cases.mjs";
import { opportunities } from "./audit.mjs";

const input = "test-results/ai-02e", out = "docs/ai/skill-audit";
const read = async file => JSON.parse(await readFile(file, "utf8"));
const lines = (name, rows) => writeFile(join(out, name + ".jsonl"), rows.map(row => JSON.stringify(row)).join("\n") + "\n");
const sorted = a => [...a].sort();
const roster = await loadPublicRoster();
const registry = await read(input + "/registry.json");
validate(reviews, roster);
assert.equal(roster.length, 238);
assert.deepEqual(registry.generals, roster.map(({ id, pack, group, doubleGroup, skills }) =>
	({ id, pack, factions: doubleGroup.length ? doubleGroup : [group], skills: skills.map(s => s.id) })));
assert.equal(registry.generals.filter(g => g.factions.includes("jin")).length, 48);

async function naturalSamples(dir) {
	const { build, settings, experiment, games } = await read(join(dir, "ai-report.json"));
	assert.equal(settings.deck, "hanjin");
	assert.equal(settings.adaptation, true);
	assert.deepEqual(sorted(settings.packs), sorted(publicPacks));
	assert.ok(games.length && new Set(games.map(g => g.index)).size === games.length);
	const samples = [];
	for (const game of games) {
		const { index, deckAudit, clean, pool, decisions, omitted, seats } = game;
		assert.ok(clean && deckAudit.exact && deckAudit.adaptation);
		assert.deepEqual(sorted(pool), sorted(roster.map(g => g.id)));
		const legacy = await read(join(dir, "game-" + index + ".json"));
		assert.equal(legacy.index, index);
		assert.deepEqual(legacy.deck, deckAudit);
		assert.deepEqual(legacy.seats, seats.map(s => [s.main, s.deputy]));
		const { coverageVersion, skills, reportId } = legacy;
		samples.push({ index, reportId, deckAudit, seats: legacy.seats, coverageVersion, skills,
			callbacks: decisions.length, omitted, windows: null });
	}
	// Keep exact attributed counters and provenance, never convert callbacks
	// into windows. One report per invocation prevents pooling across builds.
	return { build, settings, experiment, samples };
}

await mkdir(out, { recursive: true });
const naturalFile = out + "/natural.json";
if (process.argv[2]) await writeFile(naturalFile, JSON.stringify(await naturalSamples(process.argv[2]), null, 2) + "\n");
const { samples } = await read(naturalFile);
const { rows } = summarizeCoverage(samples, roster);
const fixed = [], absent = [], runs = [];
const times = await read(input + "/times.json");
for (const [game, scenario] of cases) {
	const { events, randomCalls } = await read(join(input, game + ".json"));
	const [offMs, onMs] = times[game];
	runs.push({ game, seed: scenario.seed, deck: "normal", bots: scenario.bots, offMs, onMs, randomCalls });
	const skill = skills[game[0]];
	const opportunitiesHere = opportunities(game, skill, events);
	if (!opportunitiesHere.length) {
		const phase = events.find(e => e.available === false);
		assert.ok(phase && game === "H3", "No verified window for " + game);
		absent.push({ game, skill, seat: phase.seat, event: phase.id, reason: "no-opportunity" });
	}
	for (const row of opportunitiesHere) {
		assert.ok(row.legal);
		const { main, vice } = scenario.players[row.seat - 1];
		const owners = roster.filter(r => [main, vice].includes(r.id) && r.skills.some(s => s.id === skill));
		assert.equal(owners.length, 1);
		fixed.push({ owner: owners[0].id, seed: scenario.seed, ...row });
	}
}
await lines("runs", runs);
await lines("windows", fixed);
await lines("no-window", absent);

// Keep references separate from assertions. A title match is only a discovery
// hint and requires a matching owner in the fixture, never a name-only join.
const refs = [], definitions = Object.values(registry.skills);
for (const file of (await readdir("tests/guozhan/skills", { recursive: true })).sort()) {
	if (!file.endsWith(".test.mjs")) continue;
	const path = file.replaceAll("\\", "/");
	const { scenarios } = await import("../skills/" + path);
	for (const [i, scenario] of scenarios.entries()) {
		const expected = [scenario.expect, ...Object.values(scenario.expectSeats ?? {})];
		const assertions = new Set(expected.flatMap(e => Object.keys(e?.skills ?? {})));
		const players = new Set(scenario.players.flatMap(p => [p.main, p.vice]));
		const titles = roster.filter(r => players.has(r.id)).flatMap(r => r.skills)
			.filter(s => s.name !== s.id && scenario.name.includes(s.name)).map(s => s.id);
		const ids = new Set([...assertions, ...titles]);
		for (const decision of scenario.decisions ?? []) if (decision.skill) ids.add(decision.skill);
		const hits = [...ids].filter(id => registry.skills[id]);
		if (!hits.length) continue;
		const n = refs.push({ file: path, index: i + 1, name: scenario.name, bots: scenario.bots ?? false });
		for (const id of hits) {
			const link = assertions.has(id) ? "assertions" : "references";
			(registry.skills[id][link] ??= []).push(n);
		}
	}
}

const recordedEvents = new Map();
for (const { skills } of rows) for (const sample of skills) {
	for (const [id, n] of Object.entries(sample.events)) recordedEvents.set(id, (recordedEvents.get(id) ?? 0) + n);
}
const generals = rows.map(({ id, pack, name, appearances, skills: list }, i) => {
	const { factions } = registry.generals[i];
	const skills = list.map(({ id: skill, uses, offers, declines, sampled, ambiguous }) => {
		const entry = registry.skills[skill];
		assert.ok(!entry.actions.includes("missing"), skill);
		(entry.owners ??= []).push(id);
		const pilot = fixed.filter(r => r.owner === id && r.skill === skill);
		const observation = !appearances ? "absent" : "window-unknown";
		return { id: skill, sampled, uses, offers, declines, ambiguous, observation,
			...(pilot.length && { windows: pilot.length, judgeable: pilot.filter(r => r.verdict.status !== "unknown").length }) };
	});
	return { id, name, pack, factions, appearances, skills };
});
if (registry.skills.aocai_backup) registry.skills.aocai_backup.actions = ["convert"];
for (const def of definitions) {
	// A passive main definition may grant a separate optional prompt.
	const seen = new Set();
	const actions = new Set();
	function visit(id) {
		if (seen.has(id)) return;
		seen.add(id);
		const entry = registry.skills[id];
		for (const kind of entry.actions) if (kind !== "group") actions.add(kind);
		entry.children.forEach(visit);
		entry.derived?.forEach(visit);
	}
	visit(def.id);
	def.purePassive = actions.size === 1 && actions.has("passive");
	def.recordedEvents = recordedEvents.get(def.id) ?? 0;
	def.observables = { yongjin: ["moves", "spent"], gz_guanxing: ["order", "judge", "draw"],
		fake_huyuan: ["equip", "discard"], fake_huyuan_discard: ["discard"] }[def.id] ?? [];
	def.gap = def.actions.includes("missing") ? "unregistered" : def.observables.length ? null : "no-settlement-trace";
}
const packs = publicPacks.map(pack => {
	const members = generals.filter(g => g.pack === pack);
	const links = members.flatMap(g => g.skills);
	return { pack, generals: members.length, jin: members.filter(g => g.factions.includes("jin")).length,
		skills: links.length, appeared: members.filter(g => g.appearances).length,
		windows: links.reduce((n, s) => n + (s.windows ?? 0), 0) };
});
await lines("generals", generals);
await lines("skills", definitions);
await lines("scenes", refs.map((r, i) => ({ ref: i + 1, ...r })));
await lines("packs", packs);
console.table(packs);
console.table(fixed.map(({ game, parent, event, skill, accepted, verdict }) => ({ game, parent, event, skill, accepted, ...verdict })));
