import { isDeepStrictEqual as equal, parseArgs } from "node:util";
import { mkdir, writeFile } from "node:fs/promises";
import { join, dirname, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";
import { bootstrapRatio, classify, protocol } from "./paired-stats.mjs";
import { replayBatch } from "./paired-replay.mjs";
import { fixedReport, duelReport } from "./benchmark-report.mjs";
import { grade, questions } from "./harness/benchmark-cases.mjs";
import { teamReport, evaluate } from "./team-report.mjs";
import { questionVersion } from "./scorecard-freeze.mjs";
import { inspectBatch } from "./shared-report.mjs";
import { digest, read, save } from "./tuning-plan.mjs";

const ratio = ({ value, n }) => (n ? value / n : null);
const result = (value, n = 1) => ({ value: Number(value), n });
const sum = (rows, key) => rows.reduce((n, r) => n + r[key], 0);
const both = fn => Object.fromEntries(["A", "B"].map(s => [s, fn(s)]));
export function metric(
	id,
	rows,
	{ source, lower = false, fixed = false, critical = false, aa = false, guards = true, biased = false, unit = "比例" } = {}
) {
	const groups = Object.entries(Object.groupBy(rows, r => r.cluster))
		.sort(([a], [b]) => a.localeCompare(b))
		.map(([cluster, items]) => {
			const scores = both(s => ({
				errors: sum(
					items.map(i => i[s]),
					"value"
				),
				n: sum(
					items.map(i => i[s]),
					"n"
				),
			}));
			return {
				cluster,
				...scores,
				delta: scores.A.n && scores.B.n ? scores.B.errors / scores.B.n - scores.A.errors / scores.A.n : null,
			};
		});
	const valid = groups.filter(g => g.delta !== null);
	const stats = both(s =>
		result(
			sum(
				valid.map(g => g[s]),
				"errors"
			),
			sum(
				valid.map(g => g[s]),
				"n"
			)
		)
	);
	const delta = valid.length ? ratio(stats.B) - ratio(stats.A) : null;
	const interval = fixed ? null : bootstrapRatio(valid);
	const oriented = lower && interval ? [-interval[1], -interval[0]] : interval;
	const changes = { gained: [], lost: [], unchanged: [], bothFail: [], unknown: [] };
	if (fixed)
		for (const r of rows) {
			const key =
				!r.A.n || !r.B.n
					? "unknown"
					: r.A.value === r.B.value
						? Boolean(r.A.value) !== lower
							? "unchanged"
							: "bothFail"
						: r.B.value > r.A.value !== lower
							? "gained"
							: "lost";
			changes[key].push(r.id);
		}
	const conclusion = critical
		? "Regression"
		: !valid.length
			? "Unavailable"
			: fixed
				? changes.lost.length
					? "Regression"
					: changes.gained.length && !aa
						? "Improved"
						: "Unchanged"
				: classify({ interval: oriented, n: valid.length, verified: true, biased, guards, aa });
	return {
		id,
		version: 1,
		unit,
		direction: lower ? "lower" : "higher",
		source,
		...stats,
		independent: valid.length,
		opportunities: rows.filter(r => r.A.n && r.B.n).length,
		groups,
		delta,
		interval,
		method: fixed ? "enumerated" : "paired seed bootstrap 10000",
		conclusion,
		critical,
		reason: critical
			? "已确认关键错误"
			: !valid.length
				? "无共同可判机会，补独立标注或定向题"
				: fixed
					? "只限共同可判题，见增退清单"
					: biased
						? "缺失偏差"
						: valid.length < protocol.minGroups
							? "独立组不足"
							: !guards
								? "保护证据不足"
								: "按预设区间判定",
		changes: fixed ? changes : undefined,
		examples: rows.map(r => r.example).filter(Boolean),
	};
}

export function pairScope(scope, rows) {
	const key = x => JSON.stringify([x.id, x.options?.group ?? x.group, x.order, x.options?.leg ?? x.leg]);
	const expected = new Set(scope.map(key)),
		index = new Map(),
		issues = [];
	for (const row of rows) {
		const k = key(row);
		if (!expected.has(k)) {
			issues.push(["outside", k]);
			continue;
		}
		if (index.has(k)) {
			issues.push(["duplicate", k]);
			index.set(k, null);
		} else index.set(k, row);
	}
	const ordered = scope.map(job => {
		const row = index.get(key(job));
		if (!row || row.seed !== job.options.seed || !equal(row.expected, job.expected) || !equal(row.team, job.team)) {
			issues.push([row ? "incompatible" : job.options.leg ? "missing-leg1" : "missing-leg0", key(job)]);
			return null;
		}
		return row;
	});
	return { ordered, issues };
}
function small(plan, report, source) {
	const { config, scope } = plan,
		{ mode } = config;
	const { ordered, issues } = pairScope(scope, report.rows);
	const fixed = mode === "fixed",
		duel = mode === "1v1",
		size = duel ? 4 : 2;
	const by = new Map(),
		oneSided = [];
	function add(id, item) {
		if (!by.has(id)) by.set(id, []);
		by.get(id).push(item);
	}
	for (let i = 0; i < scope.length; i += size) {
		const batch = ordered.slice(i, i + size);
		const [a, b] = batch,
			job = scope[i],
			id = job.id ?? job.options.group;
		if (batch.some(r => !r)) {
			issues.push([!a && b ? "B-only" : a && !b ? "A-only" : "incomplete", id]);
			continue;
		}
		const cluster = fixed ? id : a.seed;
		const example = { id, seed: a.seed, seat: a.team?.focus ?? 1, rerun: a.rerun };
		if (fixed) {
			if (fixedReport(batch).changes.invalid.length) {
				issues.push(["invalid-fixed", id]);
				continue;
			}
			const q = questions.find(q => q.id === id);
			const [A, B] = batch.map(r => grade(q, r.result.actual));
			if (!equal(A, a.result) || !equal(B, b.result)) {
				issues.push(["answer-mismatch", id]);
				continue;
			}
			example.actions = [A.actual, B.actual];
			add("success", { id, cluster, A: result(A.pass), B: result(B.pass), example });
			if (id !== 4) add("missedKill", { id, cluster, A: result(A.missedLethal), B: result(B.missedLethal), example });
		} else if (duel) {
			const check = duelReport(batch, { ...config, games: 4 });
			if (!check.validGames) {
				issues.push([check.groups[0].reason, id]);
				continue;
			}
			const values = [[], []];
			for (const r of batch)
				for (const [j, s] of r.ending.seats.entries()) values[(j + r.leg) % 2 === 0 ? 1 : 0].push(protocol[s.outcome]);
			const [A, B] = values.map(xs =>
				result(
					xs.reduce((a, b) => a + b),
					xs.length
				)
			);
			add("points", { id, cluster, A, B, example });
		} else {
			if (batch.some(r => r.status !== "ok")) {
				issues.push(["failed-window", id]);
				continue;
			}
			const rows = batch.map(r => ({ ...r, labels: evaluate(r) }));
			const check = teamReport(rows, { ...config, games: 2 });
			if (!check.validGames) {
				issues.push([check.groups[0].reason, id]);
				continue;
			}
			for (const kind of new Set(rows.flatMap(r => r.labels.map(l => l.kind)))) {
				const [x, y] = rows.map(r => r.labels.find(l => l.kind === kind));
				if (!!x?.opportunity !== !!y?.opportunity)
					oneSided.push({ id, kind, side: x?.opportunity ? "A" : "B", hit: (x?.opportunity ? x : y).hit });
				const item = l => result(l?.hit ?? false, Number(!!(x?.opportunity && y?.opportunity)));
				add(kind, { id, cluster, A: item(x), B: item(y), example: { ...example, window: a.team.key, labels: [x, y] } });
			}
		}
	}
	const level = fixed ? "L0" : duel ? "L1" : mode === "2v2" ? "L3" : "L2";
	const metrics = [...by].map(([key, rows]) =>
		metric(level + "/" + mode + "/" + key, rows, {
			source,
			lower: key === "missedKill",
			fixed,
			aa: config.aa,
			biased: !!issues.length,
		})
	);
	return {
		metrics,
		issues,
		oneSided,
		expected: scope.length,
		observed: ordered.filter(Boolean).length,
		elapsedMs: report.elapsedMs,
	};
}

async function paired(plan, report, source) {
	const { manifest, summary: s } = await replayBatch(dirname(source));
	if (
		!equal(manifest.config, plan.scope.config) ||
		!equal(manifest.fixtures, plan.scope.fixtures) ||
		!equal(report.build, manifest.build) ||
		report.browser !== manifest.browser
	)
		throw Error("paired manifest mismatch");
	const rows = s.groups
		.filter(g => !g.reason)
		.map(g => ({
			cluster: g.seed,
			...both(k => result(g.scores[k].points * g.scores[k].n, g.scores[k].n)),
			example: { group: g.group, divergence: g.divergence, files: g.legs.map(l => l.file) },
		}));
	const row = metric("L4/" + plan.config.mode + "/points", rows, { source, aa: plan.config.aa, unit: "席均积分" });
	Object.assign(row, {
		conclusion: s.conclusion,
		interval: s.intervals?.points.interval ?? null,
		verified: s.verified,
		totals: s.totals,
		reason: JSON.stringify({
			excluded: s.reasons,
			biased: s.biased,
			verified: s.verified,
			groups: s.validPairs,
			min: protocol.minGroups,
		}),
	});
	return {
		metrics: [row],
		issues: s.groups.filter(g => g.reason).map(g => [g.reason, g.group]),
		expected: plan.scope.fixtures.length,
		observed: rows.length * 2,
		elapsedMs: report.elapsedMs,
	};
}

async function context(attachments) {
	const notes = {};
	for (const [key, { file, hash }] of Object.entries(attachments)) {
		const input = await read(file),
			dir = dirname(file);
		if (digest(input) !== hash) throw Error("Changed source " + file);
		if (key === "experiment") {
			const replay = JSON.parse(
				execFileSync(process.execPath, ["tests/guozhan/tune.mjs", "--replay", dir], { encoding: "utf8" })
			);
			notes.release = { file: join(dir, "release.json"), build: input.build, report: replay };
		} else if (key === "observe") {
			const verified = await inspectBatch(dir),
				ai = await read(join(dir, "ai-report.json")),
				summary = await read(join(dir, "summary.json"));
			notes.auto = {
				file,
				build: ai.build,
				stability: verified.targets.stability,
				timeouts: ai.games.filter(g => g.status === "timeout").length,
				coverage: [summary.coverage.played, summary.coverage.eligible],
				latency: ai.metrics.decisionMs,
			};
		}
	}
	return notes;
}

export async function makeCard(m, files, baseline, candidate) {
	if (
		m.schema !== "AI-12C/1" ||
		baseline !== m.strategy ||
		candidate !== m.compare ||
		!equal(m.protocol, protocol) ||
		m.questionVersion !== (await questionVersion())
	)
		throw Error("Frozen version mismatch");
	const sources = {},
		coverage = {},
		excluded = [],
		metrics = [],
		seen = new Set();
	for (const file of [...new Set(files.map(f => relative(process.cwd(), resolve(f))))].sort()) {
		const r = await read(file),
			mode = r.config.mode,
			hash = digest(r);
		if (seen.has(hash)) continue;
		seen.add(hash);
		const p = m.plans.find(p => p.config.mode === mode);
		if (
			!p ||
			!equal(r.build, m.build) ||
			r.browser !== m.browser ||
			m.parallel !== (r.parallel ?? r.config.parallel) ||
			Object.keys(p.config).some(k => r.config[k] !== p.config[k])
		) {
			excluded.push([file, "out-of-scope/version"]);
			continue;
		}
		if (coverage[mode]) throw Error("Conflicting repeated sample " + mode);
		const entry = Array.isArray(p.scope) ? small(p, r, file) : await paired(p, r, file);
		const { metrics: rows, ...counts } = entry;
		counts.scheduled = p.config.games ?? p.scope.length;
		counts.coverage = counts.expected ? counts.observed / counts.expected : null;
		metrics.push(...rows);
		coverage[mode] = counts;
		sources[file] = hash;
	}
	for (const p of m.plans) if (!coverage[p.config.mode]) excluded.push([p.config.mode, "missing"]);
	const notes = await context(m.attachments);
	for (const r of metrics) if (r.changes?.lost.length && /missedKill/.test(r.id)) r.critical = true;
	for (const key of ["missedKill", "missedRescue", "friendlyFire"]) {
		const safety = notes.release?.report.holdout?.safety.rates[key];
		metrics.push({
			...metric("AI-12/" + key, [], { source: notes.release?.file ?? null, lower: true }),
			raw: safety ?? null,
		});
	}
	return { schema: m.schema, baseline, candidate, freeze: digest(m), sources, coverage, excluded, metrics, ...notes };
}

export function markdown(card) {
	const fmt = n => (n == null ? "未知" : Number(n.toFixed(5)));
	const fixed = card.metrics.filter(m => m.method === "enumerated");
	const l4 = card.metrics.filter(m => m.id.startsWith("L4/"));
	return [
		"# 国战能力成绩单",
		"",
		card.baseline + " → " + card.candidate,
		"",
		"局部能力 " +
			(fixed
				.map(m => m.id + " 新过 " + JSON.stringify(m.changes.gained) + " 退化 " + JSON.stringify(m.changes.lost))
				.join("，") || "未测"),
		"",
		"八人 " +
			(l4.map(m => m.conclusion).join("，") || "无可比数据") +
			"。AI-12 独立实验 " +
			(card.release?.report.conclusion ?? "未接入") +
			" " +
			(card.release?.report.reasons.join("、") ?? ""),
		"",
		"关键退化 " +
			(card.metrics
				.filter(m => m.critical || m.conclusion === "Regression")
				.map(m => m.id)
				.join("、") || "未检出，未标注项仍未知"),
		"",
		"下一步先复查退化及未配对机会，再补独立组和双侧安全标注。固定题只报告共同题结果。",
		"",
		"| 指标 | A | B | 独立组 | B−A | 95% 区间 | 结论 |",
		"|---|---:|---:|---:|---:|---|---|",
		...card.metrics.map(
			m =>
				"| " +
				[
					m.id,
					...[m.A, m.B].map(v => (v.n ? v.value + "/" + v.n : "未知")),
					m.independent,
					fmt(m.delta),
					m.interval?.map(fmt).join(" ~ ") ?? "—",
					m.conclusion,
				].join(" | ") +
				" |"
		),
		"",
		"排除 " + JSON.stringify(card.excluded),
		"",
		"题库覆盖 " + JSON.stringify(card.coverage),
		"",
		"托管 " + JSON.stringify(card.auto ?? "未接入"),
		"",
		"详见 scorecard.json 的 coverage、metrics、examples、source。",
		"",
	].join("\n");
}
export async function output(out, card, manifest) {
	await mkdir(out, { recursive: true });
	await save(join(out, "manifest.json"), manifest);
	await save(join(out, "scorecard.json"), card);
	await writeFile(join(out, "scorecard.md"), markdown(card), { flag: "wx" });
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	const { values: v, positionals } = parseArgs({
		allowPositionals: true,
		options: Object.fromEntries(["baseline", "candidate", "manifest", "out"].map(k => [k, { type: "string" }])),
	});
	const m = await read(v.manifest);
	const card = await makeCard(m, positionals, v.baseline, v.candidate);
	await output(v.out, card, m);
	console.log(markdown(card));
	if (card.excluded.length || Object.values(card.coverage).some(c => c.issues.length)) process.exitCode = 1;
}
