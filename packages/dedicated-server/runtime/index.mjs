import { spawn } from "node:child_process";
import { once } from "node:events";
import { readFile, stat } from "node:fs/promises";
import { createServer } from "node:http";
import { createServer as createProbe } from "node:net";
import { networkInterfaces } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import serveStatic from "serve-static";
import { sampleResources } from "./resources.mjs";
import { createMatchDiagnostics, exportPrefix } from "../diagnostics.mjs";
export { parseOptions } from "./options.mjs";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const web = join(root, "dist/web");

async function checkBuild() {
	for (const file of ["index.html", "noname.js", "mode/guozhan/index.js", "web-files.json"]) {
		const entry = await stat(join(web, file)).catch(() => null);
		if (!entry?.isFile() || !entry.size) throw Error("缺少 dist/web/" + file + "，请先运行 pnpm build:web");
	}
}

function createWeb(diagnostics) {
	const serve = serveStatic(web, { redirect: false, index: false });
	return createServer((req, res) => {
		if (req.url.startsWith(exportPrefix)) {
			void diagnostics.serve(req, res);
			return;
		}
		if (req.url.split("?")[0] === "/") req.url = "/index.html";
		serve(req, res, () => res.writeHead(404).end());
	});
}

// Windows can accept a wildcard IPv6 listener while IPv4 is already occupied.
// Check the address used by the host before attempting any lobby connection.
async function checkPort(port, address) {
	const probe = createProbe();
	probe.listen(port, address);
	await once(probe, "listening");
	await new Promise(resolve => probe.close(resolve));
}

function launchLobby(port, signal) {
	const env = { ...process.env, LOBBY_PORT: String(port) };
	delete env.NONAME_TEST_LOBBY_HOST;
	// Direct Node child, no pnpm/cmd wrapper left behind on Windows.
	const child = spawn(process.execPath, ["packages/server/src/index.ts"], {
		cwd: root, env, windowsHide: true, stdio: ["ignore", "pipe", "pipe"],
	});
	const closed = new Promise(resolve => child.once("close", (code, exitSignal) => resolve(code ?? exitSignal)));
	let detail = "";
	child.stderr.on("data", data => { detail = (detail + data).slice(-4096); });
	const lines = createInterface({ input: child.stdout });
	let timer, abort;
	const ready = new Promise((resolve, reject) => {
		timer = setTimeout(() => reject(Error("大厅启动超时 " + port)), 15000);
		abort = () => reject(signal.reason);
		signal.addEventListener("abort", abort, { once: true });
		lines.on("line", line => {
			if (line === "Server listening on port " + port) resolve();
		});
		child.once("error", reject);
		closed.then(status => reject(Error("大厅启动失败 " + port + "，退出状态 " + status + " " + detail.trim())));
	}).finally(() => {
		clearTimeout(timer);
		signal.removeEventListener("abort", abort);
		lines.close();
		child.stdout.resume();
	});
	return {
		ready, closed, pid: child.pid,
		async stop() {
			if (child.exitCode === null && child.signalCode === null) child.kill();
			await closed;
		},
	};
}

function printAddresses(webPort, lobbyPort) {
	const addresses = Object.values(networkInterfaces()).flat()
		.filter(item => item.family === "IPv4" && !item.internal && !item.address.startsWith("169.254."));
	if (!addresses.length) console.error("未发现局域网 IPv4 地址，仅可本机访问");
	for (const { address } of addresses) {
		console.error(`手机网页 http://${address}:${webPort}/  大厅 ${address}:${lobbyPort}`);
	}
}

export async function startRuntime({ options, signal, emit, diagnosticsDirectory }) {
	const { webPort, lobbyPort } = options;
	const origin = "http://127.0.0.1:" + webPort;
	const lobby = "127.0.0.1:" + lobbyPort;
	signal?.throwIfAborted();
	await checkBuild();
	signal?.throwIfAborted();

	const build = await readFile(join(web, "build-version.json"), "utf8")
		.then(text => JSON.parse(text).commit).catch(() => null);
	const diagnostics = createMatchDiagnostics(diagnosticsDirectory ?? join(root, "logs", "dedicated-" + webPort + "-" + lobbyPort));
	const server = createWeb(diagnostics);
	const failure = new AbortController();
	const lifetime = signal ? AbortSignal.any([signal, failure.signal]) : failure.signal;
	let instance, browser, stopping;
	function onAbort() {
		if (failure.signal.aborted) console.error(failure.signal.reason.message);
		void stop().catch(error => console.error("运行环境关闭失败", error));
	}
	function stop() {
		if (!stopping) {
			lifetime.removeEventListener("abort", onAbort);
			const webClosed = new Promise(resolve => {
				server.close(resolve);
				server.closeAllConnections();
			});
			stopping = Promise.resolve().then(async () => {
				const results = await Promise.allSettled([webClosed, instance?.stop(), browser?.close(), diagnostics.drain()]);
				const failed = results.find(result => result.status === "rejected");
				if (failed) throw failed.reason;
			});
		}
		return stopping;
	}

	try {
		// Windows permits overlapping wildcard and specific bindings. Check
		// the host's exact destinations before fetching or opening a socket.
		await checkPort(webPort, "127.0.0.1");
		await checkPort(lobbyPort, "127.0.0.1");
		lifetime.throwIfAborted();
		server.listen(webPort, "0.0.0.0");
		await once(server, "listening");
		lifetime.throwIfAborted();
		await checkPort(lobbyPort, "0.0.0.0");
		lifetime.throwIfAborted();
		instance = launchLobby(lobbyPort, lifetime);
		instance.closed.then(status => {
			if (!stopping) failure.abort(Error("大厅意外退出 " + lobbyPort + "，退出状态 " + status));
		});
		await instance.ready;
		lifetime.throwIfAborted();
		const channel = process.env.HARNESS_BROWSER || (process.platform === "win32" ? "msedge" : "chrome");
		browser = await chromium.launch({
			channel, headless: true, args: ["--mute-audio"],
			handleSIGINT: false, handleSIGTERM: false, handleSIGHUP: false,
		}).catch(cause => {
			lifetime.throwIfAborted();
			throw Error("Chromium 启动失败，请检查 " + channel + " 安装或 HARNESS_BROWSER", { cause });
		});
		browser.once("disconnected", () => {
			if (!stopping) failure.abort(Error("Chromium 意外断开"));
		});
		lifetime.throwIfAborted();
		const response = await fetch(origin, { signal: lifetime });
		await response.body.cancel();
		if (!response.ok) throw Error("网页尚未就绪");
		await checkLobby(lobby, lifetime);
		lifetime.throwIfAborted();
		if (!browser.isConnected()) throw Error("Chromium 未就绪");

		lifetime.addEventListener("abort", onAbort, { once: true });
		printAddresses(webPort, lobbyPort);
		emit({ type: "ready", origin, lobby });
		return { origin, lobby, browser, build, diagnostics, lobbyPid: instance.pid, signal: lifetime, stop, sample: intervalMs => sampleResources(browser, instance.pid, intervalMs) };
	} catch (error) {
		await stop();
		throw error;
	}
}

async function checkLobby(lobby, signal) {
	const listening = new AbortController();
	const deadline = AbortSignal.any([signal, listening.signal, AbortSignal.timeout(5000)]);
	const socket = new WebSocket("ws://" + lobby);
	try {
		const [message] = await Promise.race([
			once(socket, "message", { signal: deadline }),
			once(socket, "error", { signal: deadline }).then(() => { throw Error("无法连接大厅 " + lobby); }),
			once(socket, "close", { signal: deadline }).then(() => { throw Error("大厅握手前已断开 " + lobby); }),
		]);
		if (JSON.parse(message.data)[0] !== "roomlist") throw Error("大厅握手失败");
	} catch (error) {
		signal.throwIfAborted();
		throw error;
	} finally {
		listening.abort();
		socket.close();
	}
}
