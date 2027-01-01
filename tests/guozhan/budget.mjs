import { mkdir, lstat, writeFile, realpath } from "node:fs/promises";
import { join, dirname, basename, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs, isDeepStrictEqual as equal } from "node:util";
import { digest, save, read, batchFor, plan } from "./tuning-plan.mjs";
import { policyFor } from "./harness/tuning-policy.mjs";
import { replayBatch } from "./paired-replay.mjs";
import { protocol } from "./paired-stats.mjs";
import { scenario, screen, safetyBudget, searchCost, direct, precision, recommendation, changedAxes } from "./budget-model.mjs";

export function partitionOf(name) {
	const match = /^(train|validation)-tune-\d+(?:\.\d+)?(?:-\d+(?:\.\d+)?)*$/.exec(name);
	if (!match) throw Error("Only train/validation batches are allowed");
	return match[1];
}
async function regular(file) {
	const st = await lstat(file);
	if (!st.isFile() || (await realpath(file)) !== resolve(file)) throw Error("Expected original file " + file);
	return st.size;
}
const total = (rows, key) => rows.reduce((n, r) => n + r[key], 0);
async function development(root, name, exp, labels) {
	const partition = partitionOf(name),
		dir = join(root, name);
	const file = join(dir, "manifest.json");
	let bytes = await regular(file);
	const data = await read(file),
		p = data.config.policies.B;
	const candidate = policyFor(exp.options.stage, p.weights);
	const expected = batchFor(exp, partition, exp.split[partition], candidate);
	if (!equal(data, expected) || name !== partition + "-" + candidate.id) throw Error("Wrong source, version or partition");
	const axes = changedAxes(candidate);
	for (const f of data.fixtures) {
		const path = join(dir, "leg-" + f.group + "-" + f.leg + ".json");
		try {
			bytes += await regular(path);
		} catch (e) {
			if (e.code !== "ENOENT") throw e;
		}
	}
	const { summary } = await replayBatch(dir, expected);
	let elapsedMs = null;
	const benchmark = join(dir, "benchmark.json");
	try {
		bytes += await regular(benchmark);
		const report = await read(benchmark);
		if (equal(report.config, data.config) && report.elapsedMs > 0) elapsedMs = report.elapsedMs;
	} catch (e) {
		if (e.code !== "ENOENT") throw e;
	}
	const rows = [],
		bound = [];
	for (const g of summary.groups) {
		if (g.reason) {
			rows.push({ seed: g.seed, group: g.group, excluded: g.reason });
			continue;
		}
		const legs = await Promise.all(g.legs.map((_, i) => read(join(dir, "leg-" + g.group + "-" + i + ".json"))));
		const evidence =
			axes.length === 1
				? screen(legs, data.config.policies, axes[0])
				: { unknown: { reason: "multi-axis" }, opportunities: 0, preferred: 0, actions: 0 };
		const terminal = legs[0].ending.seats.some((s, i) => s.outcome !== legs[1].ending.seats[i].outcome);
		rows.push({ group: g.group, seed: g.seed, delta: g.delta, terminal, evidence });
		for (const label of labels.filter(l => l.group === g.group && l.batch === name)) {
			const leg = legs[label.leg],
				d = leg?.decisions.find(d => d.index === label.index && d.seat === label.seat);
			if (label.partition && label.partition !== partition) throw Error("Invalid review partition");
			if (
				!d ||
				!["chooseCard", "chooseButton", "chooseTarget"].includes(d.kind) ||
				d.policy?.id !== (candidate.stage === "play" ? leg.assignments[label.seat - 1] : "baseline")
			)
				throw Error("Unbound label");
			bound.push({ ...label, side: leg.sides[label.seat - 1] });
		}
	}
	const B = summary.totals.B;
	return {
		source: name,
		partition,
		id: p.id,
		axes,
		version: p.version,
		bytes,
		elapsedMs,
		games: data.fixtures.length,
		valid: summary.validPairs,
		policyCalls: B.calls,
		uses: B.uses,
		changed: B.changed,
		shadowOnly: summary.shadow.differences,
		critical: summary.conclusion === "Regression" || B.decisionMs.p95 > protocol.maxP95Ms,
		rows,
		bound,
	};
}

export async function budget(manifest, names, groups = 50, labels = []) {
	for (const name of names) partitionOf(name);
	if (!names.length || new Set(names).size !== names.length || labels.some(l => !names.includes(l.batch)))
		throw Error("Specify unique development batches");
	if (!["manifest.json", "scope.json", "freeze.json"].includes(basename(manifest)) || /(^|[\\/])holdout(?:-|[\\/])/.test(manifest))
		throw Error("Expected AI-12C manifest");
	const scope = await read(manifest),
		source = scope.attachments?.experiment;
	if (scope.schema !== "AI-12C/1" || !equal(scope.protocol, protocol) || !source || basename(source.file) !== "experiment.json")
		throw Error("Missing frozen experiment");
	await regular(source.file);
	const exp = await read(source.file),
		root = dirname(source.file);
	if (digest(exp) !== source.hash || !equal(exp, await plan(exp.options, exp.build, exp.browser, exp.source)))
		throw Error("Experiment mismatch");
	const batches = [];
	for (const name of names.slice().sort()) batches.push(await development(root, name, exp, labels));
	if (batches.flatMap(b => b.bound).length !== labels.length) throw Error("Unmatched development label");
	const search = searchCost(groups, new Set(exp.options.axes).size, exp.options.rounds);
	const candidates = [];
	for (const [id, list] of Object.entries(Object.groupBy(batches, b => b.id))) {
		const all = list.flatMap(b => b.rows),
			valid = all.filter(r => !r.excluded);
		if (new Set(valid.map(r => r.seed)).size !== valid.length) throw Error("Repeated seed");
		const evidence = valid.map(r => r.evidence);
		const safety = safetyBudget(
			list.flatMap(b => b.bound),
			valid.length,
			search.holdout
		);
		const axes = list[0].axes;
		const row = {
			id,
			axes,
			version: list[0].version,
			groups: valid.length,
			calls: axes.length === 1 ? list.reduce((s, b) => s + b.uses[axes[0]], 0) : null,
			changed: total(list, "changed"),
			primaryShadowDifferences: total(list, "shadowOnly"),
			opportunities: total(evidence, "opportunities"),
			preferred: total(evidence, "preferred"),
			actions: total(evidence, "actions"),
			terminalDifferences: valid.filter(r => r.terminal).length,
			unverified: evidence.filter(r => r.unknown).length,
			critical: list.some(b => b.critical) || !!safety.critical.length,
			missing:
				all.length -
				valid.length +
				evidence.filter(r =>
					["missing-trace", "policy", "assignment", "draft-evidence", "incomplete-ranking"].includes(r.unknown?.reason)
				).length,
			precision: precision(valid.map(r => r.delta)),
			safety,
		};
		if (axes.length > 1) row.next = "仅作诊断，不能把多轴效应归给单轴";
		candidates.push(row);
	}
	const games = total(batches, "games"),
		bytes = total(batches, "bytes"),
		measured = batches.every(b => b.elapsedMs && !b.rows.some(r => r.excluded));
	const seconds = measured ? total(batches, "elapsedMs") / 1000 : null;
	const cost = n => ({
		games: n,
		seconds: seconds ? (n * seconds) / games : null,
		bytes: measured ? Math.ceil((n * bytes) / games) : null,
		fits: seconds ? (n * seconds) / games <= scenario.maxSeconds : null,
	});
	const train = batches.filter(b => b.partition === "train").length,
		validation = batches.length - train;
	for (const c of candidates) {
		const needed = c.precision.needed?.planned;
		c.precision.searchCost = needed ? cost(searchCost(5 * needed, exp.options.axes.length, exp.options.rounds).games) : null;
		c.overBudget = c.precision.searchCost?.fits === false || cost(search.range[1]).fits === false;
		if (c.axes.length === 1) c.next = recommendation(c);
	}
	const direct500 = direct(500);
	return {
		schema: "AI-12E/1",
		scope: digest(scope),
		source,
		scenario,
		protocol,
		parallel: exp.options.parallel,
		batches,
		candidates,
		measured: {
			train,
			validation,
			games,
			seconds,
			bytes,
			independent: new Set(batches.flatMap(b => b.rows.filter(r => !r.excluded).map(r => r.seed))).size,
		},
		direct: { ...direct500, ...cost(500) },
		search: { ...search, cost: search.range.map(cost) },
		minimumSearch: {
			...searchCost(250, exp.options.axes.length, exp.options.rounds),
			cost: cost(searchCost(250, exp.options.axes.length, exp.options.rounds).games),
		},
		reference279: searchCost(10, 1, 1, 2, 2, 1),
		releaseReady: false,
	};
}

export function report(p) {
	const format = x => (x == null ? "未知" : Number(x.toFixed(2)));
	const cost = c =>
		c.games +
		" 局，" +
		format(c.seconds) +
		" 秒，" +
		format(c.bytes == null ? null : c.bytes / 1e6) +
		" MB，6 小时内 " +
		(c.fits == null ? "未知" : c.fits ? "是" : "否");
	const s = p.search;
	return [
		"# 国战实验预算",
		"",
		"只使用训练与验证。固定整批停止，未作发布判定。预期 +4 个百分点，须超过 +2 点，目标 95% 半宽 1 点，缺失最多 5%。",
		"",
		"实测开发 " +
			p.measured.independent +
			" 独立组，" +
			cost({ ...p.measured, fits: p.measured.seconds == null ? null : p.measured.seconds <= scenario.maxSeconds }) +
			"。",
		"",
		"| 候选 | 轴调用 | 改分 | 同输入机会 | 首选改变 | 实际分歧 | 终局差异组 | 未核实组 | 下一步 |",
		"|---|---:|---:|---:|---:|---:|---:|---:|---|",
		...p.candidates.map(
			c =>
				"| " +
				[
					c.id,
					c.calls ?? "未知",
					c.changed,
					c.opportunities,
					c.preferred,
					c.actions,
					c.terminalDifferences,
					c.unverified,
					c.next,
				].join(" | ") +
				" |"
		),
		"",
		"实际分歧只计两腿首个可证实的不同选择。Shadow 排序和分叉后的不同动作均不计。",
		"",
		...p.candidates.flatMap(c => [
			"## " + c.id,
			"",
			c.precision.reason + "。有效组 " + c.groups + "，试点标准差 " + format(c.precision.sd) + "。",
			"",
			...c.safety.metrics.map(
				m =>
					"- " +
					m.metric +
					" 双侧标注开发组 " +
					m.paired +
					"/" +
					m.pilotGroups +
					"，推算所需留出组 " +
					(m.neededHoldout ?? "未知") +
					"，新留出至少 " +
					m.requiredReviews +
					" 条有效标签。"
			),
			"",
		]),
		"## 规划估计",
		"",
		"直接配对最多 " + p.direct.pairs + " 组，" + cost(p.direct) + "。",
		"",
		"搜索 " +
			s.groups +
			" 组，训练/验证/留出 " +
			[s.train, s.validation, s.holdout].join("/") +
			"。下界 " +
			cost(s.cost[0]) +
			"。上界 " +
			cost(s.cost[1]) +
			"。",
		"",
		"250 组只给出 50 留出组的理论下限。满额 " +
			cost(p.minimumSearch.cost) +
			"。每项至少 50 个有双侧标签的独立留出组，覆盖未知时不推断足够。",
		"",
		"按开发批次线性外推，不含构建。假定配对差标准差 0.1 时，目标半宽 0.01 需 " +
			p.candidates[0].precision.sensitivity[1].planned +
			" 个预排组。详见 budget.json。",
		"",
	].join("\n");
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	const str = { type: "string" };
	const { values: v, positionals } = parseArgs({
		allowPositionals: true,
		options: { manifest: str, out: str, groups: str, labels: str },
	});
	for (const name of positionals) partitionOf(name);
	let labels = [];
	if (v.labels) {
		if (basename(v.labels) !== "development-labels.json") throw Error("Use development-labels.json only");
		await regular(v.labels);
		labels = await read(v.labels);
	}
	const p = await budget(v.manifest, positionals, Number(v.groups ?? 50), labels);
	await mkdir(v.out, { recursive: true });
	await save(join(v.out, "budget.json"), p);
	await writeFile(join(v.out, "budget.md"), report(p), { flag: "wx" });
	console.log(report(p));
}
