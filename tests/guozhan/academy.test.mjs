import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile, access } from "node:fs/promises";
import { chapters, lessonSeats, progress, saveLesson } from "../../apps/core/noname/init/onload/academy.js";

test("每节使用已登记、同势力、不重复的双将和可加载的预览图", async () => {
	const normal = await readFile("apps/core/mode/guozhan/src/character/normal.js", "utf8");
	const factions = new Map([...normal.matchAll(/(gz_\w+): new Character\(\{[^}]*?group: "(\w+)"/g)].map(([, id, group]) => [id, group]));
	assert.equal(chapters.length, 10);
	for (const [index, chapter] of chapters.entries()) {
		for (const step of chapter.steps.keys()) {
			const seats = lessonSeats(index + 1, step);
			assert.equal(seats.length, index === 6 && step === 2 ? 2 : chapter.seats);
			assert.equal(new Set(seats.flat()).size, seats.length * 2);
			for (const [main, vice] of seats) {
				assert.ok(factions.has(main), main);
				assert.equal(factions.get(main), factions.get(vice));
				await access("apps/core/image/guozhan/character/" + main + ".jpg");
			}
			if (seats.length >= 4) assert.equal(factions.get(seats[0][0]), factions.get(seats[3][0]));
			assert.notEqual(factions.get(seats[0][0]), factions.get(seats[1][0]));
		}
	}
});

test("重练不重复计数，续学回到小节，损坏的进度不阻塞首页", t => {
	let data = "{";
	const storage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
	Object.defineProperty(globalThis, "localStorage", {
		configurable: true,
		value: {
			getItem: () => data,
			setItem: (_, value) => {
				data = value;
			},
		},
	});
	t.after(() => {
		if (storage) Object.defineProperty(globalThis, "localStorage", storage);
		else delete globalThis.localStorage;
	});
	assert.deepEqual(progress(), { done: [], chapter: 1, step: 0 });
	saveLesson(2, 2, true);
	saveLesson(2, 2, true);
	assert.deepEqual(progress(), { done: [2], chapter: 3, step: 0 });
	saveLesson(6, 5);
	assert.deepEqual(progress(), { done: [2], chapter: 6, step: 5 });
	saveLesson(10, 0, true);
	assert.deepEqual(progress(), { done: [2, 10], chapter: 10, step: 0 });
});
