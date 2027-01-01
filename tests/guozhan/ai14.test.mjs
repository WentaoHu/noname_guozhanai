import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
const stub = "data:text/javascript,export const game={},get={},lib={},ui={},_status={}";
const hooks = registerHooks({ resolve: (key, ctx, next) => key === "noname" ? { url: stub, shortCircuit: true } : next(key, ctx) });
const { forces, forecast } = await import("../../apps/core/mode/guozhan/src/ai/strategy/field.js");
hooks.deregister();

test("AI-14 same stock, swap order and then remove a seat", () => {
	const seat = () => ({
		isUnseen: () => false, hasSkill: () => false, getEquip: key => key === "zhuge",
		inRange: () => true, getKnownCards: () => [{ name: "sha" }, { name: "sha" }], countCards: () => 2,
	});
	const [a,b,c,d,e,f,g,h] = Array.from({ length: 8 }, seat);
	const row = (side, tempo = 1) => ({ side, tempo, life: 3, cards: 3 });
	const rows = new Map([[a,row("wu")],[b,row("wei",1.4)],[c,row("shu",0.6)],
		[d,row("wei")],[e,row("shu")],[f,row("wei")],[g,row("shu")],[h,row(null)]]);
	const read = () => {
		const units = forces(a, rows);
		return forecast(units, units[0], units[1]);
	};
	const before = read();
	assert.equal(before.unknown, 1);
	assert.equal(before.primary, "wei");
	assert.equal(before.beneficiary, "shu");
	const projected = before.sides.find(x => x.side === "wei");
	assert.ok(projected.hold > projected.suppress && projected.suppress > projected.remove);
	rows.get(b).tempo = 0.6;
	rows.get(c).tempo = 1.4;
	assert.equal(read().primary, "shu");
	rows.delete(g);
	assert.equal(read().primary, "wei");
	assert.equal(read().sides.find(x => x.side === "shu").size, 2);
});
