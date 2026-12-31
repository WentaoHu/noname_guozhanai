// Offline only. Draw uniformly, freeze predictions from public counts, then
// label the held-out hand. These are possession labels, not actual responses.
import { readFile } from "node:fs/promises";
import { normal } from "../../apps/core/mode/guozhan/src/info/pile.js";
import { buildHanjinPile, buildHanjinShibeiPile } from "../../apps/core/mode/guozhan/src/info/hanjinPile.js";
import { predict } from "../../apps/core/mode/guozhan/src/ai/knowledge/model.js";

const factions = ["wei","shu","wu","qun","han"];
const decks = {
	normal: normal.filter(row => row[2] !== "jilinqianyi"),
	hanjin_shibei: buildHanjinShibeiPile(factions),
	hanjin: buildHanjinPile([...factions,"jin"]),
};
let seed = 521;
function sample(deck, count) {
	const pool = deck.slice();
	return Array.from({ length: count }, () => {
		seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
		return pool.splice(Math.floor(seed / 2 ** 32 * pool.length), 1)[0][2];
	});
}

// Native non-phase odds in 8f8cf08a2, no conversion, no known target card.
// For Peach and Wuxie main has no common odds. Report no paired baseline.
function previous(h, name) {
	if (name === "sha") return Math.min(1, -1.5 * Math.log(1 - h / 10));
	if (name === "shan") return Math.min(1, 2 * h / (5 + h));
	return null;
}

function summarize(rows) {
	const valid = rows.filter(r => [0,1].includes(r.y) && Number.isFinite(r.p));
	const paired = valid.filter(r => Number.isFinite(r.old));
	const mean = (group, f) => group.length ? +(group.reduce((sum, r) => sum + f(r), 0) / group.length).toFixed(5) : null;
	const error = r => (r.p - r.y) ** 2;
	const oldError = r => (r.old - r.y) ** 2;
	const bins = Object.groupBy(valid, r => Math.min(4, Math.floor(r.p * 5)));
	return {
		total: rows.length, scored: valid.length, positive: valid.filter(r => r.y).length,
		brier: mean(valid,error), paired: paired.length, old: mean(paired,oldError),
		worse: paired.filter(r => error(r) > oldError(r)).length,
		bins: Object.fromEntries(Object.entries(bins).map(([i,g]) => [i,[g.length,mean(g,r=>r.p),mean(g,r=>r.y)]])),
	};
}

for (const [mode, deck] of Object.entries(decks)) {
	const rows = [];
	for (let i = 0; i < 2000; i++) {
		const h = i % 5 + 1;
		const draw = sample(deck, 24 + h);
		const publicCards = draw.slice(0,24);
		for (const name of ["sha","shan","tao","wuxie"]) {
			const k = deck.filter(c => c[2] === name).length - publicCards.filter(c => c === name).length;
			const { pHeld } = predict({ n: deck.length - 24, h, physical: k, usable: k, misses: 0, held: 0, ready: 0, substitute: 0 });
			rows.push({ name, p: pHeld, old: previous(h,name), y: Number(draw.slice(24).includes(name)) });
		}
	}
	for (const [name, group] of Object.entries(Object.groupBy(rows, r=>r.name))) console.log(mode, name, JSON.stringify(summarize(group)));
}

if (process.argv[2]) {
	const file = await readFile(process.argv[2], "utf8");
	const runs = [...file.matchAll(/data: '(\{"mode":.*\})'/g)].map(m => JSON.parse(m[1]));
	if (new Set(runs.map(r => r.mode)).size !== 3 || runs.length !== 3) throw Error("Expected one AI-09 trace per deck");
	for (const {mode, log, ms} of runs) {
		const rows = log.map(({prediction, played}) => ({
			p: prediction.pPlay, old: prediction.evidence.held ? 1 : previous(prediction.evidence.h,"shan"),
			y: typeof played === "boolean" ? Number(played) : null,
		}));
		console.log(mode, "played", JSON.stringify(summarize(rows)), ms);
	}
}
