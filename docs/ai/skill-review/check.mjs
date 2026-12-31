import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { reviews as strength } from "../ranking-data.mjs";
import { validate } from "../ranking-tools.mjs";
import { loadPublicRoster, publicPacks } from "../../../tests/guozhan/public-roster.mjs";

const root = new URL("../../../", import.meta.url);
const read = path => readFileSync(new URL(path, root), "utf8").replaceAll("\r\n", "\n");
const dir = "docs/ai/skill-review/";
const audit = "docs/ai/skill-audit/";
const rows = path => read(path + ".jsonl").trim().split("\n").map(JSON.parse);
const generals = rows(audit + "generals"), skills = rows(audit + "skills"), scenes = rows(audit + "scenes");
const roster = await loadPublicRoster();
validate(strength, roster);
const unique = (list, key) => {
	const map = new Map(list.map(x => [x[key], x]));
	assert.equal(map.size, list.length, "重复 " + key);
	return map;
};
const index = unique(skills, "id"), fixtures = unique(scenes, "ref");
const sorted = values => [...values].sort();
const union = values => sorted(new Set(values));
const words = (...values) => values.forEach(v => assert.ok(typeof v === "string" && v.trim(), "缺少文字依据"));
const frozen = process.argv.includes("--frozen-source");
const baseline = "8f8cf08a24502c562e954b6755b21db1e7ffd16f";
// #228 在原审查中补记了仁德和武圣的 helper，normal.js 的定位随该次复验冻结。
const followUp = "6b58f36e01811cabc578d034ac62c572c587922b";
function readRevision(ref, file) {
	return execFileSync("git", ["show", ref + ":" + file], {
		cwd: root, encoding: "utf8", maxBuffer: 8 << 20,
	}).replaceAll("\r\n", "\n");
}
function sourceLines(file) {
	if (!frozen) return read(file).split("\n");
	const ref = file === "apps/core/mode/guozhan/src/skill/character/normal.js" ? followUp : baseline;
	return readRevision(ref, file).split("\n");
}

const lines = new Map();
function locate(ref) {
	const [file, line] = ref.split(":");
	assert.match(file, /^apps\/core\/[\w./-]+\.js$/);
	if (!lines.has(file)) lines.set(file, sourceLines(file));
	const text = lines.get(file)[Number(line) - 1];
	assert.ok(text?.trim(), "源码定位失效 " + ref);
	return text;
}
assert.equal(unique(generals, "id").size, 238);
assert.equal(generals.filter(g => g.factions.includes("jin")).length, 48);
assert.deepEqual(generals.map(g => [g.id, g.pack, g.factions, g.skills.map(s => s.id)]),
	roster.map(g => [g.id, g.pack, g.doubleGroup.length ? g.doubleGroup : [g.group], g.skills.map(s => s.id)]));
// 定军在 #248 更换了固定题。冻结审计仍以原场景索引和断言为依据。
const promptFixture = "tests/guozhan/skills/skillPrompts.test.mjs";
const frozenPromptFixture = frozen ? "data:text/javascript;base64," + Buffer.from(readRevision(followUp, promptFixture)).toString("base64") : null;
const expectations = new Map();
for (const { ref, file, index, name, bots } of scenes) {
	const path = "tests/guozhan/skills/" + file;
	const url = frozenPromptFixture && path === promptFixture ? frozenPromptFixture : new URL(path, root);
	const { scenarios } = await import(url);
	const s = scenarios[index - 1];
	assert.equal(s.name, name, file);
	assert.deepEqual(s.bots ?? false, bots);
	expectations.set(ref, { expect: s.expect, expectSeats: s.expectSeats });
}
const levels = ["L0", "L1", "L2", "L3", "N/A", "未知"];
const data = Object.fromEntries(["reviews", "owners", "issues"].map(key => [key, rows(dir + key)]));
const [passive, forced] = read(dir + "README.md").split("<!-- 无决策清单 -->")[1].split("~~~")[1]
	.trim().split("\n").map(line => line.split(/\s+/));
const fixed = new Set([...passive, ...forced]);
function validateAll({ owners, reviews, issues }) {
	const bySkill = unique(reviews, "id"), byIssue = unique(issues, "id");
	assert.equal(bySkill.size, 431);
	assert.equal(owners.length, 433);
	assert.deepEqual(sorted(owners.map(o => [o.owner, o.review, o.pack, o.name, ...o.factions])),
		sorted(generals.flatMap(g => g.skills.map(s => [g.id, s.id, g.pack, g.name, ...g.factions]))));
	assert.deepEqual(sorted(bySkill.keys()), sorted(skills.filter(s => s.owners).map(s => s.id)));
	assert.deepEqual(new Set(reviews.filter(r => r.kind !== "choice").map(r => r.id)), fixed, "无决策分类变化");
	for (const [kind, ids] of Object.entries({ passive, forced })) {
		assert.deepEqual(sorted(reviews.filter(r => r.kind === kind).map(r => r.id)), sorted(ids));
	}
	const seen = new Set();
	for (const r of reviews) {
		const s = index.get(r.id);
		assert.equal(r.name, s.name);
		assert.deepEqual(r.owners, s.owners);
		const edges = owners.filter(o => o.review === r.id);
		assert.deepEqual(edges.map(o => o.owner), r.owners);
		if (edges.length > 1) edges.forEach(o => words(o.context));
		words(r.rule, r.boundary, r.evidence, r.key);
		assert.ok(r.id.endsWith(r.key) && locate(r.source).includes(r.key + ":"), r.id);
		assert.ok(r.end >= +r.source.split(":")[1] && r.end <= lines.get(r.source.split(":")[0]).length);
		assert.ok(Object.keys(r.entry).length);
		for (const [key, n] of Object.entries(r.entry)) {
			assert.ok(n >= Number(r.source.split(":")[1]) && n <= r.end);
			assert.ok(locate(r.source.split(":")[0] + ":" + n).includes(key));
		}
		assert.ok(["passive", "forced", "choice"].includes(r.kind) && r.points.length);
		for (const point of r.points) {
			words(point.reason);
			assert.ok(levels.includes(point.level));
			assert.equal(point.level === "N/A", fixed.has(r.id), r.id);
			if (point.level === "未知") words(point.block, point.next);
		}
		if (r.runtime) words(r.runtime.block, r.runtime.next);
		assert.equal(r.level, r.points.some(p => p.level === "未知") ? "未知" : sorted(r.points.map(p => p.level))[0]);
		for (const ref of r.helpers) {
			const [path, name] = ref.split("#");
			assert.ok(locate("apps/core/mode/guozhan/src/skill/character/" + path).includes(name), ref);
		}
		const paths = new Set();
		function visit(id) {
			if (paths.has(id)) return;
			paths.add(id);
			const entry = index.get(id);
			for (const child of [...entry.children, ...(entry.derived ?? [])]) visit(child);
			if (entry.inherit) visit(entry.inherit);
		}
		visit(r.id);
		if (r.id === "gz_hj_daixing") visit("gz_jianxiong");
		if (r.id === "gz_qingzi") visit("gz_shensu");
		assert.deepEqual(sorted(paths), sorted([r.id, ...Object.keys(r.related)]));
		for (const [id, ref] of Object.entries(r.related)) {
			if (id === "niaoxiang_sha") assert.equal(ref, "missing");
			else locate(ref);
		}
		for (const key of ["references", "assertions"]) {
			const refs = union([...paths].flatMap(id => index.get(id)[key] ?? []));
			assert.deepEqual(r[key], refs.sort((a, b) => a - b));
			for (const ref of refs) {
				assert.ok(fixtures.has(ref));
				if (key !== "assertions") continue;
				const { expect, expectSeats } = expectations.get(ref);
				assert.ok([expect, ...Object.values(expectSeats ?? {})].some(e =>
					Object.keys(e?.skills ?? {}).some(id => paths.has(id))), r.id + " #" + ref);
			}
		}
		assert.deepEqual(r.issues, issues.filter(i => i.skills.includes(r.id)).map(i => i.id));
		for (const id of r.issues) seen.add(id);
	}
	assert.deepEqual(seen, new Set(byIssue.keys()));
	for (const i of issues) {
		assert.match(i.id, /^SR-\d{3}$/);
		assert.match(i.priority, /^P[0-3]$/);
		words(i.situation, i.current, i.expected, i.counter, i.severity, i.evidence, i.status, i.dependency, i.route);
		assert.deepEqual(i.owners, union(i.skills.flatMap(id => bySkill.get(id).owners)));
		const main = bySkill.get(i.skills[0]);
		assert.equal(i.source, main.source);
		assert.equal(i.decisionSource.split(":")[0], main.source.split(":")[0]);
		locate(i.decisionSource);
		assert.ok(main.points[i.point - 1]);
		assert.equal(i.frequency.errors, null);
		assert.equal(i.frequency.legal, null);
	}
}

validateAll(data);
for (const mutate of [
	d => d.owners.pop(),
	d => d.reviews.push(d.reviews[0]),
	d => d.reviews[0].points[0].reason = "",
	d => Object.assign(d.reviews[0], { kind: "passive", level: "N/A", points: [{ level: "N/A", reason: "自动摸牌" }] }),
	d => d.issues[0].skills = [],
	d => d.reviews[0].source = "apps/core/card/standard.js:999999",
]) {
	const bad = structuredClone(data);
	mutate(bad);
	assert.throws(() => validateAll(bad));
}

const { reviews, issues, owners } = data;
const show = process.argv.indexOf("--show");
if (show >= 0) {
	const id = process.argv[show + 1];
	const review = reviews.find(r => r.id === id);
	assert.ok(review, "需要独立主技能 ID");
	console.log(JSON.stringify({ review, issues: issues.filter(i => i.skills.includes(id)),
		scenes: union([...review.assertions, ...review.references]).map(n => ({ ...fixtures.get(n), ...expectations.get(n) })) }, null, 2));
}

const skillById = unique(reviews, "id");
const name = r => r.owners.map(id => generals.find(g => g.id === id).name).join("、") + " · " + r.name;
const source = r => {
	const [file, start] = r.source.split(":");
	return "[" + r.id + "](https://github.com/WentaoHu/noname_guozhanai/blob/" + baseline + "/" + file + "#L" + start + "-L" + r.end + ")";
};
const count = (list, level) => list.filter(r => r.level === level).length;
const points = reviews.flatMap(r => r.points);
const issueLink = id => "[" + id + "](issues.md#" + id.toLowerCase() + ")";
const detail = ["# 决策问题与反例", "", "[回到报告](README.md) · [逐技能目录](catalog.md) · [原始数据](issues.jsonl)", "",
	"频度均未知。当前基线没有全池合法机会与决策错误分母。请先用局面和反例验证，再按结论决定是否改策略。", ""];
for (const i of issues) {
	const [file, line] = i.decisionSource.split(":");
	const url = "https://github.com/WentaoHu/noname_guozhanai/blob/" + baseline + "/" + file + "#L" + line;
	detail.push("## " + i.id, "", "**" + i.skills.map(id => name(skillById.get(id))).join("、") + "** · " +
		[i.priority, i.severity, i.status, i.evidence].join(" · "), "",
		"- **局面**　" + i.situation,
		"- **[当前路径](" + url + ")**　" + i.current,
		"- **验收方向**　" + i.expected,
		"- **保留反例**　" + i.counter,
		"- **去向**　" + i.route + " · " + i.dependency);
	if (i.probe) detail.push("- **回调对照**　" + i.probe);
	if (i.frequency.historical) detail.push("- **历史分母**　" + i.frequency.historical);
	detail.push("");
}
const result = [
	"## 分级与分包进度", "",
	"下表以独立主技能和决策记录分别为分母。N/A 中纯被动 " + reviews.filter(r => r.kind === "passive").length +
	" 项，强制无选择 " + reviews.filter(r => r.kind === "forced").length + " 项。",
	"", "| 等级 | 主技能 | 占比 | 决策记录（含无选择说明） |", "|---|---:|---:|---:|",
	...levels.map(l => "| " + [l, count(reviews,l), (count(reviews,l)*100/reviews.length).toFixed(2)+"%", count(points,l)].join(" | ") + " |"),
	"| 合计 | " + reviews.length + " | 100% | " + points.length + " |", "",
	"分包按首次登记归属去重。郭汜的凶算计入分壁关联，独立实现计入变包。点击分包查看逐项依据。", "",
	"| 已复查分包 | 将 | 含晋 | 关联 | 独立 | " + levels.join(" | ") + " |",
	"|---|" + "---:|".repeat(10),
];
const catalog = ["# 主技能逐项依据", "", "[判级口径与复跑](README.md) · 源码链接固定到审查提交。各行倒数第二栏是复核条件，不代表发生过错误。", ""];
for (const pack of publicPacks) {
	const gs = generals.filter(g => g.pack === pack);
	const subset = reviews.filter(r => gs.some(g => g.id === r.owners[0]));
	assert.ok(subset.some(r => r.kind === "choice"));
	result.push("| " + ["[" + pack + "](catalog.md#" + pack + ")", gs.length, gs.filter(g => g.factions.includes("jin")).length,
		owners.filter(o => o.pack === pack).length, subset.length, ...levels.map(l => count(subset,l))].join(" | ") + " |");
	catalog.push("## " + pack, "", "| 武将与技能 | 实现 | 评级 | 各步及理由 | 对照条件 | 问题 |", "|---|---|---|---|---|---|");
	for (const r of subset) catalog.push("| " + [name(r), source(r), r.level, r.points.map(p => p.level + " " + p.reason).join("。"),
		r.boundary, r.issues.map(issueLink).join("、")].join(" | ") + " |");
	catalog.push("");
}
assert.equal(union(reviews.flatMap(r => [r.id, ...Object.keys(r.related)])).length, 671);
result.push("", "## Top 30 决策问题", "",
	"共 " + issues.length + " 条登记，按证据状态分列为" + union(issues.map(i => i.status)).map(status =>
		status + " " + issues.filter(i => i.status === status).length + " 条").join("、") + "。下表次序为建议复核顺序。点击编号查看对应源码、证据与反例。", "",
	"| 编号 | 优先 | 状态 | 技能 | 局面 | 当前路径 | 验收方向 | 相关任务 |", "|---|---|---|---|---|---|---|---|");
for (const i of issues.filter(i => i.route === "SKILL-02").slice(0,30)) {
	const r = skillById.get(i.skills[0]);
	result.push("| " + [issueLink(i.id), i.priority, i.status, name(r), i.situation, i.current, i.expected, i.dependency].join(" | ") + " |");
}
result.push("", "## 公共能力复用索引", "");
for (const dep of ["AI-07B", "AI-08", "AI-09", "AI-10"]) {
	result.push("- **" + dep + "**　" + issues.filter(i => i.dependency === dep && i.route === "SKILL-02").map(i =>
		issueLink(i.id) + " " + skillById.get(i.skills[0]).name).join("、"));
}
const marker = "<!-- 汇总由 check.mjs 维护 -->";
const original = read(dir + "README.md");
assert.ok(original.includes(baseline) && original.includes(marker));
const updated = original.split(marker)[0] + marker + "\n\n" + result.join("\n") + "\n";
for (const [file, content] of [["issues.md", detail.join("\n")], ["catalog.md", catalog.join("\n")], ["README.md", updated]]) {
	if (process.argv.includes("--write")) writeFileSync(new URL(dir + file, root), content);
	else assert.ok(read(dir + file) === content, file + " 与清单不一致");
}
console.log("校验通过", { generals: roster.length, owners: owners.length, reviews: reviews.length,
	points: points.length, issues: issues.length, scenes: scenes.length, negativeTests: 6 });
