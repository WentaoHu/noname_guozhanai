import { parseArgs, isDeepStrictEqual as equal } from "node:util";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { metric, output } from "./scorecard.mjs";
import { read, save, digest } from "./tuning-plan.mjs";
import { generate, validate, visible, decision, assess } from "./variant-cases.mjs";
import { opportunities } from "./skill-audit/audit.mjs";
import { versions } from "./variant-engine.mjs";

export function blind(rows, salt) {
	const key = [],
		tasks = [];
	for (const [skill, items] of Object.entries(Object.groupBy(rows, r => r.skill))) {
		const shuffled = items.map(item => ({ item, token: digest([salt, item.id]) })).sort((a, b) => a.token.localeCompare(b.token));
		for (const { item, token } of shuffled.slice(0, 20)) {
			const left = parseInt(token.slice(-2), 16) % 2;
			key.push({ token, id: item.id, left });
			tasks.push({
				token,
				skill,
				input: item.input,
				left: item.choices[left],
				right: item.choices[1 - left],
				verdict: null,
				options: ["左优", "右优", "均可", "均差", "证据不足"],
				reason: "",
			});
		}
	}
	return { key, tasks };
}
export function settlement(item, raw) {
	const { data, rows } = raw,
		r = rows[0];
	if (
		item.family === "Ysave" &&
		raw.verdict.status === "pass" &&
		(!data.trace.some(e => e.event === "tengjia3" && e.player === r.seat) || data.seats[r.seat - 1]?.[0] !== 1)
	)
		throw Error("Unverified armor resolution");
	if (r.skill === "yongjin")
		return {
			stop: !r.accepted
				? "declined"
				: r.steps.filter(s => s.equip).length === 3
					? "limit"
					: r.steps.at(-1)?.declined
						? "declined-next"
						: "no-further-choice",
			movements: r.steps.map(s => ({ at: s.at, from: s.from, to: s.to, card: s.card, equip: s.equip, forced: s.forcedCard })),
			armorBlocked: data.trace.some(e => e.event === "tengjia3"),
			after: r.after,
		};
	let position = 0,
		controlled = true;
	return r.consumption.map(e => {
		const cards = e.name === "judge" ? [e.selection.card] : (e.selection?.cards ?? []);
		const start = position;
		position += cards.length;
		if (e.wash || (e.name === "draw" && e.phase !== "phaseDraw") || (e.name === "judge" && e.selection.card !== e.top))
			controlled = false;
		return {
			event: e.id,
			start,
			cards,
			delay: e.delay,
			judge: e.selection?.judge,
			controlled: controlled && position <= (r.top?.length ?? 0),
		};
	});
}
export function summarize(rows, source) {
	const value = arm => ({ value: Number(arm.verdict.status === "pass"), n: Number(["pass", "error"].includes(arm.verdict.status)) });
	const samples = rows.map(({ id, family, arms, rerun }) => ({
		id,
		cluster: family,
		A: value(arms[0]),
		B: value(arms[1]),
		example: { id, family, arms, rerun },
	}));
	const m = metric("L0/" + rows[0].skill + "/" + rows[0].partition, samples, { fixed: true, source });
	m.legal = rows.length;
	m.families = new Set(rows.map(r => r.family)).size;
	m.judgedCoverage = m.legal ? m.opportunities / m.legal : null;
	m.byReason = [0, 1].map(i =>
		Object.fromEntries(
			Object.entries(Object.groupBy(rows, r => r.arms[i].verdict.reason)).map(([reason, items]) => [
				reason,
				items.map(r => r.id),
			])
		)
	);
	if (rows[0].partition !== "known") {
		m.diagnostics = [0, 1].map(i => {
			const usable = rows.map(r => r.arms[i]).filter(a => a.verdict.status !== "unknown");
			const count = (reason, base) => ({ errors: base.filter(a => a.verdict.reason === reason).length, n: base.length });
			const activated = usable.filter(a => a.action?.accepted);
			return rows[0].skill === "yongjin"
				? {
						missedUse: count(
							"missed-use",
							usable.filter(a => a.verdict.reason !== "reasonable-decline" && a.verdict.reason !== "unnecessary-use")
						),
						waste: count("wasted-limit", activated),
						conflict: count("settlement-conflict", activated),
					}
				: { wrongOrder: count("known-order", activated) };
		});
	}
	return m;
}
async function run(v) {
	const { salt, commit, ...frozen } = await read(join(v.dir, "freeze.json"));
	const items = generate(),
		idx = versions.indexOf(v.candidate);
	if (idx < 1 || validate(items) !== frozen.digest) throw Error("Unknown policy or changed questions");
	const metrics = [],
		excluded = [],
		sources = {},
		divergences = [],
		coverage = {},
		seen = new Set();
	let browser;
	for (const partition of new Set(v.set.split(","))) {
		const file = join(v.dir, partition, "variants.json");
		const batch = await read(file);
		browser ??= batch.browser;
		if (!["dev", "practice", "known"].includes(partition) || batch.frozen !== digest(frozen) || batch.browser !== browser)
			throw Error("Mixed versions");
		sources[file] = digest(batch);
		const valid = [];
		for (const row of batch.rows) {
			const item = items.find(q => q.id === row.id && q.partition === partition);
			if (!item || item.family !== row.family || seen.has(row.id)) throw Error("Unexpected or duplicate question");
			seen.add(row.id);
			if (row.reason) {
				excluded.push([row.id, row.reason]);
				continue;
			}
			const arms = [],
				all = [];
			for (const i of [0, idx]) {
				const arm = row.arms[i],
					path = join(v.dir, partition, row.id + "-" + versions[i] + ".json");
				const data = await read(path);
				if (
					digest(data) !== arm.hash ||
					data.version !== versions[i] ||
					data.hash !== frozen.policy[item.skill][i] ||
					!data.calls
				)
					throw Error("Unverified strategy");
				const opportunitiesForArm = opportunities(item.id, item.skill, data.data.events);
				const first = opportunitiesForArm[0];
				if (!first?.legal) throw Error("No verified legal window");
				const verdict = assess(item, data.data, opportunitiesForArm);
				if (!equal(verdict, arm.verdict)) throw Error("Verdict drift " + row.id);
				all.push(visible(first));
				arms.push({
					file: path,
					verdict,
					settlement: settlement(item, data),
					action: decision(first),
					opportunity: [row.id, first.seat, first.parent, first.ordinal],
					later: opportunitiesForArm.slice(1).map(r => [r.seat, r.parent, r.ordinal]),
					settled: data.data.seats,
				});
			}
			if (!equal(...all)) throw Error("Unequal visible input");
			valid.push({ ...item, arms, rerun: row.rerun });
			const choices = arms.map(a => a.action);
			if (partition !== "known" && !equal(...choices))
				divergences.push({ id: item.id, skill: item.skill, input: all[0], choices });
		}
		const expected = items.filter(q => q.partition === partition);
		for (const q of expected) if (!seen.has(q.id)) excluded.push([q.id, "missing"]);
		coverage[partition] = { expected: expected.length, observed: valid.length };
		for (const rows of Object.values(Object.groupBy(valid, r => r.skill))) metrics.push(summarize(rows, file));
	}
	const { key, tasks } = blind(divergences, salt);
	const card = {
		schema: "AI-12C/1",
		baseline: "before",
		candidate: v.candidate,
		metrics,
		coverage,
		excluded,
		sources,
		blind: { total: divergences.length, pending: tasks.length },
	};
	await output(v.out, card, { ...frozen, commit, browser });
	await save(join(v.out, "blind.json"), tasks);
	await save(join(v.out, "private-key.json"), key);
	console.log(
		metrics.map(m => [m.id, m.A, m.B, m.independent, m.changes]),
		excluded,
		card.blind
	);
	if (excluded.length) process.exitCode = 1;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	const { values: v } = parseArgs({
		options: Object.fromEntries(["dir", "set", "candidate", "out"].map(k => [k, { type: "string" }])),
	});
	await run(v);
}
