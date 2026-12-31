import assert from "node:assert/strict";
import { fork, execFile } from "node:child_process";
import { readFile, readdir, readlink } from "node:fs/promises";
import { createServer } from "node:net";
import { createInterface } from "node:readline";
import { setTimeout as delay } from "node:timers/promises";
import { promisify } from "node:util";
import { addresses, Trace, parseEvent } from "./trace.mjs";

const run = promisify(execFile);
export const main = "packages/dedicated-server/main.mjs";
const windows = process.platform === "win32";

export async function until(read, label, timeout = 60000, signal) {
	const deadline = Date.now() + timeout;
	do {
		signal?.throwIfAborted();
		const value = await read();
		if (value) return value;
		await delay(150, undefined, { signal });
	} while (Date.now() < deadline);
	throw Error("等待超时 " + label);
}

export function reserve(port = 0) {
	const server = createServer(socket => socket.destroy());
	return new Promise((resolve, reject) => {
		server.once("error", reject);
		server.listen({ host: "0.0.0.0", port, exclusive: true }, () => resolve(server));
	});
}

export const release = server => new Promise(resolve => server.close(resolve));

export async function freePair(web = 0, lobby = 0) {
	const first = await reserve(web);
	try {
		const second = await reserve(lobby);
		const ports = [first.address().port, second.address().port];
		await release(second);
		return ports;
	} finally {
		await release(first);
	}
}

// Inspect the OS listeners independently of the ready record. Never kill by port.
async function inventory(ports, root, legacy) {
	const parents = new Map();
	const listeners = new Map();
	if (windows) {
		if (legacy) {
			parents.set(root, 0);
		} else {
		const { stdout } = await run("powershell.exe", ["-NoProfile", "-Command",
				"Get-CimInstance Win32_Process | ForEach-Object { Write-Output (\"$($_.ProcessId) $($_.ParentProcessId)\") }",
			], { timeout: 60000 });
			for (const line of stdout.trim().split(/\r?\n/)) {
				const [pid, parent] = line.split(" ").map(Number);
				parents.set(pid, parent);
			}
		}
		const { stdout: sockets } = await run("netstat.exe", ["-ano"], { timeout: 30000 });
		for (const line of sockets.split(/\r?\n/)) {
			const [, local, remote, , pid] = line.trim().split(/\s+/);
			if (remote === "0.0.0.0:0" || remote === "[::]:0") listeners.set(Number(local.split(":").pop()), Number(pid));
		}
	} else {
		assert.equal(process.platform, "linux", "需要可验证进程归属的 Windows 或 Linux 环境");
		const sockets = new Map();
		for (const family of ["tcp", "tcp6"]) {
			for (const row of (await readFile("/proc/net/" + family, "utf8")).trim().split("\n").slice(1)) {
				const fields = row.trim().split(/\s+/);
				const port = parseInt(fields[1].split(":")[1], 16);
				if (fields[3] === "0A" && ports.includes(port)) sockets.set("socket:[" + fields[9] + "]", port);
			}
		}
		for (const id of (await readdir("/proc")).filter(id => /^\d+$/.test(id))) {
			const path = "/proc/" + id;
			const stat = await readFile(path + "/status", "utf8").catch(() => "");
			parents.set(Number(id), Number(stat.match(/PPid:\s*(\d+)/)?.[1]));
			for (const fd of await readdir(path + "/fd").catch(() => [])) {
				const link = await readlink(path + "/fd/" + fd).catch(() => "");
				if (sockets.has(link)) listeners.set(sockets.get(link), Number(id));
			}
		}
	}
	return { parents, listeners };
}

export async function ownership(service) {
	const ports = [service.web, service.lobby];
	const { parents, listeners } = await inventory(ports, service.child.pid, !service.trace);
	const tree = [service.child.pid];
	for (const parent of tree) {
		for (const [pid, ppid] of parents) if (parent === ppid && !tree.includes(pid)) tree.push(pid);
	}
	const owners = ports.map(port => listeners.get(port));
	assert.ok(parents.has(tree[0]) && owners.every(pid => tree.includes(pid)), "监听者不属于测试进程");
	service.pids = tree;
	return { pid: tree[0], tree, owners };
}

function alive(pid) {
	try {
		process.kill(pid, 0);
		return true;
	} catch (error) {
		if (error.code !== "ESRCH") throw error;
		return false;
	}
}

export async function released(service) {
	await until(() => service.pids.every(pid => !alive(pid)), "残留进程", 15000);
	await freePair(service.web, service.lobby);
}

export function launch(scope, entry, args, options = {}) {
	const env = { ...process.env };
	delete env.NONAME_TEST_LOBBY_HOST;
	delete env.LOBBY_PORT;
	const child = fork(entry, args, {
		env, execArgv: [], silent: true, windowsHide: true, ...options,
	});
	const service = { child, pids: [child.pid], stage: entry };
	scope.services.add(service);
	child.stderr.resume();
	child.once("error", error => scope.abort(error));
	service.closed = new Promise(resolve => child.once("close", (code, signal) => {
		resolve({ code, signal });
		if (!service.closing) scope.abort(Error("进程意外退出 " + code + " " + signal));
	}));
	return service;
}

export async function stop(service) {
	if (!service) return;
	service.closing = true;
	const { child, trace } = service;
	if (child.exitCode === null && child.signalCode === null) {
		if (trace) {
			trace.stopping = true;
			if (windows) child.send("interrupt");
			else child.kill("SIGINT");
		} else child.kill();
	}
	try {
		const { code, signal } = await Promise.race([
			service.closed, delay(15000, null, { ref: false }).then(() => { throw Error("停服超时"); }),
		]);
		if (trace) trace.exit(code, signal);
	} finally {
		if (child.exitCode === null && child.signalCode === null) {
			if (windows) await run("taskkill.exe", ["/PID", String(child.pid), "/T", "/F"], { timeout: 5000 });
			else child.kill("SIGKILL");
		}
		await released(service);
	}
}

export async function legacy(scope) {
	const service = launch(scope, new URL("./legacy.mjs", import.meta.url), [], {
		execArgv: ["--import", "tsx"], env: { ...process.env, NONAME_TEST_LOBBY_HOST: "127.0.0.1" },
	});
	service.child.stdout.resume();
	service.child.on("message", data => {
		if (typeof data === "number") service.lobby = data;
		else service.web = data.web;
	});
	await scope.wait(() => service.web && service.lobby, "旧实例启动");
	service.endpoint = addresses(service.web, service.lobby);
	await ownership(service);
	return service;
}

export async function dedicated(scope, target = 2, ports) {
	const [web, lobby] = ports ?? await freePair();
	const args = ["--web-port", String(web), "--lobby-port", String(lobby)];
	if (target !== 2) args.push("--humans", String(target));
	const service = launch(scope, main, args, {
		execArgv: windows ? ["--import", new URL("./interrupt.mjs", import.meta.url).href] : [],
	});
	const endpoint = addresses(web, lobby);
	const trace = new Trace(endpoint, target);
	Object.assign(service, { trace, web, lobby, endpoint });
	const lines = createInterface({ input: service.child.stdout });
	lines.on("line", line => {
		try {
			const event = parseEvent(line);
			if (event) trace.push(event);
		} catch (error) {
			scope.abort(error);
		}
	});
	await scope.wait(() => trace.phase === "waiting", "新实例就绪", 90000);
	await ownership(service);
	return service;
}
