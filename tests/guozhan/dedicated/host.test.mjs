/* global AbortController, AbortSignal, window, setTimeout, clearTimeout, fixture, ds */
import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer } from "node:net";
import { test } from "node:test";
import { createHost } from "../../../packages/dedicated-server/host/index.mjs";
import { parseOptions, startRuntime } from "../../../packages/dedicated-server/runtime/index.mjs";
import { connect, join, select, respond, state, closeClients } from "./fixtures/clients.mjs";
import { checkSeats } from "./fixtures/trace.mjs";

test("拒绝已取消、地址缺失及 AI 不足，均不建页面", async () => {
	const options = parseOptions([]);
	const args = { options, signal: new AbortController().signal, lobby: "127.0.0.1:8083" };
	await assert.rejects(createHost({ ...args, signal: AbortSignal.abort() }), { name: "AbortError" });
	await assert.rejects(createHost({ ...args, lobby: "local" }), /大厅地址/);
	await assert.rejects(createHost({ ...args, options: { ...options, maxAI: 5 } }), /AI/);
});

async function setup(t, humans) {
	const options = parseOptions(["--humans", String(humans)]);
	const probes = [];
	try {
		for (const key of ["webPort", "lobbyPort"]) {
			const server = createServer();
			probes.push(server);
			server.listen(0, "0.0.0.0");
			await once(server, "listening");
			options[key] = server.address().port;
		}
	} finally {
		await Promise.all(probes.map(s => new Promise(resolve => s.close(resolve))));
	}
	const controller = new AbortController();
	const { signal } = controller;
	const runtime = await startRuntime({ options, signal, emit() {} });
	const { browser, origin, lobby } = runtime;
	const clients = new Set();
	const context = await browser.newContext();
	let host;
	t.after(async () => {
		await Promise.allSettled([host?.dispose(), closeClients(clients), context.close()]);
		await runtime.stop();
	});
	host = await createHost({ context, origin, lobby, options, generation: 7, signal });
	assert.equal(context.pages().length, 1);
	const [owner] = context.pages();
	await owner.evaluate(async () => { window.fixture = await import("/noname.js"); });
	const initial = (await host.snapshots.next()).value;
	assert.deepEqual(initial, { generation: 7, roomId: host.roomId, phase: "waiting", humans: [] });
	const lineup = [];
	async function next(phase, flags) {
		let timer;
		const { value } = await Promise.race([
			host.snapshots.next(),
			new Promise((_, reject) => { timer = setTimeout(() => reject(Error("等待快照超时 " + phase + " " + flags)), 40000); }),
		]).finally(() => clearTimeout(timer));
		assert.equal(value.phase, phase);
		assert.equal(value.generation, 7);
		assert.equal(value.roomId, host.roomId);
		assert.deepEqual(value.humans.map(s => Number(s.dead) * 10 + Number(s.left)), flags);
		const ids = value.humans.map(p => p.seatId);
		assert.equal(new Set(ids).size, flags.length);
		if (phase === "waiting") lineup.splice(0, lineup.length, ...ids);
		else assert.deepEqual(ids, lineup);
		return value;
	}
	async function enter(n) {
		const client = await connect({ browser, signal, clients }, { origin, lobby }, "同名");
		client.id = await join(client, host.roomId);
		await next("waiting", Array(n).fill(0));
		return client;
	}
	return { host, owner, next, enter, context };
}

async function draft(owner, clients) {
	await owner.waitForFunction(() => !!fixture._status.event?.getParent("chooseCharacter", true, true));
	assert.deepEqual(await owner.evaluate(ids => {
		const { game, lib, _status } = fixture;
		return {
			host: !!_status.auto && !game.me.ws && game.me.playerid !== "1",
			seats: game.players.length,
			ai: game.players.filter(p => !p.ws).length,
			bound: ids.every(id => lib.playerOL[id]?.ws?.id === id),
			manual: ids.every(id => !lib.playerOL[id]?.isAuto),
		};
	}, clients.map(c => c.id)), { host: true, seats: 8, ai: 8 - clients.length, bound: true, manual: true });
}

// Insert controlled real engine events only in the test. Neither guest has access
// to the owner fixture. Do not write over/dead/auto flags or replace game.over.
async function stage(owner, clients) {
	await owner.evaluate(ids => {
		const { game, lib, _status } = fixture;
		const draft = _status.event.getParent("chooseCharacter", true, true);
		draft.insertAfter(async () => {
			const players = ids.map(id => lib.playerOL[id]);
			window.pairs = players.map(p => [p.name1, p.name2]);
			for (const player of players) await player.draw(3);
			for (const player of players) await player.chooseCard("h", "手动选择或取消");
			const weapon = game.createCard("zhuge");
			const dodge = game.createCard("shan");
			await game.me.gain([weapon, dodge]);
			await game.me.chooseUseTarget(weapon, true);
			window.played = game.me.getCards("e").includes(weapon);
			const reply = await game.me.chooseToRespond({ card: { name: "shan" }, forced: true }).forResult();
			window.responded = reply.bool;
			await game.me.showCharacter(2, false);
			await game.me.loseHp(20);
			window.hostDead = game.dead.includes(game.me);
			await new Promise(resolve => { window.settle = resolve; });
			game.showIdentity(true);
			players[0].identity = "ye";
			game.winner_id = players[0].playerid;
			game.checkResult();
		}, {});
	}, clients.map(c => c.id));
}

test("T02/T04/T05/T08 两席手动、主机濒死阵亡、逐席胜负及关房后保留结果", { timeout: 240000 }, async t => {
	const { host, owner, next, enter, context } = await setup(t, 2);
	const a = await enter(1);
	assert.equal(await host.start(), false);
	const leaving = await enter(2);
	await leaving.page.close();
	// start() can race the consumer's next read. Check again against the live page.
	await owner.waitForFunction(() => fixture.lib.node.clients.length === 1);
	assert.equal(await host.start(), false);
	await next("waiting", [0]);
	assert.equal(await host.start(), false);
	const b = await enter(2);
	const guests = [a, b];
	// Challenge the page's own waiting classifier with transient states on a real binding.
	for (const invalid of ["observer", "duplicate", "uninitialized"]) {
		await owner.evaluate(invalid => {
			const { lib } = fixture;
			const [first, second] = lib.node.clients;
			const key = second.onlineKey;
			if (invalid === "observer") lib.node.observing.push(second);
			if (invalid === "duplicate") second.onlineKey = first.onlineKey;
			if (invalid === "uninitialized") second.inited = false;
			fixture.game.updateWaiting();
			window.restore = () => {
				lib.node.observing.remove(second);
				second.onlineKey = key;
				second.inited = true;
				fixture.game.updateWaiting();
			};
		}, invalid);
		await next("waiting", [0]);
		assert.equal(await host.start(), false);
		await owner.evaluate(() => window.restore());
		await next("waiting", [0, 0]);
	}
	assert.deepEqual(await Promise.all([host.start(), host.start()]), [true, false]);
	await next("playing", [0, 0]);
	await draft(owner, guests);
	await stage(owner, guests);
	await Promise.all(guests.map(select));
	await owner.waitForFunction(() => window.pairs);
	const pairs = await owner.evaluate(() => window.pairs);
	for (const [i, client] of guests.entries()) {
		assert.ok(await client.page.evaluate(pair => ds.draft.every((id, j) => id === pair[j]), pairs[i]));
		await client.page.waitForFunction(() => ds._status.imchoosing && ds._status.event.name === "chooseCard");
		assert.ok(await respond(client));
	}
	const views = await Promise.all(guests.map(state));
	assert.ok(views.every(v => !v.auto));
	checkSeats(views, host.roomId, 2);
	// A human holding a rescue card can receive a real prompt during dying.
	const deadline = Date.now() + 45000;
	while (!await owner.evaluate(() => window.hostDead)) {
		if (Date.now() > deadline) {
			assert.fail(JSON.stringify(await owner.evaluate(() => ({
				event: fixture._status.event.name, auto: fixture._status.auto,
				played: window.played, responded: window.responded, dead: fixture.game.dead.length,
			}))));
		}
		for (const client of guests) await respond(client);
		await owner.waitForTimeout(250);
	}
	assert.ok(await owner.evaluate(() => window.played && window.responded && fixture._status.auto));
	await a.page.evaluate(() => ds.ui.click.auto());
	await owner.waitForFunction(id => fixture.lib.playerOL[id].isAuto, a.id);
	assert.equal((await state(b)).auto, false);
	await a.page.evaluate(() => ds.ui.click.auto());
	await owner.waitForFunction(id => !fixture.lib.playerOL[id].isAuto, a.id);
	// Hold one real receipt. Neither host onover nor the other guest is sufficient.
	await a.page.evaluate(() => {
		const send = ds.game.send.bind(ds.game);
		ds.game.send = (...args) => {
			if (args[0] === "dsResultSeen") window.release = () => send(...args);
			else send(...args);
		};
	});
	await owner.evaluate(() => window.settle());
	await next("over", [0, 0]);
	let delivered = false;
	const finishing = host.finish("normal").then(() => { delivered = true; });
	await a.page.waitForFunction(() => !!window.release);
	await b.page.waitForFunction(() => ds._status.over && ds.ui.dialog?.isConnected);
	assert.equal(delivered, false);
	await a.page.evaluate(() => window.release());
	await finishing;
	await Promise.all([host.dispose(), host.dispose()]);
	assert.equal((await host.snapshots.next()).done, true);
	assert.equal(context.pages().length, 0);
	for (const [i, { page }] of guests.entries()) {
		await page.waitForFunction(() => !ds.game.ws && ds._status.over && ds.ui.dialog?.isConnected);
		assert.equal(await page.evaluate(() => ds.ui.dialog.content.firstChild.innerText), i ? "战斗失败" : "战斗胜利");
	}
});

test("T03/T05 三席门槛、开局广播与待响应断线、原名单死亡和离房", { timeout: 240000 }, async t => {
	const { host, owner, next, enter } = await setup(t, 3);
	const a = await enter(1), b = await enter(2);
	assert.equal(await host.start(), false);
	const c = await enter(3);
	await a.page.evaluate(() => {
		const ws = ds.game.ws;
		ws.addEventListener("message", event => {
			if (event.data === '["gameStart"]') ws.close();
		});
	});
	assert.ok(await host.start());
	const first = (await host.snapshots.next()).value;
	assert.equal(first.phase, "playing");
	if (!first.humans[0].left) await next("playing", [1, 0, 0]);
	await draft(owner, [a, b, c]);
	await owner.evaluate(ids => {
		const { lib, _status } = fixture;
		_status.event.getParent("chooseCharacter", true, true).insertAfter(async () => {
			const live = lib.playerOL[ids[1]];
			await live.draw(2);
			await live.chooseCard("h", "请响应");
			for (const id of ids) {
				await lib.playerOL[id].showCharacter(2, false);
				await lib.playerOL[id].die();
			}
			await new Promise(() => {});
		}, {});
	}, [a.id, b.id, c.id]);
	await Promise.all([select(b), select(c)]);
	await b.page.waitForFunction(() => ds._status.imchoosing && ds._status.event.name === "chooseCard");
	await b.page.close();
	await next("playing", [1, 1, 0]);
	await next("playing", [11, 1, 0]);
	await next("playing", [11, 11, 0]);
	await next("playing", [11, 11, 10]);
	await c.page.waitForFunction(() => !!ds.ui.exit);
	await c.page.evaluate(() => ds.ui.click.exit());
	await next("playing", [11, 11, 11]);
	await host.finish("allHumansDeadAndLeft");
	assert.ok(owner.isClosed());
});

test("owner 中断抛错，释放不关闭注入的上下文", { timeout: 90000 }, async t => {
	const { host, owner, context } = await setup(t, 2);
	await owner.evaluate(() => fixture.game.ws.close());
	await assert.rejects(host.snapshots.next(), /owner 断开|大厅连接异常|主机页面意外关闭/);
	await host.dispose();
	const other = await context.newPage();
	await other.close();
});
