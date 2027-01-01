import { axes, formulas, keys } from "./policy.mjs";
import { bank } from "./bank.mjs";
import { blocks } from "./schedule.mjs";

const cards = { sha: "杀", fire: "火杀", guohe: "过河拆桥", shunshou: "顺手牵羊", lebu: "乐不思蜀", juedou: "决斗", tao: "桃",
	shan: "闪", jiu: "酒", zhuge: "诸葛连弩", hanbing: "寒冰剑", qinggang: "青釭剑", chitu: "赤兔", wuzhong: "无中生有",
	wanjian: "万箭齐发", nanman: "南蛮入侵", zhibi: "知己知彼", tiesuo: "铁索连环", bagua: "八卦阵", tengjia: "藤甲" };
// A tactical goal can have additional support (e.g. the other seat has a dodge).
// Describe the preference without assuming both opponents have identical defenses.
export function purpose(q) {
	if (q.group === "破甲威胁") return "同血时先打无明闪且装备青釭剑的敌人";
	if (q.group === "酒杀") return "优先封同时持有酒与杀的敌人";
	return q.reason;
}
function describe(player) {
	const names = codes => codes.map(c => cards[c.split(":")[0]] ?? c).join("、");
	return [player.hp + "血", player.turned ? "翻面" : "", names(player.hand) || "空手",
		player.equip.length ? "装备" + names(player.equip) : ""].filter(Boolean).join(" · ");
}
export function guide() {
	const lines = ["# Common AI V2.2 · 1000 道开发题和 34 个实验参数", "",
		"前 900 题由刘备与魏延组合出一张指定牌。敌方为张辽与许褚、典韦与曹仁两组，座位轮换。所有手牌明示，答题只选一个合法目标。复核题另外分组，不列在开发题中。",
		"", "## 选人和发动公式", "",
		"普通牌原分来自引擎 get.effect，普通杀、火杀与乐再走 guozhanFocusScore。对二、三席分别计算下式，托管选择高分合法目标，平分沿用引擎选择。",
		"", "    单位 = max(1, |二席原分|, |三席原分|) / 4",
		"    候选分 = 该席原分 + 单位 × Σ(该参数权重 × 该席特征值)", "",
		"限定技题固定四席与目标，第一席发动，第三席为同伴。保留得分 0。技能目标回调乘以态度符号后求和，正数时发动原分 0.375，否则 −0.375。单位 0.25。只对发动加权。", "",
		"每个权重初始为 0，可调范围为 −4 到 +4 的整数。条件成立取 1，另注数值的按说明取值。不满足条件或本次用牌不同取 0。拆取指过河拆桥或顺手牵羊，杀包括火杀。",
		"", "| 参数 | 名称 | 特征值 | 搜索轮次 |", "|---|---|---|---:|",
		...keys.map(k => "| " + [k, axes[k], formulas[k], blocks.findIndex(b => b.includes(k)) + 1].join(" | ") + " |")];
	for (const [group, rows] of Object.entries(Object.groupBy(bank, q => q.group))) {
		if (rows[0].skill) {
			lines.push("", "## " + group, "", "| 题号 | 技能 | 一席 | 二席 | 三席 | 四席 | 时机 | 目标 |", "|---|---|---|---|---|---|---|---|");
			for (const q of rows) lines.push("| " + [q.id, q.card, ...q.scenario.players.map(describe), q.answer ? "发动" : "保留", q.reason].join(" | ") + " |");
			continue;
		}
		lines.push("", "## " + group, "", "| 题号 | 用牌 | 二席 | 三席 | 可选答案 | 战术目标 |", "|---|---|---|---|---|---|");
		for (const q of rows) {
			const [, a, b] = q.scenario.players;
			const answer = ["=", "kill"].includes(q.rule) ? "均可" : q.answer + 2 + "席";
			lines.push("| " + [q.id, cards[q.card], describe(a), describe(b), answer, purpose(q)].join(" | ") + " |");
		}
	}
	return lines.join("\n").trimEnd();
}
