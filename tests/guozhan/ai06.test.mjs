import assert from "node:assert/strict";
import test from "node:test";
import { belief, evidenceWeight, forgetIdentity, observe, rememberGroup, viewedGroup } from "../../apps/core/mode/guozhan/src/ai/strategy/identity.js";
import { loadPublicRoster, publicPacks } from "./public-roster.mjs";

const groups = ["wei", "shu", "wu", "han"];
const sum = values => Object.values(values).reduce((total, n) => total + n, 0);

test("AI-06-1/6 only observed facts enter predictions, private facts expire on replacement", () => {
	const viewer = {}, other = {};
	const actor = new Proxy({}, { get() { throw Error("hidden player access"); } });
	assert.equal(belief(viewer, actor, groups, 0).group, "unknown");
	assert.equal(belief(viewer, actor, [], 0).confidence, 0);
	for (const turn of [1, 2]) observe(viewer, actor, { origin: {}, recipient: {}, turn, group: "wei", weight: 2 });
	assert.equal(belief(viewer, actor, groups, 2).group, "wei");
	assert.equal(belief(other, actor, groups, 2).group, "unknown");
	rememberGroup(viewer, actor, "shu");
	assert.equal(viewedGroup(other, actor), undefined);
	assert.deepEqual(belief(viewer, actor, groups, 2, viewedGroup(viewer, actor)).probabilities, { shu: 1 });
	assert.deepEqual(belief(viewer, actor, groups, 2, "ye").probabilities, { ye: 1 });
	forgetIdentity(actor);
	assert.equal(viewedGroup(viewer, actor), undefined);
	assert.equal(belief(viewer, actor, groups, 2).confidence, 0.25);
});

test("AI-06-2 one use per viewer and recipient, never deduplicate another use", () => {
	const actor = {}, first = {}, second = {};
	const event = { origin: {}, recipient: {}, group: "wei", weight: -1, turn: 3 };
	observe(first, actor, event);
	const before = belief(first, actor, groups, 3);
	observe(first, actor, { ...event, weight: -2 });
	observe(second, actor, event);
	assert.deepEqual(belief(first, actor, groups, 3), before);
	assert.deepEqual(belief(second, actor, groups, 3), before);
	for (const [viewer, change] of [[first, { origin: {} }], [second, { recipient: {} }]]) {
		observe(viewer, actor, { ...event, ...change });
		assert.ok(belief(viewer, actor, groups, 3).probabilities.wei < before.probabilities.wei);
	}
});

test("AI-06-3/4 hostility alone never identifies an ally, even with two factions", () => {
	const viewer = {}, actor = {};
	for (const group of ["wei", "ye", "unknown"]) {
		for (let i = 0; i < 8; i++) observe(viewer, actor, { origin: {}, recipient: {}, group, turn: 0, weight: -1 });
	}
	const result = belief(viewer, actor, ["wei", "jin"], 0);
	assert.ok(result.probabilities.jin > 0.9);
	assert.equal(result.group, "unknown");
	assert.equal(evidenceWeight({ name: "tao", forced: true }), 0);
	assert.equal(evidenceWeight({ name: "shunshou", relief: true }), 1);
});

test("AI-06-5 same positive and negative saturation, decay and legal support across all maintained factions", async () => {
	const roster = await loadPublicRoster();
	assert.equal(roster.length, 238);
	assert.equal(roster.filter(r => [r.group, ...r.doubleGroup].includes("jin")).length, 48);
	assert.deepEqual([...new Set(roster.map(r => r.pack))], publicPacks);
	const all = [...new Set(roster.flatMap(r => [r.group, ...r.doubleGroup]))].sort();
	assert.deepEqual(all, ["han", "jin", "qun", "shu", "wei", "wu"]);
	for (const weight of [1, -1]) {
		for (const group of all) {
			const viewer = {}, actor = {};
			const inject = () => observe(viewer, actor, { origin: {}, recipient: {}, group, turn: 0, weight });
			for (let i = 0; i < 4; i++) inject();
			const cap = belief(viewer, actor, all, 0);
			for (let i = 0; i < 20; i++) inject();
			assert.deepEqual(belief(viewer, actor, all, 0), cap);
			assert.ok(Math.abs(cap.probabilities[group] - Math.exp(weight * 4) / (Math.exp(weight * 4) + 5)) < 1e-12);
			assert.ok(Math.abs(sum(cap.probabilities) - 1) < 1e-12);
			assert.equal(belief(viewer, actor, all.filter(g => g !== group), 0).probabilities[group], undefined);
			assert.equal(belief(viewer, actor, all, 30).group, "unknown");
			assert.ok(Math.abs(belief(viewer, actor, all, 100).probabilities[group] - 1 / 6) < 0.00001);
		}
	}
});

// Fixed, independent prefixes. The labels are offline fixture facts for this
// instant, not final-game identities. Never pass them to either predictor.
const prefixes = [
	[], ["tao"], ["tao", "tao"], ["tao"], ["tao", "tao"],
	["sha"], ["sha", "sha"], ["nanman"], ["forced"], ["relief"],
	["tao", "wait"], ["tao", "sha"], ["sha", "tao"], ["view"],
];
const labels = ["wu", "wei", "wei", "han", "shu", "wu", "shu", "wei", "wei", "wei", "han", "wei", "wu", "wei"];

// 61fe9caa8: known Wei recipient, card + resolved damage/recovery.
// The old threshold output has no probability vector: one-hot or uniform.
function baseline(prefix) {
	let hint = 0;
	for (const action of prefix) {
		hint += ({ tao: 3, sha: -3, nanman: -3, forced: -3, relief: -1 })[action] ?? 0;
		hint = Math.max(-4, Math.min(4, hint));
	}
	return hint >= 2 ? { group: "wei", probabilities: { wei: 1 } }
		: { group: "unknown", probabilities: { wei: 0.25, shu: 0.25, wu: 0.25, han: 0.25 } };
}

function candidate(prefix) {
	const viewer = {}, actor = {}, recipient = {};
	let turn = 0;
	for (const action of prefix) {
		if (action === "wait") { turn += 25; continue; }
		if (action === "view") { rememberGroup(viewer, actor, "wei"); continue; }
		const name = ({ forced: "sha", relief: "guohe" })[action] ?? action;
		const weight = evidenceWeight({ name, forced: action === "forced", relief: action === "relief", targets: name === "nanman" ? 3 : 1 });
		observe(viewer, actor, { origin: {}, recipient, group: "wei", weight, turn: turn++ });
	}
	return belief(viewer, actor, groups, turn, viewedGroup(viewer, actor));
}

function metrics(rows) {
	const loss = rows.map(({ probabilities: p }, i) => groups.reduce((n, g) => n + ((p[g] ?? 0) - Number(g === labels[i])) ** 2, 0));
	const calls = rows.filter(row => row.group === "wei").length;
	const errors = rows.filter((row, i) => row.group === "wei" && labels[i] !== "wei").length;
	const unknown = rows.filter(row => row.group === "unknown").length;
	const buckets = [0, 0.5, 0.8].map(low => {
		const members = rows.map((r, i) => [r.probabilities.wei, labels[i]]).filter(([p]) =>
			p >= low && p < (low === 0 ? 0.5 : low === 0.5 ? 0.8 : 1.01));
		return [low, members.length, members.filter(([, label]) => label === "wei").length];
	});
	return { n: rows.length, brier: sum(loss) / rows.length, calls, errors, unknown, buckets, loss };
}

test("AI-06 fixed-prefix calibration with both cooperative and misleading rescues", () => {
	const old = prefixes.map(baseline), current = prefixes.map(candidate);
	assert.equal(labels.length, current.length);
	for (const row of [...old, ...current]) assert.ok(Math.abs(sum(row.probabilities) - 1) < 1e-12);
	const a = metrics(old), b = metrics(current);
	assert.ok(a.errors && b.errors, "retain false allies in both evaluations");
	assert.ok(b.loss[1] > a.loss[1] && b.loss[3] < a.loss[3], "first rescue is ambiguous");
	console.log(JSON.stringify({ baseline: a, candidate: b }));
});
