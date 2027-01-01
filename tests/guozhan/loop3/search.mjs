import { blocks } from "../loop/schedule.mjs";
import { accepts } from "../loop/grade.mjs";
import { protectedDecision } from "../loop/search.mjs";
import { values,vectors } from "./factors.mjs";

export const schedule = [2,0,1,3,4].map((i,j) => blocks[i].concat([
	["clearShot","stripped","extraDodge"],[],[],["lastGuard"],["supplyGap","overflowDraw"],
][j]));

export function pick(row,w) {
	const [a,b] = values(row,w);
	return a === b ? row.selected : Number(b>a);
}

// Two coordinate steps. Never read screen labels. The engine must still
// confirm changed actions and resolve their consequences on each deck.
export function search(dev,start,round) {
	const active = schedule[round].filter(k => dev.some(d => d.evidence[k].changed.length));
	let weights = start;
	const path = [];
	for (let step=0;step<2;step++) {
		const inputs = dev.map(d => d.rows.map((r,i) => {
			const [a,b] = values(r,weights), [x,y] = vectors(r);
			const unit = Math.max(1,...r.choices.map(c => Math.abs(c.base))) / 4;
			return { q:d.cases[i], selected:r.selected, margin:b-a,
				delta:Object.fromEntries(active.map(k => [k,(y[k]-x[k])*unit])) };
		}));
		const candidates = [];
		for (const key of active) for (let value=-4;value<=4;value++) {
			if (value === weights[key]) continue;
			let gain = 0, losses = 0, safe = true;
			for (const deck of inputs) {
				let net = 0;
				for (const {q,selected,margin,delta} of deck) {
					const score = margin + delta[key]*(value-weights[key]);
					if (!score || Number(score>0) === selected) continue;
					const change = Number(accepts(q,1-selected))-Number(accepts(q,selected));
					net += change;
					if (change < 0) {
						losses++;
						if (protectedDecision(q)) safe = false;
					}
				}
				if (net < 0) safe = false;
				gain += net;
			}
			if (safe && gain>0) candidates.push({ key,value,gain,losses });
		}
		const best = candidates.sort((a,b) => b.gain-a.gain || a.losses-b.losses || Math.abs(a.value)-Math.abs(b.value))[0];
		if (!best) break;
		path.push(best);
		weights = { ...weights,[best.key]:best.value };
		dev = dev.map(d => ({ ...d,rows:d.rows.map(r => ({...r,selected:pick(r,weights)})) }));
	}
	return { active,weights,path };
}

export function decision(dev,review) {
	const reasons = [];
	if (!dev.some(d => d.result.end>d.result.start)) reasons.push("开发无净增");
	for (const {deck,result:r} of [...dev,...review]) {
		if (!r.total) reasons.push(deck+" 无机会");
		if (r.unsafe.length) reasons.push(deck+" 关键退化 "+r.unsafe.join(","));
		for (const [section,s] of Object.entries(r.sections)) if (s.end<s.start) reasons.push(deck+" "+section+" 退化");
	}
	return reasons;
}
