import { writeFileSync,renameSync } from "node:fs";
import { dirname,join } from "node:path";
import { randomUUID } from "node:crypto";
import { offline } from "./night.mjs";
import { volumes } from "./volumes.mjs";
import { proposeTiming } from "../loop/search.mjs";
import { defaults } from "../loop/policy.mjs";
import { pick } from "./search.mjs";

const list = a => a.join("、") || "无";
const decks = {normal:"普通",hanjin:"汉晋应变"};
const nonzero = w => list(Object.keys(w).filter(k => w[k]).map(k => k+"="+w[k]));

export function morning({ state,log }) {
	const { meta,sessions,entries } = log;
	const page = [
		"# Loop 3.0 实验晨报","",
		"构建 "+meta.identity.engine+" · "+meta.profile+" · 并发 "+meta.parallel,
		"","已完成 "+state.rounds.length+" 轮，"+(state.exhausted ? "公开复核卷耗尽" : "未完成轮次不计分")+"。",
		"继承参数 "+nonzero(state.weights)+"。八人实战 0 局，最终留出 0 组。","",
		"## 预算和继承","",
	];
	for (const s of sessions) {
		page.push("- "+new Date(s.started).toISOString()+"，预算 "+s.hours+" 小时，"+
			(s.end ? "用时 "+Math.ceil((s.end-s.started)/1000)+" 秒" : "未正常收尾")+"，从第 "+s.from+
			" 轮后继续，父记录 "+s.parent.slice(0,12)+"，"+(s.reason ?? "未写结束标记"));
	}
	const raw = entries.flatMap(e => e.rows ?? []);
	let offset = 0;
	const inputs = {};
	page.push("","## 开发题与机会","", "已结算 "+raw.length+" 次，包含重放和复核。固定明牌题均从首席观察。");
	for (const {deck,cases,skipped} of volumes(meta.profile).open("dev","search")) {
		const rows = inputs[deck] = raw.slice(offset,offset+cases.length);
		offset += cases.length;
		const groups = new Set(cases.slice(0,rows.length).map(q => q.group));
		page.push("", "### "+decks[deck],"",
			"已采集 "+rows.length+"/"+cases.length+"，覆盖 "+groups.size+" 题族，三人 "+
			rows.filter(r => !r.skill).length+"，四人 "+rows.filter(r => r.skill).length+"。缺牌 "+skipped.length+"。");
		if (!state.probes[deck]) continue;
		const stats = Object.entries(state.probes[deck]);
		const effective = stats.filter(([,v]) => v.changed.length);
		page.push("真实改选 "+effective.length+" 项。","",
			"| 参数 | 可区分输入 | 改选次数 | 首例 |","|---|---:|---:|---|");
		for (const [k,v] of stats) page.push("| "+[k,v.opportunities,v.changed.length,v.changed[0]?.[1] ?? "—"].join(" | ")+" |");
		const missed = state.unresolved[deck];
		if (!missed) continue;
		page.push("","最终保留 "+(cases.length-missed.length)+"/"+cases.length+"。未解决 "+list(missed)+"。");
		const fixed = missed.filter(id => !effective.some(([,v]) => v.changed.some(x => x[1] === id)));
		page.push("单项探针未改选，交能力复查 "+list(fixed)+"。");
		// A development-only diagnosis after the last screen. This may
		// explain a miss, but must never replace or rescreen a candidate.
		const axes = ["reserve","urgent","full","opening"];
		if (state.exhausted && axes.every(k => state.probes[deck][k].changed.length)) {
			const plan = proposeTiming(cases,rows,defaults,axes);
			const possible = cases.filter((q,i) => q.skill && missed.includes(q.id) &&
				pick(rows[i],{ ...state.weights,...plan.weights }) === q.answer);
			if (possible.length) page.push("限定技联合枚举 "+plan.counts.tested+" 组，从零权重试算 "+
				nonzero(plan.weights)+" 预计可修正 "+list(possible.map(q => q.id))+
				"。此处只看开发题，未执行新结算，未进入继承链。");
		}
	}
	for (const r of state.rounds) {
		page.push("","## "+r.volume+" · "+(r.reasons.length ? "否决" : "保留"),"",
			"起点 "+nonzero(r.start)+"。候选 "+nonzero(r.plan.weights)+"。否决原因 "+list(r.reasons)+"。");
		let w = r.start;
		for (const {key,value} of r.plan.path) {
			const next = {...w,[key]:value};
			const changes = Object.keys(inputs).map(d => decks[d]+" "+inputs[d].filter(row => pick(row,w)!==pick(row,next)).length);
			page.push("- "+key+" 从 "+w[key]+" 到 "+value+"，按分数预计改选 "+list(changes));
			w = next;
		}
		for (const [label,group] of [["开发",r.changes],["复核",r.review]]) {
			for (const {deck,result:t} of group) {
				page.push("",decks[deck]+label+" "+t.start+"→"+t.end+"/"+t.total+
					"，分歧 "+t.changes.length+"。新增 "+list(t.gains)+"。退化 "+list(t.losses)+"。候选未通过 "+list(t.missed)+"。");
			}
		}
	}
	page.push("","请让Codex校验 WentaoHu/noname_guozhanai 仓库里的结果，附 Codex-results.json。","",
		"校验链 "+state.parent,"");
	return page.join("\n");
}

export async function publishLocal(file) {
	const result = await offline(file);
	const path = join(dirname(file),"晨报.md");
	const tmp = path+"."+randomUUID();
	writeFileSync(tmp,morning(result));
	renameSync(tmp,path);
	console.log(path,"请让Codex校验 WentaoHu/noname_guozhanai 仓库里的结果，附",file);
}
