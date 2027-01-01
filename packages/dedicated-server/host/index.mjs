/* global localStorage, window */
import { randomUUID } from "node:crypto";
import { applicationError, roomApplyMode } from "../config/room.mjs";
import { installHost } from "./page.mjs";
import { installMatchDiagnostics } from "./diagnostics.mjs";

async function openRoom(page, origin, lobby, roomId, config) {
	page.setDefaultTimeout(45000);
	if (process.env.NONAME_TEST_INSTANT === "1") await page.addInitScript(() => { window.__guozhanInstant = true; });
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
		Object.assign(lib.config.mode_config.guozhan, { connect_player_number: "8", connect_observe: true });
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
	if (config) {
		await page.evaluate(async config => {
			const { game, lib, _status } = await import("/noname.js");
			const switchMode = game.switchMode;
			// The ordinary lobby sends createroom without a room config. Supply
			// configx locally before switchMode calls startBefore and waitForPlayer.
			game.switchMode = function (name, previous) {
				if (name !== "guozhan") return switchMode.call(this, name, previous);
				game.switchMode = switchMode;
				_status.mountCombined = config.mount_combine;
				return switchMode.call(this, name, config);
			};
			lib.config.mount_combine = config.mount_combine;
		}, config);
	}
	await menu.evaluate(({ ui }) => ui.connectMenuContainer.querySelector(".menu-start-button").click());
	await page.waitForSelector(".connectbutton1", { state: "attached" });
}

export async function createHost({ context, origin, lobby, options, generation, signal, roomConfig, controlled, diagnostics, build }) {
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
	let applied, unapplied;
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
		await openRoom(page, origin, lobby, roomId, roomConfig?.config);
		if (journal) {
			await page.exposeBinding("nonameWriteMatchDiagnostics", ({ frame }, method, data) => {
				if (frame !== page.mainFrame()) return null;
				if (method === "begin") return journal.begin(data);
				if (method === "append") return journal.append(data.batch.map(line => JSON.parse(line)), data.sync);
				if (method === "export") return journal.prepareExport(data);
			});
			recorder = await page.evaluateHandle(installMatchDiagnostics, { roomId, build });
		}
		control = await page.evaluateHandle(installHost, { humans, generation, roomId, lobby, config: roomConfig?.config, controlled, recorder });
		const mismatch = roomConfig && await control.evaluate(host => host.configMismatch());
		if (mismatch) throw applicationError(roomConfig, mismatch);
		applied = roomConfig;
	} catch (error) {
		await dispose();
		throw failure ?? error;
	}

	async function call(method, argument) {
		if (failure) throw failure;
		if (closing) throw Error("主机已释放");
		try {
			return await control.evaluate((host, { method, argument }) => host[method](argument), { method, argument });
		} catch (error) {
			throw failure ?? error;
		}
	}
	const rejoinSent = Promise.withResolvers();
	async function serveSettings(adapter, projection) {
		const initialized = new Set();
		async function send(seatId, packet) {
			await call("sendSettings", { seatId, packet, projection: initialized.has(seatId) ? undefined : projection });
			initialized.add(seatId);
		}
		while (!closing) {
			const { seats, seatId, command } = await call("nextSettings");
			if (seats) {
				for (const id of seats) {
					const result = await adapter.read(id);
					if (result.ok) await send(id, { snapshot: result.value });
				}
				continue;
			}
			const result = await adapter.request(seatId, command);
			const snapshot = result.value?.snapshot ?? result.snapshot;
			await send(seatId, { requestId: command?.requestId, result, snapshot });
			if (!result.ok) continue;
			for (const id of snapshot.seatIds) {
				if (id === seatId) continue;
				const peer = await adapter.read(id);
				if (peer.ok) await send(id, { snapshot: peer.value });
			}
			if (snapshot.rejoinRequired) {
				rejoinSent.resolve();
				return;
			}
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
		if (reason !== "normal" && reason !== "allHumansDeadAndLeft" && reason !== "allHumansLeft") throw Error("无效的结束原因");
		return finishing ??= (async () => {
			if (reason === "normal") await call("delivered");
			endReason = reason;
			if (reason !== "normal") await dispose();
		})();
	}
	async function start(permit) {
		if (controlled && (!permit || permit.revision !== applied?.revision)) return false;
		if (unapplied) throw applicationError(unapplied, "appliedRevision");
		const result = await call("start", permit);
		if (result?.mismatch) throw applicationError(applied, result.mismatch);
		return result;
	}
	async function applyConfig(next) {
		if (!applied || next.profileId !== applied.profileId || next.revision < applied.revision || !await call("canApply")) {
			return { ok: false, error: { code: "STALE_ROOM", path: "revision" } };
		}
		unapplied = next;
		if (roomApplyMode(applied, next) === "rejoinRequired") {
			return { ok: true, value: { status: "rejoinRequired", revision: next.revision, appliedRevision: applied.revision } };
		}
		try {
			const result = await call("applyConfig", next.config);
			if (result.stale) return { ok: false, error: { code: "STALE_ROOM", path: "revision" } };
			if (result.mismatch) throw applicationError(next, result.mismatch);
			applied = next;
			unapplied = undefined;
			return { ok: true, value: { status: "applied", revision: next.revision, appliedRevision: applied.revision } };
		} catch (cause) {
			const { code, path, message, revision } = cause.code === "APPLY_FAILED" ? cause : applicationError(next, "config", cause);
			return { ok: false, error: { code, path, message, revision } };
		}
	}
	return {
		roomId, snapshots: snapshots(), start, finish, dispose, applyConfig,
		async connectSettings(adapter, projection) {
			await call("connectSettings");
			void serveSettings(adapter, projection).catch(fail);
		},
		async flushSettings() {
			// The settings loop may lose its connection during a durable commit.
			await Promise.race([rejoinSent.promise, new Promise(resolve => setTimeout(resolve, 3000).unref())]);
			await call("flushSettings");
		},
		controlMembers: () => call("controlMembers"),
		setStartControl: state => call("setStartControl", state),
		get appliedRevision() { return applied?.revision; },
	};
}
