import assert from "node:assert/strict";
import { test } from "node:test";
import { summarizeCoverage, coverageTable } from "./summary.mjs";

test("主副将按局累计，区分零发动、机会未知、未出场和将池排除", () => {
	const roster = [
		{ id: "a", name: "甲", skills: [{ id: "first", name: "技能甲" }, { id: "second", name: "技能乙" }] },
		{ id: "b", name: "乙", skills: [] },
		{ id: "c", name: "丙", skills: [] },
		{ id: "d", name: "丁", skills: [], excluded: true },
	];
	const samples = (uses, offers, declines) => ({
		first: { uses, events: { first: uses }, offers: null, declines: null },
		second: { uses: 0, offers, declines },
	});
	const coverage = summarizeCoverage([
		{ roster, seats: [["a", "b"]], skills: { a: samples(3, 2, 2) } },
		{ roster, seats: [["b", "a"]], skills: { a: samples(0, 1, 1) } },
	]);
	assert.equal(coverage.rows[0].appearances, 2);
	assert.equal(coverage.played, 2);
	assert.equal(coverage.recorded, 1);
	assert.deepEqual(coverage.unplayed, ["c"]);
	assert.deepEqual(coverage.excluded, ["d"]);
	assert.deepEqual(coverage.rows[0].skills, [
		{ id: "first", name: "技能甲", events: { first: 3 }, uses: 3, games: 1, offers: null, declines: null },
		{ id: "second", name: "技能乙", events: {}, uses: 0, games: 0, offers: 3, declines: 3 },
	]);
	const html = coverageTable({ coverage, requested: 2, finished: 2 });
	assert.match(html, /data-state="review"/);
	assert.match(html, /3 次 \/ 1 局/);
	assert.match(html, /机会 3 · 取消 3/);
});

test("选将后失去响应的对局保留出场和缺失标识", () => {
	const roster = [{ id: "a", name: "甲", skills: [{ id: "first", name: "技能甲" }] }];
	const coverage = summarizeCoverage([{ roster, seats: [["a"]], status: "failed" }]);
	assert.equal(coverage.missingSnapshots, 1);
	assert.equal(coverage.rows[0].sampled, 0);
	assert.match(coverageTable({ coverage, requested: 1, finished: 0 }), /缺少记录/);
});
