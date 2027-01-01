import assert from "node:assert/strict";
import { accepts, grade, settled } from "./grade.mjs";
import { keys, defaults, scores, features, limitedFeatures } from "./policy.mjs";

export function rank(row, weights) {
	const [a, b] = scores(row.choices, weights);
	return a === b ? row.selected : Number(b > a);
}
export function verifyRows(cases, rows, weights, reference) {
	assert.equal(cases.length, rows.length);
	for (const [i, row] of rows.entries()) {
		const q = cases[i];
		assert.equal(row.choices.length, 2);
		if (q.skill) {
			assert.ok(settled(q, row), q.id + " unexpected skill resolution");
			assert.deepEqual(row.before, q.scenario.players.map(p => ({
				hp: p.hp, cards: p.hand.map(c => c.split(":")[0]).sort(),
			})));
			const indices = q.skill === "xiongyi" ? [0,2] : q.skill === "gz_bq_chiyuan" ? [2] : [];
			const view = { recipients: indices.map(i => row.before[i]), foes: indices.length ? [] : [row.before[1],row.before[3]] };
			assert.deepEqual(view, row.view);
			assert.equal(row.native.length, indices.length || 2);
			assert.ok(row.native.every(Number.isFinite));
			const base = row.native.reduce((a,b) => a+b,0) > 0 ? 0.375 : -0.375;
			assert.deepEqual(row.choices, [{ base:0, f:defaults }, { base, f:limitedFeatures(view) }]);
			if (reference) assert.deepEqual(row.native, reference[i].native);
		} else for (const [j,c] of row.choices.entries()) {
			const player = q.scenario?.players[j + 1];
			if (!player) continue;
			const names = list => list.map(code => code.split(":")[0]).sort();
			const hand = names(player.hand), equip = names(player.equip);
			assert.deepEqual({ ...c.view, equip: [...c.view.equip].sort() }, { hp: player.hp, count: hand.length, known: hand,
				bow: equip.includes("zhuge"), turned: player.turned, equip }, q.id + " unexpected public state");
			assert.deepEqual(row.before[j].cards, hand.concat(equip).sort());
			assert.equal(row.before[j].hp, player.hp);
		}
		if (!q.skill) for (const c of row.choices) {
			assert.ok(Number.isFinite(c.base));
			assert.deepEqual(c.f, features(q.card, c.view));
		}
		if (reference) {
			assert.deepEqual(row.choices, reference[i].choices, q.id + " input/score drift");
			assert.deepEqual(row.before, reference[i].before, q.id + " state drift");
		}
		assert.ok([0,1].includes(row.selected));
		assert.equal(rank(reference?.[i] ?? row, weights), row.selected, q.id + " predicted and actual targets differ");
		assert.equal(row.after.length, q.skill ? 4 : 2);
	}
}
export function sensitivity(cases, rows) {
	const evidence = {};
	for (const key of keys) {
		const ids = [];
		for (const [i, row] of rows.entries()) {
			const pair = row.probes[key];
			if (row.choices[0].f[key] === row.choices[1].f[key]) continue;
			assert.equal(pair.length, 2);
			for (const [j, w] of [-4, 4].entries()) {
				const values = scores(row.choices, { ...defaults, [key]: w });
				assert.ok([0, 1].includes(pair[j]));
				assert.equal(values[pair[j]], Math.max(...values));
			}
			if (pair[0] !== pair[1]) ids.push(cases[i].id);
		}
		if (!ids.length) throw Error("No confirmed decision change for " + key);
		evidence[key] = ids;
	}
	return evidence;
}
export function protectedDecision(q) {
	return !!q.skill || q.rule === "!" || q.rule === "kill";
}
// Search the measured first decision only. A changed ranking has to be
// replayed against the actual engine before it can enter the checkpoint.
export function propose(cases, rows, initial, active = keys) {
	const path = [];
	let weights = initial;
	const trials = [];
	for (let step = 0; step < 2; step++) {
		const current = rows.map(r => rank(r, weights));
		const options = [];
		for (const key of active) {
			for (let value = -4; value <= 4; value++) {
				if (weights[key] === value) continue;
				const w = { ...weights, [key]: value };
				const trial = { key, value, gains: [], losses: [], unsafe: [], changes: 0 };
				for (const [i, q] of cases.entries()) {
					const next = rank(rows[i], w);
					if (current[i] === next) continue;
					trial.changes++;
					if (accepts(q, next) === accepts(q, current[i])) continue;
					if (accepts(q, next)) trial.gains.push(q.id);
					else {
						trial.losses.push(q.id);
						if (protectedDecision(q)) trial.unsafe.push(q.id);
					}
				}
				trial.net = trial.gains.length - trial.losses.length;
				options.push(trial);
			}
		}
		trials.push(options);
		const best = options.filter(t => t.net > 0 && !t.unsafe.length)
			.sort((a,b) => b.net - a.net || a.losses.length - b.losses.length || Math.abs(a.value) - Math.abs(b.value))[0];
		if (!best) break;
		path.push(best);
		weights = { ...weights, [best.key]: best.value };
	}
	return { weights, path, trials };
}
export function compare(cases, before, after) {
	const result = { total: cases.length, sections: {}, start: 0, end: 0, gains: [], losses: [], unsafe: [], changes: [], missed: [] };
	for (const [i,q] of cases.entries()) {
		const a = before[i], b = after[i], old = grade(q, a), now = grade(q, b);
		const section = result.sections[q.skill ? q.card : "普通牌"] ??= { total: 0, start: 0, end: 0, uses: 0, expected: 0, falseUses: 0, missedUses: 0 };
		section.total++;
		section.start += Number(old);
		section.end += Number(now);
		if (q.skill) {
			section.expected += q.answer;
			section.uses += b.selected;
			section.falseUses += Number(!q.answer && b.selected);
			section.missedUses += Number(q.answer && !b.selected);
		}
		result.start += Number(old);
		result.end += Number(now);
		if (!now) result.missed.push(q.id);
		if (old !== now) {
			result[now ? "gains" : "losses"].push(q.id);
			if (!now && protectedDecision(q)) result.unsafe.push(q.id);
		}
		if (a.selected !== b.selected || old !== now) result.changes.push(q.id);
	}
	return result;
}
export function improves(result) {
	return result.end > result.start && !result.unsafe.length;
}

// A cost of spending the charge may only work together with the value of
// an immediate opportunity. Enumerate this small joint space exactly. The
// two bases are 0 and ±3/8, so the common score unit is always 1/4.
export function proposeTiming(cases, rows, initial, active) {
	assert.equal(active.length, 4);
	const inputs = cases.flatMap((q,i) => {
		if (!q.skill) return [];
		const { choices, selected } = rows[i];
		const { base, f } = choices[1];
		assert.equal(Math.abs(base), 0.375);
		return [{ base, f: active.map(k => f[k]), selected, answer:q.answer }];
	});
	let best = { gains:0, norm:0, values:active.map(k => initial[k]) };
	const counts = { tested:0, rejected:0, safeByGains:{} };
	for (let n = 0; n < 9 ** active.length; n++) {
		const values = active.map((_,i) => Math.floor(n / 9 ** i) % 9 - 4);
		let gains = 0, unsafe = false;
		counts.tested++;
		for (const { base, f, selected, answer } of inputs) {
			const next = Number(base + f.reduce((sum,x,i) => sum + x * values[i],0) / 4 > 0);
			if (next === selected) continue;
			if (next !== answer) { unsafe = true; break; }
			gains++;
		}
		if (unsafe) { counts.rejected++; continue; }
		counts.safeByGains[gains] = (counts.safeByGains[gains] ?? 0) + 1;
		const norm = values.reduce((sum,x) => sum + Math.abs(x),0);
		if (gains > best.gains || gains === best.gains && norm < best.norm) best = { gains, norm, values };
	}
	const weights = { ...initial };
	const path = [];
	for (const [i,key] of active.entries()) {
		if (initial[key] === best.values[i]) continue;
		weights[key] = best.values[i];
		path.push({ key, value: weights[key] });
	}
	return { weights, path, counts };
}
