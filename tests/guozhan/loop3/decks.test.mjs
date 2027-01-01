import test from "node:test";
import assert from "node:assert/strict";
import { adapt, physical, piles } from "./decks.mjs";
import { bank } from "../loop/bank.mjs";
import { windowCase } from "./windows.mjs";

test("physical cards removed once, missing faces remain inapplicable", () => {
	const cards = physical("hanjin");
	assert.match(cards.take("sha","","yingbian_kongchao"),/yingbian_kongchao$/);
	assert.equal(cards.rest().length,piles.hanjin.length-1);
	assert.throws(() => cards.take("absent"));
	for (const q of bank) {
		const h = adapt(q,"hanjin");
		if (h.unavailable) continue;
		const all = h.scenario.players.flatMap(p => [...p.hand,...p.equip]).concat(h.scenario.deck);
		assert.deepEqual(all.sort(),physical("hanjin").rest().sort());
		assert.equal(h.id,q.id);
	}
	for (const condition of ["canqu","kongchao","fujia","zhuzhan"]) {
		assert.ok(windowCase(condition).scenario.players[0].hand[0].endsWith("yingbian_"+condition));
	}
});
