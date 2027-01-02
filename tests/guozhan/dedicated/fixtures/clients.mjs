import assert from "node:assert/strict";
import { createDiagnostics, installDiagnostics, acceptPageError } from "../../harness/diagnostics.mjs";
import { checkView } from "./trace.mjs";

// Some fixtures create the authoritative host in this process instead of
// forking it through services.mjs. Cover every replacement host/context too.
process.env.NONAME_TEST_INSTANT = "1";

// Like online.mjs, import after navigation and reinstall on document changes.
async function observe({ name, lobby, legacy }) {
	const { lib, game, ui, _status } = await import("/noname.js");
	if (window.ds) return;
	Object.assign(lib.config, {
		version: lib.version, connect_nickname: name, last_ip: lobby,
		connect_mode: "guozhan", game_speed: "vvfast", ignore_error: false, auto_confirm: false,
	});
	if (legacy) Object.assign(lib.config.mode_config.guozhan, {
		connect_player_number: "8", connect_guozhan_mode: "hanjin", connect_choose_timeout: "90",
	});
	window.ds = { lib, game, ui, _status, events: 0, cardsPlayed: 0 };
	lib.announce.subscribe("Noname.Game.Event.Changed", ([event]) => {
		if (event) ds.events++;
	});
	const history = new MutationObserver(records => {
		for (const record of records) {
			ds.cardsPlayed += [...record.addedNodes].filter(node => node.cards?.length).length;
		}
	});
	let historybar;
	ds.watchHistory = () => {
		if (historybar === ui.historybar) return;
		history.disconnect();
		historybar = ui.historybar;
		if (historybar) history.observe(historybar, { childList: true });
	};
}

export async function connect(scope, endpoint, name, legacy = false, mobile = false) {
	const { origin, lobby } = endpoint;
	scope.signal.throwIfAborted();
	const page = await scope.browser.newPage({
		serviceWorkers: "block",
		...(mobile && {
			viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
			userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1",
		}),
	});
	const report = createDiagnostics(60);
	const config = { name, lobby, legacy };
	const client = { page, mobile, config, endpoint, report, scope, stage: "打开联机页", acted: false };
	scope.clients.add(client);
	await page.route("**/*", route => {
		if (new URL(route.request().url()).origin === origin) return route.continue();
		return route.abort();
	});
	page.setDefaultTimeout(90000);
	await installDiagnostics(page, report, () => report.failed = true);
	page.on("pageerror", error => {
		if (!report.exceptionCount) console.error("客机脚本", error.name, error.stack?.split("\n").slice(1, 3));
		acceptPageError(report, error);
	});
	page.on("crash", () => report.crashed = true);
	page.on("dialog", async dialog => {
		if (client.confirmLeave && dialog.message() === "结束当前对局并返回主屏？") return dialog.accept();
		if (mobile && dialog.message().startsWith("是否切换到触屏模式")) return dialog.accept();
		if (!dialog.message().includes("受信任")) report.dialog = true;
		await dialog.dismiss();
	});
	await page.addInitScript(lobby => {
		localStorage.setItem("gplv3_noname_alerted", "true");
		window.testSockets = new WeakMap();
		const log = console.error;
		console.error = (...args) => {
			log.apply(console, args);
			if (args[0] instanceof Error) window.captureGuozhanException?.("console", args[0]);
		};
		window.WebSocket = new Proxy(WebSocket, {
			construct(target, args) {
				if (new URL(args[0]).origin !== "ws://" + lobby) {
					window.wrongLobby = true;
					throw Error("拒绝其他大厅");
				}
				const socket = Reflect.construct(target, args);
				const record = { id: crypto.randomUUID(), sent: Object.create(null), received: Object.create(null) };
				const count = (text, counts) => {
					if (typeof text !== "string" || !text.startsWith("[")) return;
					const [verb, operation] = JSON.parse(text);
					const kind = verb === "server" ? operation : verb;
					if (typeof kind === "string") counts[kind] = (counts[kind] ?? 0) + 1;
				};
				const send = socket.send.bind(socket);
				socket.send = text => {
					send(text);
					count(text, record.sent);
				};
				socket.addEventListener("message", event => count(event.data, record.received));
				testSockets.set(socket, record);
				window.lastConnection = { record, lobby: new URL(socket.url).host };
				return socket;
			},
		});
	}, lobby);
	await page.addInitScript(() => { globalThis.__guozhanInstant = true; });
	await page.goto(origin, { waitUntil: "domcontentloaded" });
	await openLobby(client);
	return client;
}

async function openLobby(client) {
	const { page, config, endpoint } = client;
	assert.equal(new URL(page.url()).origin, endpoint.origin);
	const splash = '#splash > div[link="connect"]';
	await page.locator(splash + ":visible, .connect-address-actions:visible").first().waitFor();
	await page.evaluate(observe, config);
	if (await page.locator(splash).isVisible()) {
		if (client.mobile) await page.tap(splash);
		else await page.click(splash);
	}

	await page.getByLabel("大厅地址", { exact: true }).fill(config.lobby);
	await page.locator(".connect-address-actions").getByText("连接", { exact: true }).click();
	await page.waitForFunction(() => !!ds.ui.createRoomButton);
	healthy(client);
	client.stage = "大厅";
	console.log("进入独立大厅", config.name, config.lobby);
}

export async function returnClient(client) {
	const { page } = client;
	client.stage = "从结算返回";
	await Promise.all([
		page.waitForEvent("framenavigated", { predicate: frame => frame === page.mainFrame() }),
		page.getByText("退出房间", { exact: true }).click(),
	]);
	client.acted = false;
	client.selected = false;
	client.sawHand = false;
	await openLobby(client);
	return client;
}

function healthy({ report }) {
	assert.ok(!report.failed && !report.crashed && !report.dialog && !report.exceptionCount && !report.exceptionStack, "客机页面异常");
}

export async function view({ page }) {
	return page.evaluate(() => {
		const { game, ui } = ds;
		if (window.wrongLobby || game.ws?.readyState !== WebSocket.OPEN) throw Error("大厅连接异常");
		return { origin: location.origin, lobby: new URL(game.ws.url).host, rooms: ui.rooms.map(r => r.key) };
	});
}

export async function createRoom(host) {
	const { page } = host;
	host.owner = true;
	host.stage = "建房";
	assert.deepEqual(await view(host), { ...host.endpoint, rooms: [] }, "拒绝在非空的大厅创建测试房");
	await page.evaluate(() => ds.ui.createRoomButton.click());
	await page.waitForFunction(() => {
		const menu = ds.ui.connectMenuContainer;
		const button = menu?.querySelector(".menu-start-button");
		return ds._status.creatingroom && menu && !menu.classList.contains("hidden") && button && !button.animating && !button.classList.contains("dim");
	});
	await page.evaluate(() => ds.ui.connectMenuContainer.querySelector(".menu-start-button").click());
	await page.waitForSelector(".connectbutton1");
	await page.evaluate(observe, host.config);
	await page.waitForFunction(() => ds._status.waitingForPlayer && ds._status.paused && !!ds.ui.connectStartButton && !!ds.game.roomId);
	assert.equal(await page.evaluate(() => Number(ds.lib.configOL.choose_timeout)), 90, "旧房选将和响应时限未设置");
	return page.evaluate(() => ds.game.roomId);
}

export async function join(client, roomId, allowStart = false) {
	const { page, endpoint, config } = client;
	client.stage = "进房";
	await page.waitForFunction(id => ds.ui.rooms?.some(room => room.key === id), roomId);
	client.lobbyView = await view(client);
	checkView(client.lobbyView, { ...endpoint, roomId });
	await page.evaluate(id => {
		const rooms = ds.ui.rooms;
		if (rooms.length !== 1 || rooms[0].key !== id) throw Error("拒绝进入其他房间");
		rooms[0].click();
	}, roomId);
	await page.waitForSelector(".connectbutton1, #arena.choose-character", { state: "attached" });
	await page.evaluate(observe, config);
	await page.waitForFunction(({ roomId, allowStart }) => {
		const { game, _status } = ds;
		if (game.roomId !== roomId || !game.online || !game.onlineID || game.observe) return false;
		const socket = testSockets.get(game.ws);
		if (!socket?.sent.inited && !socket?.sent.reinited) return false;
		return game.connectPlayers?.some(p => p.playerid === game.onlineID) ||
			(allowStart && game.me?.playerid === game.onlineID && _status.gameStarted);
	}, { roomId, allowStart });
	healthy(client);
	return page.evaluate(() => ds.game.onlineID);
}

async function press({ page, mobile }, node, delivered, arg) {
	try {
		if (mobile) await node.tap({ timeout: 15000 });
		else await node.click({ timeout: 15000, noWaitAfter: true });
	} catch (error) {
		if (error.name !== "TimeoutError") throw error;
		// A click can reach the renderer before Playwright times out waiting for
		// its acknowledgement. Check the observable effect before deciding to fail.
		try {
			await page.waitForFunction(delivered, arg, { timeout: 5000 });
		} catch {
			throw error;
		}
	}
}

export async function select(client) {
	const { page } = client;
	client.stage = "手动选将";
	try {
		await page.waitForFunction(() => ds._status.imchoosing && ds.ui.arena.classList.contains("choose-character"), null, { timeout: 25000 });
		const buttons = page.locator(".dialog .button.character.selectable:not(.selected):visible");
		const selected = size => ds.ui.selected.buttons.length === size && !ds._status.auto;
		for (const size of [1, 2]) {
			await press(client, buttons.first(), selected, size);
			await page.waitForFunction(selected, size, { timeout: 5000 });
		}
		await page.evaluate(() => {
			ds.draft = ds.ui.selected.buttons.map(button => button.link);
			ds.draftEvent = ds._status.event;
		});
		const confirm = await page.evaluateHandle(() => [...(ds.ui.confirm?.children ?? [])].find(node => node.link === "ok"));
		try {
			assert.ok(confirm.asElement(), "选将确认未就绪");
			await press(client, confirm.asElement(), draftApplied);
		} finally {
			await confirm.dispose();
		}
		await page.waitForFunction(draftApplied, null, { timeout: 5000 });
	} catch (error) {
		client.last = await waitingState(page).catch(() => ({}));
		throw error;
	}
	healthy(client);
	client.selected = true;
}

function draftApplied() {
	const { draft, draftEvent, _status } = ds;
	return !_status.auto && draftEvent.result?.bool &&
		draft.every((id, i) => draftEvent.result.links[i] === id);
}

export const waitingState = page => page.evaluate(() => {
	const { game, ui, _status } = ds;
	return {
		event: _status.event?.name, waiting: !!game.connectPlayers, players: game.players.length,
		online: game.online, paused: _status.paused, choosing: !!_status.imchoosing,
		auto: !!_status.auto, ready: game.ws?.readyState, selected: ui.selected.buttons.length,
		candidates: ui.dialog?.buttons?.length, started: !!_status.gameStarted,
	};
});

export async function state(client) {
	const { page, selected, acted, owner } = client;
	healthy(client);
	const snapshot = await page.evaluate(owner => {
		ds.watchHistory();
		const { game, _status, lib, ui, events, cardsPlayed } = ds;
		const players = [...game.players, ...game.dead];
		const hand = game.me?.getCards("h") ?? [];
		const visible = card => {
			const style = getComputedStyle(card);
			return card.isConnected && card.getClientRects().length && style.visibility === "visible" &&
				style.display !== "none" && style.opacity !== "0" && !card.classList.contains("infohidden") && !card.closest(".hidden");
		};
		const leaked = players.some(p => p !== game.me && p.getCards("h").some(card =>
			!p.getShownCards().includes(card) && visible(card)));
		// selfclose removes game.ws after the confirmed result. Preserve the
		// identity of the last actual connection for the post-game checks.
		const closed = _status.over && !game.ws && window.lastConnection;
		const socket = closed ? closed.record : testSockets.get(game.ws);
		const result = !!_status.over && /^战斗(胜利|失败|结束)$/.test(ui.dialog?.content?.firstElementChild?.textContent?.trim());
		return {
			origin: location.origin, lobby: closed ? closed.lobby : game.ws && new URL(game.ws.url).host, roomId: game.roomId,
			connected: game.ws?.readyState === WebSocket.OPEN && !!socket && !window.wrongLobby,
			socket: socket?.id, sentResults: socket?.sent.result ?? 0, messages: socket?.received.exec ?? 0,
			id: game.me?.playerid, online: owner ? !game.online : !!game.online && game.me?.playerid === game.onlineID && !game.observe,
			seat: game.me?.seatNum,
			seats: players.map(p => p.playerid), mode: lib.configOL.mode,
			hand: hand.some(card => !!card.name && visible(card)), leaked,
			dead: game.me?.isDead(), deadSeats: game.dead.map(p => p.playerid), over: !!_status.over, result,
			phase: game.phaseNumber, round: game.roundNumber, events, cardsPlayed,
			auto: !!_status.auto, event: _status.event?.name,
			choosing: !!_status.imchoosing && _status.event?.isMine(),
		};
	}, !!owner);
	client.last = {
		...snapshot, id: undefined, seats: snapshot.seats.length,
		deadSeats: snapshot.deadSeats.length, socket: !!snapshot.socket, selected, acted,
	};
	assert.equal(snapshot.mode, "guozhan");
	assert.equal(snapshot.lobby, client.endpoint.lobby);
	assert.equal(snapshot.origin, client.endpoint.origin);
	return { ...snapshot, selected, acted };
}

export async function respond(client) {
	const { page } = client;
	const control = await page.evaluateHandle(() => {
		const { ui, _status } = ds;
		const event = _status.event;
		const live = node => node?.getClientRects().length && !node.closest(".hidden, .disabled") &&
			getComputedStyle(node).visibility === "visible";
		if (_status.auto || _status.over || !_status.imchoosing || !event?.isMine()) return null;
		const buttons = [...(ui.confirm?.children ?? [])].filter(live);
		const choices = ui.controls.flatMap(bar => [...bar.children]).filter(live);
		const action = buttons.find(node => node.link === "cancel") ?? buttons.find(node => node.link === "ok") ??
			[...(event.endButton?.children ?? [])].find(live) ??
			(event.name === "chooseControl" ? choices.find(node => event.controls?.includes(node.link)) : undefined) ??
			ui.dialog?.buttons?.find(node => live(node) && node.classList.contains("selectable") && !node.classList.contains("selected")) ??
			[...document.querySelectorAll(".card.selectable:not(.selected), .player.selectable:not(.selected)")].find(live);
		if (!action) return null;
		const socket = testSockets.get(ds.game.ws);
		ds.input = { event, sent: socket?.sent.result ?? 0, pressed: false };
		action.addEventListener("click", click => ds.input.pressed = click.isTrusted, { once: true, capture: true });
		return action;
	});
	try {
		if (!control.asElement()) return false;
		await press(client, control.asElement(), () => ds.input.pressed);
		const accepted = await page.evaluate(() => {
			const { input, _status } = ds;
			return input.pressed && !_status.auto && typeof input.event.result?.bool === "boolean";
		});
		if (!accepted) return false;
		const isGameAction = await page.evaluate(() => {
			const { input, ui } = ds;
			return !ui.arena.classList.contains("choose-character") &&
				["chooseToUse", "chooseToRespond", "chooseToDiscard", "chooseCard"].includes(input.event.name);
		});
		if (isGameAction) {
			if (!client.owner) {
				await page.waitForFunction(() => testSockets.get(ds.game.ws)?.sent.result > ds.input.sent, null, { timeout: 10000 });
			}
			client.acted = true;
		}
		return isGameAction;
	} finally {
		await control.dispose();
	}
}

export async function auto(client) {
	assert.ok(client.selected && client.acted);
	await client.page.evaluate(() => {
		if (!ds._status.auto && !ds._status.over && !ds.ui.auto.classList.contains("hidden")) ds.ui.click.auto();
	});
}

export async function closeClients(clients) {
	await Promise.all(clients.map(async c => {
		await c.page.context().close();
		c.scope.clients.delete(c);
	}));
}
