import { readdir, writeFile } from "node:fs/promises";
import { resolve, join, relative } from "node:path";
import { digest, read } from "./tuning-plan.mjs";
import { rawPath } from "./nightly.mjs";

const optional = async file => read(file).catch(() => null);
const display = x => (x == null ? "未知" : JSON.stringify(x));
export function aggregate(rows) {
	const buckets = new Map(),
		seen = new Set();
	for (const row of rows) {
		const { m, clean, bad, played, release } = row;
		if (seen.has(m.id)) continue;
		seen.add(m.id);
		const { seed, groups, parallel, ...policy } = m.options;
		const key = digest([m.sha, m.build?.fingerprint ?? m.id, m.protocol, m.browser, policy]);
		if (!buckets.has(key)) buckets.set(key, { sha: m.sha, clean: 0, bad: 0, played: new Set(), runs: [] });
		const b = buckets.get(key);
		b.clean += clean ?? 0;
		b.bad += bad ?? 0;
		for (const id of played) b.played.add(id);
		b.runs.push({ id: m.id, start: m.start, status: m.status, clean, bad, experiment: release });
	}
	return Object.fromEntries([...buckets].map(([key, b]) => [key, { ...b, played: [...b.played].sort() }]));
}

async function daily(dir) {
	const m = await read(join(dir, "manifest.json"));
	const samples = [],
		errors = [],
		played = [];
	let release = null,
		clean = null,
		bad = null,
		coverage = null;
	for (const s of m.stages) {
		if (s.name === "build") continue;
		const path = s.raw ? resolve(dir, s.raw) : rawPath(join(dir, s.log));
		if (!path) continue;
		const link = name => relative(dir, join(path, name)).replaceAll("\\", "/");
		const files = await readdir(path).catch(() => []);
		if (s.name === "auto") {
			const summary = await optional(join(path, "summary.json"));
			if (summary) {
				coverage = summary.coverage;
				played.push(...coverage.rows.filter(r => r.appearances).map(r => r.id));
			}
			for (const name of files.filter(x => /^game-\d+\.json$/.test(x)).sort()) {
				const game = await optional(join(path, name));
				const ok = game?.status === "finished" && !game.errors?.length && !game.exceptionCount;
				if (ok) clean = (clean ?? 0) + 1;
				else
					errors.push({
						type: game?.status ?? "损坏",
						file: link(name),
						index: game?.index,
						command: "node tests/guozhan/shared-report.mjs " + path,
					});
			}
			bad = errors.length;
			if (bad) clean ??= 0;
		} else {
			const command = "node tests/guozhan/tune.mjs --replay " + path;
			const report = await optional(join(path, "release.json"));
			if (report && s.status === "complete") release = report;
			for (const batch of files.filter(x => /^(train|validation|holdout)-/.test(x)).sort()) {
				const data = await optional(join(path, batch, "benchmark.json"));
				if (!data) errors.push({ type: "残缺批次", file: link(batch), command });
				for (const g of data?.summary.groups ?? []) {
					if (g.reason) errors.push({ type: g.reason, file: link(join(batch, "benchmark.json")), group: g.group, command });
					else if (g.divergence)
						for (const d of g.divergence.filter(Boolean))
							samples.push({
								type: "策略分歧",
								group: g.group,
								leg: d.leg,
								seat: d.seat,
								index: d.index,
								file: link(join(batch, g.legs[d.leg].file)),
								command,
							});
				}
			}
			if (files.includes("failure.json")) errors.push({ type: "实验失败", file: link("failure.json"), command });
		}
	}
	const h = release?.holdout;
	const lines = [
		"# 国战夜跑 " + m.id,
		"",
		m.sha +
			" · " +
			(m.status ?? "中断") +
			" · " +
			(m.end ? Math.round((Date.parse(m.end) - Date.parse(m.start)) / 1000) + " 秒" : "耗时未知"),
		"",
		"托管正常 " +
			display(clean) +
			"，异常 " +
			display(bad) +
			"，未出场 " +
			display(coverage?.unplayed.length) +
			"，技能未记录发动 " +
			display(coverage ? coverage.skills - coverage.recorded : null),
		"",
		"留出有效独立组 " +
			display(h?.validPairs) +
			"，候选 " +
			display(release?.frozen.candidate?.id) +
			"，B−A " +
			display(h?.delta) +
			"，95% 区间 " +
			display(h?.interval),
		"",
		"AI-12 " + display(release?.conclusion) + " " + display(release?.reasons) + "。待审伤害未定性，未验人工安全标签和移动端。",
		"",
		...m.stages.map(s => "- [" + s.name + "](" + s.log + ") " + s.status + " " + (s.reason ?? "")),
		"",
		"## 异常、卡局优先，其次按原始批次与组号取首处分歧",
		"",
	];
	const unique = new Map([...errors, ...samples].map(x => [x.file + "#" + (x.group ?? x.index), x]));
	for (const x of [...unique.values()].slice(0, 10))
		lines.push(
			"- [" + x.type + " " + [x.group, x.leg, x.seat, x.index].map(n => n ?? "-").join("/") + "](" + x.file + ") `" + x.command + "`"
		);
	await writeFile(join(dir, "exceptions.json"), JSON.stringify(errors, null, 2));
	await writeFile(join(dir, "daily-report.md"), lines.join("\n") + "\n");
	return { m, release, clean, bad, played };
}

export async function rebuild(dirs) {
	const rows = [];
	for (const dir of [...new Set(dirs.map(d => resolve(d)))].sort()) rows.push(await daily(dir));
	const summary = aggregate(rows);
	console.log(JSON.stringify(summary, null, 2));
	return summary;
}
