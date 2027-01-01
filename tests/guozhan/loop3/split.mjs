import assert from "node:assert/strict";
import { digest } from "../loop/collect.mjs";
import { visibleKey } from "./catalog.mjs";

// An entire family, its parent match and every related variant travel
// together, including between two separate screening rounds.
export function freeze(volumes) {
	const owners = new Map(), ids = new Set(), fingerprints = new Set();
	const manifest = {};
	for (const [name,items] of Object.entries(volumes)) {
		assert.match(name,/^(dev|screen-[1-9]\d*|holdout)$/);
		manifest[name] = items.map(({ q, mother, family, related = [] }) => {
			assert.ok(q.id && mother && family && !ids.has(q.id),"Missing or duplicate id");
			ids.add(q.id);
			const key = visibleKey(q);
			assert.ok(!fingerprints.has(key),"Repeated visible decision");
			fingerprints.add(key);
			for (const group of [mother,family,...related]) {
				assert.ok(group && (!owners.has(group) || owners.get(group) === name),"Related groups leaked: "+group);
				owners.set(group,name);
			}
			return { id:q.id, group:digest([mother,family,related]), key, commitment:digest(q) };
		});
	}
	return manifest;
}

export function openVolume(manifest,name,items,stage) {
	assert.ok((stage === "search" && name === "dev") ||
		(stage === "review" && name.startsWith("screen-")) ||
		(stage === "final" && name === "holdout"),"Isolated volume");
	assert.deepEqual(freeze({[name]:items})[name],manifest[name]);
	return items.map(x => x.q);
}

// Only observer projections may enter a blind adjudication file. Never
// copy the scenario, hidden roster, seed, policy identity or answer key.
export function blind(manifest,name,q,visible,actions) {
	assert.ok(manifest[name]?.some(item => item.commitment === digest(q)));
	const board = visible.map(({ hp,handCount,known,equip,turned }) =>
		({ hp,handCount,known:[...known],equip:[...equip],turned }));
	return { token:digest([name,q.id,board]),board,actions:[...new Set(actions)].sort() };
}
export function adjudicate(form,votes) {
	assert.ok(votes.length >= 2 && new Set(votes.map(v => v.reviewer)).size === votes.length);
	for (const vote of votes) {
		assert.ok(vote.reviewer && vote.token === form.token && vote.answers.length);
		assert.ok(vote.answers.every(a => form.actions.includes(a)));
	}
	const sets = votes.map(v => [...new Set(v.answers)].sort());
	return sets.every(s => digest(s) === digest(sets[0])) ? { status:"agreed",accepted:sets[0] } : { status:"unresolved" };
}
