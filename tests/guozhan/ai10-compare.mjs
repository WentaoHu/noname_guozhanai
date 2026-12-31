// Manual AI-10 L0/L1/L2 comparison. Fresh browser contexts, no double
// scoring of a live prompt, no strategy information in the observation.
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { launchBrowser } from "./harness/browser.mjs";
import { runPage } from "./harness/scenario-page.mjs";
import { parseParallel, runInSlots } from "./harness/slots.mjs";
import { createDiagnostics } from "./harness/diagnostics.mjs";
import { scenarios } from "./rules/ai10.test.mjs";
import { plan } from "../../apps/core/mode/guozhan/src/ai/planner/search.js";

import { parseArgs } from "node:util";

const { values } = parseArgs({ options: { parallel: { type: "string" } } });
const parallel = parseParallel(values.parallel);
const fixtures = scenarios.map(s => structuredClone(s));
const [wine, , vine, pair] = fixtures;
const [actor, enemy] = wine.players;
const [remove, , fire] = vine.players[0].hand;
function add(name, hand, targets, options = {}) {
	fixtures.push({ ...wine, name, players: [{ ...actor, hand }, ...targets], ...options });
}
add("1v1 藤甲火杀", [remove, fire], [vine.players[1]]);
add("1v2 藤甲与空装", [remove, fire], [vine.players[1], pair.players[2]]);
add("1v2 闪未知", actor.hand, [{ ...enemy, hand: ["shan:diamond:8"] }, pair.players[2]]);
add("1v2 闪明示", actor.hand, [{ ...enemy, hand: ["shan:diamond:8"] }, pair.players[2]], { reveal: true });
add("1v1 酒留作自救", actor.hand, [enemy], { players: [{ ...actor, hp: 1 }, enemy] });
add("1v1 暗闪反制", actor.hand, [{ ...enemy, hand: ["shan:diamond:8"] }]);

add("1v1 无懈已明", [remove, "lebu:heart:6"], [{ ...enemy, hand: ["wuxie:spade:11", "shan:diamond:8"] }], { reveal: true });
add("1v1 无懈未知", [remove, "lebu:heart:6"], [{ ...enemy, hand: ["wuxie:spade:11", "shan:diamond:8"] }]);
const browser = await launchBrowser();
const build = JSON.parse(await readFile("dist/guozhan-build.json"));
const version = browser.version();
let results;
try {
	results = await runInSlots(fixtures.length * 2, parallel, async index => {
		const fixture = fixtures[Math.floor(index / 2)];
		const legacy = index % 2 === 0;
		const page = await browser.newPage({ serviceWorkers: "block" });
		try {
			const input = { ...fixture, legacy, compare: true, expect: { main: fixture.players[0].main }, expectSeats: {} };
			await runPage(page, input, [], createDiagnostics(100), 45000, true);
			const result = await page.evaluate(() => window.comparison);
			if (result.plans.some(row => row.error) || (legacy && result.plans.length) ||
				(!legacy && !fixture.noPlan && !result.plans.length)) throw Error(JSON.stringify(result));
			// Independent short-window proxy. Damage to allies is negative.
			// Charge actual cards spent, and account for stripped equipment.
			let damage = 0, equipment = 0;
			for (const [i, t] of fixture.players.entries()) {
				const sign = t.identity === fixture.players[0].identity ? -1 : 1;
				damage += sign * (t.hp - result.hp[i]);
				equipment += sign * ((t.equip?.length || 0) - result.equip[i]);
			}
			const spent = fixture.players[0].hand.length - result.hand;
			const net = damage + equipment * 0.3 - spent * 0.25 + result.delayed * 0.5;
			return { id: Math.floor(index / 2) + 1, name: fixture.name, legacy, ...result, damage, spent, equipment, net };
		} finally {
			await page.close();
		}
	});
} finally {
	await browser.close();
}
for (let i = 0; i < results.length; i += 2) {
	const a = results[i], b = results[i + 1];
	if (JSON.stringify(a.opening) !== JSON.stringify(b.opening)) throw Error("Opening mismatch " + a.id);
	console.log(a.id, a.name, JSON.stringify(a.actual), JSON.stringify(b.actual), a.net, b.net, b.plans.map(p => p.fallback || p.reason));
}

// Independent of browser startup. Repeat 12 frozen snapshots after warmup.
// Time spent in projection is additionally recorded on real --trace-ai calls.
const snapshots = Array.from({ length: 12 }, (_, i) => {
	const row = { weight: 2, hp: 1 + i % 4, hand: 2, armor: i % 3 ? "tengjia" : "bagua",
		counter: 0, rescue: 0, dodge: 0.5, bare: i % 2 * 0.3, again: 0.5, againBare: 0 };
	const view = { quota: i % 2 + 1, range: 1, wine: 0, rows: [row, { ...row, armor: null }], counter: 0.1, again: 0 };
	const actions = [{ kind: "jiu", material: 0, cost: 0.65 }, { kind: "tiesuo", targets: [0, 1], material: 1, cost: 0.45 }];
	for (const target of [0, 1]) {
		const hit = { kind: "sha", distance: 1, targets: [target], material: 2, cost: 0.45 };
		actions.push(hit, { ...hit, material: 3, nature: "fire" }, { ...hit, kind: "guohe", material: 4, armor: !target });
	}
	return [view, actions];
});
const timing = [];
for (let i = 0; i < 110; i++) {
	for (const args of snapshots) {
		const start = performance.now();
		const decision = plan(...args);
		if (i >= 10) timing.push({ ms: performance.now() - start, fallback: decision.fallback, nodes: decision.nodes });
	}
}
const dir = "test-results/guozhan/ai10-" + Date.now();
await mkdir(dir, { recursive: true });
await writeFile(dir + "/comparison.json", JSON.stringify({ build, version, fixtures, results, timing }, null, 2));
console.log(dir);

const times = timing.map(t => t.ms).sort((a,b) => a-b);
console.log("Search", times.length, times[Math.ceil(times.length/2)-1], times[Math.ceil(times.length*0.95)-1], times.at(-1),
	timing.filter(t => t.fallback).length);

for (const legacy of [true, false]) {
	const rows = results.filter(r => r.legacy === legacy);
	const values = rows.flatMap(r => r.times).sort((a, b) => a - b);
	console.log(legacy ? "Legacy" : "AI-10", rows.length, rows.reduce((n,r) => n + r.net, 0) / rows.length,
		values.length, values[Math.ceil(values.length * 0.95) - 1]);
}
