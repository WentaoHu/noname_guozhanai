import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Trace, checkEnd, checkIsolation, checkSeats, checkSurvivor, parseEvent } from "./fixtures/trace.mjs";
import { endpoints, pair, ready, round, seats, stopped } from "./fixtures/events.mjs";
import { main, until } from "./fixtures/services.mjs";

function replay(events, target = 2) {
	const trace = new Trace(endpoints, target);
	for (const event of [ready, ...events]) {
		trace.push(parseEvent("DS_EVENT " + JSON.stringify(event)));
	}
	return trace;
}

const [empty, one, full, start, end] = round(1);

test("协议仅消费 DS_EVENT，拒绝损坏记录和错误地址", () => {
	assert.equal(parseEvent("log DS_EVENT {}"), undefined);
	assert.throws(() => parseEvent("DS_EVENT {"));
	assert.throws(() => parseEvent("DS_EVENT {}"));
	assert.throws(() => replay([{ type: "error", stage: "host", message: "test" }]), /异常/);
	assert.throws(() => replay([{ type: "error", stage: "host" }]), /message/);
	assert.throws(() => new Trace(endpoints).push({ ...ready, lobby: "127.0.0.1:8082" }), /大厅/);
	const { generation, roomId } = one;
	const assigned = { type: "adminChanged", generation, roomId, reason: "assigned",
		previousAdminSeatId: null, adminSeatId: "seat-1" };
	assert.equal(replay([assigned, empty, one, full, start]).phase, "playing");
});

test("T01 T02 T03 T11 空等和单人等待超过十五分钟后退座再补齐", t => {
	t.mock.timers.enable({ apis: ["Date"] });
	const trace = replay([empty]);
	for (const event of [one, empty]) {
		t.mock.timers.tick(901000);
		assert.equal(trace.phase, "waiting");
		trace.push(event);
	}
	for (const event of [one, full, start]) trace.push(event);
	assert.equal(trace.phase, "playing");
	assert.throws(() => replay([empty, start]), /人数不足/);
	assert.throws(() => replay([empty, one, start]), /人数不足/);
	assert.throws(() => replay([empty, one, full, start, start]), /重复开局/);
	assert.throws(() => replay([empty, one, full, { ...start, ai: 7 }]));
	assert.equal(replay(round(1, 3), 3).phase, "ended");
	assert.throws(() => replay(round(1, 3).filter(e => e.joined !== 3), 3), /人数不足/);
});

test("T04 T09 双客唯一座位，拒绝泄露、未操作、串房及旧席", () => {
	const previous = checkSeats(seats(), empty.roomId, 2);
	checkSeats(seats(3), empty.roomId, 3);
	for (const patch of [{ id: "2" }, { leaked: true }, { hand: false }, { acted: false }, { selected: false }, { roomId: "other" }, { seats: Array(8).fill("1") }]) {
		const clients = seats();
		Object.assign(clients[0], patch);
		assert.throws(() => checkSeats(clients, empty.roomId, 2));
	}
	assert.throws(() => checkSeats(seats(), empty.roomId, 2, previous), /旧席/);
	assert.throws(() => checkSeats(seats(), empty.roomId, 2, ["4"]), /旧席/);
});

test("T05 T06 T07 T10 保留原席，活人离线和阵亡观战均不能提前结束", () => {
	const dead = { seatId: "A", dead: true, left: true };
	const alive = { seatId: "B", dead: false, left: false };
	const early = "allHumansDeadAndLeft";
	for (const second of [alive, { ...alive, left: true }, { ...alive, dead: true }]) {
		checkEnd(undefined, [dead, second]);
		assert.throws(() => checkEnd(early, [dead, second]), /提前结束/);
	}
	assert.throws(() => checkEnd(early, []));
	const offline = [{ ...alive, left: true }, { ...alive, seatId: "C", left: true }];
	checkEnd(undefined, offline);
	assert.throws(() => checkEnd(early, offline), /提前结束/);
	const both = [dead, { ...dead, seatId: "B" }];
	checkEnd(early, both);
	checkEnd("normal", both, true);
	assert.throws(() => checkEnd(early, both, true), /正常终局/);
	assert.equal(replay([...round(1).slice(0, -1), { ...end, reason: early }, round(2)[0]]).phase, "waiting");
});

test("T08 T09 T10 同房号连续两局，拒绝残留、重复与迟到通知", () => {
	const trace = replay([...round(1), ...round(2), round(3)[0]]);
	assert.equal(trace.events.filter(e => e.reason === "normal").length, 2);
	assert.equal(trace.joined, 0);
	for (const suffix of [[end], [empty], [round(3)[0]], [round(2)[1]], [round(2)[0], end], [round(2)[0], round(2)[0]]]) {
		assert.throws(() => replay([...round(1), ...suffix]));
	}
	assert.throws(() => replay([empty, { ...one, roomId: "other" }]), /串房/);
});

test("T12 等待、运行和重建期退出，拒绝中断后建房和异常退出", () => {
	for (const events of [[empty], round(1).slice(0, -1), round(1)]) {
		const trace = replay(events);
		assert.throws(() => trace.exit(0), /异常退出/);
		trace.stopping = true;
		assert.throws(() => trace.push(round(2)[0]), /中断/);
		trace.push(stopped);
		assert.throws(() => trace.push(empty), /停止后/);
		assert.throws(() => trace.exit(1), /异常退出/);
		assert.throws(() => trace.exit(null, "SIGKILL"), /异常退出/);
		trace.exit(0);
	}
});

test("T12 客机读操作无响应时的时限和退出信号", async () => {
	const stalled = () => new Promise(() => {});
	await assert.rejects(until(stalled, "读取客机状态", 20), /等待超时 读取客机状态/);
	const controller = new AbortController();
	const waiting = until(stalled, "读取客机状态", 3000, controller.signal);
	controller.abort(Error("释放本次测试"));
	await assert.rejects(waiting, /释放本次测试/);
});

test("T14 双实例识别串房、错端口、进程冒领和进程重用", () => {
	checkIsolation(...pair());
	for (const change of [
		(a, b) => b.lobbyView.rooms.push(a.roomId),
		(a, b) => b.connections[1].roomId = a.roomId,
		(a, b) => b.connections[0].lobby = a.connections[0].lobby,
		(a, b) => b.connections[0].origin = a.connections[0].origin,
		(a, b) => b.connections[0].socket = a.connections[0].socket,
		(a, b) => b.owners[1].push(a.pid),
		(a, b) => b.tree.push(a.pid),
		(a, b) => b.web = a.lobby,
	]) {
		const instances = pair();
		change(...instances);
		assert.throws(() => checkIsolation(...instances));
	}
});

test("T15 双向停服，拒绝误杀、换连接和失去操作能力", () => {
	for (const before of pair()) {
		const after = structuredClone(before);
		assert.throws(() => checkSurvivor(before, after), /未操作/);
		after.actions++;
		checkSurvivor(before, after);
		assert.throws(() => checkSurvivor(before, { ...after, pid: 0 }), /误杀/);
		after.connections[0].socket = "new";
		assert.throws(() => checkSurvivor(before, after), /重连/);
	}
});

const runCli = (...args) => {
	const env = { ...process.env };
	delete env.NODE_TEST_CONTEXT;
	const entry = fileURLToPath(new URL("./e2e.mjs", import.meta.url));
	const result = spawnSync(process.execPath, [entry, ...args], { encoding: "utf8", env, timeout: 5000 });
	assert.ifError(result.error);
	return result;
};

test("CLI 拒绝缺参、混用、重复和未知模式", () => {
	for (const args of [[], ["--self-test", "--lan-test"], ["--self-test", "--self-test"], ["--other"], ["--lan-test", "localhost"]]) {
		const result = runCli(...args);
		assert.equal(result.status, 1);
		assert.match(result.stderr, /检查入口/);
		assert.doesNotMatch(result.stdout, /仅自测|进入独立大厅/);
	}
});

test("正式入口缺失时所有依赖它的模式均明确未运行", { skip: existsSync(main) }, () => {
	for (const mode of ["lan", "three", "early", "idle", "disconnect", "stop", "isolation", "conflict"]) {
		const result = runCli("--" + mode + "-test");
		assert.equal(result.status, 2);
		assert.match(result.stderr, /未运行.*DS-01E/);
		assert.equal(result.stdout, "");
	}
});
