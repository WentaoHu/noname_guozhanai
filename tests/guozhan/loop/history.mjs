import { readFileSync, readdirSync } from "node:fs";
import assert from "node:assert/strict";
import { bank, panels } from "./bank.mjs";
import { digest, read } from "./collect.mjs";
import { defaults } from "./policy.mjs";
import { propose, proposeTiming, rank, verifyRows, sensitivity, compare, improves } from "./search.mjs";
import { blocks } from "./schedule.mjs";
import { report } from "./report.mjs";

export function protocol() {
	return digest(["schedule", "search", "history", "report", "guide", "summary", "collect", "../common-loop"].map(f =>
		readFileSync(new URL(f + ".mjs", import.meta.url), "utf8").replaceAll("\r\n", "\n")));
}
export const loadRows = (dir, cases) => cases.map(q => read(dir + "/" + q.id + ".json"));
export function start(dir) {
	const meta = read(dir + "/freeze.json");
	assert.equal(meta.bank, digest(bank));
	assert.deepEqual(meta.panels, panels.map(digest));
	const rows = loadRows(dir + "/reference", bank);
	const ready = read(dir + "/ready.json");
	assert.deepEqual(ready, { meta: digest(meta), reference: digest(rows) });
	verifyRows(bank, rows, defaults);
	return { night: 0, parent: digest(ready), rows, weights: defaults, evidence: sensitivity(bank, rows), meta };
}
export function makePlan(state) {
	const active = blocks[state.night];
	assert.ok(active, "No unused block");
	// The last block has two independent decisions. Neither competes for
	// the other's search budget, and both are frozen before opening the screen.
	const timing = ["reserve", "urgent", "full", "opening"];
	const card = propose(bank, state.rows, state.weights, active.filter(k => !timing.includes(k)));
	const extra = active.filter(k => timing.includes(k));
	const skill = extra.length ? proposeTiming(bank, state.rows, card.weights, extra) : null;
	const weights = skill?.weights ?? card.weights;
	const path = card.path.concat(skill?.path ?? []);
	const trials = card.trials;
	const timingSearch = skill?.counts ?? null;
	const replay = bank.filter((_, i) => rank(state.rows[i], weights) !== state.rows[i].selected).map(q => q.id);
	return { active, parent: state.parent, start: state.weights, weights, path, trials, timingSearch, replay, protocol: protocol() };
}
export function applyReplay(state, plan, rows) {
	const copy = state.rows.slice();
	let n = 0;
	for (const [i,q] of bank.entries()) {
		if (plan.replay.includes(q.id)) copy[i] = rows[n++];
	}
	assert.equal(n, rows.length);
	verifyRows(bank, copy, plan.weights, state.rows);
	return copy;
}
export function promote(dev, check) {
	return improves(dev) && !!check && check.end >= check.start && !check.unsafe.length
		&& Object.values(check.sections ?? {}).every(s => s.end >= s.start);
}
export function finish(state, plan, rows, panel, control, candidate) {
	const night = state.night + 1;
	const dev = compare(bank, state.rows, rows);
	const sets = [{ title: "开发题", cases: bank, before: state.rows, after: rows, result: dev }];
	let check = null;
	if (panel !== null) {
		const qs = panels[panel];
		verifyRows(qs, control, state.weights);
		verifyRows(qs, candidate, plan.weights, control);
		check = compare(qs, control, candidate);
		sets.push({ title: "交叉复核", cases: qs, before: control, after: candidate, result: check });
	}
	// Screens never supply optimization labels. Each block is consumed once,
	// even on failure. Only an accepted candidate changes the next start.
	const accepted = promote(dev, check);
	const record = { night, parent: state.parent, start: state.weights, plan, panel, dev, check, accepted,
		axisEvidence: state.evidence, raw: digest([rows, control, candidate]),
		next: accepted ? plan.weights : state.weights };
	return { record, markdown: report(record, sets), state: { ...state, night, parent: digest(record),
		rows: accepted ? rows : state.rows, weights: record.next, stopped: night >= blocks.length } };
}
export function history(dir) {
	let state = start(dir);
	const dirs = readdirSync(dir).filter(s => /^night-\d+$/.test(s)).sort();
	for (const d of dirs) {
		const path = dir + "/" + d;
		assert.ok(!state.stopped, "No unused screen");
		assert.equal(d, folder(state.night + 1));
		const plan = read(path + "/plan.json");
		assert.deepEqual(plan, makePlan(state));
		const changed = bank.filter(q => plan.replay.includes(q.id));
		const rows = applyReplay(state, plan, loadRows(path + "/replay", changed));
		const panel = read(path + "/panel.json");
		assert.equal(panel, state.night);
		const cases = panels[panel];
		const result = finish(state, plan, rows, panel, loadRows(path + "/control", cases), loadRows(path + "/candidate", cases));
		assert.deepEqual(read(path + "/record.json"), result.record);
		assert.equal(readFileSync(path + "/morning.md", "utf8"), result.markdown);
		state = result.state;
		const { dev, check, accepted } = result.record;
		console.log(d, "开发", dev.start, "→", dev.end, "复核", check.start, "→", check.end, accepted ? "保留候选" : "沿用起点");
	}
	return state;
}
export const folder = n => "night-" + String(n).padStart(4, "0");
