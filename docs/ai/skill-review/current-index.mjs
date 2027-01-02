/* global URL, console, process */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { isDeepStrictEqual } from "node:util";
import { loadPublicRoster } from "../../../tests/guozhan/public-roster.mjs";

const root = new URL("../../../", import.meta.url);
const fixtureRoot = new URL("tests/guozhan/skills/", root);
const path = new URL("scenes.jsonl", import.meta.url);
const readRows = async url => (await readFile(url, "utf8")).trim().split("\n").map(JSON.parse);
const historical = await readRows(new URL("../skill-audit/scenes.jsonl", import.meta.url));
const source = await readRows(new URL("../skill-audit/skills.jsonl", import.meta.url));
const roster = await loadPublicRoster();
const registered = new Set(source.map(({ id }) => id));
const actionChanges = [];
if (process.argv.includes("--registry")) {
	const live = JSON.parse(await readFile(process.argv[process.argv.indexOf("--registry") + 1], "utf8"));
	assert.deepEqual(live.generals, roster.map(({ id, pack, group, doubleGroup, skills }) =>
		({ id, pack, factions: doubleGroup.length ? doubleGroup : [group], skills: skills.map(s => s.id) })));
	assert.deepEqual(Object.keys(live.skills).sort(), [...registered].sort());
	for (const skill of source) {
		const runtime = live.skills[skill.id];
		if (runtime.name) assert.equal(runtime.name, skill.name, skill.id);
		for (const key of ["children", "derived", "inherit"]) {
			assert.ok(isDeepStrictEqual(runtime[key], skill[key]), skill.id + " " + key);
		}
		if (!isDeepStrictEqual(runtime.actions, skill.actions)) actionChanges.push(skill.id);
	}
}
const titlesByOwner = new Map(roster.map(({ id, skills }) => [id, skills.filter(s => s.name !== s.id)]));
const oldByName = Map.groupBy(historical, ({ file, name }) => JSON.stringify([file, name]));
const current = [];
for (const file of (await readdir(fixtureRoot, { recursive: true })).sort()) {
	if (!file.endsWith(".test.mjs")) continue;
	const name = file.replaceAll("\\", "/");
	const { scenarios } = await import(new URL(name, fixtureRoot));
	for (const [i, s] of scenarios.entries()) {
		const key = JSON.stringify([name, s.name]);
		const previous = oldByName.get(key) ?? [];
		const oldAtSameIndex = previous.find(row => row.index === i + 1);
		const oldRef = (oldAtSameIndex ?? (previous.length === 1 ? previous[0] : null))?.ref;
		const assertions = new Set([s.expect, ...Object.values(s.expectSeats ?? {})].flatMap(e => Object.keys(e?.skills ?? {})));
		const owners = new Set(s.players.flatMap(p => [p.main, p.vice]));
		const references = new Set([
			...Array.from(owners).flatMap(id => (titlesByOwner.get(id) ?? []).filter(x => s.name.includes(x.name)).map(x => x.id)),
			...(s.decisions ?? []).map(d => d.skill).filter(Boolean),
		]);
		// Assertions and discovery hints carry different evidence.
		current.push({
			ref: current.length + 1, file: name, index: i + 1, name: s.name, bots: s.bots ?? false,
			...(oldRef && { historicalRef: oldRef }),
			assertions: [...assertions].sort(),
			references: [...references].filter(id => registered.has(id) && !assertions.has(id)).sort(),
			fixture: createHash("sha256").update(JSON.stringify(s)).digest("hex"),
		});
	}
}
const oldRefs = current.flatMap(row => row.historicalRef ? [row.historicalRef] : []);
assert.equal(new Set(oldRefs).size, oldRefs.length, "重复沿用历史场景引用");
const body = current.map(s => JSON.stringify(s)).join("\n") + "\n";
if (process.argv.includes("--write")) await writeFile(path, body);
else assert.equal(await readFile(path, "utf8").then(s => s.replaceAll("\r\n", "\n")), body, "现行场景索引有变化");
if (!process.argv.includes("--write")) {
	const changes = await readRows(new URL("changes.jsonl", import.meta.url));
	const decisions = changes.filter(row => row.kind === "decision");
	const owners = changes.flatMap(row => (row.owners && row.kind === "decision" ? row.owners : [])
		.map(({ owner, pack }) => [owner, pack, row.skill].join("/")));
	const baseline = await readRows(new URL("reviews.jsonl", import.meta.url));
	const originalIssues = await readRows(new URL("issues.jsonl", import.meta.url));
	const reconciled = changes.filter(row => row.kind === "issue");
	assert.deepEqual(decisions.map(row => [row.skill, row.point, row.baseline]),
		baseline.flatMap(row => row.points.map((point, i) => [row.id, i + 1, point])));
	assert.deepEqual(owners.sort(), roster.flatMap(g => g.skills.map(s => [g.id, g.pack, s.id].join("/"))).sort());
	assert.deepEqual(reconciled.map(row => [row.id, row.skills, row.point]), originalIssues.map(row => [row.id, row.skills, row.point]));
	assert.ok(reconciled.every(row => row.current && row.route && row.signal && row.counter && row.disposition));
	const currentRefs = new Set(current.map(row => row.ref));
	const reviewKeys = new Map(baseline.map(row => [row.id, row.key]));
	const files = new Map();
	for (const row of changes) {
		const location = /^(apps\/core\/[\w./-]+\.js):([1-9]\d*)$/.exec(row.source);
		assert.ok(location, row.source);
		const [, file, line] = location;
		if (!files.has(file)) files.set(file, (await readFile(new URL(file, root), "utf8")).split("\n"));
		const sourceLine = files.get(file)[+line - 1];
		const key = reviewKeys.get(row.skill ?? row.skills?.[0]);
		assert.ok(sourceLine?.trim() && (row.kind === "added-decision" || sourceLine.includes(key)), row.source);
		assert.ok((row.references?.current ?? []).every(ref => currentRefs.has(ref)));
	}
	console.log({ decisions: decisions.length, owners: owners.length, issues: reconciled.length });
}
console.log({
	actionChanges, scenes: current.length, bots: current.filter(s => s.bots).length, historical: historical.length,
	mapped: oldRefs.length, unmatched: historical.filter(s => !oldRefs.includes(s.ref)).map(({ ref, file, name }) => ({ ref, file, name })),
});
