import { axes, keys, defaults } from "./policy.mjs";
import { bank } from "./bank.mjs";
import { describe, breakdown } from "./report.mjs";
import { compare } from "./search.mjs";
import { read, digest } from "./collect.mjs";
import { history, folder, loadRows } from "./history.mjs";
import assert from "node:assert/strict";

const weights = w => keys.filter(k => w[k] !== 0).map(k => axes[k] + " " + w[k]).join("、") || "全零";
const diff = result => result.start + "→" + result.end + "/" + result.total;
const ids = list => list.join("、") || "无";
export function summarize(dir) {
	const state = history(dir);
	const native = loadRows(dir + "/reference", bank);
	const net = compare(bank, native, state.rows);
	const lines = ["# Common AI V2.2 晨报", "",
		"已完成 " + state.night + " 轮。按实际保留的参数，开发题从 " + net.start + " 到 " + net.end +
			" / 1000。新增 " + net.gains.length + "，退化 " + net.losses.length + "，仍未通过 " + net.missed.length + "。",
		"", "本次测明牌三人选人和四人限定技时机。每轮复核用新题族，不能把不同轮的复核分数当成同一张卷子，也不能据此判断八人胜率。没有改动正式 AI。",
		"", ...breakdown(net), "", "| 轮次 | 候选改动 | 开发题 | 新增 / 退化 | 复核 | 保留 |", "|---:|---|---|---|---|---|"];
	let start = defaults, parent = digest(read(dir + "/ready.json"));
	let windows = bank.length;
	for (let n = 1; n <= state.night; n++) {
		const d = folder(n);
		const record = read(dir + "/" + d + "/record.json");
		assert.deepEqual(record.start, start);
		assert.equal(record.parent, parent);
		start = record.next;
		parent = digest(record);
		windows += record.plan.replay.length + record.check.total * 2;
		const changes = record.plan.path.map(t => axes[t.key] + " " + t.value).join("、") || "无";
		lines.push("| [" + n + "](" + d + "/morning.md) | " + changes + " | " + diff(record.dev) +
			" | " + record.dev.gains.length + " / " + record.dev.losses.length + " | " + diff(record.check) + " | " +
			(record.accepted ? "是" : "否，沿用上轮") + " |");
	}
	lines.push("", "累计实际执行 " + windows + " 个定向窗口，包含保留技能的决策窗口，单轴探针另计。每轮点进晨报可看目标、动作和结算。",
		"", "当前实验权重（其余为零） " + weights(start) + "。", "",
		"相对最初基线的退化题 " + ids(net.losses) + "。", "",
		"仍未通过 " + ids(net.missed) + "。", "", "相对最初基线的新增通过题 " + ids(net.gains) + "。", "",
		"## 单项参数证据", "", "下表列出只动这一项时，−4 与 +4 实际选择不同的题。不同参数可能改变同一道题。", "",
		"| 参数 | 项目 | 数量 | 题号 |", "|---|---|---:|---|");
	for (const k of keys) lines.push("| " + [k, axes[k], state.evidence[k].length, ids(state.evidence[k])].join(" | ") + " |");
	lines.push("", "## 最终保留的改动与原始选择对照", "",
		"| 题号 | 考点 | 最初动作 | 最终动作 | 结果 |", "|---|---|---|---|---|");
	for (const [i, q] of bank.entries()) {
		if (!net.changes.includes(q.id)) continue;
		const status = net.gains.includes(q.id) ? "进步" : net.losses.includes(q.id) ? "退化" : "得分不变";
		lines.push("| " + [q.id, q.group, describe(q, native[i]), describe(q, state.rows[i]), status].join(" | ") + " |");
	}
	return { night: state.night, parent, markdown: lines.join("\n") + "\n" };
}
