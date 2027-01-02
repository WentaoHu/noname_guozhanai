import { readFile, writeFile } from "node:fs/promises";
import { loadPublicRoster, publicPacks } from "../../tests/guozhan/public-roster.mjs";
import { compatibleRank } from "../../apps/core/mode/guozhan/src/info/baseRank.js";
import { axes, baseline, benchmarks, methodologyVersion, reviews } from "./ranking-data.mjs";
import { projection, validate } from "./ranking-tools.mjs";

const roster = await loadPublicRoster();
validate(reviews, roster);
const catalog = new Map(roster.map(row => [row.id, row]));
const rows = reviews.map(row => {
	const { name, group, doubleGroup, pack } = catalog.get(row.id);
	const rank = compatibleRank(row.id, row.baseScore);
	return { ...row, name, pack, rank, groups: doubleGroup.length ? doubleGroup : [group],
		delta: row.oldRank == null ? null : rank - row.oldRank };
});
const byId = new Map(rows.map(row => [row.id, row]));
const byScore = rows.toSorted((a, b) => b.baseScore - a.baseScore);
const factions = { wei: "魏", shu: "蜀", wu: "吴", qun: "群", han: "汉", jin: "晋" };
const packs = ["标准四势力", "汉标准", "晋标准", "阵", "势", "变", "权", "分壁", "矢", "弩", "发", "不臣上", "不臣中", "不臣下"];
const packName = id => packs[publicPacks.indexOf(id)] ?? id;
const signed = n => n > 0 ? "+" + n : String(n);
const code = id => "`" + id + "`";
const names = list => list.map(r => r.name).join("、") || "无";
const changed = rows.filter(r => r.delta);
const low = rows.filter(r => r.confidence === "低");
const highDelta = changed.filter(r => Math.abs(r.delta) >= 2);
const threshold = (r, n) => r.delta && (r.oldRank <= n) !== (r.rank <= n);
const count = (list, field) => Array.from({ length: 8 }, (_, i) => list.filter(r => r[field] === i + 1).length).join(" / ");
const out = [];
const add = (...lines) => out.push(...lines, "");
const table = (heads, values) => add(...[heads, heads.map(() => "---"), ...values].map(cells => "| " + cells.join(" | ") + " |"));

add("# AI-01B 单将重评报告",
	"", "由 [评分数据](ranking-data.mjs) 生成。参见[冻结方法和场景](ranking-methodology.md)及[调用迁移与验收](ranking-migration.md)。",
	"", `首批技能基线 ${code(baseline)}，方法 v${methodologyVersion}。八人国战专家估计，分数不代表胜率。旧表只保存等级。`,
	"", `覆盖 **${rows.length}/${roster.length}**。上调 ${changed.filter(r => r.delta > 0).length} 人，下调 ${changed.filter(r => r.delta < 0).length} 人，持平 ${rows.filter(r => r.delta === 0).length} 人，新增 ${rows.filter(r => r.oldRank == null).length} 人。变动至少两档 ${highDelta.length} 人，低置信 ${low.length} 人。`);
add("## 分布", "", "两列按 Rank 1 至 8 依次列人数。全池与分包按国战 ID 只计一次。双势力在各自势力栏各计一次，不合加为全池。");
const slices = [["全池", rows], ...publicPacks.map(p => [packName(p), rows.filter(r => r.pack === p)]),
	...Object.entries(factions).map(([key, label]) => [label, rows.filter(r => r.groups.includes(key))])];
table(["范围", "人数", "旧档", "新档", "分数均值"], slices.map(([label, list]) =>
	[label, list.length, count(list, "oldRank"), count(list, "rank"), (list.reduce((sum, r) => sum + r.baseScore, 0) / list.length).toFixed(1)]));
add("## 所有跨档变化", "", "按新旧等级之差分组，阈值清单另列。跨多条阈值的武将在每条相关清单各记一次。");
for (const delta of [...new Set(changed.map(r => r.delta))].sort((a, b) => b - a)) {
	const group = changed.filter(r => r.delta === delta);
	add(`**${signed(delta)} 档（${group.length}）**　${group.map(r => code(r.id)).join("、")}`);
}
for (const n of [3, 4, 5]) {
	const crossing = changed.filter(r => threshold(r, n));
	add(`### Rank ≤ ${n} 的边界（${crossing.length}）`);
	for (const entering of [true, false]) {
		const list = crossing.filter(r => (r.rank <= n) === entering);
		add(`${entering ? "进入" : "退出"}低档侧（${list.length}）　${list.map(r => code(r.id) + " " + r.oldRank + "→" + r.rank).join("、") || "无"}`);
	}
}
add("## 复核队列", "", "低置信度按条件不确定性标记，不代表弱将。逐项争议条件见下表及各包理由。", "", names(low));
table(["至少两档", "旧→新", "根据与反例"], highDelta.map(r => [r.name, r.oldRank + "→" + r.rank, r.reason]));
add("### 相邻与同分", "", "按最终分降序逐分列出。相邻行用于检查分界，同行不再打破平局。跨包比较的实际取舍见方法文档。");
table(["分", "档", "武将（分包）"], [...new Set(byScore.map(r => r.baseScore))].map(score => [
	score, compatibleRank("report", score), byScore.filter(r => r.baseScore === score).map(r => r.name + "（" + packName(r.pack) + "）").join("、"),
]));
add("## 基准与逐将记录", "", names(benchmarks.map(id => byId.get(id))),
	"", "初排列按加权值、固定换算、人工校准量排列。对照均从本行武将看，分差在两分内记为近似。括号给出差异最大的维度及双方分值。其后为逐将复核结论，条件性优劣可与综合次序不同。",
	"", "每包下方可展开七维依据。零分表示无额外收益。版本列为评价轮次，技能修订默认取页首提交。");
function comparison(row, id) {
	const anchor = byId.get(id);
	const gap = row.baseScore - anchor.baseScore;
	const relation = Math.abs(gap) <= 2 ? "≈" : gap > 0 ? "强于" : "弱于";
	const differences = row.dimensions.map((n, i) => Math.abs(n - anchor.dimensions[i]));
	const i = differences.indexOf(Math.max(...differences));
	return `${relation}${anchor.name}（${axes[i]} ${row.dimensions[i]}/${anchor.dimensions[i]}）`;
}
for (const pack of publicPacks) {
	const group = rows.filter(r => r.pack === pack);
	add(`### ${packName(pack)} · ${group.length} 人`);
	table(["武将与 ID", "旧档→分→新档", "加权→初排 / 校准", "定位与校准依据", "基准对照", "置信 / 版本"], group.map(r => [
		`${r.name} · ${r.groups.map(g => factions[g]).join("/")}<br>${code(r.id)}`,
		`${r.oldRank ?? "新增"} → **${r.baseScore}** → ${r.rank}`,
		`${r.weighted} → ${r.initial} / ${signed(r.baseScore - r.initial)}`,
		`**${r.archetype}**　${r.reason}`, r.anchors.map(id => comparison(r, id)).join("<br>") + "<br>" + r.comparison,
		`${r.confidence} / ${r.evaluationVersion}${r.skillRevision === baseline ? "" : " · " + code(r.skillRevision)}`,
	]));
	add("<details><summary>展开技能 ID 与七维依据</summary>");
	table(["武将与技能", ...axes], group.map(r => [
		r.name + "<br>" + r.skills.map(code).join("<br>"),
		...r.dimensions.map((value, i) => value ? value + " · " + r.evidence[i] : "0"),
	]));
	add("</details>");
}

for (const [path, content] of [
	["apps/core/mode/guozhan/src/info/baseRatings.generated.js", projection(reviews)],
	["docs/ai/ranking-report.md", out.join("\n")],
]) {
	if (process.argv.includes("--check")) {
		const current = await readFile(path, "utf8");
		if (current.replaceAll("\r\n", "\n") !== content) throw Error("Stale rating output in " + path);
	} else {
		await writeFile(path, content);
	}
}
