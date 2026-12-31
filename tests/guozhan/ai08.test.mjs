import assert from "node:assert/strict";
import test from "node:test";
import { chooseReveal, revealControls, scoreReveal } from "../../apps/core/mode/guozhan/src/ai/strategy/reveal.js";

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
