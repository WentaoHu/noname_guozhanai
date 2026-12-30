import { maintainedJin } from "../../apps/core/mode/guozhan/src/jinRoster.js";
import { mkdir, readFile, readdir, realpath, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { loadPublicRoster } from "./public-roster.mjs";

const unique = values => [...new Set(values)];
// 历史记录可能未附晋势力，已注销的 ID 不能以缺省势力回流。
const retiredJin = new Set([
	"gz_jun_jin_simayi", "gz_simaliang", "gz_wangjun", "gz_malong",
	"gz_simalun", "gz_jin_guohuai", "gz_wenyang", "gz_bailingyun",
	"gz_sunxiù", "gz_yangjun", "gz_wangxiang", "gz_jin_zhangchunhua",
	"gz_new_jin_zhangchunhua", "gz_jin_simayi", "gz_new_jin_simayi", "gz_jin_wangyuanji",
	"gz_jin_simazhao", "gz_jin_xiahouhui", "gz_jin_simashi", "gz_duyu",
	"gz_zhanghuyuechen", "gz_jin_yanghuiyu", "gz_simazhou", "gz_shibao",
	"gz_weiguan", "gz_zhongyan", "gz_yangyan", "gz_zuofen",
	"gz_xuangongzhu", "gz_xinchang", "gz_yangzhi", "gz_jin_jiachong",
	"gz_jin_yanghu", "gz_dengai",
]);
const visible = row => !row.excluded && !retiredJin.has(row.id) && (
	(row.group !== "jin" && !row.doubleGroup?.includes("jin")) || maintainedJin(row.id)
);
const number = value => Number.isFinite(value) && value >= 0;
const sum = (values, key) => values.reduce((total, value) => total + (value[key] ?? 0), 0);

// The same general may move packs, and the same skill ID may belong to several generals.
// Deduplicate definitions, not independent games or independent general/skill pairs.
function rosterUnion(rosters) {
	const rows = new Map();
	for (const roster of rosters) for (const character of roster ?? []) {
		const existing = rows.get(character.id);
		if (!existing) rows.set(character.id, { ...character, skills: uniqueSkills(character.skills) });
		else {
			existing.skills = uniqueSkills([...existing.skills, ...character.skills]);
			if (!visible(character)) existing.excluded = true;
		}
	}
	return [...rows.values()];
}
function uniqueSkills(skills = []) {
	return [...new Map(skills.map(skill => [skill.id, skill])).values()];
}
function appearances(game) {
	// New snapshots register every observed identity. Old card history may prove
	// a swap occurred but cannot retroactively prove attribution of its skill count.
	const history = (game.cardHistory ?? []).flatMap(event =>
		[event.player, event.target, ...(event.targets ?? [])].flatMap(player => [player?.main, player?.deputy]));
	return new Set([...(game.seats ?? []).flat(), ...Object.keys(game.skills ?? {}), ...history].filter(Boolean));
}

export function summarizeCoverage(games, publicRoster) {
	const historical = rosterUnion(games.map(game => game.roster));
	// In real reports current source is authoritative; removed/renamed skills
	// from old batches never inflate the denominator. Union mode is for fixtures.
	const catalog = rosterUnion(publicRoster ? [publicRoster] : [historical]).filter(visible);
	const historicalNames = new Map(historical.map(row => [row.id, row]));
	const observed = games.map(game => ({ game, ids: appearances(game) }));
	const incomplete = new Set();
	const rows = catalog.map(character => {
		const name = character.name === character.id ? historicalNames.get(character.id)?.name ?? character.name : character.name;
		const played = observed.filter(({ ids }) => ids.has(character.id));
		const initial = played.filter(({ game }) => game.seats?.flat().includes(character.id)).length;
		const skills = character.skills.map(skill => {
			const samples = [];
			for (const { game } of played) {
				const sample = game.skills?.[character.id]?.[skill.id];
				if (number(sample?.uses)) samples.push({ sample, legacy: game.coverageVersion !== 2 });
				else incomplete.add(game);
			}
			const values = samples.map(({ sample }) => sample);
			const uses = values.length ? sum(values, "uses") : null;
			const legacy = samples.filter(item => item.legacy).map(item => item.sample);
			const decisions = values.filter(sample => number(sample.offers) && number(sample.declines));
			const events = Object.create(null);
			for (const sample of values) for (const [id, count] of Object.entries(sample.events ?? {}))
				if (number(count)) events[id] = (events[id] ?? 0) + count;
			const missing = played.length - values.length;
			const ambiguous = sum(values, "ambiguous");
			const status = !played.length ? "absent" : !values.length ? "unknown" :
				uses > 0 ? "covered" : ambiguous ? "ambiguous" : missing ? "unknown" :
				decisions.some(sample => sample.offers > 0) ? "review" : "zero";
			return { ...skill, name: skill.name === skill.id ? historicalNames.get(character.id)?.skills.find(s => s.id === skill.id)?.name ?? skill.name : skill.name,
				events, uses, games: values.filter(sample => sample.uses > 0).length,
				offers: decisions.length ? sum(decisions, "offers") : null,
				declines: decisions.length ? sum(decisions, "declines") : null,
				decisionSamples: decisions.length, sampled: values.length, missing, ambiguous,
				legacySamples: legacy.length, legacyUses: sum(legacy, "uses"),
				verifiedUses: sum(samples.filter(item => !item.legacy).map(item => item.sample), "uses"), status };
		});
		const sampled = played.filter(({ game }) => character.skills.every(skill => number(game.skills?.[character.id]?.[skill.id]?.uses))).length;
		return { ...character, name, appearances: played.length, initial, replacementOnly: played.length - initial, sampled, skills };
	});
	for (const game of games) if (!game.skills || !game.seats) incomplete.add(game);
	const skills = rows.flatMap(row => row.skills);
	const played = rows.filter(row => row.appearances);
	const uniqueIds = new Set(skills.map(skill => skill.id));
	const statusCounts = Object.fromEntries(["absent", "unknown", "zero", "review", "ambiguous", "covered"].map(status =>
		[status, skills.filter(skill => skill.status === status).length]));
	const removedDefinitions = historical.filter(visible).flatMap(row => {
		const current = catalog.find(character => character.id === row.id);
		return current ? row.skills.filter(skill => !current.skills.some(s => s.id === skill.id)).map(skill => ({ character: row.id, skill: skill.id })) : [];
	});
	return {
		scope: publicRoster ? "public-maintained" : "input-union",
		missingSnapshots: incomplete.size, legacyGames: games.filter(game => game.coverageVersion !== 2).length,
		roster: rows.length, eligible: rows.length, played: played.length,
		recorded: statusCounts.covered, verifiedRecorded: skills.filter(skill => skill.verifiedUses > 0).length,
		skills: skills.length, playedSkills: played.reduce((total, row) => total + row.skills.length, 0),
		uniqueSkills: uniqueIds.size, uniqueRecorded: new Set(skills.filter(skill => skill.uses > 0).map(skill => skill.id)).size,
		statusCounts, missingSkillSamples: sum(skills, "missing"),
		unplayed: rows.filter(row => !row.appearances).map(row => row.id),
		historicalRemovedSkills: removedDefinitions, rows,
	};
}

const escape = value => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
const packs = {
	guozhan_default: "标准", guozhan_han: "标准·汉", guozhan_hanjin_jin: "标准·晋", guozhan_zhen: "阵", guozhan_shi: "势",
	guozhan_bian: "变", guozhan_quan: "权", guozhan_fenbi: "分壁",
	guozhan_bingqing_shi: "矢", guozhan_bingqing_nu: "弩", guozhan_bingqing_fa: "发",
	guozhan_buchen_shang: "不臣·上", guozhan_buchen_zhong: "不臣·中", guozhan_buchen_xia: "不臣·下",
};
const labels = {
	absent: "未出场", unknown: "缺少记录", zero: "零发动", review: "有机会且零发动",
	ambiguous: "技能归属不明", covered: "有发动记录",
};
const rate = (value, total) => total ? (100 * value / total).toFixed(1) + "%" : "—";

export function coverageTable(summary) {
	const { rows, played, eligible, recorded, verifiedRecorded, skills, statusCounts } = summary.coverage;
	const width = Math.max(0, ...rows.map(row => row.skills.length));
	const headers = Array.from({ length: width }, (_, i) => "<th>技能 " + (i + 1) + "</th>").join("");
	const packNames = unique(rows.map(row => row.pack));
	const packOptions = packNames.map(pack => `<option value="${escape(pack)}">${escape(packs[pack] ?? pack)}</option>`).join("");
	const body = rows.map(row => {
		const cells = row.skills.map(skill => {
			const status = skill.uses > 0 ? skill.uses + " 次 / " + skill.games + " 局" : labels[skill.status];
			const choice = skill.offers == null ? "机会未知" : "机会 " + skill.offers + " · 取消 " + skill.declines + "（" + skill.decisionSamples + " 局有记录）";
			const sources = Object.entries(skill.events).map(([id, count]) => id + " × " + count);
			const details = [row.appearances ? choice : "", skill.missing ? "缺少 " + skill.missing + " 局" : "",
				skill.uses === 0 && skill.missing ? "已有样本 0 次" : "",
				skill.ambiguous ? "归属不明 " + skill.ambiguous + " 次" : "",
				skill.legacySamples ? "旧版 " + skill.legacySamples + " 局 / " + skill.legacyUses + " 次（未核验换将）" : ""].filter(Boolean).join(" · ");
			return `<td class="${skill.status}" title="${escape([skill.id, ...sources].join(" · "))}"><b>${escape(skill.name)}</b><br>${status}<br><small>${escape(details)}</small></td>`;
		});
		const states = unique(row.skills.flatMap(skill => [skill.status, ...(skill.missing ? ["unknown"] : []), ...(skill.ambiguous ? ["ambiguous"] : [])]));
		if (!row.appearances) states.push("absent");
		return `<tr data-state="${states.join(" ")}" data-pack="${escape(row.pack)}"><td>${escape(packs[row.pack] ?? row.pack)}</td><td title="${escape(row.id)}">${escape(row.name)}<br><small>${escape(row.id)}</small></td><td>${row.appearances} / ${row.sampled}<br><small>开局 ${row.initial} · 换入 ${row.replacementOnly}</small></td>${cells.join("")}${"<td></td>".repeat(width - cells.length)}</tr>`;
	});
	const packRows = packNames.map(pack => {
		const selected = rows.filter(row => row.pack === pack);
		const skills = selected.flatMap(row => row.skills);
		const hit = skills.filter(skill => skill.uses > 0).length;
		return `<tr><td>${escape(packs[pack] ?? pack)}</td><td>${selected.filter(row => row.appearances).length} / ${selected.length}</td><td>${hit} / ${skills.length}（${rate(hit, skills.length)}）</td><td>${skills.filter(skill => skill.status === "review" || skill.status === "zero").length}</td><td>${skills.filter(skill => skill.missing > 0).length}</td></tr>`;
	});
	return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>国战全公开将池技能覆盖</title>
<style>body{font:15px/1.5 "Microsoft YaHei",sans-serif;margin:24px;color:#183248}table{border-collapse:collapse;width:100%;margin-bottom:20px}th,td{padding:8px 12px;text-align:left;border-bottom:1px solid #d9e1e5;vertical-align:top}th{background:#154653;color:white;position:sticky;top:0}small{color:#536070}.absent{background:#edf0f1}.unknown,.ambiguous{background:#e3e8f6}.covered{background:#e0f4e8}.review{background:#ffd3c9}.zero{background:#fff3cc}select,input{padding:6px}section{overflow:auto}h1{margin-bottom:4px}.metrics{display:flex;gap:24px;flex-wrap:wrap}.metrics b{display:block;font-size:24px}</style></head><body>
<h1>国战全公开将池技能覆盖</h1><p>${summary.synthetic ? "合成测试数据 · 非真实跑局结果 · " : ""}正常结束 ${summary.finished} / ${summary.requested} 局 · 缺少快照或技能记录 ${summary.coverage.missingSnapshots} 局 · 旧版记录 ${summary.coverage.legacyGames} 局</p>
<div class="metrics"><div><b>${played} / ${eligible}</b>公开维护武将出场（${rate(played, eligible)}）</div><div><b>${recorded} / ${skills}</b>武将—技能有发动记录（${rate(recorded, skills)}）</div><div><b>${verifiedRecorded} / ${skills}</b>新版归属记录有发动</div><div><b>${summary.coverage.uniqueRecorded} / ${summary.coverage.uniqueSkills}</b>全局去重技能 ID 有记录</div></div>
<p>未出场 ${statusCounts.absent} 项 · 缺少记录 ${statusCounts.unknown} 项 · 归属不明 ${statusCounts.ambiguous} 项 · 有机会且零发动 ${statusCounts.review} 项 · 其他零发动 ${statusCounts.zero} 项。部分缺失仍可能已有发动记录，单元格会标注缺少的局数。</p>
<p>范围：当前公开维护普通武将（排除所有含晋武将、归档及君主/野心家特殊包）。每个武将 ID × 技能 ID 为独立指标，跨局累计；全局技能另按 ID 去重。包含异常局已保存的数据。出场局数含局中换入；旧版发动无法追溯校验换将归属。零发动不代表技能实现有错，持续效果与被动修正需专项验证。</p>
<h2>分包汇总</h2><section><table><thead><tr><th>分包</th><th>出场武将</th><th>技能发动覆盖</th><th>零发动技能</th><th>存在缺失样本技能</th></tr></thead><tbody>${packRows.join("")}</tbody></table></section>
<h2>武将明细</h2><p><label>分包 <select id="pack"><option value="">全部</option>${packOptions}</select></label>　<label>技能状态 <select id="filter"><option value="">全部</option>${Object.entries(labels).map(([id, label]) => `<option value="${id}">${label}</option>`).join("")}</select></label>　<label>搜索 <input id="search" placeholder="武将、ID、技能"></label></p>
<section><table><thead><tr><th>分包</th><th>武将</th><th>出场 / 完整样本</th>${headers}</tr></thead><tbody>${body.join("\n")}</tbody></table></section>
<script>
const filter = document.querySelector("#filter"), pack = document.querySelector("#pack"), search = document.querySelector("#search");
function update() {
	for (const row of document.querySelectorAll("tr[data-state]")) row.hidden =
		(!!filter.value && !row.dataset.state.split(" ").includes(filter.value)) ||
		(!!pack.value && row.dataset.pack !== pack.value) ||
		!(row.textContent + " " + [...row.querySelectorAll("[title]")].map(cell => cell.title).join(" ")).toLowerCase().includes(search.value.trim().toLowerCase());
}
filter.onchange = pack.onchange = search.oninput = update;
</script></body></html>`;
}

export async function saveCoverage(output, summary, reports, publicRoster) {
	summary.coverage = summarizeCoverage(reports, publicRoster ?? await loadPublicRoster());
	await mkdir(output, { recursive: true });
	await writeFile(join(output, "summary.json"), JSON.stringify(summary, null, 2));
	await writeFile(join(output, "summary.html"), coverageTable(summary));
}

export async function readBatches(directories) {
	const games = [], seen = new Set(), ids = new Map();
	for (const dir of directories) {
		const files = (await readdir(dir)).filter(file => /^game-\d+\.json$/.test(file)).sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
		for (const file of files) {
			const path = await realpath(join(dir, file));
			if (seen.has(path)) continue;
			seen.add(path);
			const raw = await readFile(path, "utf8"), report = JSON.parse(raw);
			if (!report || typeof report !== "object" || Array.isArray(report)) throw Error("无效的报告 " + path);
			if (report.reportId) {
				if (ids.has(report.reportId)) {
					if (ids.get(report.reportId) !== raw) throw Error("重复 reportId 但内容不一致: " + report.reportId);
					continue;
				}
				ids.set(report.reportId, raw);
			}
			games.push({ ...report, file: path });
		}
	}
	if (!games.length) throw Error("指定目录内没有 game-N.json");
	return games;
}

// Merge saved batches without starting a browser, even if selection failed or
// the reports contain different subsets of the roster.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	const [output, ...directories] = process.argv.slice(2);
	if (!directories.length) throw Error("请指定输出目录和各批报告目录");
	const games = await readBatches(directories);
	if (games.some(game => game.synthetic === true) && !games.every(game => game.synthetic === true))
		throw Error("禁止混合合成测试数据和真实跑局报告");
	const summary = {
		requested: games.length, finished: games.filter(game => game.status === "finished").length,
		clean: games.filter(game => game.status === "finished" && !game.errors?.length).length,
		resourceErrors: sum(games, "resourceErrors"),
		synthetic: games.every(game => game.synthetic === true),
		games: games.map(({ file, status, errors }) => ({ file, status, errors })),
	};
	await saveCoverage(output, summary, games);
}
