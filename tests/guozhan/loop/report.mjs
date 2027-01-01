import { axes, keys, formulas } from "./policy.mjs";
import { purpose } from "./guide.mjs";
import { grade } from "./grade.mjs";

const cards = { fire: "火杀", juedou: "决斗", sha: "杀", guohe: "拆", shunshou: "顺", lebu: "乐", tao: "桃", shan: "闪", jiu: "酒", zhuge: "弩",
	hanbing: "寒冰", qinggang: "青釭", chitu: "赤兔", wuzhong: "无中", wanjian: "万箭", nanman: "南蛮", zhibi: "知己知彼",
	tiesuo: "铁索", bagua: "八卦" };
const name = c => cards[c] ?? c;
export function describe(q, row) {
	if (q.skill) {
		if (!row.selected) return "保留" + q.card + "，次数未消耗";
		const delta = row.after.map((p,i) => {
			const old = row.before[i];
			if (p.hp === old.hp && p.cards.length === old.cards.length) return "";
			return (i+1) + "席 " + old.hp + "→" + p.hp + "血 " + old.cards.length + "→" + p.cards.length + "牌";
		}).filter(Boolean);
		return "发动" + q.card + "，" + delta.join("，");
	}
	const i = row.selected, a = row.before[i], b = row.after[i];
	const action = name(q.card) + (i + 2) + "席";
	if (q.card === "lebu") return action + (b.delay ? "挂上乐" : "未挂乐");
	if (["guohe","shunshou"].includes(q.card)) return action + (b.cards.length ? "未移除" : "移走" + name(a.cards[0]));
	if (b.dead) return action + "击杀";
	if (q.card === "juedou" && b.hp === a.hp && a.cards.includes("sha")) return action + "未造成伤害";
	const spent = a.cards.length > b.cards.length ? "耗" + name(a.cards.find(c =>
		a.cards.filter(x => x === c).length > b.cards.filter(x => x === c).length)) : "";
	return action + " " + a.hp + "→" + b.hp + "血" + spent;
}
export function breakdown(result) {
	return Object.entries(result.sections).map(([name,s]) =>
		"- " + name + " " + s.start + "→" + s.end + "/" + s.total + (name === "普通牌" ? "" :
			"，应发动 " + s.expected + "，实际发动 " + s.uses + "，误用 " + s.falseUses + "，漏用 " + s.missedUses));
}
export function report(record, sets) {
	const { night, plan, dev, check, accepted, parent, axisEvidence } = record;
	const out = [
		"# Common AI V2.2 第 " + night + " 轮晨报", "",
		"开发题 " + dev.start + " → " + dev.end + " / " + dev.total + "，新增 " + dev.gains.length + "，退化 " + dev.losses.length +
			"，受保护的击杀或限定技退化 " + dev.unsafe.length + "。", "",
		check ? "独立执行的交叉复核 " + check.start + " → " + check.end + " / " + check.total + "，新增 " + check.gains.length + "，退化 " + check.losses.length + "。" : "本轮无新复核题或没有提出新候选。",
		"", accepted ? "保存为下一轮的开发起点。" : "保留上一轮起点。",
		"考给定牌后的选人、指定目标的限定技时机和当次结算。复核与开发同机制，不能推断整局胜率。未测漏救、误伤和八人对局。正式 AI 未改动。",
		"", "继承摘要 `" + parent + "`。本轮开发题实际重跑 " + plan.replay.length + " 道，其余沿用相同选择的已验证结算。",
		"", "本轮搜索 " + plan.active.map(k => axes[k]).join("、") + "。本轮复核来自 " + [...new Set(sets.at(-1).cases.map(q => q.group))].join("、") + "，只代表这些题族。",
		"", "## 参数和选择", "", "评分 = 原分 + max(1, 两席原分绝对值) × Σ(权重 × 特征) ÷ 4。初值 0，整数 −4 至 4。除另注外，条件满足取 1，否则 0。",
		"", "| 项目 | 特征 | 起点 | 候选 | 单独改变目标的题数 | 示例 |", "|---|---|---:|---:|---:|---|",
		...keys.map(k => "| " + axes[k] + " | " + formulas[k] + " | " + record.start[k] + " | " + plan.weights[k] + " | " + axisEvidence[k].length + " | " + axisEvidence[k][0] + " |"),
		"", "单参数探针在默认值附近分别试 −4 与 +4，每项记录真实托管选人差异，次数不可相加。有效不代表更好。",
	];
	for (const { title, cases, before, after, result } of sets) {
		out.push("", "## " + title, "", ...breakdown(result), "", "新增通过 " + (result.gains.join("、") || "无") + "。退化 " + (result.losses.join("、") || "无") + "。",
			"", "| 题号 | 目标 | 原动作 | 新动作 | 判定 |", "|---|---|---|---|---|");
		for (const [i,q] of cases.entries()) {
			if (!result.changes.includes(q.id) && !result.missed.includes(q.id)) continue;
			const status = result.gains.includes(q.id) ? "进步" : result.losses.includes(q.id) ? "退化" : grade(q, after[i]) ? "均可" : "仍未通过";
			out.push("| " + [q.id, q.group + " · " + purpose(q), describe(q, before[i]), describe(q, after[i]), status].join(" | ") + " |");
		}
	}
	out.push("", "原始记录见 reference 和本轮 replay、control、candidate。运行 node tests/guozhan/common-loop.mjs --verify --dir 实验目录 复算。", "");
	return out.join("\n");
}
