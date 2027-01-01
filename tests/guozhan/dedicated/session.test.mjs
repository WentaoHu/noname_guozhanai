import assert from "node:assert/strict";
import { getEventListeners } from "node:events";
import test from "node:test";
import { setImmediate as turn } from "node:timers/promises";
import { runSessions } from "../../../packages/dedicated-server/session/index.mjs";

// 先让快照队列消费，再跨过提前结束的同轮仲裁。
async function flush() {
	await turn();
	await turn();
}

function seat(seatId, flags = "00") {
	return { seatId, dead: flags[0] === "1", left: flags[1] === "1" };
}

class FakeHost {
	roomId = "reused";
	queue = [];
	wake = Promise.withResolvers();
	starts = 0;
	finishes = [];
	disposals = 0;
	listeners = 0;

	constructor({ generation }) {
		this.generation = generation;
		this.snapshots = this.read();
		this.waiting();
	}

	async *read() {
		this.listeners++;
		try {
			while (!this.disposals) {
				if (!this.queue.length) {
					await this.wake.promise;
					this.wake = Promise.withResolvers();
					continue;
				}
				const item = this.queue.shift();
				if (item instanceof Error) throw item;
				if (item === null) return;
				yield item;
			}
		} finally {
			this.listeners--;
		}
	}

	push(item) {
		this.queue.push(item);
		this.wake.resolve();
	}

	send(phase, humans, overrides) {
		this.push({ generation: this.generation, roomId: this.roomId, phase, humans, ...overrides });
	}

	waiting(ids = "") {
		this.send("waiting", [...ids].map(id => seat(id)));
	}

	playing(a, b) {
		this.send("playing", [seat("A", a), seat("B", b)]);
	}

	over() {
		this.send("over", [seat("A"), seat("B")]);
	}

	async start() {
		this.starts++;
		return this.recheck?.() ?? true;
	}

	async finish(reason) {
		this.finishes.push(reason);
		await this.delivery;
	}

	async dispose() {
		this.disposals++;
		this.wake.resolve();
		await this.closing;
	}
}

async function setup(t, options = { humans: 2, maxAI: 6 }, hooks = {}) {
	const controller = new AbortController();
	const { signal } = controller;
	const events = [], hosts = [], contexts = [];
	const runtime = {
		origin: "http://127.0.0.1:8090",
		lobby: "127.0.0.1:8083",
		browser: {
			async newContext() {
				const context = { closes: 0, async close() { this.closes++; } };
				contexts.push(context);
				await hooks.context?.(contexts.length);
				return context;
			},
		},
	};
	async function createHost(args) {
		assert.deepEqual(args, {
			context: contexts.at(-1), origin: runtime.origin, lobby: runtime.lobby,
			options, generation: contexts.length, signal,
		});
		await hooks.create?.(args);
		const host = new FakeHost(args);
		hosts.push(host);
		return host;
	}
	const done = runSessions({ runtime, options, signal, createHost, emit: event => events.push(event) });
	const stop = () => controller.abort();
	t.after(async () => {
		stop();
		await done.catch(() => {});
		assert.equal(getEventListeners(signal, "abort").length, 0);
		for (const host of hosts) {
			assert.equal(host.disposals, 1);
			assert.equal(host.listeners, 0);
		}
		for (const context of contexts) assert.equal(context.closes, 1);
	});
	await flush();
	return { hosts, contexts, events, signal, done, stop, host: hosts[0] };
}

test("T01/T02/T11 空房、单人各等 16 分钟；审计第 2 局复核失败后重新入座", async t => {
	t.mock.timers.enable({ apis: ["setTimeout", "setInterval"] });
	const { hosts, host, events } = await setup(t, {});
	for (const ids of ["", "AA"]) {
		host.waiting(ids);
		await flush();
		t.mock.timers.tick(16 * 60_000);
		await flush();
		assert.equal(hosts.length, 1);
		assert.equal(host.starts, 0);
		assert.equal(host.disposals, 0);
	}
	host.recheck = () => host.starts > 1;
	host.waiting("AX");
	host.waiting("A");
	host.waiting("AB");
	host.waiting("AB");
	host.playing("01", "00");
	await flush();
	assert.equal(host.starts, 2);
	assert.deepEqual(host.finishes, []);
	const room = { generation: 1, roomId: "reused" };
	assert.deepEqual(events, [
		...[0, 1, 2, 1, 2].map(joined => ({ ...room, type: "waiting", joined, target: 2 })),
		{ ...room, type: "started", humans: 2, ai: 6 },
	]);
});

test("T03 三人五 AI，复核期间重复通知，第三人仍存活", async t => {
	const { host, events } = await setup(t, { humans: 3, maxAI: 5 });
	const gate = Promise.withResolvers();
	host.recheck = () => gate.promise;
	host.waiting("AB");
	await flush();
	assert.equal(host.starts, 0);
	host.waiting("ABC");
	host.waiting("ABC");
	await flush();
	assert.equal(host.starts, 1);
	gate.resolve(true);
	host.send("playing", [seat("A", "11"), seat("B", "11"), seat("C", "01")]);
	await flush();
	assert.equal(host.starts, 1);
	assert.deepEqual(events.at(-1), { type: "started", generation: 1, roomId: "reused", humans: 3, ai: 5 });
	assert.deepEqual(host.finishes, []);
});

test("T05–T07 审计第 3 局托管、主机先死、真人观战；连续两局先死后退和先退后死", async t => {
	const { hosts, contexts, events, signal } = await setup(t);
	for (const [index, sequence] of [
		["0000", "0000", "1000", "1010", "1110"],
		["0100", "0101", "1101"],
	].entries()) {
		const host = hosts[index];
		assert.equal(events.at(-1).joined, 0);
		host.waiting("A");
		await flush();
		assert.equal(host.starts, 0);
		host.waiting("AB");
		for (const state of sequence) {
			host.playing(state.slice(0, 2), state.slice(2));
			await flush();
			assert.deepEqual(host.finishes, []);
		}
		host.playing("11", "11");
		host.playing("11", "11");
		await flush();
		assert.equal(host.starts, 1);
		assert.deepEqual(host.finishes, ["allHumansDeadAndLeft"]);
		assert.equal(host.disposals, 1);
		assert.equal(host.listeners, 0);
		assert.equal(contexts[index].closes, 1);
		assert.equal(hosts.length, index + 2);
		assert.equal(getEventListeners(signal, "abort").length, 1);
	}
	assert.deepEqual(events.filter(e => e.type === "ended").map(e => e.generation), [1, 2]);
});

test("主动退出须等到离房，仍存活的意外断线保留原局", async t => {
	const { host, hosts } = await setup(t);
	host.waiting("AB");
	const first = { ...seat("A", "01"), exited: true };
	const second = { ...seat("B"), exited: true };
	host.send("playing", [first, second]);
	host.send("playing", [first, seat("B", "01")]);
	await flush();
	assert.deepEqual(host.finishes, []);
	host.send("playing", [first, { ...second, left: true }]);
	await flush();
	assert.deepEqual(host.finishes, ["allHumansLeft"]);
	assert.equal(hosts.length, 2);
});

test("冻结名单，空、缺席、重复、替换、跨房与跨代均不触发提前结束", async t => {
	const { host } = await setup(t);
	const a = seat("A", "11"), b = seat("B", "11");
	host.playing("11", "11");
	host.waiting("AB");
	for (const list of [[], [a], [a, a], [a, seat("C", "11")]]) host.send("playing", list);
	host.send("over", [], { generation: 0 });
	host.send("playing", [a, b], { roomId: "other" });
	await flush();
	assert.deepEqual(host.finishes, []);
	host.send("playing", [b, a]);
	await flush();
	assert.deepEqual(host.finishes, ["allHumansDeadAndLeft"]);
});

test("T08/T10 同轮正常胜负优先，等待送达和清理，忽略重复及迟到终局", async t => {
	const { host, hosts, contexts, events } = await setup(t);
	const delivery = Promise.withResolvers(), closing = Promise.withResolvers();
	host.delivery = delivery.promise;
	host.closing = closing.promise;
	host.waiting("AB");
	host.playing("11", "11");
	host.playing("11", "11");
	host.over();
	host.over();
	await flush();
	assert.deepEqual(host.finishes, ["normal"]);
	assert.equal(host.disposals, 0);
	assert.equal(events.at(-1).type, "started");
	delivery.resolve();
	await flush();
	host.over();
	assert.equal(hosts.length, 1);
	assert.equal(contexts[0].closes, 0);
	closing.resolve();
	await flush();
	assert.equal(hosts.length, 2);
	hosts[1].send("waiting", [seat("A"), seat("B")], { generation: 1 });
	hosts[1].waiting("AB");
	hosts[1].send("over", [], { generation: 1 });
	await flush();
	assert.equal(hosts[1].starts, 1);
	assert.deepEqual(hosts[1].finishes, []);
	assert.deepEqual(events.filter(e => e.type === "ended"), [
		{ type: "ended", reason: "normal", generation: 1, roomId: "reused" },
	]);
});

for (const phase of ["waiting", "starting", "playing", "finishing", "disposing", "rebuilding"]) {
	test("T12 停止优先 " + phase, async t => {
		const gate = Promise.withResolvers();
		const { host, hosts, events, stop, done, contexts } = await setup(t, {}, {
			context: n => n === 2 ? gate.promise : undefined,
		});
		if (phase === "starting") host.recheck = () => gate.promise;
		if (phase === "finishing") host.delivery = gate.promise;
		if (phase === "disposing") host.closing = gate.promise;
		if (phase !== "waiting") host.waiting("AB");
		if (["finishing", "disposing", "rebuilding"].includes(phase)) host.over();
		await flush();
		assert.equal(contexts.length, phase === "rebuilding" ? 2 : 1);
		const count = events.length;
		stop();
		host.over();
		gate.resolve(true);
		await done;
		await flush();
		assert.equal(hosts.length, 1);
		assert.equal(events.length, count);
		assert.equal(contexts.length, phase === "rebuilding" ? 2 : 1);
	});
}

test("两个独立 runtime 重建和停止互不影响", async t => {
	const first = await setup(t), second = await setup(t);
	first.host.waiting("AB");
	second.host.waiting("AB");
	first.host.over();
	await flush();
	assert.equal(first.hosts.length, 2);
	assert.equal(second.host.disposals, 0);
	first.stop();
	await first.done;
	second.host.over();
	await flush();
	assert.deepEqual(second.host.finishes, ["normal"]);
	assert.equal(second.hosts.length, 2);
	assert.equal(second.hosts[1].disposals, 0);
});

test("审计第 1 局启动掉席、页面崩溃、意外断流、结算失败均不报胜负，有限退避", async t => {
	t.mock.timers.enable({ apis: ["setTimeout"] });
	const log = t.mock.method(console, "error", () => {});
	const { hosts, events, done, contexts } = await setup(t);
	hosts[0].recheck = () => { throw Error("missing mapping"); };
	hosts[0].waiting("AB");
	for (const [i, ms] of [1000, 2000, 4000].entries()) {
		await flush();
		assert.equal(contexts[i].closes, 1);
		assert.equal(hosts[i].disposals, 1);
		t.mock.timers.tick(ms - 1);
		await flush();
		assert.equal(hosts.length, i + 1);
		t.mock.timers.tick(1);
		await flush();
		const next = hosts[i + 1];
		assert.equal(next.generation, i + 2);
		next.waiting("AB");
		if (i === 0) next.push(Error("crash"));
		if (i === 1) next.push(null);
	}
	const rejected = assert.rejects(done, error => error.cause?.message === "delivery failed");
	hosts[3].finish = async () => { throw Error("delivery failed"); };
	hosts[3].over();
	await rejected;
	assert.equal(log.mock.callCount(), 3);
	assert.equal(events.some(e => e.type === "ended"), false);
	assert.equal(hosts.length, 4);
});

test("建房失败释放上下文，退避中停止立即退出", async t => {
	t.mock.timers.enable({ apis: ["setTimeout"] });
	t.mock.method(console, "error", () => {});
	const { stop, done, contexts } = await setup(t, {}, {
		create() { throw Error("room unavailable"); },
	});
	assert.equal(contexts[0].closes, 1);
	stop();
	await done;
	t.mock.timers.tick(60000);
	assert.equal(contexts.length, 1);
});

test("dispose 失败仍关闭上下文并上报，不重建", async t => {
	const { host, contexts, done } = await setup(t);
	const failure = assert.rejects(done, /dispose failed/);
	host.dispose = async function () {
		await FakeHost.prototype.dispose.call(this);
		throw Error("dispose failed");
	};
	host.waiting("AB");
	host.over();
	await failure;
	assert.equal(contexts.length, 1);
	assert.equal(contexts[0].closes, 1);
});

test("T10 异步读取同轮已排队的正常终局，优先于提前结束", async t => {
	const { host, events } = await setup(t);
	const next = host.snapshots.next.bind(host.snapshots);
	host.snapshots.next = () => host.queue[0]?.phase === "over" ? turn().then(next) : next();
	host.waiting("AB");
	host.playing("11", "11");
	host.send("over", [seat("A", "11"), seat("B", "11")]);
	await flush();
	await flush();
	assert.deepEqual(host.finishes, ["normal"]);
	assert.equal(events.filter(e => e.type === "ended").length, 1);
});

test("T10 仲裁期间按最新同代快照复核，跨代 over 和跨房通知均无效", async t => {
	const { host, events } = await setup(t);
	host.waiting("AB");
	host.playing("11", "11");
	host.playing("11", "10");
	await flush();
	assert.deepEqual(host.finishes, []);
	host.playing("11", "11");
	host.send("over", [], { generation: 0 });
	host.send("playing", [seat("A"), seat("B")], { roomId: "other" });
	await flush();
	assert.deepEqual(host.finishes, ["allHumansDeadAndLeft"]);
	assert.equal(events.at(-1).generation, 2);
});

test("T12 停止时 dispose 失败，关闭 context 解锁挂起的读取并释放迭代器", async t => {
	const { host, contexts, done, stop } = await setup(t);
	host.dispose = async () => {
		host.disposals++;
		throw Error("page close failed");
	};
	contexts[0].close = async function () {
		this.closes++;
		host.wake.resolve();
	};
	const failed = assert.rejects(done, /page close failed/);
	stop();
	await flush();
	const closes = contexts[0].closes;
	host.wake.resolve();
	await failed;
	assert.equal(closes, 1);
	assert.equal(host.listeners, 0);
});

test("T12 提前结束仲裁期间 Ctrl+C，迟到的 over 不结算、不再建房", async t => {
	const { host, events, hosts, done, stop } = await setup(t);
	host.waiting("AB");
	await flush();
	host.playing("11", "11");
	// 本回调先于 play 在处理上述快照后安排的提前结束回调。
	await turn();
	stop();
	host.over();
	await done;
	await flush();
	assert.equal(hosts.length, 1);
	assert.deepEqual(host.finishes, []);
	assert.equal(events.at(-1).type, "started");
});
