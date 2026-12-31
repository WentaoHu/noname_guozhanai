/* global localStorage, window */
import { randomUUID } from "node:crypto";
import { installHost } from "./page.mjs";
import { installMatchDiagnostics } from "./diagnostics.mjs";

async function openRoom(page, origin, lobby, roomId) {
	page.setDefaultTimeout(45000);
	await page.addInitScript(lobby => {
		localStorage.setItem("gplv3_noname_alerted", "true");
		// Refuse implicit address fallback before a socket can contact another lobby.
		window.WebSocket = new Proxy(WebSocket, {
			construct(target, args) {
				if (new URL(args[0]).origin !== new URL("ws://" + lobby).origin) throw Error("主机拒绝连接其他大厅");
				return new target(...args);
			},
		});
	}, lobby);
	await page.goto(origin, { waitUntil: "domcontentloaded" });
	const splash = page.locator('#splash > div[link="connect"]');
	await splash.waitFor();
	await page.evaluate(async ({ lobby, roomId }) => {
		const { game, lib } = await import("/noname.js");
		// The old lobby requires create(key) === key registered on connection.
		// Use our public, per-room alias from the outset, never export a saved player key.
		game.onlineKey = roomId;
		Object.assign(lib.config, { version: lib.version, connect_nickname: "主机 AI", last_ip: lobby, connect_mode: "guozhan" });
		lib.config.mode_config.guozhan.connect_player_number = "8";
	}, { lobby, roomId });
	await splash.click();
	await page.getByLabel("大厅地址", { exact: true }).fill(lobby);
	await page.locator(".connect-address-actions").getByText("连接", { exact: true }).click();
	const menu = await page.evaluateHandle(async () => {
		const { ui, _status } = await import("/noname.js");
		return { ui, status: _status };
	});
	await page.waitForFunction(({ ui }) => !!ui.createRoomButton, menu);
	await menu.evaluate(({ ui }) => ui.createRoomButton.click());
	await page.waitForFunction(({ ui, status }) => {
		const panel = ui.connectMenuContainer;
		const button = panel?.querySelector(".menu-start-button");
		return status.creatingroom && button && !panel.classList.contains("hidden") &&
			!button.animating && !button.classList.contains("dim");
	}, menu);
	await menu.evaluate(({ ui }) => ui.connectMenuContainer.querySelector(".menu-start-button").click());
	await page.waitForSelector(".connectbutton1", { state: "attached" });
}

export async function createHost({ context, origin, lobby, options, generation, signal, diagnostics, build }) {
	signal.throwIfAborted();
	const { humans, maxAI } = options;
	if (!Number.isInteger(humans) || humans < 2 || humans > 7 || !Number.isInteger(maxAI) || maxAI > 6 || 8 - humans > maxAI) {
		throw Error("真人数或 AI 上限无效");
	}
	const address = /^([^/:?#@]+|\[[\da-f:]+\]):(\d+)$/i.exec(lobby);
	if (!address || Number(address[2]) < 1 || Number(address[2]) > 65535) throw Error("需要明确的大厅地址");
	const roomId = randomUUID();
	const page = await context.newPage();
	const journal = diagnostics?.forMatch(roomId, generation);
	let control, recorder, closing, failure, finishing;
	let endReason = "interrupted";
	function dispose() {
		if (!closing) {
			signal.removeEventListener("abort", abort);
			for (const [event, listener] of Object.entries(listeners)) page.off(event, listener);
			// All engine hooks, the socket and pending browser-side waits belong to this page.
			closing = (async () => {
				if (!failure) await recorder?.evaluate(value => value.close()).catch(() => {});
				try {
					await page.close();
				} finally {
					await journal?.finish(endReason).catch(() => {});
				}
			})();
		}
		return closing;
	}
	function fail(error) {
		if (closing || failure) return;
		failure = error;
		void dispose().catch(() => {});
	}
	const abort = () => fail(signal.reason);
	const listeners = {
		dialog(dialog) {
			void dialog.dismiss().catch(() => {});
			if (dialog.type() === "alert" && !dialog.message().includes("受信任")) fail(Error("主机收到异常提示"));
		},
		crash: () => fail(Error("主机页面崩溃")),
		close: () => fail(Error("主机页面意外关闭")),
		pageerror(error) {
			void journal?.append([{ type: "error", time: new Date().toISOString(), report: error.stack?.slice(0, 16000) }], true).catch(() => {});
			fail(Error("主机页面脚本异常"));
		},
	};
	signal.addEventListener("abort", abort, { once: true });
	for (const [event, listener] of Object.entries(listeners)) page.on(event, listener);
	try {
		signal.throwIfAborted();
		await openRoom(page, origin, lobby, roomId);
		if (journal) {
			await page.exposeBinding("nonameWriteMatchDiagnostics", ({ frame }, method, data) => {
				if (frame !== page.mainFrame()) return null;
				if (method === "begin") return journal.begin(data);
				if (method === "append") return journal.append(data.batch.map(line => JSON.parse(line)), data.sync);
				if (method === "export") return journal.prepareExport(data);
			});
			recorder = await page.evaluateHandle(installMatchDiagnostics, { roomId, build });
		}
		control = await page.evaluateHandle(installHost, { humans, generation, roomId, lobby, recorder });
	} catch (error) {
		await dispose();
		throw failure ?? error;
	}

	async function call(method) {
		if (failure) throw failure;
		if (closing) throw Error("主机已释放");
		try {
			return await control.evaluate((host, method) => host[method](), method);
		} catch (error) {
			throw failure ?? error;
		}
	}
	async function* snapshots() {
		while (!closing) {
			try {
				const { value, done } = await call("read");
				if (done) return;
				yield value;
			} catch (error) {
				if (!closing || failure) throw error;
			}
		}
		if (failure) throw failure;
	}
	function finish(reason) {
		if (reason !== "normal" && reason !== "allHumansDeadAndLeft") throw Error("无效的结束原因");
		return finishing ??= (async () => {
			if (reason === "normal") await call("delivered");
			endReason = reason;
			if (reason !== "normal") await dispose();
		})();
	}
	return { roomId, snapshots: snapshots(), start: () => call("start"), finish, dispose };
}
