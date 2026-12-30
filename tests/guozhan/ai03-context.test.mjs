import test from "node:test";
import assert from "node:assert/strict";
import { createDecisionContext } from "../../apps/core/mode/guozhan/src/ai/context.js";
import { enemy, friend, keepBasic, knownCards, rescue, unknownCards } from "../../apps/core/mode/guozhan/src/ai/tactical.js";

let nextId = 0;
function player(identity, hp, names, hidden = false) {
	const hand = names.map(name => ({ name, knowers: new Set() }));
	const equips = [];
	const p = {
		playerid: String(++nextId), identity, hp, hand, equips, hidden, name1: "general", name2: "vice",
		isUnseen: () => p.hidden,
		isFriendOf: other => other === p || p.identity !== "unknown" && p.identity === other.identity,
		countCards: (zone, name) => (zone === "h" ? hand : equips).filter(card => !name || card.name === name).length,
		getCards: zone => zone === "h" ? hand : equips,
		getKnownCards: viewer => viewer === p ? hand : hand.filter(card => card.knowers.has(viewer)),
	};
	return p;
}
const get = {
	name: card => card.name, number: card => card.number,
	guozhanPublicGroup: (from, to) => to.hidden ? (to.hint || "unknown") : to.identity,
	attitude: (from, to) => from.isFriendOf(to) ? 5 : -3,
};
const context = (observer, ...subjects) => createDecisionContext(observer, get, subjects);

test("AI-03 observer-specific known hand, public facts and read-only collections", () => {
	const a = player("wei", 2, ["tao"]);
	const b = player("shu", 3, ["sha", "shan"], true);
	const c = player("wu", 3, []);
	b.hand[0].knowers.add(a);
	b.equips.push({ name: "bagua" });
	b.getCards = zone => {
		assert.equal(zone, "e", "must not query another player's full hand");
		return b.equips;
	};
	const av = context(a, a, b, c), cv = context(c, a, b, c);
	assert.deepEqual(knownCards(av, b.playerid).map(item => item.name), ["sha"]);
	assert.notEqual(knownCards(av, b.playerid)[0], b.hand[0]);
	assert.equal(Object.isFrozen(knownCards(av, b.playerid)[0]), true);
	assert.equal(unknownCards(av, b.playerid), 1);
	assert.deepEqual(knownCards(cv, b.playerid), []);
	assert.equal(unknownCards(cv, b.playerid), 2);
	assert.equal(av.publicIdentity(b.playerid), "unknown");
	assert.deepEqual(av.visibleGenerals(b.playerid), [null, null]);
	assert.equal(av.equipment(b.playerid)[0].name, "bagua");
	assert.throws(() => knownCards(av, b.playerid).push(b.hand[1]), TypeError);
	assert.throws(() => av.equipment(b.playerid).pop(), TypeError);
	assert.equal(rescue(av), true);
	assert.equal(rescue(cv), false);
});

test("AI-03 a fresh decision sees damage, draw, equipment and reveal; hidden substitution is irrelevant", () => {
	const a = player("wei", 2, ["shan"]);
	const b = player("unknown", 3, ["sha"], true);
	const first = context(a, a, b);
	const snapshot = view => [view.hp(b.playerid), view.handCount(b.playerid), unknownCards(view, b.playerid), view.equipment(b.playerid).length,
		view.publicIdentity(b.playerid), view.visibleGenerals(b.playerid), knownCards(view, b.playerid).length];
	const baseline = snapshot(first);
	b.hand[0] = { name: "tao", knowers: new Set() };
	b.name1 = "otherHiddenGeneral";
	b.name2 = "otherHiddenVice";
	assert.deepEqual(snapshot(context(a, a, b)), baseline);
	b.hp--;
	b.hand.push({ name: "shan", knowers: new Set([a]) });
	b.equips.push({ name: "baiyin" });
	b.identity = "shu";
	b.hidden = false;
	assert.deepEqual(snapshot(first), baseline);
	assert.deepEqual(snapshot(context(a, a, b)), [2, 2, 1, 1, "shu", ["otherHiddenGeneral", "otherHiddenVice"], 1]);
});

test("AI-03 tactical predicates preserve different low-health card policies and reuse reads", () => {
	const a = player("wei", 2, ["tao", "jiu", "shan", "sha"]);
	const b = player("shu", 3, ["sha"]);
	const ally = player("wei", 1, []);
	const view = context(a, a, b, ally);
	assert.equal(friend(view, ally.playerid), true);
	assert.equal(enemy(view, ally.playerid), false);
	for (let i = 0; i < 4; i++) {
		assert.equal(enemy(view, b.playerid), true);
		assert.equal(unknownCards(view, b.playerid), 1);
		assert.equal(rescue(view), true);
	}
	assert.deepEqual(a.hand.map(card => keepBasic(view, card.name, { wine: true })), [true, true, true, false]);
	assert.deepEqual(a.hand.map(card => keepBasic(view, card.name, { peach: true, atMostOneDodge: true })), [true, false, true, false]);
	assert.deepEqual(view.queryStats().knownHand, { requests: 4, reads: 1, hits: 3 });
	assert.deepEqual(view.queryStats().attitude, { requests: 4, reads: 1, hits: 3 });
	assert.deepEqual(view.queryStats().handCount, { requests: 4, reads: 1, hits: 3 });
	assert.equal(view.queryStats().ownHand.reads, 1);
	assert.equal(view.queryStats().ownCount.reads, 1);
	assert.throws(() => { view.queryStats().knownHand.reads = 0; }, TypeError);
});

test("AI-03 unknown without public evidence is neutral; hints and a duel retain engine attitude", () => {
	const a = player("wei", 2, []);
	const b = player("unknown", 3, [], true);
	const c = player("wu", 3, []);
	const unknown = context(a, a, b, c);
	assert.equal(friend(unknown, b.playerid), false);
	assert.equal(enemy(unknown, b.playerid), false);
	assert.equal(unknown.queryStats().attitude, undefined, "no random hostility lookup");
	b.hint = "shu";
	assert.equal(enemy(context(a, a, b, c), b.playerid), true);
	b.hint = undefined;
	assert.equal(enemy(context(a, a, b), b.playerid), true, "two-player opponent is unambiguous");
});

test("AI-03 thrown nested query and recursive query do not poison parent or retry", () => {
	const a = player("wei", 2, []);
	const b = player("shu", 3, ["sha"]);
	const c = player("wu", 3, []);
	const parent = context(a, a, b, c);
	assert.equal(unknownCards(parent, b.playerid), 1);
	const old = b.getKnownCards;
	b.getKnownCards = () => { throw Error("nested response"); };
	const child = context(c, a, b, c);
	assert.throws(() => knownCards(child, b.playerid), /nested response/);
	assert.equal(unknownCards(parent, b.playerid), 1);
	b.getKnownCards = () => knownCards(child, b.playerid);
	assert.throws(() => knownCards(child, b.playerid), /Recursive decision query/);
	b.getKnownCards = old;
	assert.equal(knownCards(child, b.playerid).length, 0);
	assert.equal(child.queryStats().knownHand.reads, 1);
	assert.equal(parent.queryStats().knownHand.reads, 1);
});