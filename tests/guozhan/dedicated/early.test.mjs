/* global window, setTimeout, ds */
import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
import { test } from "node:test";
import { createHost } from "../../../packages/dedicated-server/host/index.mjs";
import { parseOptions, startRuntime } from "../../../packages/dedicated-server/runtime/index.mjs";
import { runSessions } from "../../../packages/dedicated-server/session/index.mjs";
import { launchBrowser } from "../harness/browser.mjs";
import { early } from "./fixtures/games.mjs";
import { connect, join, select, view } from "./fixtures/clients.mjs";
import { freePair, until } from "./fixtures/services.mjs";
import { addresses, Trace } from "./fixtures/trace.mjs";

// Isolated engine inputs only. No test hooks in the launcher or guest protocol.
async function stagedHost(args) {
	const host = await createHost(args);
	if (args.generation !== 1) return host;
	const [page] = args.context.pages();
	return {
		...host,
		async start() {
			if (!await host.start()) return false;
			await page.evaluate(async () => { window.fixture = await import("/noname.js"); });
			await page.waitForFunction(() => !!window.fixture._status.event.getParent("chooseCharacter", true, true));
			await page.evaluate(() => {
				const { game, _status } = window.fixture;
				_status.event.getParent("chooseCharacter", true, true).insertAfter(async () => {
					const humans = game.players.filter(p => p.ws);
					const pause = () => new Promise(resolve => setTimeout(resolve, 2000));
					for (const p of humans) await p.draw(3);
					for (const p of humans) await p.chooseCard("h", "请选择或取消");
					await game.me.showCharacter(2, false);
					await pause();
					for (const [i, p] of humans.entries()) {
						await p.showCharacter(2, false);
						await p.die();
						await pause();
						const card = game.createCard(i ? "bagua" : "zhuge");
						await game.me.gain([card]);
						await game.me.chooseUseTarget(card, true);
						await pause();
					}
				}, {});
			});
			return true;
		},
	};
}

test("T05–T07 双客依次阵亡，观战、离房、回收并重建", { timeout: 180000 }, async t => {
	const [webPort, lobbyPort] = await freePair();
	const options = { ...parseOptions([]), webPort, lobbyPort };
	const endpoint = addresses(webPort, lobbyPort);
	const trace = new Trace(endpoint, 2);
	const controller = new AbortController();
	const { signal } = controller;
	const emit = event => {
		console.log(event);
		trace.push(event);
	};
	const runtime = await startRuntime({ options, signal, emit });
	let browser, loop;
	t.after(async () => {
		controller.abort();
		await Promise.all([loop, browser?.close(), runtime.stop()]);
	});
	browser = await launchBrowser();
	const wait = (read, label, ms) => until(read, label, ms, signal);
	loop = runSessions({ runtime, options, signal: runtime.signal, emit, createHost: stagedHost });
	loop.catch(error => controller.abort(error));
	await wait(() => trace.phase === "waiting", "建房");
	const [initial] = runtime.browser.contexts();
	const [owner] = initial.pages();
	await delay(4000);
	console.log("空房稳定后", await runtime.sample(5000));
	const scope = { browser, signal, wait, clients: new Set() };
	try {
		await early(scope, { trace, endpoint });
	} catch (error) {
		console.error(scope.stage, [...scope.clients].map(client => client.last));
		throw error;
	}
	assert.ok(owner.isClosed());
	const contexts = runtime.browser.contexts();
	assert.equal(contexts.length, 1);
	assert.notEqual(contexts[0], initial);
	assert.equal(contexts[0].pages().length, 1);
	console.log("重建后", await runtime.sample(5000));
});

test("两位存活真人主动退出后立即重建，第三位可加入旁观", { timeout: 150000 }, async t => {
	const [webPort, lobbyPort] = await freePair();
	const options = { ...parseOptions([]), webPort, lobbyPort };
	const endpoint = addresses(webPort, lobbyPort);
	const trace = new Trace(endpoint, 2);
	const controller = new AbortController();
	const { signal } = controller;
	const emit = event => trace.push(event);
	const runtime = await startRuntime({ options, signal, emit });
	const loop = runSessions({ runtime, options, signal: runtime.signal, emit, createHost });
	loop.catch(error => controller.abort(error));
	t.after(async () => {
		controller.abort();
		await Promise.all([loop, runtime.stop()]);
	});

	const wait = (read, label, ms = 30000) => until(read, label, ms, signal);
	const scope = { browser: runtime.browser, signal, wait, clients: new Set() };
	await wait(() => trace.phase === "waiting", "独立主机建房");
	const { roomId } = trace.current;
	const [owner] = runtime.browser.contexts()[0].pages();
	const first = await connect(scope, endpoint, "真人一");
	await join(first, roomId);
	const second = await connect(scope, endpoint, "真人二");
	await join(second, roomId, true);
	await wait(() => trace.phase === "playing", "满员开局");
	const spectator = await connect(scope, endpoint, "旁观者");
	await Promise.all([select(first), select(second)]);
	await spectator.page.waitForFunction(id => ds.ui.rooms?.some(room =>
		room.key === id && room.config?.observe && room.config?.observeReady), roomId);
	await spectator.page.evaluate(id => ds.ui.rooms.find(room => room.key === id).click(), roomId);
	await spectator.page.waitForFunction(() => ds.game.observe && ds._status.gameStarted && ds.game.players.length > 0);
	assert.ok(await spectator.page.evaluate(() => ds.ui.arena.classList.contains("observe")));
	assert.deepEqual(await owner.evaluate(async () => {
		const { game, lib } = await import("/noname.js");
		return {
			seats: game.players.filter(player => player.ws).length,
			observers: lib.node.observing.length,
		};
	}), { seats: 2, observers: 1 });

	const monitor = await connect(scope, endpoint, "大厅验房");
	async function leave(client) {
		const { page } = client;
		assert.ok(await page.evaluate(() => ds.game.me.isAlive() && !ds._status.over));
		await page.evaluate(() => ds.ui.click.shortcut());
		client.confirmLeave = true;
		await Promise.all([
			page.waitForEvent("framenavigated", { predicate: frame => frame === page.mainFrame() }),
			page.getByRole("button", { name: "返回主屏", exact: true }).click(),
		]);
	}
	await leave(first);
	await owner.waitForFunction(async () => {
		const { game } = await import("/noname.js");
		return game.players.filter(player => player.ws?.closed).length === 1;
	});
	assert.equal(trace.phase, "playing");
	assert.deepEqual((await view(monitor)).rooms, [roomId]);
	await leave(second);
	await wait(() => trace.phase === "waiting" && trace.current.generation === 2, "主动退出后重建", 15000);
	const nextRoom = trace.current.roomId;
	assert.notEqual(nextRoom, roomId);
	assert.equal(trace.joined, 0);
	await wait(async () => {
		const { rooms } = await view(monitor);
		return rooms.length === 1 && rooms[0] === nextRoom;
	}, "大厅只显示新房");
	assert.ok(owner.isClosed());
	assert.deepEqual(trace.events.filter(event => event.type === "ended").map(event => event.reason), ["allHumansLeft"]);
});
