/* global ds, document, crypto, setTimeout */
import assert from "node:assert/strict";
import { mkdir, readFile, rmdir, writeFile } from "node:fs/promises";
import { test } from "node:test";
import { closeClients, connect, join } from "../fixtures/clients.mjs";
import { sandbox, start, shutdown, enter, file, filterJin, draw, respondWhilePlaying, leaveDead } from "./host.mjs";

const panel = page => page.locator(".dedicated-settings-container");
const control = (page, path, member) => panel(page).locator(
	`[data-setting-path="${path}"]${member ? `[data-setting-member="${member}"]` : ""}`
);
const toggle = (page, path, member) => control(page, path, member).getByRole("switch");
const status = page => panel(page).getByRole("status");
const button = (page, name) => panel(page).getByRole("button", { name, exact: true });
const tab = (page, name) => panel(page).locator(".menu-tab").getByText(name, { exact: true }).click();
const upper = "guozhanPool.packs.guozhan_buchen_shang";
const jin = "guozhanPool.factions.jin";
const profile = async path => JSON.parse(await readFile(path, "utf8"));

async function open(page) {
	page.setDefaultTimeout(10000);
	await page.waitForFunction(() => ds.ui.roomInfo?.textContent.includes("房间设置"));
	const label = await page.evaluate(() => ds.ui.roomInfo.textContent);
	await page.getByText(label, { exact: true }).first().click();
	await panel(page).waitFor({ timeout: 8000 });
}

async function choose(page, key, value) {
	await tab(page, "模式");
	await control(page, key).getByRole("button").click();
	const items = panel(page).locator(".popup-container:not(.hidden) .menu > div");
	const index = await items.evaluateAll((nodes, value) => nodes.findIndex(node => node._link === value), value);
	assert.ok(index >= 0, key + value);
	await items.nth(index).click();
}

async function press(page, label) {
	await button(page, label).click({ timeout: 8000 });
}
async function save(page) {
	await press(page, "保存设置");
	await page.waitForFunction(() => document.querySelector(".dedicated-settings-status")?.textContent.includes("设置已生效") || ds._status.gameStarted, null, { timeout: 30000 });
}

async function seat(match, index) {
	const { scope, service } = match;
	const client = await connect(scope, service.endpoint, "设置客机" + index);
	client.page.setDefaultTimeout(12000);
	await client.page.evaluate(() => {
		const listener = ds.lib.message.client.dsSettings;
		ds.receipts = [];
		ds.lib.message.client.dsSettings = payload => {
			const packet = JSON.parse(payload);
			ds.receipts.push(packet);
			listener(payload);
		};
	});
	await join(client, service.trace.current.roomId);
	return client;
}

test("T20/T24–T32 双客编辑、转交、临时覆盖、写失败、首局确认和下局暂停", async t => {
	const box = await sandbox(t);
	const path = await file(box, "mobile", { choice_num: "6" }, 3);
	const match = await start(box, ["--config", path, "--start-policy", "confirm-first", "--packs", "buchen", "--choice", "8"]);
	const first = await enter(match, [], async ([{ page: a }, { page: b }]) => {
		await open(b);
		assert.match(await status(b).innerText(), /只读/);
		assert.equal(await button(b, "保存设置").isVisible(), false);
		await open(a);
		assert.match(await status(a).innerText(), /管理员/);
		await choose(a, "choice_num", "9");
		await press(a, "取消");
		await panel(a).waitFor({ state: "hidden" });
		await a.waitForFunction(() => !ds.ui.roomInfo.dataset.busy);
		assert.equal((await profile(path)).revision, 3);
		await open(a);
		assert.match(await control(a, "choice_num").innerText(), /临时覆盖/);
		await press(a, "移交管理");
		await press(a, "移交给 seat-2");
		await panel(b).waitFor({ state: "hidden" });
		await panel(a).waitFor({ state: "hidden" });
		await open(b);
		await choose(b, "guozhan_mode", "hanjin");
		await tab(b, "武将");
		await toggle(b, jin).click();
		await toggle(b, upper).click();
		await mkdir(path + ".lock");
		await press(b, "保存设置");
		await b.waitForFunction(() => document.querySelector(".dedicated-settings-status")?.textContent.includes("保存失败"));
		assert.equal((await profile(path)).revision, 3);
		assert.equal(match.service.trace.phase, "waiting");
		assert.match(await control(b, upper).innerText(), /临时覆盖/);
		await rmdir(path + ".lock");
		await save(b);
	});
	const disk = await profile(path);
	assert.equal(disk.revision, 4);
	assert.equal(disk.settings.choice_num, "6");
	assert.equal(disk.settings.guozhan_mode, "hanjin");
	assert.equal(disk.settings.guozhanPool.factions.jin, true);
	for (const suffix of ["shang", "zhong", "xia"]) assert.equal(disk.settings.guozhanPool.packs["guozhan_buchen_" + suffix], false);
	assert.equal(first.pile.mode, "hanjin");
	assert.equal(match.events.filter(e => e.type === "started").length, 1);
	filterJin(first, true);
	assert.ok(first.choices.every(choice => choice.count === 8));
	const packs = new Set(first.roster.names.map(name => name.pack));
	assert.ok(!packs.has("guozhan_buchen_shang") && packs.has("guozhan_buchen_zhong") && packs.has("guozhan_buchen_xia"));
	for (const { page } of first.clients) {
		assert.deepEqual(await page.evaluate(() => [ds.lib.configOL.guozhan_mode, ds.lib.configOL.choice_num]), ["hanjin", "8"]);
	}
	await draw(match, first);
	const manager = first.clients[1].page;
	await open(manager);
	await press(manager, "下局先设置");
	await manager.waitForFunction(() => ds.ui.roomInfo?.textContent === "下局已暂停");
	await writeFile(match.log + ".end", first.roomId + "\nnormal");
	await match.scope.wait(async () => (await respondWhilePlaying(first.clients)).every(s => s.over && s.result), "双端结算", 60000);
	await match.scope.wait(() => match.service.trace.phase === "waiting", "第二局");
	const second = await enter(match, first.clients, async ([{ page }]) => {
		await open(page);
		assert.match(await status(page).innerText(), /等待确认/);
		await choose(page, "choice_num", "9");
		await save(page);
	});
	assert.equal((await profile(path)).settings.choice_num, "9");
	assert.ok(second.choices.every(c => c.count === 9));
	assert.equal(second.pile.mode, "hanjin");
	await draw(match, second);
	await leaveDead(match, second);
	await match.scope.wait(() => match.service.trace.phase === "waiting", "提前结束后再建房");
	const third = await enter(match);
	assert.deepEqual(third.armed.settings, { ...second.armed.settings, choice_num: "9" });
	assert.ok(third.choices.every(c => c.count === 9));
	assert.deepEqual(match.events.filter(event => event.type === "ended").map(e => e.reason), ["normal", "allHumansDeadAndLeft"]);
	await closeClients(third.clients);
	await shutdown(match);
	const restart = await start(box, ["--config", path]);
	const clean = await enter(restart);
	assert.equal(clean.armed.settings.choice_num, "9");
	assert.equal(clean.pile.mode, "hanjin");
	assert.ok(clean.choices.every(c => c.count === Math.min(9, Math.max(2, Math.floor(c.available / c.seats)))));
	assert.deepEqual(restart.events.find(e => e.type === "waiting").temporaryPaths, []);
	assert.ok(clean.roster.names.every(p => !p.pack?.startsWith("guozhan_buchen_")));
	await closeClients(clean.clients);
	await shutdown(restart);
});

async function request(page, action, extra = {}) {
	return page.evaluate(async ({ action, extra }) => {
		const { instanceId, roomKey, roomId, generation, revision } = ds.receipts.at(-1).snapshot;
		const requestId = crypto.randomUUID();
		const command = { instanceId, roomKey, roomId, generation, requestId, baseRevision: revision, action, ...extra };
		ds.game.send("dsSettings", JSON.stringify(command));
		const limit = Date.now() + 8000;
		while (Date.now() < limit) {
			const response = ds.receipts.find(r => r.requestId === requestId);
			if (response) return response.result;
			await new Promise(resolve => setTimeout(resolve, 50));
		}
		throw Error("未收到管理回执");
	}, { action, extra });
}

test("T21/T28–T32 满员编辑、确认后重建、禁将生效和旧请求隔离", async t => {
	const box = await sandbox(t);
	const match = await start(box, ["--start-policy", "confirm-first"]);
	const { trace } = match.service;
	const room = trace.current.roomId;
	const first = await seat(match, 0);
	const a = first.page;
	await open(a);
	await press(a, "确认开局");
	await panel(a).waitFor({ state: "hidden" });
	await open(a);
	await tab(a, "武将");
	await button(a, "标准").click();
	const hero = panel(a).locator(".guozhan-card-grid .character");
	const index = await hero.evaluateAll(nodes => nodes.findIndex(node => node.link === "gz_caocao"));
	assert.ok(index >= 0);
	await hero.nth(index).click();
	await toggle(a, "banned", "gz_caocao").click();
	await press(a, "返回");
	const other = await seat(match, 1);
	const b = other.page;
	await open(b);
	assert.match(await status(b).innerText(), /只读/);
	assert.equal((await request(b, "beginEdit", { seatId: "seat-1", canManage: true })).error.code, "FORBIDDEN");
	await b.evaluate(() => {
		ds.game.send("changeRoomConfig", { choice_num: "5" });
		ds.game.send("changeNumConfig", 4, 1, true);
		ds.game.send("restartRoom");
		ds.game.send("startGame");
	});
	const old = await a.evaluate(() => ds.receipts.at(-1).snapshot);
	assert.equal((await request(a, "confirm")).error.code, "EDIT_LOCKED");
	assert.equal(trace.phase, "waiting");
	const messages = [];
	for (const page of [a, b]) page.on("dialog", d => messages.push(d.message()));
	await press(a, "保存设置");
	await match.scope.wait(() => trace.phase === "waiting" && trace.current.generation === 2, "等待房重建");
	assert.equal(messages.filter(text => text.includes("重新加入")).length, 2);
	assert.notEqual(trace.current.roomId, room);
	assert.equal(match.events.some(event => ["ended", "started"].includes(event.type)), false);
	assert.deepEqual((await profile(box.profile)).settings.banned, ["gz_caocao"]);
	await closeClients([first, other]);
	const rebuilt = await enter(match, [], async ([{ page }]) => {
		await page.evaluate(old => {
			ds.game.ws.addEventListener("message", ({ data }) => {
				if (!data.startsWith("[")) return;
				const [verb, body] = JSON.parse(data);
				if (verb === "dsSettings" && JSON.parse(body).requestId === "stale") ds.stale = JSON.parse(body).result;
			});
			ds.game.send("dsSettings", JSON.stringify({ ...old, baseRevision: old.revision, requestId: "stale", action: "beginEdit" }));
		}, old);
		await page.waitForFunction(() => ds.stale);
		assert.equal(await page.evaluate(() => ds.stale.error.code), "STALE_ROOM");
	});
	assert.equal(rebuilt.roster.names.length, 74);
	assert.ok(!rebuilt.roster.names.some(p => p.id === "gz_caocao"));
	assert.ok(!rebuilt.offered.includes("gz_caocao"));
	for (const { page } of rebuilt.clients) assert.deepEqual(await page.evaluate(() => ds.lib.configOL.banned), ["gz_caocao"]);
	await closeClients(rebuilt.clients);
	await shutdown(match);
});


test("T30/T31 auto 编辑中满员，离房移交后取消只开一次", async t => {
	const box = await sandbox(t);
	const match = await start(box, []);
	const first = await seat(match, 0);
	await open(first.page);
	await choose(first.page, "choice_num", "10");
	const guest = await seat(match, 1);
	await open(guest.page);
	assert.match(await status(guest.page).innerText(), /只读/);
	assert.equal(match.service.trace.phase, "waiting");
	await closeClients([first]);
	await panel(guest.page).waitFor({ state: "hidden" });
	await open(guest.page);
	assert.match(await status(guest.page).innerText(), /管理员/);
	assert.equal(await button(guest.page, "保存设置").isDisabled(), true);
	assert.equal(await guest.page.evaluate(() => ds.receipts.at(-1).snapshot.settings.choice_num), "7");
	const last = await seat(match, 2);
	await open(last.page);
	assert.match(await status(last.page).innerText(), /只读/);
	await press(guest.page, "取消");
	await match.scope.wait(() => match.service.trace.phase === "playing", "解除编辑锁自动开局");
	assert.equal(match.events.filter(e => e.type === "started").length, 1);
	await assert.rejects(readFile(box.profile), { code: "ENOENT" });
	await closeClients([guest, last]);
	await shutdown(match);
});
