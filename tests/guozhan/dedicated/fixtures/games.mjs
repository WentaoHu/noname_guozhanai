import { createInterface } from "node:readline";
import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import { auto, closeClients, connect, createRoom, join, respond, returnClient, select, state, view } from "./clients.mjs";
import { parseEvent, checkEnd, checkIsolation, checkSeats, checkSurvivor, checkView } from "./trace.mjs";
import { dedicated, legacy, ownership, launch, main, freePair, requestStop, reserve, release } from "./services.mjs";

const read = clients => Promise.all(clients.map(state));

async function inspect(scope, service, roomId) {
	const monitor = await connect(scope, service.endpoint, "验房");
	try {
		await scope.wait(async () => (await view(monitor)).rooms.includes(roomId), "等待当前房");
		const observed = await view(monitor);
		checkView(observed, { ...service.endpoint, roomId });
		return observed;
	} finally {
		await closeClients([monitor]);
	}
}

async function hold(scope, service, joined, ms, clients = []) {
	assert.equal(service.trace.phase, "waiting");
	assert.equal(service.trace.joined, joined);
	const eventCount = service.trace.events.length;
	await delay(ms, undefined, { signal: scope.signal });
	assert.equal(service.trace.phase, "waiting");
	assert.equal(service.trace.joined, joined);
	assert.equal(service.trace.events.length, eventCount, "等待期出现额外事件");
	for (const { page } of clients) {
		assert.ok(await page.evaluate(() => ds.game.ws.readyState === WebSocket.OPEN && ds.game.connectPlayers && !ds.game.players.length));
	}
}

async function enter(scope, service, size, { withdraw = false, deferStart = false, returning = [], owner } = {}) {
	const { trace, endpoint } = service;
	const roomId = trace?.current.roomId;
	const clients = owner ? [owner] : [];
	for (let i = clients.length; i < size; i++) {
		const client = returning[i] ? await returnClient(returning[i]) : await connect(scope, endpoint, "客机" + (i + 1), !trace);
		clients.push(client);
		if (trace || i) {
			const id = await join(client, service.roomId ?? roomId, !!trace && i === size - 1);
			assert.ok(id);
			client.bound = id;
		} else {
			service.roomId = await createRoom(client);
		}
		if (trace && clients.length < size) {
			await scope.wait(() => trace.joined === clients.length, "真人入座");
			await hold(scope, service, clients.length, 1500, clients);
			if (withdraw && i === 0) {
				await client.page.locator(".connectbutton1").click();
				await scope.wait(() => trace.joined === 0, "开局前离房");
				await closeClients(clients);
				clients.pop();
				withdraw = false;
				i--;
			}
		}
	}
	const game = { service, roomId: service.roomId ?? roomId, clients };
	if (!deferStart) await startGame(scope, game);
	return game;
}

async function startGame(scope, game) {
	const { service: { trace, endpoint }, roomId, clients } = game;
	if (trace) {
		await scope.wait(() => trace.phase === "playing", "满员开局");
		assert.equal(trace.current.roomId, roomId);
	} else {
		const [host, guest] = clients;
		await host.page.waitForFunction(id => ds._status.waitingForPlayer && ds._status.paused &&
			ds.game.connectPlayers.filter(p => p.playerid).length === 2 &&
			ds.game.connectPlayers.some(p => p.playerid === id), guest.bound);
		await guest.page.waitForFunction(() => ds._status.event?.name === "game" && ds._status.paused &&
			ds.game.connectPlayers?.filter(p => p.playerid).length === 2);
		await host.page.locator(".connectbutton1").click();
	}
	console.log("选将中", endpoint.lobby, roomId);
	await Promise.all(clients.map(select));
}

async function play(scope, game, previous = []) {
	const { roomId, clients } = game;
	for (const c of clients) c.stage = "手动响应和手牌隔离";
	await scope.wait(async () => {
		const states = await read(clients);
		assert.ok(states.every(s => !s.auto && !s.over && s.connected && !s.leaked && s.roomId === roomId), "手动阶段异常");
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
	scope.seats = states.map(s => s.seat ?? null);
	console.log("已核对手动选将、响应和手牌", game.service.endpoint.lobby, roomId, ids.length, "真人");
	return ids;
}

async function finish(scope, game) {
	const { clients, service } = game;
	const { trace } = service;
	const generation = trace.current.generation;
	const frozen = await read(clients);
	for (const c of clients) c.stage = "正常结算";
	await scope.wait(async () => {
		const states = await read(clients);
		for (const [i, s] of states.entries()) {
			assert.ok(s.roomId === game.roomId && s.id === frozen[i].id && s.socket === frozen[i].socket, "中途断线或换房");
			if (!s.over) {
				assert.ok(s.connected && !s.leaked, "中途断线或泄露");
				await auto(clients[i]);
			}
		}
		return states.every(s => s.over && s.result);
	}, "双方收到结算", 1200000);
	console.log("双客结算", generation, await Promise.all(clients.map(c =>
		c.page.evaluate(() => ds.ui.dialog.content.firstElementChild.textContent.trim()))));
	await rebuilt(scope, service, generation, "normal");
	for (const c of clients) assert.ok(await c.page.evaluate(() => ds._status.over && !ds.game.connectPlayers), "强拉进新房");
}

async function rebuilt(scope, service, generation, reason) {
	const { trace } = service;
	await scope.wait(() => trace.phase === "waiting" && trace.current.generation === generation + 1, "重建");
	const ends = trace.events.filter(e => e.generation === generation && e.type === "ended");
	assert.equal(ends.length, 1);
	assert.equal(ends[0].reason, reason);
	await inspect(scope, service, trace.current.roomId);
	const observedAt = Date.now();
	await hold(scope, service, 0, 1500);
	console.log("重建", generation, reason, trace.current.roomId, "新房在列表可见耗时", observedAt - ends[0].at, "ms");
}

export async function rounds(scope, service) {
	await inspect(scope, service, service.trace.current.roomId);
	await hold(scope, service, 0, 2000);
	let previous = [];
	let returning = [];
	for (let number = 1; number <= 2; ++number) {
		scope.stage = "T01–T04 T08–T09 第 " + number + " 局";
		const game = await enter(scope, service, 2, { withdraw: number === 1, returning });
		previous = await play(scope, game, previous);
		await finish(scope, game);
		returning = game.clients;
	}
	await closeClients(returning);
}

export async function three(scope, service) {
	await hold(scope, service, 0, 2000);
	const game = await enter(scope, service, 3);
	await play(scope, game);
	await closeClients(game.clients);
}

export async function early(scope, service) {
	const game = await enter(scope, service, 2);
	const ids = await play(scope, game);
	const { trace } = service;
	const { generation } = trace.current;
	const humans = ids.map(seatId => ({ seatId, dead: false, left: false }));
	const initial = await read(game.clients);
	const playing = async i => {
		assert.equal(trace.phase, "playing", "已结束，未覆盖所需阵亡分支");
		assert.deepEqual(trace.current, { generation, roomId: game.roomId });
		checkEnd(trace.events.find(e => e.type === "ended" && e.generation === generation)?.reason, humans);
		const s = await state(game.clients[i]);
		assert.ok(s.connected && !s.over && s.socket === initial[i].socket && s.roomId === game.roomId && s.id === ids[i]);
		return s;
	};
	await Promise.all(game.clients.map(auto));
	scope.stage = "T05 第一位真人阵亡后退房";
	const first = await scope.wait(async () => {
		const states = await Promise.all([0, 1].map(playing));
		const dead = states.findIndex(s => s.dead);
		if (dead < 0) return;
		assert.ok(!states[1 - dead].dead, "两席同时阵亡，未覆盖单人阵亡退房");
		return dead + 1;
	}, "第一人阵亡", 1200000) - 1;
	const last = 1 - first;
	humans[first].dead = true;
	await closeClients([game.clients[first]]);
	humans[first].left = true;
	const afterLeave = await playing(last);
	await scope.wait(async () => {
		const s = await playing(last);
		assert.ok(!s.dead, "尚未观察到存活席继续，第二席已阵亡");
		if (!s.auto) await auto(game.clients[last]);
		// The two WebSockets may receive the death broadcast on different ticks.
		return s.auto && s.deadSeats.includes(ids[first]) && s.cardsPlayed > afterLeave.cardsPlayed;
	}, "同一局存活席托管、原房继续出牌");

	scope.stage = "T06 两席阵亡后留房观战";
	const watching = await scope.wait(async () => {
		const s = await playing(last);
		return s.dead && s.deadSeats.includes(ids[first]) && s;
	}, "最后一人阵亡", 1200000);
	humans[last].dead = true;
	await scope.wait(async () => (await playing(last)).cardsPlayed > watching.cardsPlayed, "阵亡客机仍收到出牌");
	scope.stage = "T07 最后阵亡客机退房";
	const leavingAt = Date.now();
	await closeClients([game.clients[last]]);
	humans[last].left = true;
	const ended = await scope.wait(() => trace.events.find(e => e.type === "ended" && e.generation === generation), "退房后提前结束", 10000);
	checkEnd(ended.reason, humans);
	console.log("最后阵亡客机退房到提前结束", ended.at - leavingAt, "ms");
	await rebuilt(scope, service, generation, "allHumansDeadAndLeft");
}

export async function interrupt(scope, service, phase) {
	if (phase !== "waiting") {
		const game = await enter(scope, service, 3);
		await play(scope, game);
		if (phase === "rebuilding") {
			service.onEvent = event => {
				if (event.type === "ended") requestStop(service);
			};
			await Promise.all(game.clients.map(auto));
			await scope.wait(() => service.closing, "从终局事件中断重建", 1200000);
		}
		await scope.stop(service);
		await closeClients(game.clients);
		return;
	}
	await scope.stop(service);
}

async function snapshot(game, lobbyView) {
	const { clients, service, roomId } = game;
	const states = await read(clients);
	for (const s of states) assert.ok(s.connected && !s.over && s.roomId === roomId && !s.leaked);
	return {
		...await ownership(service), web: service.web, lobby: service.lobby, roomId,
		lobbyView,
		connections: states.map(s => ({ origin: s.origin, lobby: s.lobby, roomId: s.roomId, socket: s.socket, seat: s.id })),
		actions: Math.min(...states.map(s => s.cardsPlayed)),
	};
}

export async function dual(scope, stopOld, legacyOnly) {
	const old = await legacy(scope);
	const lan = legacyOnly ? await legacy(scope) : await dedicated(scope);
	// Both rooms must exist when the joining browsers read their actual lists.
	const services = [old, lan];
	const owners = await Promise.all(services.map(async service => {
		if (service.trace) return;
		const owner = await connect(scope, service.endpoint, "客机1", true);
		service.roomId = await createRoom(owner);
		return owner;
	}));
	const [a, b] = await Promise.all(services.map((service, i) =>
		enter(scope, service, 2, { deferStart: true, owner: owners[i] })));
	await Promise.all([startGame(scope, a), startGame(scope, b)]);
	await Promise.all([play(scope, a), play(scope, b)]);
	const before = await Promise.all([a, b].map(game => snapshot(game, game.clients[1].lobbyView)));
	checkIsolation(...before);
	console.log("已核对两组网页、大厅、进程和房间", before.map(({ pid, web, lobby, roomId }) => ({ pid, web, lobby, roomId })));
	const survivor = stopOld ? b : a;
	const closing = stopOld ? a : b;
	const survivingState = before[Number(stopOld)];
	await scope.stop(closing.service);
	await closeClients(closing.clients);
	await requireProgress(scope, survivor, survivingState);
	if (legacyOnly && !stopOld) await ownerExit(scope, survivor);
	await closeClients(survivor.clients);
	await scope.stop(survivor.service);
}

async function requireProgress(scope, game, before) {
	const { clients, roomId, service } = game;
	const baseline = await snapshot(game, before.lobbyView);
	assert.deepEqual(baseline.connections, before.connections, "停服期间换连接");
	const progress = await read(clients);
	await Promise.all(clients.map(auto));
	await scope.wait(async () => {
		const states = await read(clients);
		for (const [i, s] of states.entries()) {
			assert.ok(s.connected && !s.over && s.roomId === roomId && s.socket === progress[i].socket && s.id === progress[i].id,
				"存活局断开、重连或换房");
		}
		return states.every((s, i) => s.cardsPlayed > progress[i].cardsPlayed && (clients[i].owner || s.messages > progress[i].messages));
	}, "停服后原连接仍收到出牌");
	const lobbyView = await inspect(scope, service, roomId);
	const continued = await snapshot(game, lobbyView);
	checkSurvivor(before, continued);
	console.log("停服后原连接、房间仍收到出牌", service.endpoint.lobby, roomId,
		"双方新增出牌记录", continued.actions - baseline.actions);
}

async function ownerExit(scope, game) {
	const [owner, guest] = game.clients;
	const monitor = await connect(scope, game.service.endpoint, "旧房主退出观察");
	try {
		checkView(await view(monitor), { ...game.service.endpoint, roomId: game.roomId });
		await closeClients([owner]);
		await scope.wait(async () => {
			const removed = (await view(monitor)).rooms.length === 0;
			const closed = await guest.page.evaluate(() => window.ds?.game.ws?.readyState !== WebSocket.OPEN).catch(error => {
				if (error.message.includes("Execution context was destroyed")) return false;
				throw error;
			});
			return removed && closed;
		}, "旧房主退出后销房并通知客机");
		await ownership(game.service);
		console.log("旧房主退出后销房，旧大厅保持监听", game.roomId);
	} finally {
		await closeClients([monitor]);
	}
}

export async function idle(scope, service) {
	const { trace } = service;
	const { generation, roomId } = trace.current;
	for (const joined of [0, 1]) {
		const observer = await connect(scope, service.endpoint, "空闲观察");
		try {
			await scope.wait(async () => (await view(observer)).rooms.includes(roomId), "等待空闲房");
			const client = joined && await connect(scope, service.endpoint, "首位");
			if (client) await join(client, roomId);
			await scope.wait(() => trace.joined === joined, "空闲人数");
			for (let minute = 1; minute <= 16; ++minute) {
				await hold(scope, service, joined, 60000, client ? [client] : []);
				checkView(await view(observer), { ...service.endpoint, roomId });
				assert.equal(trace.current.generation, generation);
				console.log("T11", joined, minute, "min");
			}
			if (client) {
				const second = await connect(scope, service.endpoint, "补位");
				await join(second, roomId, true);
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
	const before = await snapshot(game, await inspect(scope, old, game.roomId));
	for (const taken of ["web", "lobby"]) {
		const [web, lobby] = await freePair();
		const port = taken === "web" ? web : lobby;
		scope.stage = "T15 占用 " + taken + " " + port;
		const server = await reserve(port);
		try {
			const probe = launch(scope, main, ["--web-port", String(web), "--lobby-port", String(lobby)]);
			Object.assign(probe, { web, lobby });
			probe.expectedExit = true;
			const events = [];
			createInterface({ input: probe.child.stdout }).on("line", line => {
				try {
					const event = parseEvent(line);
					if (event) {
						events.push(event);
						if (event.type === "error") console.log("冲突诊断", taken, event.message);
					}
				} catch (error) {
					scope.abort(error);
				}
			});
			const { code, signal } = await Promise.race([probe.closed, delay(30000, {}, { ref: false })]);
			assert.ok(code > 0 && !signal && !events.some(e => e.type === "ready"), "端口占用后仍完成启动");
			assert.ok(events.some(e => e.type === "error" && typeof e.stage === "string" && typeof e.message === "string" &&
				/EADDRINUSE|address already in use|端口.*(?:占用|冲突)/i.test(e.message)), "缺少端口冲突诊断");
			assert.ok(server.listening);
			await assert.rejects(reserve(server.address().port), { code: "EADDRINUSE" });
			await scope.stop(probe);
		} finally {
			await release(server);
		}
		await freePair(web, lobby);
	}
	await requireProgress(scope, game, before);
}

export async function disconnect(scope, service) {
	const game = await enter(scope, service, 2);
	const ids = await play(scope, game);
	const { trace } = service;
	const { generation } = trace.current;
	const [first, second] = game.clients;
	scope.stage = "T05 活人待响应时关闭原连接";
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
		assert.ok(s.connected && s.roomId === game.roomId && s.socket === before.socket && s.id === before.id &&
			s.seats.includes(ids[0]) && !s.dead && !s.deadSeats.includes(ids[0]));
		return s.events > before.events && s.choosing && await respond(second);
	}, "断线后另一席能响应", 120000);
	scope.stage = "T07 两个活人离线后保留本局";
	const last = await state(second);
	assert.ok(!last.dead && !last.deadSeats.includes(ids[0]), "下线前两席须仍然存活");
	await closeClients([second]);
	await delay(5000, undefined, { signal: scope.signal });
	assert.equal(trace.phase, "playing");
	assert.equal(trace.current.generation, generation);
	await inspect(scope, service, game.roomId);
}
