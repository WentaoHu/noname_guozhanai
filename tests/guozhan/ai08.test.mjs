import assert from "node:assert/strict";
import test from "node:test";
import { chooseReveal, disclosureRisk, revealControls, scoreReveal } from "../../apps/core/mode/guozhan/src/ai/strategy/reveal.js";

const state = {
	unknown: true, hidden: [true, true], legal: [true, true],
	values: [{ strength: 8, gain: 0 }, { strength: 2, gain: 0 }],
	camps: [0, 1, 2].map(() => ({ support: 0, wild: 0 })),
	first: 0, completion: 0, pressure: 0, benefit: 0, preference: 0, age: 0,
};
const pick = (patch, options = [-1, 0, 1, 2], random) => chooseReveal(options, { ...state, ...patch }, random).slot;

test("AI-08 controls use actual labels, including single-slot and reordered controls", () => {
	const controls = revealControls(["明置乙", "bumingzhi"], ["甲", "乙"]);
	assert.deepEqual([...controls], [[1, "明置乙"], [-1, "bumingzhi"]]);
	assert.equal(controls.get(pick({ hidden: [false, true], benefit: 4 }, [...controls.keys()])), "明置乙");
	assert.deepEqual([...revealControls(["明置副将", "其他", "明置双将", "cancel2"], [])].map(([i]) => i), [1, 2, -1]);
	assert.equal(revealControls(["全部明置"], []).get(2), "全部明置");
});

test("AI-08 bans and unavailable slots outrank incentives, including both", () => {
	assert.equal(pick({ first: 20, completion: 20, legal: [false, true] }), 1);
	assert.equal(pick({ benefit: 20, legal: [false, false] }), -1);
	assert.equal(pick({ benefit: 20, hidden: [false, true] }, [-1, 0, 2]), -1);
	assert.equal(pick({ benefit: 20 }, [-1, 1]), 1);
});

test("AI-08 first reward alone buys one disclosure, completion only on final slot", () => {
	assert.equal(pick({}), -1);
	assert.equal(pick({ first: 3 }), 1);
	assert.equal(pick({ first: 3, completion: 3.5 }), 2);
	assert.equal(pick({ completion: 3.5, hidden: [false, true], unknown: false }), 1);
	assert.equal(scoreReveal(0, state), scoreReveal(0, { ...state, completion: 20 }));
});

test("AI-08 alliance, danger, declaration and late opportunity cost reverse decisions", () => {
	assert.equal(pick({ camps: state.camps.map(() => ({ support: 2, wild: 0 })) }), 1);
	assert.equal(pick({ first: 3, pressure: 2 }), -1);
	assert.equal(pick({ first: 3, camps: [{ wild: 0, support: 0 }, ...[1, 2].map(() => ({ wild: 4, support: 0 }))] }), 0);
	assert.equal(pick({ age: 4 }), 1);
	assert.equal(pick({ preference: -5, first: 3 }), -1);
});

test("AI-08 sample near ties only, score gap consumes no RNG", () => {
	const tied = { first: 3, values: [state.values[1], state.values[1]] };
	assert.equal(pick(tied, undefined, () => 0), 0);
	assert.equal(pick(tied, undefined, () => 0.99), 1);
	assert.equal(pick({ benefit: 5 }, undefined, () => assert.fail("unexpected random draw")), 1);
});

test("AI-08 exposure changes when declaring would create a leader or break a standoff", () => {
	const counts = new Map([["wei", 2], ["shu", 1], ["qun", 1]]);
	assert.equal(disclosureRisk("wu", counts), 0);
	assert.equal(disclosureRisk("shu", counts), 0);
	assert.ok(disclosureRisk("wei", counts) > 0);
	counts.set("qun", 2);
	assert.ok(disclosureRisk("shu", counts) > 0);
	assert.equal(disclosureRisk("wu", counts), 0);
	counts.set("wei", 3);
	assert.equal(disclosureRisk("shu", counts), 0);
});

test("AI-08 early Edict buys one draw even with a cheap discard, but respects wild risk", () => {
	const early = { edict: true, benefit: 2, pressure: 0.5 };
	assert.equal(pick(early, [-1, 0, 1]), 1);
	const camps = state.camps.map(camp => ({ ...camp, wild: 4 }));
	assert.equal(pick({ ...early, camps }, [-1, 0, 1]), -1);
});

test("AI-08 quiet slot can lose to an immediate gain, a ban or a survival need", () => {
	const values = [{ strength: 3, threat: 8, gain: 0 }, { strength: 5, threat: 5, gain: 0 }];
	const reveal = { values, benefit: 3 };
	assert.equal(pick(reveal, [-1, 0, 1]), 1);
	assert.equal(pick({ ...reveal, completion: 2 }), 1);
	assert.equal(pick({ ...reveal, completion: 5 }), 2);
	assert.equal(pick({ ...reveal, legal: [true, false] }, [-1, 0, 1]), 0);
	assert.equal(pick({ ...reveal, values: [{ ...values[0], gain: 3 }, values[1]] }, [-1, 0, 1]), 0);
	const camps = state.camps.map(camp => ({ ...camp, support: 2.6, risk: 3 }));
	assert.equal(pick({ ...reveal, camps }, [-1, 0, 1]), -1);
	assert.equal(pick({ ...reveal, camps }, [0, 1]), 1);
});
