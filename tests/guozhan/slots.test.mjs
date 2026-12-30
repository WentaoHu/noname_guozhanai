import test from "node:test";
import assert from "node:assert/strict";
import { parseParallel, runInSlots } from "./harness/slots.mjs";

test("补位时保留原编号，长任务未结束时其他位置可继续执行", async () => {
	const first = Promise.withResolvers();
	const started = [];
	const pending = runInSlots(5, 2, async index => {
		started.push(index);
		if (index === 0) await first.promise;
		return index;
	});
	await new Promise(resolve => setImmediate(resolve));
	assert.deepEqual(started, [0, 1, 2, 3, 4]);
	first.resolve();
	assert.deepEqual(await pending, [0, 1, 2, 3, 4]);
});

test("运行器抛错时停止分配，等待已启动的页面完成清理", async () => {
	const active = [];
	await assert.rejects(runInSlots(4, 2, async index => {
		active.push(index);
		if (index === 0) throw Error("runner failed");
		await new Promise(resolve => setImmediate(resolve));
		active.push("closed");
	}), /runner failed/);
	assert.deepEqual(active, [0, 1, "closed"]);
});

test("默认五路并发，允许专项覆盖，拒绝非法参数", () => {
	assert.equal(parseParallel(), 5);
	for (const n of [1, 3, 5]) assert.equal(parseParallel(String(n)), n);
	for (const value of ["", "0", "-1", "1.5", "NaN", "Infinity", "9007199254740992"]) {
		assert.throws(() => parseParallel(value), /Invalid parallel count/);
	}
});

test("默认上限不增加小样本，十局最多五局同时执行", async () => {
	for (const count of [1, 3, 5, 10]) {
		const gate = Promise.withResolvers();
		const started = [];
		const pending = runInSlots(count, parseParallel(), async index => {
			started.push(index);
			await gate.promise;
			return index;
		});
		assert.equal(started.length, Math.min(count, 5));
		gate.resolve();
		const expected = Array.from({ length: count }, (_, index) => index);
		assert.deepEqual(await pending, expected);
		assert.deepEqual(started, expected);
	}
});
