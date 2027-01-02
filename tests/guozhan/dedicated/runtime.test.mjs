import assert from "node:assert/strict";
import { fork } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { test } from "node:test";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { parseOptions, startRuntime } from "../../../packages/dedicated-server/runtime/index.mjs";

const entry = "packages/server/src/index.ts";

async function reserve(port = 0) {
	const server = createServer(socket => socket.destroy());
	server.listen(port, "0.0.0.0");
	await once(server, "listening");
	return {
		port: server.address().port,
		close: () => new Promise(resolve => server.close(resolve)),
	};
}

async function ports() {
	const web = await reserve();
	try {
		const lobby = await reserve();
		await lobby.close();
		return { ...parseOptions([]), webPort: web.port, lobbyPort: lobby.port };
	} finally {
		await web.close();
	}
}

async function released({ webPort, lobbyPort }) {
	for (const port of [webPort, lobbyPort]) await (await reserve(port)).close();
}

function override(t, key, value) {
	const previous = process.env[key];
	if (value === undefined) delete process.env[key];
	else process.env[key] = value;
	t.after(() => {
		if (previous === undefined) delete process.env[key];
		else process.env[key] = previous;
	});
}

test("默认值、三人、人数上下限与参数校验", () => {
	assert.deepEqual(parseOptions([]), { humans: 2, maxAI: 6, webPort: 8090, lobbyPort: 8083 });
	assert.deepEqual(parseOptions(["--humans", "3", "--max-ai", "5", "--web-port", "1", "--lobby-port", "65535"]),
		{ humans: 3, maxAI: 5, webPort: 1, lobbyPort: 65535 });
	assert.equal(parseOptions(["--start-policy", "confirm-first"]).startPolicy, "confirm-first");
	assert.equal(parseOptions(["--start-policy", "auto"]).startPolicy, "auto");
	assert.throws(() => parseOptions(["--start-policy", "invalid"]), { code: "VALUE" });
	assert.equal(parseOptions(["--humans", "7", "--max-ai", "1"]).maxAI, 1);
	for (const args of [
		["--humans", "1"], ["--humans", "8"], ["--humans", "3", "--max-ai", "4"],
		["--max-ai", "7"], ["--max-ai", "0"], ["--web-port", "0"], ["--lobby-port", "65536"],
		["--web-port", "8083"], ["--unknown"], ["--humans"],
	]) assert.throws(() => parseOptions(args));
	for (const value of ["", " 3", "1e2", "3.0", "3.5", "0x10", "NaN", "-1", "3x"]) {
		assert.throws(() => parseOptions(["--web-port", value]));
	}
});

function oldLobby(t, env) {
	const child = fork(entry, { env, execArgv: [], silent: true });
	const closed = once(child, "close");
	t.after(async () => {
		child.kill();
		await closed;
	});
	return child;
}

test("T13 在绑定前核对旧默认端口，避免触碰玩家大厅", async t => {
	const env = { ...process.env };
	delete env.LOBBY_PORT;
	delete env.NONAME_TEST_LOBBY_HOST;
	const child = fork(entry, {
		env, silent: true,
		execArgv: ["--import", "data:text/javascript," + encodeURIComponent(
			"import { Server } from 'node:net'; Server.prototype.listen = function(options) { process.send(options.port ?? options); return this; }"
		)],
	});
	t.after(() => child.kill());
	assert.equal((await once(child, "message", { signal: AbortSignal.timeout(10000) }))[0], 8083);
});

test("T13 非法端口直接失败，测试地址优先并回报临时端口", async t => {
	const env = { ...process.env };
	delete env.NONAME_TEST_LOBBY_HOST;
	for (const value of ["0", "65536", "1.5", "1e3", "x"]) {
		const child = oldLobby(t, { ...env, LOBBY_PORT: value });
		let error = "";
		child.stderr.on("data", data => { error += data; });
		assert.equal((await once(child, "exit", { signal: AbortSignal.timeout(10000) }))[0], 1);
		assert.match(error, /LOBBY_PORT/);
	}
	const child = oldLobby(t, { ...env, NONAME_TEST_LOBBY_HOST: "127.0.0.1", LOBBY_PORT: "invalid" });
	const [port] = await once(child, "message", { signal: AbortSignal.timeout(10000) });
	assert.ok(port > 0);
	const socket = await connect("127.0.0.1:" + port);
	socket.close();
});

async function connect(address) {
	const socket = new WebSocket("ws://" + address);
	try {
		const [first] = await once(socket, "message", { signal: AbortSignal.timeout(5000) });
		assert.equal(JSON.parse(first.data)[0], "roomlist");
		socket.send(JSON.stringify(["server", "key", ["test"]]));
		return socket;
	} catch (error) {
		socket.close();
		throw error;
	}
}

function start(options, signal, emit = assert.fail) {
	return startRuntime({ options, signal, emit });
}

test("T15 两个端口分别冲突，保留占用者并释放本实例资源", async () => {
	for (const name of ["webPort", "lobbyPort"]) {
		const options = await ports();
		const other = await reserve(options[name]);
		try {
			await assert.rejects(start(options), /EADDRINUSE/);
			await assert.rejects(reserve(other.port), /EADDRINUSE/);
		} finally {
			await other.close();
		}
		await released(options);
	}
});

test("浏览器缺失时释放网页和大厅", async t => {
	override(t, "HARNESS_BROWSER", "missing-browser");
	const options = await ports();
	await assert.rejects(start(options), /Chromium/);
	await released(options);
});

test("真实静态网页、大厅、上下文回收和两次停止后重启", async t => {
	override(t, "NONAME_TEST_LOBBY_HOST", "127.0.0.1");
	override(t, "LOBBY_PORT", "invalid");
	const options = await ports();
	const events = [];
	const runtime = await start(options, undefined, event => events.push(event));
	t.after(runtime.stop);
	const { browser, origin, lobby } = runtime;
	assert.deepEqual(events, [{ type: "ready", origin, lobby }]);
	assert.equal(origin, "http://127.0.0.1:" + options.webPort);
	assert.equal(lobby, "127.0.0.1:" + options.lobbyPort);
	assert.equal(process.env.LOBBY_PORT, "invalid");
	assert.equal(process.env.NONAME_TEST_LOBBY_HOST, "127.0.0.1");
	const socket = await connect(lobby);
	t.after(() => socket.close());
	for (const path of ["/package.json", "/%2e%2e/package.json", "/tests/guozhan/run.mjs", "/.git/config", "/@vite/client"]) {
		assert.equal((await fetch(origin + path)).status, 404);
	}
	for (let i = 0; i < 2; i++) {
		const context = await browser.newContext();
		try {
			// Match the browser harness so the first-run notice cannot race context disposal.
			await context.addInitScript(() => localStorage.setItem("gplv3_noname_alerted", "true"));
			const page = await context.newPage();
			assert.equal((await page.goto(origin)).status(), 200);
			await page.locator('#splash > div[link="guozhan"]').waitFor();
			assert.equal(await page.evaluate(() => localStorage.getItem("test")), null);
			await page.evaluate(() => localStorage.setItem("test", "1"));
		} finally {
			await context.close();
		}
		assert.equal(browser.contexts().length, 0);
	}
	const sample = await runtime.sample();
	console.log("空闲采样", sample);
	assert.equal(sample.contexts, 0);
	assert.ok(sample.rssBytes > 0 && sample.cpuPercent >= 0 && sample.pids.includes(process.pid));
	await Promise.all([runtime.stop(), runtime.stop()]);
	assert.ok(!browser.isConnected());
	await released(options);
	const controller = new AbortController();
	const next = await start(options, controller.signal, () => {});
	controller.abort();
	await next.stop();
	await released(options);
});

test("启动前中止和就绪回调失败均可回滚", async () => {
	const options = await ports();
	await assert.rejects(start(options, AbortSignal.abort()), { name: "AbortError" });
	await assert.rejects(start(options, undefined, () => { throw Error("emit failed"); }), /emit failed/);
	await released(options);
});

async function until(read) {
	const deadline = AbortSignal.timeout(5000);
	while (true) {
		const value = await read();
		if (value) return value;
		await delay(25, undefined, { signal: deadline });
	}
}

function exited(pid) {
	try {
		process.kill(pid, 0);
		return false;
	} catch (error) {
		if (error.code !== "ESRCH") throw error;
		return true;
	}
}

test("大厅子进程尚未监听时中止，回收进程及两个端口", { timeout: 12000 }, async t => {
	const options = await ports();
	const dir = await mkdtemp(resolve(tmpdir(), "ds-start-"));
	t.after(() => rm(dir, { recursive: true, force: true }));
	const marker = resolve(dir, "child-pid");
	const preload = `import { writeFileSync } from "node:fs"; writeFileSync(${JSON.stringify(marker)}, String(process.pid)); setInterval(() => {}, 1000); await new Promise(() => {});`;
	override(t, "NODE_OPTIONS", [process.env.NODE_OPTIONS, "--import=data:text/javascript," + encodeURIComponent(preload)].filter(Boolean).join(" "));
	const controller = new AbortController();
	const interrupted = start(options, controller.signal);
	const rejected = assert.rejects(interrupted, { name: "AbortError" });
	void rejected.catch(() => {});
	t.after(async () => {
		controller.abort();
		await interrupted.then(runtime => runtime.stop(), () => {});
	});
	try {
		const pid = await until(async () => Number(await readFile(marker, "utf8").catch(error => {
			if (error.code !== "ENOENT") throw error;
			return "";
		})));
		assert.equal(exited(pid), false);
		controller.abort();
		await rejected;
		assert.equal(exited(pid), true);
		await released(options);
	} finally {
		controller.abort();
		await rejected;
	}
});

test("大厅和 Chromium 主进程异常退出均自动停服", { skip: !["linux", "win32"].includes(process.platform) }, async t => {
	for (const killLobby of [true, false]) {
		const options = await ports();
		const runtime = await start(options, undefined, () => {});
		t.after(runtime.stop);
		const session = await runtime.browser.newBrowserCDPSession();
		const { processInfo } = await session.send("SystemInfo.getProcessInfo");
		await session.detach();
		const chromiumPid = processInfo.find(info => info.type === "browser").id;
		// Renderer PIDs may change between samples. Only terminate a child
		// whose identity comes directly from this runtime.
		const { lobbyPid } = runtime;
		assert.ok(lobbyPid);
		const disconnected = once(runtime.browser, "disconnected", { signal: AbortSignal.timeout(5000) });
		process.kill(killLobby ? lobbyPid : chromiumPid, "SIGKILL");
		await disconnected;
		assert.ok(runtime.signal.aborted);
		assert.match(runtime.signal.reason.message, killLobby ? /大厅意外退出/ : /Chromium 意外断开/);
		await until(() => exited(lobbyPid) && exited(chromiumPid));
		await released(options);
		await runtime.stop();
	}
});

async function message(socket, type) {
	const deadline = AbortSignal.timeout(5000);
	while (true) {
		const [event] = await once(socket, "message", { signal: deadline });
		const data = JSON.parse(event.data);
		if (data[0] === type) return data;
	}
}

async function room(t, address, id) {
	const host = await connect(address);
	t.after(() => host.close());
	host.send(JSON.stringify(["server", "create", "test", id, "caocao"]));
	assert.equal((await message(host, "createroom"))[1], "test");
	host.send(JSON.stringify(["server", "config", { mode: "guozhan" }]));
	const guest = await connect(address);
	t.after(() => guest.close());
	const joined = message(host, "onconnection");
	guest.send(JSON.stringify(["server", "enter", "test", "guest", "caocao"]));
	const [, seat] = await joined;
	async function send() {
		const received = message(host, "onmessage");
		guest.send(id);
		assert.deepEqual(await received, ["onmessage", seat, id]);
	}
	async function leave() {
		const closed = message(guest, "selfclose");
		host.close();
		await closed;
		guest.close();
	}
	return { send, leave };
}

async function visibleRooms(address) {
	const socket = new WebSocket("ws://" + address);
	try {
		const [, rooms] = await message(socket, "roomlist");
		return rooms.map(([owner, , , , key]) => [owner, key]);
	} finally {
		socket.close();
	}
}

test("T14/T15 独立网页与两份真实大厅同名房间双向停服隔离", async t => {
	const { preview } = createRequire(resolve("apps/core/package.json"))("vite");
	const oldWeb = await preview({
		build: { outDir: resolve("dist/web") }, configFile: false, preview: { host: "127.0.0.1", port: 0 },
	});
	t.after(() => oldWeb.httpServer.listening && oldWeb.close());
	const oldOrigin = "http://127.0.0.1:" + oldWeb.httpServer.address().port;
	const options = await ports();
	const old = oldLobby(t, { ...process.env, NONAME_TEST_LOBBY_HOST: "", LOBBY_PORT: String(options.lobbyPort) });
	const [line] = await once(old.stdout, "data", { signal: AbortSignal.timeout(10000) });
	assert.equal(line.toString().trim(), "Server listening on port " + options.lobbyPort);
	const oldAddress = "127.0.0.1:" + options.lobbyPort;
	const oldRoom = await room(t, oldAddress, "old");
	const next = await ports();
	const first = await start(next, undefined, () => {});
	t.after(first.stop);
	const newRoom = await room(t, first.lobby, "new");
	assert.deepEqual(await visibleRooms(oldAddress), [["old", "test"]]);
	assert.deepEqual(await visibleRooms(first.lobby), [["new", "test"]]);
	await oldRoom.send();
	await newRoom.send();
	await first.stop();
	await oldRoom.send();
	assert.ok((await fetch(oldOrigin)).ok);
	const second = await start(next, undefined, () => {});
	t.after(second.stop);
	const again = await room(t, second.lobby, "again");
	await oldRoom.leave();
	assert.deepEqual(await visibleRooms(oldAddress), []);
	assert.deepEqual(await visibleRooms(second.lobby), [["again", "test"]]);
	await again.send();
	const exited = once(old, "close");
	old.kill();
	await exited;
	await oldWeb.close();
	await again.send();
	assert.ok((await fetch(second.origin)).ok);
});
