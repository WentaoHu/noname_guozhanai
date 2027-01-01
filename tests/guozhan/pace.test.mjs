import { test } from "node:test";
import assert from "node:assert/strict";
import { nextStrike, pauseForAction, remainingDelay } from "../../apps/core/mode/guozhan/src/pace.js";

test("国战间隔扣除动画，保留结算后旧档位", () => {
	for (const [setting, scale] of [[undefined, 1], ["standard", 1], ["fast", 0.5], ["slow", 1.5], ["instant", 0], ["off", 0]]) {
		for (const [kind, ms] of [["normal", 800], ["key", 1200], ["repeat", 600], ["group", 1800]]) {
			assert.equal(remainingDelay(setting, kind, 125, 0), Math.max(0, ms * scale - 125));
			assert.equal(remainingDelay(setting, kind, 3000), 0);
		}
	}
	for (const [setting, ms] of [["short", 500], ["medium", 1000], ["long", 2000]]) {
		assert.equal(remainingDelay(setting, "normal", 2900, 0), ms);
		assert.equal(remainingDelay(setting, "normal", 0), 0);
		assert.equal(remainingDelay(setting, "normal", 3100, 200), ms - 200);
	}
});

test("连杀按同一阶段、来源和单目标累加", () => {
	const last = { source: 1, target: 2, phase: 3, count: 2 };
	assert.equal(nextStrike(last, 1, 2, 3), 3);
	for (const args of [[2, 1, 3], [1, 3, 3], [1, 2, 4], [1, null, 3]]) assert.equal(nextStrike(last, ...args), 1);
});

test("切档与取消托管中止剩余等待", async t => {
	t.mock.timers.enable({ apis: ["setTimeout", "Date"] });
	let end = 1200;
	const wait = pauseForAction(() => end - Date.now());
	t.mock.timers.tick(50);
	end = 0;
	wait.refresh();
	await wait.promise;
	assert.equal(Date.now(), 50);
	let auto = true;
	const cancel = pauseForAction(() => auto ? 1000 : 0);
	auto = false;
	t.mock.timers.tick(50);
	await cancel.promise;
	assert.equal(Date.now(), 100);
});
