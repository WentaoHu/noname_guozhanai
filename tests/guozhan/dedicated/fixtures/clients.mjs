import assert from "node:assert/strict";
import { createDiagnostics, installDiagnostics, acceptPageError } from "../../harness/diagnostics.mjs";
import { checkView } from "./trace.mjs";

// Like online.mjs, import after navigation and reinstall on document changes.
async function observe({ name, lobby }) {
	const { lib, game, ui, _status } = await import("/noname.js");
	if (window.ds) return;
	Object.assign(lib.config, {
		version: lib.version, connect_nickname: name, last_ip: lobby,
		connect_mode: "guozhan", connect_choose_timeout: "90", game_speed: "vvfast", ignore_error: false,
	});
	lib.config.mode_config.guozhan.connect_player_number = "8";
	lib.config.mode_config.guozhan.connect_guozhan_mode = "hanjin";
	window.ds = { lib, game, ui, _status, events: 0 };
	lib.announce.subscribe("Noname.Game.Event.Changed", ([event]) => {
		if (event) ds.events++;
	});
}

export async function connect(browser, endpoint, name) {
	const { origin, lobby } = endpoint;
	const page = await browser.newPage();
	const report = createDiagnostics(60);
	page.setDefaultTimeout(90000);
	await installDiagnostics(page, report, () => report.failed = true);
	page.on("pageerror", error => {
		if (!report.exceptionCount) console.error("客机脚本", error.name, error.stack?.split("\n").slice(1, 3));
		acceptPageError(report, error);
	});
	page.on("crash", () => report.crashed = true);
	page.on("dialog", async dialog => {
		if (!dialog.message().includes("受信任")) report.dialog = true;
		await dialog.dismiss();
	});
	await page.addInitScript(lobby => {
		localStorage.setItem("gplv3_noname_alerted", "true");
		window.WebSocket = new Proxy(WebSocket, {
			construct(target, args) {
				if (new URL(args[0]).host !== lobby) {
					window.wrongLobby = true;
					throw Error("拒绝其他大厅");
				}
				return Reflect.construct(target, args);
			},
		});
	}, lobby);
	await page.goto(origin, { waitUntil: "domcontentloaded" });
	assert.equal(new URL(page.url()).origin, origin);
	const splash = '#splash > div[link="connect"]';
	await page.waitForSelector(splash);
	const config = { name, lobby };
	await page.evaluate(observe, config);
	await page.click(splash);

	await page.locator(".connect-address-actions").getByText("连接", { exact: true }).click();
	await page.waitForFunction(() => !!ds.ui.createRoomButton);
	console.log("进入独立大厅", name, lobby);
	return { page, config, endpoint, report, acted: false };
}

export async function view({ page }) {
	return page.evaluate(() => {
		const { game, ui } = ds;
		if (window.wrongLobby || game.ws?.readyState !== WebSocket.OPEN) throw Error("大厅连接异常");
		return { origin: location.origin, lobby: new URL(game.ws.url).host, rooms: ui.rooms.map(r => r.key) };
	});
}

async function waiting({ page, config }) {
	await page.waitForSelector(".connectbutton1");
	await page.evaluate(observe, config);
	await page.waitForFunction(() => ds.game.roomId && ds.game.connectPlayers?.filter(p => p.nickname).length >= 2);
	return page.evaluate(() => ds.game.roomId);
}

export async function createRoom(host) {
	const { page } = host;
	host.owner = true;
	await page.evaluate(() => ds.ui.createRoomButton.click());
	await page.waitForFunction(() => {
		const menu = ds.ui.connectMenuContainer;
		const button = menu?.querySelector(".menu-start-button");
		return ds._status.creatingroom && !menu.classList.contains("hidden") && button && !button.animating && !button.classList.contains("dim");
	});
	await page.evaluate(() => ds.ui.connectMenuContainer.querySelector(".menu-start-button").click());
	await page.waitForSelector(".connectbutton1");
	await page.evaluate(observe, host.config);
	await page.waitForFunction(() => !!ds.ui.connectStartButton && !!ds.game.roomId);
	return page.evaluate(() => ds.game.roomId);
}

export async function join(client, roomId) {
	const { page, endpoint } = client;
	await page.waitForFunction(id => ds.ui.rooms?.some(room => room.key === id), roomId);
	checkView(await view(client), { ...endpoint, roomId });
	await page.evaluate(id => {
		const rooms = ds.ui.rooms;
		if (rooms.length !== 1 || rooms[0].key !== id) throw Error("拒绝进入其他房间");
		rooms[0].click();
	}, roomId);
	assert.equal(await waiting(client), roomId);
	return page.evaluate(() => ds.game.onlineID);
}

export async function select(client) {
	const { page } = client;
	const buttons = page.locator(".dialog .button.character.selectable:not(.selected)");
	await buttons.first().click({ timeout: 20000 }).catch(async error => {
		console.error("选将", client.owner, client.report.exceptionCount, client.report.dialog, await page.evaluate(() => ({
			choosing: ds._status.imchoosing, event: ds._status.event?.name,
			players: ds.game.players.length, auto: !!ds._status.auto,
			dialog: ds.ui.dialog?.className, button: ds.ui.dialog?.buttons?.[0]?.className, waiting: ds.game.connectPlayers?.length,
			connected: ds.game.ws?.readyState, wrong: window.wrongLobby, online: ds.game.online,
			paused: ds._status.paused, dialogCount: document.querySelectorAll(".dialog").length,
			at: ds.events, hasRoom: !!ds.game.roomId, inRoom: !!ds.game.onlineID,
			mode: ds.lib.configOL.mode, count: ds.ui.dialog?.buttons?.length,
			bar: !!ds.ui.confirm, selected: ds.ui.selected.buttons.length,
		})));
		throw error;
	});
	await page.waitForSelector(".dialog .button.character.selected");
	await buttons.first().click();
	await page.waitForFunction(() => ds.ui.selected.buttons.length === 2 || !ds.ui.dialog?.buttons?.length);
	await page.evaluate(() => {
		if (!ds.ui.selected.buttons.length) return;
		const button = ds.ui.confirm?.firstChild;
		if (button?.link !== "ok") throw Error("选将确认未就绪");
		button.click();
	});
	client.selected = true;
}

export async function state(client) {
	const { page, report, selected, acted, owner } = client;
	assert.ok(!report.failed && !report.crashed && !report.dialog && !report.exceptionCount && !report.exceptionStack, "客机页面异常");
	const snapshot = await page.evaluate(owner => {
		const { game, _status, lib, ui, events } = ds;
		const players = [...game.players, ...game.dead];
		const hand = game.me?.getCards("h") ?? [];
		const leaked = players.some(p => p !== game.me && p.getCards("h").some(card => {
			const style = getComputedStyle(card);
			return card.isConnected && card.getClientRects().length && style.visibility === "visible" &&
				style.display !== "none" && style.opacity !== "0" && !card.classList.contains("infohidden") && !card.closest(".hidden");
		}));
		return {
			origin: location.origin, lobby: new URL(game.ws.url).host, roomId: game.roomId,
			connected: game.ws.readyState === WebSocket.OPEN && !window.wrongLobby,
			id: game.me?.playerid, online: owner ? !game.online : !!game.online && game.me?.playerid === game.onlineID && !game.observe,
			seats: players.map(p => p.playerid), mode: lib.configOL.mode,
			hand: hand.length > 0 && hand.every(card => !!card.name), leaked,
			dead: game.me?.isDead(), over: !!_status.over, phase: game.phaseNumber, events,
			remote: players.filter(p => p.isAuto).map(p => p.playerid),
			auto: !!_status.auto, event: _status.event?.name, choosing: !!_status.imchoosing, prompt: !!ui.confirm && !_status.auto && _status.imchoosing,
		};
	}, !!owner);
	assert.equal(snapshot.mode, "guozhan");
	assert.equal(snapshot.lobby, client.endpoint.lobby);
	assert.equal(snapshot.origin, client.endpoint.origin);
	return { ...snapshot, selected, acted };
}

export async function respond(client) {
	const clicked = await client.page.evaluate(() => {
		const { ui, _status } = ds;
		if (_status.auto || _status.over || !_status.imchoosing) return false;
		const controls = Array.from(ui.controls ?? []).flatMap(bar => Array.from(bar.children));
		const action = Array.from(ui.confirm?.children ?? []).find(node => ["cancel", "ok"].includes(node.link))
			?? controls.find(node => node.link != null && node.getClientRects().length && !node.closest(".hidden"));
		if (!action) return false;
		if (action.classList.contains("disabled") || !action.getClientRects().length) return false;
		action.click();
		return true;
	});
	if (clicked) client.acted = true;
	return clicked;
}

export async function auto(client) {
	assert.ok(client.selected && client.acted);
	await client.page.evaluate(() => {
		if (!ds._status.auto && !ds._status.over && !ds.ui.auto.classList.contains("hidden")) ds.ui.click.auto();
	});
}

export async function closeClients(clients) {
	await Promise.all(clients.map(c => c.page.context().close()));
}
