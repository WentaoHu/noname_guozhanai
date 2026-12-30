import test from "node:test";
import assert from "node:assert/strict";
import { runInSlots } from "./harness/slots.mjs";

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
