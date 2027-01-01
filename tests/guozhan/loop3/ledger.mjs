import assert from "node:assert/strict";
import { digest } from "../loop/collect.mjs";
import { defaults } from "../loop/policy.mjs";
import { grade,settled } from "../loop/grade.mjs";
import { compare,verifyRows } from "../loop/search.mjs";
import { zero,values } from "./factors.mjs";
import { evidence } from "./probe.mjs";
import { pick,search,schedule,decision } from "./search.mjs";

export function confirm(q,r,w,ref) {
	if (!ref) verifyRows([q],[r],defaults);
	else {
		for (const k of ["before","choices","native","order","perspective","view","taggedDodge","deck","card"]) {
			assert.deepEqual(r[k],ref[k],q.id+" input drift "+k);
		}
		if (q.skill) assert.ok(settled(q,r),q.id+" settlement");
	}
	assert.ok([0,1].includes(r.selected));
	const v = values(r,w);
	assert.equal(v[r.selected],Math.max(...v),q.id+" action");
	assert.equal(r.after.length,q.skill ? 4 : 2);
	for (const p of r.after) {
		assert.ok(Number.isFinite(p.hp) && Array.isArray(p.cards));
		if (!q.skill) assert.ok(typeof p.dead === "boolean" && typeof p.delay === "boolean");
	}
	assert.equal(typeof grade(q,r),"boolean");
}

export async function rebuild(book,log,io) {
	const state = { rounds:[],weights:zero,probes:{},unresolved:{},parent:digest(log.meta) };
	let cursor = 0;
	const pause = Symbol();
	async function event(input,job) {
		const key = digest([state.parent,input]);
		if (cursor === log.entries.length) {
			if (!io || !io.allow(job)) throw pause;
			const rows = job ? await io.execute(job) : null;
			if (job) job.validate(rows);
			log.entries.push({ key,rows });
			io.save();
		}
		const entry = log.entries[cursor++];
		assert.equal(entry.key,key,"ledger order or input drift");
		state.parent = digest(entry);
		if (!job) assert.equal(entry.rows,null);
		return entry.rows;
	}
	async function sample(stage,d,w,probe,ref,changedOnly=false) {
		const rows = ref?.slice() ?? [];
		const indices = d.cases.flatMap((q,i) => changedOnly && pick(ref[i],w) === ref[i].selected ? [] : [i]);
		for (let i=0;i<indices.length;i+=log.meta.parallel) {
			const batch = indices.slice(i,i+log.meta.parallel);
			const cases = batch.map(j => d.cases[j]);
			const input = { stage,deck:d.deck,ids:cases.map(q => q.id),w,probe };
			const data = await event(input,{ ...input,cases,validate(data) {
				assert.equal(data.length,cases.length);
				batch.forEach((index,j) => confirm(cases[j],data[j],w,ref?.[index]));
			} });
			assert.equal(data.length,cases.length);
			for (const [j,index] of batch.entries()) {
				confirm(cases[j],data[j],w,ref?.[index]);
				rows[index] = data[j];
			}
		}
		return rows;
	}
	function summarize(dev) {
		for (const d of dev) state.unresolved[d.deck] = compare(d.cases,d.rows,d.rows).missed;
	}
	try {
		const dev = book.open("dev","search");
		for (const d of dev) {
			d.rows = await sample("base",d,zero,true);
			d.evidence = state.probes[d.deck] = evidence(d.cases,d.rows);
		}
		summarize(dev);
		for (let i=0;i<schedule.length;i++) {
			const plan = search(dev,state.weights,i);
			await event({ freeze:i,plan });
			const changes = [], next = [], review = [];
			for (const d of dev) {
				const rows = await sample("dev-"+i,d,plan.weights,false,d.rows,true);
				next.push(rows);
				changes.push({ deck:d.deck,result:compare(d.cases,d.rows,rows) });
			}
			const volume = "screen-"+(i+1);
			await event({ consume:volume });
			for (const d of book.open(volume,"review")) {
				const base = await sample(volume,d,zero,false);
				const control = await sample(volume+"-control",d,state.weights,false,base,true);
				const candidate = await sample(volume+"-candidate",d,plan.weights,false,base);
				review.push({ deck:d.deck,result:compare(d.cases,control,candidate) });
			}
			const reasons = decision(changes,review);
			const round = { volume,start:state.weights,plan,changes,review,reasons };
			await event({ finish:round });
			if (!reasons.length) {
				state.weights = plan.weights;
				dev.forEach((d,j) => d.rows = next[j]);
				summarize(dev);
			}
			state.rounds.push(round);
			io?.finished();
		}
		state.exhausted = true;
	} catch (error) {
		if (error !== pause) throw error;
	}
	assert.equal(cursor,log.entries.length,"unexpected trailing entries");
	return state;
}
