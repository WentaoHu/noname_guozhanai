import assert from "node:assert/strict";
import test from "node:test";
import advice from "../../apps/core/mode/guozhan/src/translate/playTips.js";
import { loadPublicRoster } from "./public-roster.mjs";

const roster = await loadPublicRoster();

test("实战点评只覆盖公开将池，每将至多三条且点明本版技能", () => {
	const keys = roster.map(row => row.id + "_play_notes");
	assert.deepEqual(Object.keys(advice).sort(), keys.sort());
	const seen = new Set();
	for (const { id, skills } of roster) {
		const text = advice[id + "_play_notes"];
		const lines = text.split("\n\n");
		assert.ok(lines.length <= 3, id);
		assert.ok(skills.some(skill => text.includes(skill.name)), id);
		for (const line of lines) {
			assert.match(line, /^☆ [^\n]+[。！？]$/u, id);
			assert.doesNotMatch(line, /\uFFFD|undefined|<[^>]+>/, id);
			assert.equal(seen.has(line), false, id);
			seen.add(line);
		}
	}
});

test("推荐搭档有明确的配合理由，且双方至少共享一个公开势力", () => {
	const groups = row => row.doubleGroup.length ? row.doubleGroup : [row.group];
	for (const row of roster) {
		const notes = advice[row.id + "_play_notes"].split("\n\n").filter(line => line.includes("推荐搭档"));
		assert.ok(notes.length <= 1, row.id);
		for (const line of notes) {
			const name = line.match(/^☆ 推荐搭档：([^。]+)。.+。$/u)?.[1];
			const partners = roster.filter(other => other.name === name && row.id !== other.id &&
				groups(other).some(group => groups(row).includes(group)));
			assert.equal(partners.length, 1, row.id + " " + line);
		}
	}
});
