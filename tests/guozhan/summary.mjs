import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

export function summarizeCoverage(games) {
	const roster = games.find(game => game.roster)?.roster ?? [];
	const rows = roster.map(character => {
		const appearances = games.filter(game => game.seats?.flat().includes(character.id));
		const skills = character.skills.map(skill => {
			const samples = appearances.map(game => game.skills?.[character.id]?.[skill.id]).filter(Boolean);
			const uses = samples.reduce((sum, sample) => sum + sample.uses, 0);
			const events = {};
			for (const sample of samples) {
				for (const [id, count] of Object.entries(sample.events ?? {})) events[id] = (events[id] ?? 0) + count;
			}
			const decisions = samples.filter(sample => sample.offers != null);
			const offers = decisions.length ? decisions.reduce((sum, sample) => sum + sample.offers, 0) : null;
			const declines = decisions.length ? decisions.reduce((sum, sample) => sum + sample.declines, 0) : null;
			return { ...skill, events, uses, games: samples.filter(sample => sample.uses > 0).length, offers, declines };
		});
		const sampled = appearances.filter(game => game.skills?.[character.id]).length;
		return { ...character, appearances: appearances.length, sampled, skills };
	});
	const incomplete = games.filter(game => !game.skills || game.seats?.flat().some(id => !game.skills[id]));
	const eligible = rows.filter(row => !row.excluded);
	const played = eligible.filter(row => row.appearances);
	const skills = played.flatMap(row => row.skills);
	return {
		missingSnapshots: incomplete.length, roster: rows.length, eligible: eligible.length, played: played.length,
		recorded: skills.filter(skill => skill.uses).length, skills: skills.length,
		unplayed: eligible.filter(row => !row.appearances).map(row => row.id),
		excluded: rows.filter(row => row.excluded).map(row => row.id),
		rows,
	};
}

const escape = value => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const packs = {
	guozhan_default: "标准", guozhan_han: "标准·汉", guozhan_buchen_shang: "不臣·上",
	guozhan_buchen_zhong: "不臣·中", guozhan_buchen_xia: "不臣·下",
};

export function coverageTable(summary) {
	const { rows, played, eligible, recorded, skills } = summary.coverage;
	const width = Math.max(0, ...rows.map(row => row.skills.length));
	const headers = Array.from({ length: width }, (_, i) => "<th>技能 " + (i + 1) + "</th>").join("");
	const body = rows.map(row => {
		const cells = row.skills.map(skill => {
			const status = row.appearances && !row.sampled ? "缺少记录" : row.excluded ? "将池排除" : !row.appearances ? "未出场" : skill.uses + " 次 / " + skill.games + " 局";
			const choice = skill.offers == null ? "机会未知" : "机会 " + skill.offers + " · 取消 " + skill.declines;
			const color = row.excluded ? "off" : skill.uses ? "hit" : skill.offers ? "check" : "zero";
			const sources = Object.entries(skill.events).map(([id, count]) => id + " × " + count);
			return `<td class="${color}" title="${escape([skill.id, ...sources].join(" · "))}"><b>${escape(skill.name)}</b>　${status}<br><small>${row.appearances ? choice : ""}</small></td>`;
		});
		const flag = row.excluded ? "excluded" : !row.appearances ? "absent" : !row.sampled ? "unknown" : row.skills.some(skill => !skill.uses && skill.offers) ? "review" : row.skills.some(skill => !skill.uses) ? "missing" : "covered";
		return `<tr data-state="${flag}"><td>${escape(packs[row.pack] ?? row.pack)}</td><td title="${escape(row.id)}">${escape(row.name)}</td><td>${row.appearances}${row.sampled !== row.appearances ? " (" + row.sampled + ")" : ""}</td>${cells.join("")}${"<td></td>".repeat(width - cells.length)}</tr>`;
	});
	return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>国战技能覆盖</title>
<style>body{font:16px/1.5 "Microsoft YaHei",sans-serif;margin:28px;color:#183248}table{border-collapse:collapse;width:100%}th,td{padding:7px 12px;text-align:left;border-bottom:1px solid #d9e1e5}th{background:#154653;color:white;position:sticky;top:0}small{color:#536070}.off{background:#edf0f1}.hit{background:#e0f4e8}.check{background:#ffd3c9}.zero{background:#fff3cc}</style>
<h1>国战技能覆盖</h1><p>正常结束 ${summary.finished} / ${summary.requested} 局 · 缺少快照 ${summary.coverage.missingSnapshots} 局 · 出场 ${played} / ${eligible} 名可选武将 · 已记录发动 ${recorded} / ${skills} 个出场武将技能</p>
<p>按开局主副将统计，含异常局停止前已保存的数据。出场列括号内为有技能快照的局数。红色表示有选择机会且零发动，黄色表示零发动且机会未知。次数含归属子技能的独立结算，悬停可查事件来源。仅统计引擎可识别的发动及托管选择，持续修正效果可能缺少独立事件。</p>
<p><label>筛选武将 <select id="filter"><option value="">全部</option><option value="review">有机会且零发动</option><option value="missing">其他零发动</option><option value="covered">所有技能均有记录</option><option value="absent">可选但未出场</option><option value="unknown">缺少记录</option><option value="excluded">将池排除</option></select></label></p>
<table><thead><tr><th>分包</th><th>武将</th><th>出场局数</th>${headers}</tr></thead><tbody>${body.join("\n")}</tbody></table>
<script>
document.querySelector("#filter").onchange = function () {
	for (const row of document.querySelectorAll("tr[data-state]")) row.hidden = !!this.value && row.dataset.state !== this.value;
};
</script></html>`;
}

export async function saveCoverage(output, summary, reports) {
	summary.coverage = summarizeCoverage(reports);
	await writeFile(join(output, "summary.json"), JSON.stringify(summary, null, 2));
	await writeFile(join(output, "summary.html"), coverageTable(summary));
}

// Merge saved batches without starting a browser.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	const [output, ...directories] = process.argv.slice(2);
	if (!directories.length) throw Error("请指定输出目录和各批报告目录");
	await mkdir(output, { recursive: true });
	const games = [];
	let firstRoster;
	for (const dir of directories) {
		const files = (await readdir(dir)).filter(file => /^game-\d+\.json$/.test(file)).sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
		for (const file of files) {
			const report = JSON.parse(await readFile(join(dir, file), "utf8"));
			if (!report.roster || (!report.skills && report.status === "finished")) throw Error("缺少技能记录 " + join(dir, file));
			firstRoster ??= JSON.stringify(report.roster);
			if (JSON.stringify(report.roster) !== firstRoster) throw Error("分包或技能名单不一致 " + dir);
			games.push({ ...report, file: join(dir, file) });
		}
	}
	const summary = {
		requested: games.length,
		finished: games.filter(game => game.status === "finished").length,
		clean: games.filter(game => game.status === "finished" && !game.errors.length).length,
		resourceErrors: games.reduce((total, game) => total + game.resourceErrors, 0),
		games: games.map(({ file, status, errors }) => ({ file, status, errors })),
	};
	await saveCoverage(output, summary, games);
}
