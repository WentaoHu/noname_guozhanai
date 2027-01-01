import assert from "node:assert/strict";

export function parseEvent(line) {
	if (!line.startsWith("DS_EVENT ")) return;
	const event = JSON.parse(line.slice(9));
	assert.ok(event && !Array.isArray(event) && typeof event.type === "string" && event.type, "缺少事件类型");
	return event;
}

export function addresses(web, lobby) {
	return { origin: "http://127.0.0.1:" + web, lobby: "127.0.0.1:" + lobby };
}

export function checkView(view, expected) {
	assert.equal(view.origin, expected.origin, "网页串服");
	assert.equal(view.lobby, expected.lobby, "大厅端口错误");
	assert.deepEqual(view.rooms, [expected.roomId], "房间缺失、重复或串房");
}

// 客机提供独立证据。只记录座号和布尔值，不返回任何卡牌。
export function checkSeats(clients, roomId, count, previous = []) {
	assert.equal(clients.length, count);
	const ids = clients.map(c => c.id);
	assert.equal(new Set(ids).size, count, "重复真人席");
	for (const client of clients) {
		assert.ok(client.id && client.connected && client.online && client.roomId === roomId, "客机房间或连接错误");
		assert.ok(!client.seats.some(id => previous.includes(id)), "沿用旧席");
		assert.equal(client.seats.length, 8);
		assert.equal(new Set(client.seats).size, 8, "重复座位");
		assert.ok(client.seats.every(Boolean) && ids.every(id => client.seats.includes(id)), "真人缺席");
		assert.deepEqual([...client.seats].sort(), [...clients[0].seats].sort(), "座位表不一致");
		assert.ok(client.selected && client.acted && !client.leaked && client.hand, "选将、操作或手牌隔离失败");
	}
	return ids;
}

export function checkEnd(reason, humans, normal) {
	assert.ok(humans.length && humans.every(h => h.seatId && typeof h.dead === "boolean" && typeof h.left === "boolean") &&
		new Set(humans.map(h => h.seatId)).size === humans.length, "真人席名单不完整");
	if (normal) assert.equal(reason, "normal", "正常终局优先");
	else if (humans.every(h => h.dead === true && h.left === true)) {
		assert.equal(reason, "allHumansDeadAndLeft");
	} else assert.equal(reason, undefined, "仍存活或留房，提前结束");
}

export class Trace {
	constructor(expected, target = 2) {
		this.expected = expected;
		this.target = target;
		this.events = [];
		this.phase = "boot";
	}

	push(event) {
		const { type, generation, roomId } = event;
		const { phase, target, current } = this;
		assert.notEqual(phase, "stopped", "停止后仍发事件");
		if (type === "error") {
			assert.ok(typeof event.stage === "string" && event.stage && typeof event.message === "string" && event.message,
				"启动器异常事件缺少 stage 或 message");
			throw Error("启动器异常 " + event.stage + " " + event.message.slice(0, 300));
		}
		if (type === "ready") {
			assert.equal(phase, "boot", "重复就绪");
			assert.equal(event.origin, this.expected.origin, "网页地址错误");
			assert.equal(event.lobby, this.expected.lobby, "大厅地址错误");
			this.phase = "ready";
		} else if (type === "stopped") {
			assert.ok(this.stopping, "意外停止");
			this.phase = "stopped";
		} else {
			assert.ok(!this.stopping, "中断后仍推进");
			assert.ok(Number.isSafeInteger(generation) && generation >= 0 && typeof roomId === "string" && roomId);
			if (type === "adminChanged") {
				assert.ok(["assigned", "transfer", "departure"].includes(event.reason));
				assert.notEqual(event.previousAdminSeatId, event.adminSeatId);
				this.events.push(event);
				return;
			}
			if (type === "settings") {
				assert.equal(generation, current?.generation);
				assert.equal(roomId, current.roomId);
				assert.equal(phase, "waiting");
				if (event.status === "rejoinRequired") this.phase = "rebuilding";
				this.events.push(event);
				return;
			}
			const next = type === "waiting" && (phase === "ready" || phase === "ended" || phase === "rebuilding");
			if (next) {
				if (current) assert.equal(generation, current.generation + 1, "重复建房或跳代");
				assert.equal(event.joined, 0, "新局沿用旧席");
			} else {
				assert.equal(generation, current?.generation, "旧局事件或重复建房");
				assert.equal(roomId, current.roomId, "同代串房");
			}
			if (type === "waiting") {
				assert.ok(next || phase === "waiting", "非法等待事件");
				assert.equal(event.target, target);
				assert.ok(Number.isInteger(event.joined) && event.joined >= 0 && event.joined <= target);
				if (phase === "waiting") assert.notEqual(event.joined, this.joined, "重复等待房");
				this.current = { generation, roomId };
				this.phase = "waiting";
				this.joined = event.joined;
			} else if (type === "started") {
				assert.equal(phase, "waiting", "重复开局");
				assert.equal(this.joined, target, "人数不足");
				assert.equal(event.humans, target);
				assert.equal(event.ai, 8 - target);
				this.phase = "playing";
			} else {
				assert.equal(type, "ended", "未知事件");
				assert.equal(phase, "playing", "非法终局");
				assert.ok(["normal", "allHumansDeadAndLeft", "allHumansLeft"].includes(event.reason));
				this.phase = "ended";
			}
		}
		this.events.push({
			type, generation, roomId, joined: event.joined, target: event.target, humans: event.humans,
			ai: event.ai, reason: event.reason, at: Date.now(),
		});
	}

	exit(code, signal) {
		assert.ok(code === 0 && !signal && this.phase === "stopped", "启动器异常退出");
	}
}

export function checkIsolation(old, lan) {
	const ports = [old.web, old.lobby, lan.web, lan.lobby];
	assert.equal(new Set(ports).size, 4, "端口重叠");
	assert.notEqual(old.roomId, lan.roomId, "房号无法区分");
	assert.notEqual(old.pid, lan.pid, "共用进程");
	const sockets = [old, lan].flatMap(instance => instance.connections.map(c => c.socket));
	assert.ok(sockets.every(Boolean) && new Set(sockets).size === sockets.length, "复用大厅连接");
	for (const [instance, other] of [[old, lan], [lan, old]]) {
		assert.ok(instance.pid > 0 && instance.tree.includes(instance.pid));
		assert.ok(instance.tree.every(pid => !other.tree.includes(pid)), "进程组重叠");
		assert.ok(instance.owners.length === 2 &&
			instance.owners.every(pids => pids.length && pids.every(pid => instance.tree.includes(pid))), "监听进程归属错误");
		assert.ok(instance.connections.length >= 2, "缺少独立连接");
		const expected = { ...addresses(instance.web, instance.lobby), roomId: instance.roomId };
		checkView(instance.lobbyView, expected);
		for (const client of instance.connections) {
			assert.equal(client.origin, expected.origin, "网页串服");
			assert.equal(client.lobby, expected.lobby, "大厅端口错误");
			assert.equal(client.roomId, expected.roomId, "客机串房");
		}
	}
}

export function checkSurvivor(before, after) {
	for (const key of ["pid", "web", "lobby", "owners", "roomId", "lobbyView", "connections"]) {
		assert.deepEqual(after[key], before[key], "误杀或重连 " + key);
	}
	assert.ok(after.actions > before.actions, "停服后未操作");
}
