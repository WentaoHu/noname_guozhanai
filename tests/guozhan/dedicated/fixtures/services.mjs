import assert from "node:assert/strict";
import { fork, execFile } from "node:child_process";
import { readFile, readdir, readlink } from "node:fs/promises";
import { createServer } from "node:net";
import { createInterface } from "node:readline";
import { setTimeout as delay } from "node:timers/promises";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { addresses, Trace, parseEvent } from "./trace.mjs";

const run = promisify(execFile);
const root = fileURLToPath(new URL("../../../../", import.meta.url));
export const main = fileURLToPath(new URL("packages/dedicated-server/main.mjs", new URL("../../../../", import.meta.url)));
const windows = process.platform === "win32";
const linux = process.platform === "linux";

export async function until(read, label, timeout = 60000, signal) {
	const deadline = new AbortController();
	const timer = setTimeout(() => deadline.abort(Error("等待超时 " + label)), timeout);
	const bounded = signal ? AbortSignal.any([signal, deadline.signal]) : deadline.signal;
	let onAbort;
	const abort = new Promise((_, reject) => {
		onAbort = () => reject(bounded.reason);
		if (bounded.aborted) onAbort();
		else bounded.addEventListener("abort", onAbort, { once: true });
	});
	const poll = async () => {
		for (;;) {
			bounded.throwIfAborted();
			const value = await read();
			if (value) return value;
			await delay(150, undefined, { signal: bounded });
		}
	};
	try {
		return await Promise.race([abort, poll()]);
	} finally {
		clearTimeout(timer);
		bounded.removeEventListener("abort", onAbort);
	}
}

export function reserve(port = 0) {
	const server = createServer(socket => socket.destroy());
	return new Promise((resolve, reject) => {
		server.once("error", reject);
		server.listen({ host: "127.0.0.1", port, exclusive: true }, () => resolve(server));
	});
}

export const release = server => new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));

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
	let processes;
	const addListener = (port, pid) => {
		if (!ports.includes(port)) return;
		if (!listeners.has(port)) listeners.set(port, new Set());
		listeners.get(port).add(pid);
	};
	if (windows) {
		if (legacy) {
			parents.set(root, 0);
		} else {
			processes = await windowsProcesses();
			for (const { pid, parent } of processes) parents.set(pid, parent);
		}
		const { stdout: sockets } = await run("netstat.exe", ["-ano"], { timeout: 30000 });
		for (const line of sockets.split(/\r?\n/)) {
			const [protocol, local, remote, , pid] = line.trim().split(/\s+/);
			if (protocol === "TCP" && (remote === "0.0.0.0:0" || remote === "[::]:0")) {
				addListener(Number(local.split(":").pop()), Number(pid));
			}
		}
	} else {
		assert.ok(linux, "需要可验证进程归属的 Windows 或 Linux 环境");
		const sockets = new Map();
		for (const family of ["tcp", "tcp6"]) {
			for (const row of (await readFile("/proc/net/" + family, "utf8")).trim().split("\n").slice(1)) {
				const fields = row.trim().split(/\s+/);
				const port = parseInt(fields[1].split(":")[1], 16);
				if (fields[3] === "0A" && ports.includes(port)) sockets.set("socket:[" + fields[9] + "]", port);
			}
		}
		const found = new Set();
		processes = await linuxProcesses();
		for (const { pid, parent } of processes) {
			const path = "/proc/" + pid;
			parents.set(pid, parent);
			for (const fd of await readdir(path + "/fd").catch(() => [])) {
				const link = await readlink(path + "/fd/" + fd).catch(() => "");
				if (sockets.has(link)) {
					found.add(link);
					addListener(sockets.get(link), pid);
				}
			}
		}
		assert.equal(found.size, sockets.size, "无法确认全部监听者");
	}
	return { parents, listeners, processes };
}

export async function ownership(service) {
	const ports = [service.web, service.lobby];
	const { parents, listeners, processes } = await inventory(ports, service.child.pid, !service.trace);
	const tree = [service.child.pid];
	for (const parent of tree) {
		for (const [pid, ppid] of parents) if (parent === ppid && !tree.includes(pid)) tree.push(pid);
	}
	const owners = ports.map(port => [...(listeners.get(port) ?? [])].sort((a, b) => a - b));
	assert.ok(parents.has(tree[0]) && owners.every(pids => pids.length && pids.every(pid => tree.includes(pid))),
		"监听者不属于测试进程");
	service.pids = tree;
	if (processes) service.processes = processes.filter(({ pid }) => tree.includes(pid));
	service.verified = true;
	return { pid: tree[0], tree, owners };
}

// Windows quickly reuses Chromium child PIDs across a server restart. Check
// creation time before attributing a still-live PID to this isolated fixture.
async function windowsProcesses() {
	const { stdout } = await run("powershell.exe", ["-NoProfile", "-Command",
		'Get-CimInstance Win32_Process | ForEach-Object { Write-Output "$($_.ProcessId) $($_.ParentProcessId) $($_.CreationDate.Ticks)" }',
	], { timeout: 60000 });
	return stdout.trim().split(/\r?\n/).map(line => {
		const [pid, parent, started] = line.split(" ");
		return { pid: Number(pid), parent: Number(parent), started };
	});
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

async function released(service) {
	await until(async () => {
		if (linux) return !(await linuxOwned(service)).length;
		if (!service.pids.filter(Boolean).some(alive)) return true;
		if (!service.processes) return false;
		const current = await windowsProcesses();
		return !service.processes.some(old => current.some(p => p.pid === old.pid && p.started === old.started));
	}, "残留进程", windows ? 15000 : 5000);
	if (service.verified) await freePair(service.web, service.lobby);
}

export function launch(scope, entry, args, { env: extraEnv, ...options } = {}) {
	scope.signal.throwIfAborted();
	const env = { ...process.env, NONAME_TEST_INSTANT: "1" };
	delete env.NONAME_TEST_LOBBY_HOST;
	delete env.LOBBY_PORT;
	const child = fork(entry, args, {
		cwd: root, env: { ...env, ...extraEnv }, execArgv: [], silent: true, windowsHide: true, detached: linux, ...options,
	});
	const service = { child, pids: [child.pid], stage: entry, stderrLines: 0, startupErrors: [] };
	if (linux && child.pid) service.rootProcess = linuxProcess(child.pid);
	scope.services.add(service);
	createInterface({ input: child.stderr }).on("line", line => {
		service.stderrLines++;
		if (line.startsWith("DS_SAMPLE ") || line.includes("异常中断")) console.log(line);
		if (!service.verified && /^(?:\w*Error(?: \[[A-Z_]+\])?:|\s+at )/.test(line)) {
			service.startupErrors.push(line.slice(0, 300));
			if (service.startupErrors.length > 8) service.startupErrors.splice(1, 1);
		}
	});
	child.once("error", error => scope.abort(error));
	service.closed = new Promise(resolve => child.once("close", (code, signal) => {
		resolve({ code, signal });
		if (!service.closing && !service.expectedExit) scope.abort(Error("进程意外退出 " + entry + " " + code + " " + signal));
	}));
	return service;
}

export function requestStop(service) {
	if (service.closing) return;
	service.closing = true;
	const { child, trace } = service;
	if (trace) trace.stopping = true;
	if (!child.pid || child.exitCode !== null || child.signalCode !== null) return;
	if (!trace) service.legacyTerminated = child.kill("SIGTERM");
	else if (windows && child.connected) child.send("interrupt");
	else child.kill("SIGINT");
}

export function stop(service) {
	return service.stopPromise ??= stopProcess(service);
}

async function stopProcess(service) {
	const { child, trace } = service;
	requestStop(service);
	try {
		const { code, signal } = await Promise.race([
			service.closed, delay(15000, null, { ref: false }).then(() => { throw Error("停服超时"); }),
		]);
		if (trace) trace.exit(code, signal);
		else if (!service.expectedExit) {
			// Vite preview handles SIGTERM and reports 128 + SIGTERM as its exit code.
			assert.ok(service.legacyTerminated && (code === 0 || code === 143 || signal === "SIGTERM"),
				"旧实例异常退出 " + code + " " + signal);
		}
	} finally {
		try {
			await released(service);
		} catch (error) {
			const lingering = linux ? await linuxOwned(service) : [];
			for (const entry of lingering) {
				const current = await linuxProcess(entry.pid);
				if (current?.started !== entry.started) continue;
				try {
					process.kill(entry.pid, "SIGKILL");
				} catch (error) {
					if (error.code !== "ESRCH") throw error;
				}
			}
			if (!linux && child.pid && child.exitCode === null && child.signalCode === null) {
				if (windows) await run("taskkill.exe", ["/PID", String(child.pid), "/T", "/F"], { timeout: 5000 });
				else child.kill("SIGKILL");
			}
			await released(service);
			throw error;
		}
	}
}

async function linuxProcess(pid) {
	const stat = await readFile("/proc/" + pid + "/stat", "utf8").catch(error => {
		if (error.code !== "ENOENT" && error.code !== "ESRCH") throw error;
		return "";
	});
	if (!stat) return;
	const fields = stat.slice(stat.lastIndexOf(")") + 2).split(" ");
	return { pid, state: fields[0], parent: Number(fields[1]), group: Number(fields[2]), started: fields[19] };
}

async function linuxProcesses() {
	const ids = (await readdir("/proc")).filter(id => /^\d+$/.test(id));
	return (await Promise.all(ids.map(id => linuxProcess(Number(id))))).filter(Boolean);
}

async function linuxOwned(service) {
	const group = service.child.pid;
	const processes = await linuxProcesses();
	const currentRoot = processes.find(p => p.pid === group);
	const rootMatches = !currentRoot || currentRoot.started === (await service.rootProcess)?.started;
	const known = new Map(service.processes?.map(p => [p.pid, p.started]));
	return processes.filter(p => p.state !== "Z" && ((rootMatches && p.group === group) || known.get(p.pid) === p.started));
}

export async function legacy(scope) {
	const service = launch(scope, new URL("./legacy.mjs", import.meta.url), [], {
		// The old entry only uses erasable types. Keep this test process free of a TS build child.
		execArgv: ["--experimental-strip-types"], env: { NONAME_TEST_LOBBY_HOST: "127.0.0.1" },
	});
	service.child.stdout.resume();
	service.child.on("message", data => {
		if (Number.isInteger(data) && data > 0 && data <= 65535) service.lobby = data;
		else if (Number.isInteger(data?.web) && data.web > 0 && data.web <= 65535) service.web = data.web;
		else scope.abort(Error("旧实例回报无效端口"));
	});
	await scope.wait(() => service.web && service.lobby, "旧实例启动");
	service.endpoint = addresses(service.web, service.lobby);
	await ownership(service);
	return service;
}

export async function dedicated(scope, target = 2, ports, { roomArgs = [], env, imports = [], onEvent } = {}) {
	const [web, lobby] = ports ?? await freePair();
	const args = ["--web-port", String(web), "--lobby-port", String(lobby)];
	if (target !== 2) args.push("--humans", String(target));
	const preloads = [...imports];
	if (windows) preloads.push(new URL("./interrupt.mjs", import.meta.url).href);
	const service = launch(scope, main, [...args, ...roomArgs], {
		env: { DS_SAMPLE: "1", ...env },
		execArgv: preloads.flatMap(url => ["--import", url]),
	});
	service.onEvent = onEvent;
	const endpoint = addresses(web, lobby);
	const trace = new Trace(endpoint, target);
	Object.assign(service, { trace, web, lobby, endpoint });
	const lines = createInterface({ input: service.child.stdout });
	lines.on("line", line => {
		try {
			const event = parseEvent(line);
			if (event) {
				trace.push(event);
				console.log("DS_EVENT", JSON.stringify(event));
				service.onEvent?.(event);
			}
		} catch (error) {
			scope.abort(error);
		}
	});
	await scope.wait(() => trace.phase === "waiting", "新实例就绪", 90000);
	await ownership(service);
	return service;
}
