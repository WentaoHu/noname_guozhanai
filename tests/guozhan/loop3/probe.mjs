import assert from "node:assert/strict";
import { zero, registry, values, vectors } from "./factors.mjs";

export function evidence(cases,rows) {
	assert.equal(rows.length,cases.length);
	const result = structuredClone(registry);
	for (const factor of Object.values(result)) Object.assign(factor,{ opportunities:0, changed:[], scoreOnly:[] });
	for (const [i,row] of rows.entries()) {
		const [a,b] = vectors(row);
		const q = cases[i];
		assert.equal(row.deck,q.scenario.hanjin ? "hanjin" : "normal");
		assert.equal(row.card,q.skill ? null : q.card);
		assert.deepEqual(row.taggedDodge,q.skill ? [] : q.scenario.players.slice(1).map(p =>
			p.hand.some(code => code.startsWith("shan:") && code.endsWith(":yingbian_kongchao"))));
		for (const [key,factor] of Object.entries(result)) {
			if (a[key] === b[key]) {
				assert.equal(row.probes[key],undefined);
				continue;
			}
			const pair = row.probes[key];
			assert.equal(pair.length,2);
			factor.opportunities++;
			const strict = pair.map((choice,j) => {
				const v = values(row,{ ...zero,[key]:j ? 4 : -4 });
				assert.ok([0,1].includes(choice) && v[choice] === Math.max(...v));
				return v[0] !== v[1];
			});
			const changed = strict.every(Boolean) && pair[0] !== pair[1];
			factor[changed ? "changed" : "scoreOnly"].push([row.deck,q.id,...pair]);
		}
	}
	return result;
}
