// Regenerate the migration inventory from the registered roster, never from
// simulated appearances. A skill shared by multiple owners has one row.
import { loadPublicRoster } from "./public-roster.mjs";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";

const read = async file => (await readFile("docs/ai/skill-review/" + file + ".jsonl", "utf8")).trim().split(/\r?\n/).map(s => JSON.parse(s));
const roster = await loadPublicRoster();
const reviews = await read("reviews");
const owners = await read("owners");
const issues = (await read("issues")).filter(r => r.dependency === "AI-10");
const related = new Map();
for (const row of roster) {
	for (const { id } of row.skills) {
		if (!related.has(id)) related.set(id, []);
		related.get(id).push(row.id);
	}
}
const jin = roster.filter(p => [p.group, ...p.doubleGroup].includes("jin"));
assert.deepEqual([roster.length, jin.length, owners.length, related.size], [238, 48, 433, 431]);
assert.deepEqual(reviews.map(r => r.id).sort(), [...related.keys()].sort());
for (const r of owners) assert.ok(related.get(r.review).includes(r.owner));

const sites = [];
function add(file, symbol, use, category, ids) {
	sites.push({ file, symbol, use, category, ids });
}
const all = roster.map(p => p.id);
for (const key of ["cacheOrder", "cacheEffectUse"]) add("patch/get.js", key, "phase", "migrated", all);
for (const [file, keys] of [["standard", ["sha", "guohe", "lebu"]], ["extra", ["jiu", "tiesuo"]]]) {
	for (const card of keys) add("apps/core/card/" + file + ".js", card, "ai.order", "shared", all);
}
// Card definitions and their global skills are shared by every general.
// Keep the exact definitions in the inventory, including orders nested in ai.basic.
const cardFile = "apps/core/card/guozhan.js";
let key;
const guozhanOrders = new Set();
for (const line of (await readFile(cardFile, "utf8")).split("\n")) {
	const found = /^\t{3}([a-zA-Z_]+): \{/.exec(line);
	if (found) key = found[1];
	if (/\border[:(]/.test(line)) guozhanOrders.add(key);
}
assert.equal(guozhanOrders.size, 17);
for (const name of guozhanOrders) add(cardFile, name, "ai.order", "unchanged", all);
const migrated = new Set(["gz_hj_sanchen", "gz_hj_pozhu", "gz_bq_shizhong", "gz_hj_jueyan"]);
for (const review of reviews) {
	const { id, source, entry } = review;
	const file = source.split(":")[0];
	const ids = related.get(id);
	for (const name of ["order", "aiOrder"]) {
		if (!entry[name]) continue;
		const category = id === "gz_hj_sanchen" ? "migrated" : name === "aiOrder" ? "special" : "unchanged";
		add(file, id, name, category, ids);
	}
	if (["gz_longdan", "gz_wusheng"].includes(id)) add(file, id, "viewAs:sha", "shared", ids);
	else if (entry.viewAs) add(file, id, "viewAs", "special", ids);
	if (migrated.has(id)) {
		const uses = { gz_hj_sanchen: ["restore"], gz_hj_pozhu: ["check"], gz_bq_shizhong: ["extraTarget"],
			gz_hj_jueyan: ["draw", "range"] };
		for (const use of uses[id]) add(file, id, use, "migrated", ids);
	}
}
for (const issue of issues) {
	if (["SR-004", "SR-007", "SR-027", "SR-037"].includes(issue.id)) continue;
	add(issue.decisionSource || issue.source, issue.skills.join("/"), issue.id, "gap", issue.owners);
}
assert.equal(new Set(sites.map(s => [s.file, s.symbol, s.use].join("#"))).size, sites.length);
const counts = Object.fromEntries(["shared", "migrated", "special", "unchanged", "gap", "unclassified"].map(
	category => [category, sites.filter(s => s.category === category).length]));
assert.equal(Object.values(counts).reduce((x, y) => x + y), sites.length);
console.log(JSON.stringify({ counts, total: sites.length, packs: Object.fromEntries(
	[...new Set(roster.map(r => r.pack))].map(id => [id, roster.filter(r => r.pack === id).map(r => r.id)])),
	jin: jin.map(r => r.id), sites }, null, 2));
