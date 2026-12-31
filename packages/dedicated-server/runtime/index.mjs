import { spawn } from "node:child_process";
import { once } from "node:events";
import { stat } from "node:fs/promises";
import { createServer } from "node:http";
import { createServer as createProbe } from "node:net";
import { networkInterfaces } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import serveStatic from "serve-static";
import { sampleResources } from "./resources.mjs";
export { parseOptions } from "./options.mjs";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const web = join(root, "dist/web");

async function checkBuild() {
	for (const file of ["index.html", "noname.js", "mode/guozhan/index.js", "web-files.json"]) {
		const entry = await stat(join(web, file)).catch(() => null);
		if (!entry?.isFile() || !entry.size) throw Error("缺少 dist/web/" + file + "，请先运行 pnpm build:web");
	}
}

function createWeb() {
	const serve = serveStatic(web, { redirect: false, index: false });
	return createServer((req, res) => {
		if (req.url.split("?")[0] === "/") req.url = "/index.html";
		serve(req, res, () => res.writeHead(404).end());
	});
}

// Windows can accept a wildcard IPv6 listener while IPv4 is already occupied.
// Check the address used by the host before attempting any lobby connection.
async function checkPort(port) {
	const probe = createProbe();
	probe.listen(port, "0.0.0.0");
	await once(probe, "listening");
	await new Promise(resolve => probe.close(resolve));
}

function launchLobby(port) {
	const env = { ...process.env, LOBBY_PORT: String(port) };
	delete env.NONAME_TEST_LOBBY_HOST;
	// Direct Node child, no pnpm/cmd wrapper left behind on Windows.
	const child = spawn(process.execPath, ["packages/server/src/index.ts"], {
		cwd: root, env, windowsHide: true, stdio: ["ignore", "pipe", "pipe"],
	});
	const closed = new Promise(resolve => child.once("close", resolve));
	let detail = "";
	child.stderr.on("data", data => { detail = (detail + data).slice(-4096); });
	const ready = new Promise((resolve, reject) => {
		const lines = createInterface({ input: child.stdout });
		const timer = setTimeout(() => reject(Error("大厅启动超时 " + port)), 15000);
		lines.on("line", line => {
			if (line === "Server listening on port " + port) {
				clearTimeout(timer);
				resolve();
			}
		});
		child.once("error", reject);
		closed.then(code => {
			clearTimeout(timer);
			reject(Error("大厅启动失败 " + port + "，退出码 " + code + " " + detail.trim()));
		});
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

export async function startRuntime({ options, signal, emit }) {
	const { webPort, lobbyPort } = options;
	const origin = "http://127.0.0.1:" + webPort;
	const lobby = "127.0.0.1:" + lobbyPort;
	signal?.throwIfAborted();
	await checkBuild();
	signal?.throwIfAborted();

	const server = createWeb();
	let instance, browser, stopping;
	function stop() {
		if (!stopping) {
			signal?.removeEventListener("abort", stop);
			const webClosed = new Promise(resolve => {
				server.close(resolve);
				server.closeAllConnections();
			});
			stopping = Promise.all([webClosed, instance?.stop(), browser?.close()]).then(() => {});
		}
		return stopping;
	}

	try {
		server.listen(webPort, "0.0.0.0");
		await once(server, "listening");
		signal?.throwIfAborted();
		await checkPort(lobbyPort);
		signal?.throwIfAborted();
		instance = launchLobby(lobbyPort);
		await instance.ready;
		signal?.throwIfAborted();
		const channel = process.env.HARNESS_BROWSER || (process.platform === "win32" ? "msedge" : "chrome");
		browser = await chromium.launch({
			channel, headless: true, args: ["--mute-audio"],
			handleSIGINT: false, handleSIGTERM: false, handleSIGHUP: false,
		}).catch(cause => {
			throw Error("Chromium 启动失败，请检查 " + channel + " 安装或 HARNESS_BROWSER", { cause });
		});
		signal?.throwIfAborted();
		const response = await fetch(origin, { signal });
		await response.body.cancel();
		if (!response.ok || !browser.isConnected()) throw Error("网页或浏览器尚未就绪");
		await checkLobby(lobby, signal);
		signal?.throwIfAborted();

		instance.closed.then(stop);
		browser.once("disconnected", stop);
		signal?.addEventListener("abort", stop, { once: true });
		printAddresses(webPort, lobbyPort);
		emit({ type: "ready", origin, lobby });
		return { origin, lobby, browser, stop, sample: intervalMs => sampleResources(browser, instance.pid, intervalMs) };
	} catch (error) {
		await stop();
		throw error;
	}
}

async function checkLobby(lobby, signal) {
	const socket = new WebSocket("ws://" + lobby);
	try {
		const timeout = AbortSignal.timeout(5000);
		const [message] = await once(socket, "message", { signal: signal ? AbortSignal.any([signal, timeout]) : timeout });
		if (JSON.parse(message.data)[0] !== "roomlist") throw Error("大厅握手失败");
	} finally {
		socket.close();
	}
}
