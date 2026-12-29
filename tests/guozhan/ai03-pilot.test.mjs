import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

// Run the actual pilot scoring exports with an explicit deterministic engine
// double. The browser scenes remain the real-engine acceptance tests.
const stub = "data:text/javascript," + encodeURIComponent(
	"export const get={}, game={}, lib={}, ui={}, _status={}");
const hooks = registerHooks({
	resolve(specifier, context, next) {
		return specifier === "noname" ? { url: stub, shortCircuit: true } : next(specifier, context);
	},
});
const { get, game } = await import(stub);
const xia = await import("../../apps/core/mode/guozhan/src/skill/character/buchenXiaAI.js");
const fenbi = await import("../../apps/core/mode/guozhan/src/skill/character/fenbiAI.js");
hooks.deregister();
const card = (name, number, value, color = "black") => ({ name, number, value, color });
function actor(id, identity, hp, hand) {
	const p = {
		playerid: id, identity, hp, maxHp: 4, hand,
		isUnseen: () => p.identity === "unknown",
		isFriendOf: other => p === other || p.identity !== "unknown" && p.identity === other.identity,
		isDamaged: () => p.hp < p.maxHp,
		getCards: () => p.hand,
		getKnownCards: viewer => p.hand.filter(c => c.knownBy === viewer.playerid),
		countCards: (zone, name) => zone === "h" ? p.hand.filter(c => !name || c.name === name).length : 0,
		countDiscardableCards: () => p.hand.length,
	};
	return p;
}
Object.assign(get, {
	name: c => c.name, number: c => c.number, value: c => c.value,
	color: c => c.color, type: c => ["sha", "shan", "tao", "jiu"].includes(c.name) ? "basic" : "trick",
	attitude: (a, b) => a.isFriendOf(b) ? 5 : -3,
	guozhanPublicGroup: (a, b) => b.identity,
	is: { damageCard: c => c.name === "juedou" },
	effect: () => 2,
});

test("AI-03 pilot bloodCost keeps the exact score and discard order", () => {
	const p = actor("1", "wei", 2, [card("shan", 1, 5), card("wuxie", 3, 4), card("jiu", 6, 6, "red"), card("sha", 9, 4, "red")]);
	game.players = [p];
	const legacy = c => {
		const keep = c.name === "tao" || (p.hp <= 2 && (c.name === "jiu" || c.name === "shan" && p.countCards("h", "shan") === 1));
		const replace = get.type(c) === "basic" && get.color(c) === "red";
		return 6 - get.value(c) + (keep ? -8 : replace ? 4 : 0);
	};
	assert.deepEqual(p.hand.map(c => xia.bloodCost(p, c)), p.hand.map(legacy));
	assert.deepEqual(p.hand.slice().sort((a, b) => xia.bloodCost(p, b) - xia.bloodCost(p, a)),
		p.hand.slice().sort((a, b) => legacy(b) - legacy(a)));
	assert.equal(xia.bloodCost(p, p.hand[0]), -7);
});

test("AI-03 pilot unknown is not a target for Jincai damage but a public enemy is", () => {
	const p = actor("1", "wei", 4, []);
	const target = actor("2", "unknown", 4, []);
	const third = actor("3", "wu", 4, []);
	game.players = [p, target, third];
	assert.equal(xia.extraTrick(p, target, { name: "juedou" }), -1);
	target.identity = "shu";
	assert.equal(xia.extraTrick(p, target, { name: "juedou" }), 2);
});

test("AI-03 pilot shuishan unchanged max score and known cards reduced 3 → 1", () => {
	const p = actor("1", "wu", 3, [card("sha", 13, 5), card("shan", 3, 5), card("wuxie", 8, 4)]);
	const ally = actor("2", "wu", 2, [card("shan", 4, 5)]);
	const foe = actor("3", "wei", 4, []);
	game.players = [p, ally, foe];
	game.hasPlayer = predicate => game.players.some(predicate);
	let reads = 0;
	const original = ally.getKnownCards;
	ally.getKnownCards = viewer => { reads++; return original(viewer); };
	// For this exact board, win gives 4 (two extra cards to ally), losing
	// gives 5 (own lost compare heals); preserve the original probability,
	// cost and max over the three legal candidate cards.
	const benefit = (loser, winner) => {
		const draw = Math.min(5, winner.countCards("h") - 1) - (loser.countCards("h") - 1);
		return draw > 0 ? 2 * draw : loser.isDamaged() ? (loser.hp === 1 ? 8 : 5) : 0;
	};
	const previous = c => {
		const win = benefit(ally, p), lose = benefit(p, ally), preferWin = win > lose;
		const known = ally.getKnownCards(p);
		const point = c.number;
		const favorable = preferWin ? point - 1 : 14 - point;
		const odds = known.some(k => preferWin ? k.number < point : k.number >= point) ? 1 :
			1 - (1 - favorable / 13) ** Math.min(4, Math.max(0, ally.countCards("h") - known.length));
		return (preferWin ? lose : win) + Math.abs(win - lose) * odds - c.value / 3 - 0.5;
	};
	const baseline = Math.max(0, ...p.hand.map(previous));
	assert.equal(reads, 3);
	reads = 0;
	assert.equal(fenbi.shuishanTarget(p, ally), baseline);
	assert.equal(reads, 1);
	ally.hand[0] = card("tao", 13, 9);
	assert.equal(fenbi.shuishanTarget(p, ally), baseline);
	ally.hand[0].knownBy = p.playerid;
	assert.notEqual(fenbi.shuishanTarget(p, ally), baseline);
});
