import assert from "node:assert/strict";
import { test } from "node:test";
import { createCoverageTracker } from "./coverage.mjs";

function fixture() {
	const roster = new Map([
		["a", { skills: ["old", "shared", "direct"] }],
		["b", { skills: ["new", "shared"] }],
		["c", { skills: ["base"] }],
	]);
	const p = { name1: "a", name2: "c" }, q = { name1: "b", name2: "soldier" };
	const game = { players: [p, q], dead: [], expandSkills: ids => [...ids, "base_sub"] };
	const lib = { skill: { direct: { direct: true }, new_sub: { sourceSkill: "new" }, new_sub2: { sourceSkill: "new_sub" } } };
	const tracker = createCoverageTracker({ roster, lib, game, _status: { auto: true } });
	const emit = (event, previous) => tracker.onEvent([event, previous]);
	const use = (player, skill) => emit({ player, skill, name: "useSkill" });
	return { p, q, tracker, emit, use, game };
}

test("变更副将、移除以及与他人易位后按照当前武将归属", () => {
	const { p, q, tracker, emit, use } = fixture();
	use(p, "old");
	use(p, "base_sub");
	p.name1 = "b"; q.name1 = "a";
	emit({ name: "transCharacter", player: q });
	use(p, "old"); // stale/borrowed, never attributed to the removed general
	use(p, "new_sub2");
	use(q, "old");
	p.name1 = "soldier";
	use(p, "new");
	const counts = tracker.snapshot();
	assert.equal(counts.a.old.uses, 2);
	assert.equal(counts.b.new.uses, 1);
	assert.equal(counts.c.base.uses, 1);
	assert.deepEqual({ ...counts.b.new.events }, { new_sub2: 1 });
	assert.ok(!counts.soldier);
});

test("换入后同名技能归给新将；双将同时拥有时不猜测", () => {
	const { p, tracker, use } = fixture();
	use(p, "shared");
	p.name1 = "b";
	use(p, "shared");
	p.name2 = "a";
	use(p, "shared");
	const counts = tracker.snapshot();
	assert.equal(counts.a.shared.uses, 1);
	assert.equal(counts.b.shared.uses, 1);
	assert.equal(counts.a.shared.ambiguous, 1);
	assert.equal(counts.b.shared.ambiguous, 1);
});

test("费用结果及结算中的直接技 log 冻结原归属；重复事件不重复计数", () => {
	const { p, emit, tracker } = fixture();
	const trigger = { player: p, skill: "old", name: "trigger" };
	const prompt = { player: p, name: "chooseBool", parent: trigger, result: { bool: false } };
	emit(trigger);
	emit(prompt);
	p.name1 = "b";
	emit(trigger, prompt);
	assert.equal(tracker.snapshot().a.old.offers, 1);
	assert.equal(tracker.snapshot().a.old.declines, 1);
	p.name1 = "a";
	const direct = { name: "trigger", skill: "direct", player: p };
	emit(direct);
	const content = { name: "direct", player: p, parent: direct }; // engine content event has no .skill
	emit(content);
	p.name1 = "b";
	const nested = { name: "chooseTarget", player: p, parent: content };
	emit(nested);
	emit({ name: "logSkillBegin", player: p, skill: "direct", log_event: nested });
	emit({ name: "logSkillBegin", player: p, skill: "direct", log_event: content });
	assert.equal(tracker.snapshot().a.direct.uses, 1);
});

test("没有发动事件的换入目标也会注册零样本；不登记士兵", () => {
	const { p, q, emit, tracker } = fixture();
	q.name1 = "c";
	emit({ player: p, name: "changeVice" });
	assert.equal(tracker.snapshot().c.base.uses, 0);
	assert.equal(tracker.snapshot().c.base.offers, null);
	assert.ok(!tracker.snapshot().soldier);
});
