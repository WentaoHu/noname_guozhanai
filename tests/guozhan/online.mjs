import { spawn } from "node:child_process";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { isIPv4 } from "node:net";
import assert from "node:assert/strict";
import { launchBrowser } from "./harness/browser.mjs";
import { createDiagnostics, installDiagnostics, acceptPageError } from "./harness/diagnostics.mjs";
import { checkOnlineUI } from "./online-ui.mjs";

const { values } = parseArgs({
	options: {
		host: { type: "string", default: "127.0.0.1" },
		existing: { type: "boolean" },
		ui: { type: "boolean" },
		"commander-payment": { type: "boolean" },
		pace: { type: "boolean" },
		timeout: { type: "string", default: "900" },
	},
});
const { host, existing } = values;
const timeout = Number(values.timeout);
if (!isIPv4(host) || host === "0.0.0.0") throw Error("--host 需要可访问的本机 IPv4 地址");
if (!Number.isSafeInteger(timeout) || timeout < 1) throw Error("--timeout 需要正整数秒");
let lobby = host + ":8083";
const started = Date.now();
const output = "test-results/online";
await mkdir(output, { recursive: true });
// 同一毫秒启动的并行局也必须各自保留完整的双端报告。
const folder = await mkdtemp(output + "/" + started + (values.ui ? "-ui-" : "-"));
const reports = (values.ui ? [] : ["房主", "客机"]).map(name => ({
	name, errors: [], ...createDiagnostics(100),
}));
const result = { started: new Date(started), lobby, reports };
let web, browser, server;

// 独立进程直接运行与 pnpm dev 相同的大厅入口，退出时只关闭此次启动的进程。
async function startServices() {
	if (existing) return "http://" + host + ":8080";
	const { preview } = createRequire(resolve("apps/core/package.json"))("vite");
	web = await preview({
		configFile: false,
		build: { outDir: resolve("dist/web") },
		preview: { host, port: 0 },
	});
	server = spawn(process.execPath, ["--import", "tsx", "packages/server/src/index.ts"], {
		env: { ...process.env, NONAME_TEST_LOBBY_HOST: host },
		stdio: ["ignore", "inherit", "inherit", "ipc"],
	});
	const port = await new Promise((ready, reject) => {
		server.once("error", reject);
		server.once("exit", code => reject(Error("大厅启动失败，退出码 " + code)));
		server.once("message", ready);
	});
	lobby = host + ":" + port;
	result.lobby = lobby;
	return "http://" + host + ":" + web.httpServer.address().port;
}

async function connect(origin, report) {
	const { name } = report;
	const page = await browser.newPage();
	page.on("framenavigated", frame => {
		if (frame === page.mainFrame()) report.loads = (report.loads ?? 0) + 1;
	});
	page.setDefaultTimeout(30000);

	await installDiagnostics(page, report, message => console.error(name, message.slice(0, 400)));
	page.on("pageerror", error => {
		console.error(name, error.message);
		acceptPageError(report, error);
	});
	page.on("dialog", async dialog => {
		if (!dialog.message().includes("受信任")) report.errors.push(dialog.message());
		await dialog.dismiss();
	});
	page.on("console", message => {
		if (message.type() === "error" && !message.text().startsWith("Failed to load resource")) {
			report.errors.push(message.text().slice(0, 2000));
		}
	});
	page.on("crash", () => report.errors.push("页面崩溃"));
	await page.addInitScript(() => {
		window.__guozhanInstant = true;
		localStorage.setItem("gplv3_noname_alerted", "true");
		// 联机事件循环会捕获技能异常并调用 console.error，浏览器不会再触发 pageerror。
		const log = console.error;
		console.error = (...args) => {
			log.apply(console, args);
			if (args[0] instanceof Error) window.captureGuozhanException?.("console", args[0]);
		};
	});
	await page.goto(origin, { waitUntil: "domcontentloaded" });
	await page.waitForSelector('#splash > div[link="connect"]');
	await page.evaluate(observe, { name, lobby });
	await page.click('#splash > div[link="connect"]');
	await page.locator(".connect-address-actions").getByText("连接", { exact: true }).click();
	await page.waitForFunction(() => !!match.ui.createRoomButton);
	console.log(name, "已进大厅");
	return page;
}

// 建房和进房可能重新加载页面。仅在新文档重新安装事件订阅。
async function observe({ name, lobby }) {
	const { lib, game, ui, _status } = await import("/noname.js");
	if (window.readMatch) return;
	window.match = { lib, game, ui, _status };
	lib.config.version = lib.version;
	lib.config.connect_nickname = name;
	lib.config.last_ip = lobby;
	lib.config.connect_mode = "guozhan";
	lib.config.game_speed = "vvfast";
	lib.config.ignore_error = false;
	lib.config.auto_confirm = true;
	lib.config.mode_config.guozhan.connect_guozhan_mode = "hanjin";
	lib.config.mode_config.guozhan.connect_player_number = "8";
	const { guozhanExpansionSwitches } = await import("/mode/guozhan/src/pool.js");
	const packs = guozhanExpansionSwitches.map(([, id]) => id);
	lib.config.connect_guozhan_pool = {
		packs: Object.fromEntries(packs.map(id => [id, true])),
		factions: { jin: true }, hanjinAdaptation: true, showUnmaintained: false,
	};
	const recent = [];
	const skills = new Set();
	let events = 0;
	window.guozhanDiagnosticState = () => ({ game, status: _status, recent, events });
	lib.announce.subscribe("Noname.Game.Event.Changed", ([event]) => {
		if (!event) return;
		events++;
		if (event.skill) skills.add(event.skill);
		recent.push({ event: event.name, step: event.step, skill: event.skill, player: event.player?.playerid, card: event.card?.name });
		if (recent.length > 25) recent.shift();
	});
	window.readMatch = () => ({
		events, skills: [...skills], recent, over: !!_status.over, auto: !!_status.auto,
		id: game.me?.playerid, round: game.roundNumber, phase: game.phaseNumber,
		connected: !!_status.connectMode && game.ws?.readyState === WebSocket.OPEN, online: !!game.online, mode: lib.configOL?.mode,
		seats: [...game.players, ...game.dead].map(p => ({
			id: p.playerid, owner: p.guozhanSeatOwner, main: p.name1, deputy: p.name2, hp: p.hp, auto: !!p.isAuto,
		})),
	});
}

function pollMatch() {
	const { game, ui, _status } = match;
	if (!_status.over && !_status.auto && game.me && game.players.length && ui.auto && !ui.auto.classList.contains("hidden")) {
		ui.click.auto();
	}
	return window.readMatch();
}

async function play(origin) {
	const pages = await Promise.all(reports.map(report => connect(origin, report)));
	const [host, guest] = pages;
	await host.evaluate(() => match.ui.createRoomButton.click());
	// 两个菜单都保留启动按钮，必须点大厅刚刚打开的联机菜单。
	await host.waitForFunction(() => {
		const menu = match.ui.connectMenuContainer;
		const button = menu?.querySelector(".menu-start-button");
		return match._status.creatingroom && menu && !menu.classList.contains("hidden") &&
			button && !button.animating && !button.classList.contains("dim");
	});
	await host.evaluate(() => match.ui.connectMenuContainer.querySelector(".menu-start-button").click());
	console.log("房主已申请建房");
	await host.waitForSelector(".connectbutton1", { timeout: 45000 });
	await host.evaluate(observe, { name: "房主", lobby });
	await host.waitForFunction(() => !!match.ui.connectStartButton);
	result.room = await host.evaluate(() => {
		const { mode, number, guozhan_mode, guozhanPool } = match.lib.configOL;
		return { mode, number, guozhan_mode, guozhanPool };
	});
	assert.equal(result.room.mode, "guozhan");
	assert.equal(result.room.number, 8);
	assert.equal(result.room.guozhan_mode, "hanjin");
	assert.equal(result.room.guozhanPool.factions.jin, true);
	assert.equal(result.room.guozhanPool.hanjinAdaptation, true);
	// 只进本次创建的房间，即使现有大厅还有其他玩家。
	const key = await host.evaluate(() => match.game.roomId);
	if (values["commander-payment"] || values.pace) result.room.key = key;
	assert.ok(key, "缺少房间号");
	await guest.waitForFunction(key => match.ui.rooms?.some(r => r.key === key), key);
	await guest.evaluate(key => match.ui.rooms.find(r => r.key === key).click(), key);
	console.log("客机已申请入房");
	await guest.waitForSelector(".connectbutton1", { timeout: 45000 });
	await guest.evaluate(observe, { name: "客机", lobby });
	await host.waitForFunction(() => match.game.connectPlayers.filter(p => p.nickname).length === 2);
	console.log("两人入座");
	if (values.pace) {
		const { verifyPace } = await import("./online-pace.mjs");
		return verifyPace(pages, reports, observe, lobby);
	}
	if (values["commander-payment"]) {
		const { installPayment, verifyPayment } = await import("./online-commander.mjs");
		await host.evaluate(installPayment);
		await host.evaluate(() => match.ui.connectStartButton.click());
		return verifyPayment(pages, reports);
	}
	await host.evaluate(() => match.ui.connectStartButton.click());
	let lastEvent = 0;
	let lastProgress = Date.now();
	let round;
	while (true) {
		await delay(500);
		const states = await Promise.all(pages.map(page => page.evaluate(pollMatch)));
		for (const [index, state] of states.entries()) {
			const report = reports[index];
			report.state = state;
			if (state.auto && state.id) report.autoId ??= state.id;
		}
		const [owner, client] = states;
		if (owner.auto && client.auto && owner.phase != null) result.autoPhase ??= owner.phase;
		if (owner.round && round !== owner.round) {
			round = owner.round;
			console.log("第", round, "轮，房主和客机托管", owner.auto, client.auto);
		}
		if (owner.events !== lastEvent) {
			lastEvent = owner.events;
			lastProgress = Date.now();
		}
		if (client.id && owner.seats.some(p => p.id === client.id && p.auto)) result.guestAuto = true;
		if (states.every(state => state.over)) break;
		if (states.some(state => !state.connected)) throw Error("联机中断");
		if (Date.now() - lastProgress > 90000) throw Error("房主事件连续 90 秒没有推进");
	}
	await Promise.all(pages.map(page => page.evaluate(() => window.flushGuozhanDiagnostics())));
	for (const report of reports) {
		assert.ok(report.autoId && report.autoId === report.state.id, report.name + "未成功托管");
		assert.equal(report.state.mode, "guozhan");
		assert.equal(report.state.seats.length, 8);
		for (const seat of report.state.seats) {
			const human = reports.some(r => r.autoId === seat.id);
			assert.equal(seat.owner, human ? "human" : "bot", report.name + "托管后席位归属漂移");
		}
		assert.ok(report.state.connected, report.name + "未保持联机");
	}
	assert.notEqual(reports[0].autoId, reports[1].autoId);
	assert.equal(reports[0].state.phase, reports[1].state.phase, "双端结算回合不同");
	assert.ok(reports[0].state.skills.length, "房主未记录到技能事件");
	assert.ok(result.guestAuto, "房主未收到客机托管状态");
	assert.ok(reports[1].state.online && reports[0].state.phase > result.autoPhase, "未进入联机出牌流程");
	if (reports.some(r => r.exceptionStack || r.exceptionCount || r.errors.length)) {
		throw Error("联机出现异常，详见双端报告");
	}
}

console.log(folder);
let timer;
try {
	const origin = await startServices();
	result.origin = origin;
	browser = await launchBrowser();
	await Promise.race([
		values.ui ? checkOnlineUI(browser, origin, lobby, folder, result) : play(origin),
		new Promise((_, reject) => {
			timer = setTimeout(() => reject(Error("联机测试超过 " + timeout + " 秒")), timeout * 1000);
		}),
	]);
	result.passed = true;
} catch (error) {
	result.passed = false;
	result.error = error.stack;
	console.error(error.message);
	process.exitCode = 1;
} finally {
	clearTimeout(timer);
	for (const report of reports) {
		const state = report.state;
		console.log(report.name, "回合数", state?.phase, "已结算", !!state?.over, "异常", report.exceptionCount);
		for (const error of report.errors.slice(0, 3)) console.error(report.name, error.slice(0, 240));
	}
	await browser?.close().catch(error => console.error(error));
	server?.kill();
	await web?.close();
	result.seconds = Math.round((Date.now() - started) / 1000);
	await writeFile(folder + "/report.json", JSON.stringify(result, null, 2));
	console.log(result.passed ? "通过" : "失败", result.seconds + " 秒", folder + "/report.json");
}
