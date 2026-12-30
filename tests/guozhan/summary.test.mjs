import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { summarizeCoverage, coverageTable, readBatches } from "./summary.mjs";
import { loadPublicRoster } from "./public-roster.mjs";

const skill = id => ({ id, name: id });
const character = (id, pack, skills, extra = {}) => ({ id, name: id, pack, skills: skills.map(skill), ...extra });
const sample = (uses, offers = null, declines = null) => ({ uses, offers, declines, events: uses ? { event: uses } : {} });

test("跨包定义去重，按武将+技能计数，缺失与零发动分开", () => {
	const a = character("a", "p1", ["first", "first", "shared"]);
	const b = character("b", "p2", ["shared", "second"]);
	const c = character("c", "p3", ["third"]);
	const jin = character("jin", "p2", ["hidden"], { group: "wei", doubleGroup: ["wei", "jin"] });
	const games = [
		{ coverageVersion: 2, roster: [a], seats: [["a"]], skills: { a: { first: sample(3), shared: sample(0, 1, 1) } } },
		{ coverageVersion: 2, roster: [b, { ...a, pack: "p2" }, jin], seats: [["b", "a", "jin"]],
			skills: { a: { first: sample(0) }, b: { shared: sample(2) }, jin: { hidden: sample(9) } } },
	];
	const coverage = summarizeCoverage(games, [a, b, c, jin]);
	assert.equal(coverage.roster, 3);
	assert.equal(coverage.skills, 5);
	assert.equal(coverage.uniqueSkills, 4);
	assert.equal(coverage.recorded, 2);
	assert.equal(coverage.uniqueRecorded, 2);
	assert.equal(coverage.verifiedRecorded, 2);
	assert.equal(coverage.missingSnapshots, 1);
	assert.equal(coverage.rows[0].appearances, 2);
	assert.equal(coverage.rows[0].sampled, 1);
	assert.deepEqual(coverage.rows[0].skills.map(s => [s.id, s.uses, s.status, s.missing]), [
		["first", 3, "covered", 0], ["shared", 0, "unknown", 1],
	]);
	assert.equal(coverage.rows[1].skills[1].uses, null);
	assert.equal(coverage.rows[2].skills[0].status, "absent");
	assert.deepEqual(coverage.unplayed, ["c"]);
	assert.deepEqual(summarizeCoverage(games).rows.map(r => r.id), ["a", "b"]);
	const html = coverageTable({ coverage, requested: 2, finished: 2, synthetic: true });
	assert.match(html, /缺少记录/);
	assert.match(html, /3 次 \/ 1 局/);
	assert.match(html, /机会 1 · 取消 1/);
	assert.match(html, /合成测试数据/);
	assert.doesNotMatch(html, />hidden</);
});

test("旧版换入证据只增加出场，不反推技能发动", () => {
	const a = character("a", "p", ["first", "zero", "review"]);
	const b = character("b", "p", ["second"]);
	const coverage = summarizeCoverage([{
		roster: [a, b], seats: [["a"]], skills: { a: { first: sample(4), zero: sample(0), review: sample(0, 2, 2) } },
		cardHistory: [{ player: { main: "b" }, target: { deputy: "a" } }],
	}], [a, b]);
	assert.equal(coverage.legacyGames, 1);
	assert.equal(coverage.verifiedRecorded, 0);
	assert.equal(coverage.rows[0].skills[0].legacyUses, 4);
	assert.equal(coverage.rows[0].skills[1].status, "zero");
	assert.equal(coverage.rows[0].skills[2].status, "review");
	assert.equal(coverage.rows[1].replacementOnly, 1);
	assert.equal(coverage.rows[1].skills[0].status, "unknown");
	assert.equal(coverage.rows[1].skills[0].uses, null);
});
test("选将后无快照及部分技能记录缺失", () => {
	const a = character("a", "p", ["first"]);
	const coverage = summarizeCoverage([{ roster: [a], seats: [["a"]], status: "failed" }, { status: "failed" }], [a]);
	assert.equal(coverage.missingSnapshots, 2);
	assert.equal(coverage.rows[0].sampled, 0);
	assert.equal(coverage.rows[0].skills[0].uses, null);
});

test("当前公开目录：当前批次晋势力与技能分母", async () => {
	const rows = await loadPublicRoster();
	assert.equal(rows.length, 205);
	assert.equal(rows.reduce((n, row) => n + row.skills.length, 0), 369);
	assert.equal(new Set(rows.map(r => r.id)).size, rows.length);
	assert.ok(rows.every(r => (r.group !== "jin" || r.pack === "guozhan_hanjin_jin") && !r.doubleGroup.includes("jin")));
	assert.deepEqual(["shang", "zhong", "xia"].map(part => rows.filter(r => r.pack === "guozhan_buchen_" + part).length), [15, 15, 15]);
	assert.equal(rows.find(r => r.id === "gz_han_luojun").pack, "guozhan_fenbi");
	assert.equal(rows.find(r => r.id === "gz_mengda").group, "wei");
	assert.ok(!rows.some(r => ["gz_bc_huyanshi", "gz_hulie", "gz_jin_guohuai"].includes(r.id)));
});

test("离线 CLI 跨包合并、重复目录防重、完整公开分母及 HTML", async () => {
	const dir = await mkdtemp(join(tmpdir(), "coverage-fixture-"));
	try {
		const root = new URL("./fixtures/coverage/", import.meta.url);
		const a = new URL("batch-a/", root), b = new URL("batch-b/", root);
		const { fileURLToPath } = await import("node:url");
		const paths = [fileURLToPath(a), fileURLToPath(b), fileURLToPath(a)];
		assert.equal((await readBatches(paths)).length, 3);
		execFileSync(process.execPath, [fileURLToPath(new URL("./summary.mjs", import.meta.url)), dir, ...paths]);
		const report = JSON.parse(await readFile(join(dir, "summary.json")));
		assert.equal(report.requested, 3);
		assert.equal(report.synthetic, true);
		assert.equal(report.coverage.eligible, 205);
		assert.equal(report.coverage.skills, 369);
		assert.equal(report.coverage.played, 3);
		assert.equal(report.coverage.recorded, 2);
		assert.equal(report.coverage.verifiedRecorded, 1);
		assert.equal(report.coverage.rows.find(row => row.id === "gz_bq_tianchou").replacementOnly, 1);
		assert.match(await readFile(join(dir, "summary.html"), "utf8"), /非真实跑局结果/);
	} finally { await rm(dir, { recursive: true, force: true }); }
});

test("归档晋将无势力快照也不得进入历史分母，同名不回填", () => {
	const old = character("gz_jin_simayi", "guozhan_jin", ["fakequanbian"]);
	const recent = character("gz_hanjin_jin_simayi", "guozhan_hanjin_jin", ["gz_hanjin_jin_quanbian"], { group: "jin" });
	const result = summarizeCoverage([{ coverageVersion: 2, roster: [old, recent], seats: [[old.id]], skills: {} }]);
	assert.equal(result.eligible, 1);
	assert.equal(result.played, 0);
});
