import { createInterface } from "node:readline";
import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import { auto, closeClients, connect, createRoom, join, respond, select, state, view } from "./clients.mjs";
import { parseEvent, checkEnd, checkIsolation, checkSeats, checkSurvivor, checkView } from "./trace.mjs";
import { dedicated, legacy, ownership, launch, main, freePair, reserve, release } from "./services.mjs";

const read = clients => Promise.all(clients.map(state));

async function inspect(scope, service, roomId) {
	const monitor = await connect(scope.browser, service.endpoint, "验房");
	try {
		await scope.wait(async () => (await view(monitor)).rooms.includes(roomId), "等待当前房");
		checkView(await view(monitor), { ...service.endpoint, roomId });
	} finally {
		await closeClients([monitor]);
	}
}

async function hold(service, joined, ms, clients = []) {
	await delay(ms);
	assert.equal(service.trace.phase, "waiting");
	assert.equal(service.trace.joined, joined);
	for (const { page } of clients) {
		assert.ok(await page.evaluate(() => ds.game.ws.readyState === WebSocket.OPEN && ds.game.connectPlayers && !ds.game.players.length));
	}
}

async function enter(scope, service, size, withdraw = false) {
	const { trace, endpoint } = service;
	const roomId = trace?.current.roomId;
	const clients = [];
	for (let i = 0; i < size; i++) {
		const client = await connect(scope.browser, endpoint, "客机" + (i + 1));
		clients.push(client);
		if (trace || i) {
			const id = await join(client, service.roomId ?? roomId);
			assert.ok(id);
			client.bound = id;
		} else {
			service.roomId = await createRoom(client);
		}
		if (trace && clients.length < size) {
			await scope.wait(() => trace.joined === clients.length, "真人入座");
			await hold(service, clients.length, 1500, clients);
			if (withdraw && i === 0) {
				await closeClients(clients);
				clients.pop();
				await scope.wait(() => trace.joined === 0, "开局前离房");
				withdraw = false;
				i--;
			}
		}
	}
	if (trace) {
		await scope.wait(() => trace.phase === "playing", "满员开局");
		assert.equal(trace.current.roomId, roomId);
	} else {
		const host = clients[0].page;
		await host.waitForFunction(() => ds.game.connectPlayers.filter(p => p.nickname).length === 2 && ds._status.paused);
		await host.evaluate(() => ds.ui.connectStartButton.click());
	}
	console.log("选将中", endpoint.lobby);
	await Promise.all(clients.map(select));
	return { service, roomId: service.roomId ?? roomId, clients };
}

async function play(scope, game, previous = []) {
	const { roomId, clients } = game;
	let last;
	await scope.wait(async () => {
		const states = await read(clients);
		const status = states.map(s => [s.event, s.choosing, s.prompt, s.hand, s.acted, s.leaked, s.auto, s.connected, s.over]);
		if (last !== JSON.stringify(status)) {
			last = JSON.stringify(status);
			if (!states.every(s => (!s.auto || s.acted) && !s.over && s.connected && !s.leaked)) console.error("客机状态", last);
		}
		assert.ok(states.every(s => (!s.auto || s.acted) && !s.over && s.connected && !s.leaked), "手动阶段异常");
		for (const [index, client] of clients.entries()) {
			if (states[index].hand) client.sawHand = true;
			if (states[index].choosing) await respond(client);
		}
		return clients.every(c => c.acted && c.sawHand);
	}, "双方手动操作", 150000);
	const states = await read(clients);
	const ids = checkSeats(states.map((s, i) => ({ ...s, hand: clients[i].sawHand })), roomId, clients.length, previous);
	clients.forEach((c, i) => {
		if (c.bound) assert.equal(ids[i], c.bound, "选将后换座");
	});
	scope.seats = states.map(s => s.seats.indexOf(s.id));
	console.log("已核对手动操作", ids.length, "真人");
	return ids;
}

async function finish(scope, game) {
	const { clients, service } = game;
	const { trace } = service;
	const generation = trace.current.generation;
	const frozen = (await read(clients)).map(s => s.id);
	await scope.wait(async () => {
		const states = await read(clients);
		for (const [i, s] of states.entries()) {
			if (!s.over) {
				assert.ok(s.connected && s.roomId === game.roomId && s.id === frozen[i], "中途断线或换房");
				await auto(clients[i]);
			}
		}
		return states.every(s => s.over) && states;
	}, "双方收到结算", 1200000);
	await rebuilt(scope, service, generation, "normal");
	for (const c of clients) assert.ok(await c.page.evaluate(() => ds._status.over && !ds.game.connectPlayers), "强拉进新房");
	await closeClients(clients);
}

async function rebuilt(scope, service, generation, reason) {
	const { trace } = service;
	await scope.wait(() => trace.phase === "waiting" && trace.current.generation === generation + 1, "重建");
	const ends = trace.events.filter(e => e.generation === generation && e.type === "ended");
	assert.equal(ends.length, 1);
	assert.equal(ends[0].reason, reason);
	await inspect(scope, service, trace.current.roomId);
	await hold(service, 0, 1500);
	console.log("重建", generation, reason, "可入房观测耗时", Date.now() - ends[0].at, "ms");
}

export async function rounds(scope, service) {
	await hold(service, 0, 2000);
	let previous = [];
	for (let number = 1; number <= 2; ++number) {
		scope.stage = "T01–T04 T08–T09 第 " + number + " 局";
		const game = await enter(scope, service, 2, number === 1);
		previous = await play(scope, game, previous);
		await finish(scope, game);
	}
}

export async function early(scope, service) {
	const game = await enter(scope, service, 2);
	const ids = await play(scope, game);
	const { trace } = service;
	const generation = trace.current.generation;
	const humans = ids.map(seatId => ({ seatId, dead: false, left: false }));
	// No host injection. A natural victory before both deaths is inconclusive.
	for (let remaining = 2; remaining; remaining--) {
		const index = await scope.wait(async () => {
			assert.equal(trace.phase, "playing", "自然终局，未覆盖提前结束");
			assert.equal(trace.current.generation, generation);
			for (const [i, c] of game.clients.entries()) {
				if (humans[i].left) continue;
				const s = await state(c);
				assert.ok(s.connected && !s.over && s.id === humans[i].seatId);
				if (s.dead) return i + 1;
				await auto(c);
			}
		}, "等待客机阵亡", 1200000) - 1;
		humans[index].dead = true;
		await delay(2000);
		checkEnd(trace.events.find(e => e.type === "ended")?.reason, humans);
		await closeClients([game.clients[index]]);
		humans[index].left = true;
		if (remaining === 2) {
			const survivor = game.clients[1 - index];
			const before = await state(survivor);
			await scope.wait(async () => (await state(survivor)).events > before.events, "退房后继续推进");
			assert.equal(trace.phase, "playing");
		}
	}
	await rebuilt(scope, service, generation, "allHumansDeadAndLeft");
}

export async function interrupt(scope, service, phase) {
	if (phase !== "waiting") {
		const game = await enter(scope, service, 3);
		await play(scope, game);
		if (phase === "rebuilding") {
			await Promise.all(game.clients.map(auto));
			await scope.wait(() => service.trace.phase === "ended", "捕捉重建期", 1200000);
		}
	}
	await scope.stop(service);
}

async function snapshot(game) {
	const { clients, service, roomId } = game;
	const states = await read(clients);
	for (const s of states) assert.ok(s.connected && !s.over && s.roomId === roomId);
	return {
		...await ownership(service), web: service.web, lobby: service.lobby, roomId,
		connections: states.map(s => ({ origin: s.origin, lobby: s.lobby, rooms: [s.roomId], socket: s.id })),
		actions: states.reduce((total, s) => total + s.events, 0),
	};
}

export async function dual(scope, stopOld, legacyOnly) {
	const old = await legacy(scope);
	const lan = legacyOnly ? await legacy(scope) : await dedicated(scope);
	const [a, b] = await Promise.all([old, lan].map(async service => {
		const game = await enter(scope, service, 2);
		await play(scope, game);
		return game;
	}));
	const before = await Promise.all([snapshot(a), snapshot(b)]);
	checkIsolation(...before);
	const survivor = stopOld ? b : a;
	const closing = stopOld ? a : b;
	await scope.stop(closing.service);
	const baseline = await snapshot(survivor);
	assert.deepEqual(baseline.connections, before[Number(stopOld)].connections);
	const progress = await read(survivor.clients);
	await Promise.all(survivor.clients.map(auto));
	await scope.wait(async () => {
		const after = await snapshot(survivor);
		if (after.actions <= baseline.actions) return;
		const clients = await read(survivor.clients);
		if (!clients.every((s, i) => s.events > progress[i].events && s.auto)) return;
		checkSurvivor(before[Number(stopOld)], after);
		return true;
	}, "另一实例继续操作");
}

export async function idle(scope, service) {
	const { trace } = service;
	const { generation, roomId } = trace.current;
	for (const joined of [0, 1]) {
		const observer = await connect(scope.browser, service.endpoint, "空闲观察");
		try {
			await scope.wait(async () => (await view(observer)).rooms.includes(roomId), "等待空闲房");
			const client = joined && await connect(scope.browser, service.endpoint, "首位");
			if (client) await join(client, roomId);
			await scope.wait(() => trace.joined === joined, "空闲人数");
			for (let minute = 1; minute <= 16; ++minute) {
				await hold(service, joined, 60000, client ? [client] : []);
				checkView(await view(observer), { ...service.endpoint, roomId });
				assert.equal(trace.current.generation, generation);
				console.log("T11", joined, minute, "min");
			}
			if (client) {
				const second = await connect(scope.browser, service.endpoint, "补位");
				await join(second, roomId);
				await scope.wait(() => trace.phase === "playing", "空闲后开局");
				await Promise.all([client, second].map(select));
			}
		} finally {
			await closeClients([observer]);
		}
	}
}

export async function conflict(scope) {
	const old = await legacy(scope);
	const game = await enter(scope, old, 2);
	await play(scope, game);
	const before = await snapshot(game);
	for (const taken of ["web", "lobby"]) {
		const [web, lobby] = await freePair();
		const server = await reserve(taken === "web" ? web : lobby);
		try {
			const probe = launch(scope, main, ["--web-port", String(web), "--lobby-port", String(lobby)]);
			probe.closing = true;
			const events = [];
			createInterface({ input: probe.child.stdout }).on("line", line => {
				try {
					const event = parseEvent(line);
					if (event) events.push(event.type);
				} catch (error) {
					scope.abort(error);
				}
			});
			const { code, signal } = await Promise.race([probe.closed, delay(30000, {}, { ref: false })]);
			assert.ok(code > 0 && !signal && events.includes("error") && !events.includes("ready"), "端口冲突未报错");
			assert.ok(server.listening);
			await assert.rejects(reserve(server.address().port), { code: "EADDRINUSE" });
			scope.services.delete(probe);
		} finally {
			await release(server);
		}
		await freePair(web, lobby);
	}
	await Promise.all(game.clients.map(auto));
	await scope.wait(async () => {
		const after = await snapshot(game);
		if (after.actions <= before.actions) return false;
		checkSurvivor(before, after);
		return true;
	}, "冲突后旧局推进");
}

export async function disconnect(scope, service) {
	const game = await enter(scope, service, 2);
	const ids = await play(scope, game);
	const { trace } = service;
	const { generation } = trace.current;
	const [first, second] = game.clients;
	await scope.wait(async () => {
		const [a, b] = await read(game.clients);
		assert.ok(!a.dead && !b.dead && a.connected && b.connected && !a.over && !b.over);
		if (a.choosing && !a.auto) return true;
		await respond(second);
	}, "活人等待响应", 120000);
	await closeClients([first]);
	const before = await state(second);
	await scope.wait(async () => {
		const s = await state(second);
		assert.equal(trace.phase, "playing");
		assert.equal(trace.current.generation, generation);
		assert.ok(s.connected && s.roomId === game.roomId && s.seats.includes(ids[0]) && !s.dead);
		await respond(second);
		return s.events > before.events && s.choosing;
	}, "断线后另一席能响应", 120000);
	await closeClients([second]);
	await delay(5000);
	assert.equal(trace.phase, "playing");
	assert.equal(trace.current.generation, generation);
}
