import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { launchBrowser } from "../../harness/browser.mjs";
import { connect, createRoom, join } from "../fixtures/clients.mjs";
import { legacy, stop, until } from "../fixtures/services.mjs";
import { draftCase, projection } from "./samples.mjs";

const root = "test-results/dedicated";
await mkdir(root, { recursive: true });
const output = await mkdtemp(root + "/menu-");
const version = JSON.parse(await readFile("dist/web/build-version.json", "utf8")).commit;
const controller = new AbortController();
const scope = {
	services: new Set(), clients: new Set(), signal: controller.signal,
	abort: error => controller.abort(error),
	wait: (read, label, timeout) => until(read, label, timeout, controller.signal),
};
const evidence = { version, browser: null, viewports: [], legacy: {} };
const panel = page => page.locator(".dedicated-settings-container");
const tab = (page, name, root = panel(page)) => root.locator(".menu-tab").getByText(name, { exact: true }).click();
const field = (page, path, member) => panel(page).locator(
	`[data-setting-path="${path}"]${member ? `[data-setting-member="${member}"]` : ""}`
);
const toggle = (page, path, member) => field(page, path, member).getByRole("switch");
const status = page => panel(page).getByRole("status");
const choice = "guozhanPool.factions.jin";
const shi = "guozhanPool.packs.guozhan_shi";

async function linked(root, selector, key, link) {
	const nodes = root.locator(selector);
	const index = await nodes.evaluateAll((nodes, { key, link }) => nodes.findIndex(node => {
		const value = key === "config" ? node._link?.config?._name : node[key];
		return (Array.isArray(value) ? value[2] : value) === link;
	}), { key, link });
	assert.notEqual(index, -1, `${selector}: ${link}`);
	return nodes.nth(index);
}

async function choose(page, root, control, option) {
	await control.click();
	const popup = root.locator(".popup-container:not(.hidden)");
	await popup.waitFor();
	await (await linked(popup, ".menu > div", "_link", option)).click();
}

const mode = async (page, value) => {
	await tab(page, "模式");
	await choose(page, panel(page), field(page, "guozhan_mode").getByRole("button"), value);
};

async function shot(page, name) {
	const [width, height] = await page.evaluate(() => [innerWidth, innerHeight]);
	const nodes = panel(page).locator(".menu-tab, .online-close, .dedicated-settings-footer");
	assert.deepEqual(await nodes.evaluateAll((nodes, { width, height }) => nodes.flatMap(node => {
		const { x, y, right, bottom } = node.getBoundingClientRect();
		return x >= -1 && y >= -1 && right <= width + 1 && bottom <= height + 1 ? [] : [node.className];
	}), { width, height }), []);
	const file = `${name}-${width}x${height}.png`;
	await page.screenshot({ path: output + "/" + file, animations: "disabled" });
	evidence.viewports.push({ name, width, height, file });
}

async function resize(page, width, height) {
	await page.setViewportSize({ width, height });
	await page.waitForFunction(() => {
		const { ui } = ds;
		const box = ui.window.getBoundingClientRect();
		return !ui._updatexr && Math.abs(box.width - innerWidth) < 2 && Math.abs(box.height - innerHeight) < 2;
	});
}

async function tap(session, locator) {
	await locator.scrollIntoViewIfNeeded();
	const { x, y, width, height } = await locator.boundingBox();
	assert.ok(height >= 36, "手机触控区域过小");
	await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: x + width / 2, y: y + height / 2 }] });
	await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
}

async function mount(page, { snapshot = draftCase.snapshot, context = draftCase.request, result, throughRoomInfo = false } = {}) {
	await page.evaluate(({ projection, snapshot, context, result, throughRoomInfo }) => {
		const { ui } = ds;
		window.menuProbe ??= { requests: [], releases: [] };
		menuProbe.snapshot = snapshot;
		menuProbe.context = context;
		const open = () => {
			menuProbe.handle = ui.create.dedicatedSettingsMenu({
				projection, snapshot, context,
				createRequestId: () => context.requestId,
				submit: async request => {
					menuProbe.requests.push(request);
					if (!result) throw Error("unexpected mock submission");
					return result;
				},
				release: context => menuProbe.releases.push(context),
			});
		};
		if (throughRoomInfo) {
			const oldRoomInfo = ui.roomInfo;
			ui.create.roomInfo(open);
			ui.roomInfo.click();
			ui.roomInfo.remove();
			ui.roomInfo = oldRoomInfo;
		} else open();
	}, { projection, snapshot, context, result, throughRoomInfo });
	await panel(page).getByRole("dialog", { name: "房间设置" }).waitFor();
}

async function close(page, label) {
	await panel(page).getByRole("button", { name: label, exact: true }).click();
	await panel(page).waitFor({ state: "detached" });
}

async function preferences(page) {
	return page.evaluate(() => {
		const { lib, game } = ds;
		return {
			mode: lib.config.mode_config.guozhan,
			pools: [lib.config.guozhan_pool, lib.config.connect_guozhan_pool],
			lists: [
				lib.config.connect_characters, lib.config.connect_cards, lib.config.connect_guozhan_banned,
				lib.config.connect_guozhan_bannedcards, lib.config.connect_zhinang_tricks,
			],
			room: lib.configOL,
			storage: Object.entries(localStorage).filter(([key]) => key.startsWith(lib.configprefix)),
			messages: window.testSockets.get(game.ws)?.sent.changeRoomConfig ?? 0,
		};
	});
}

async function cardDetail(page) {
	await tab(page, "卡牌");
	await (await linked(panel(page), ".menu-content .left .menubutton", "mode", "standard")).click();
	await (await linked(panel(page), ".menu-content .card", "link", "guohe")).click();
	await panel(page).getByRole("heading", { name: "过河拆桥" }).waitFor();
}

async function assertJinRoster(page, banned) {
	await panel(page).getByText("不臣", { exact: true }).click();
	const hero = await linked(panel(page), ".guozhan-card-grid .character", "link", "gz_bc_liuyuan");
	assert.equal(await hero.evaluate(node => node.classList.contains("banned")), banned);
	await panel(page).getByText("将池开关", { exact: true }).click();
}

async function component(page) {
	const unchanged = await preferences(page);
	assert.equal(unchanged.room.guozhan_mode, "hanjin");
	assert.equal(await panel(page).count(), 0, "旧房间没有协商入口");
	await mount(page, { throughRoomInfo: true });
	assert.equal(await field(page, "guozhan_mode").getByRole("button").innerText(), "游戏模式\n原版");
	assert.equal(await field(page, "player_number").getByRole("button").getAttribute("aria-disabled"), "true");
	await shot(page, "mode");
	await mode(page, "hanjin");
	await tab(page, "武将");
	assert.match(await field(page, "guozhanPool.packs.guozhan_bingqing_shi").innerText(), /房间临时覆盖/);
	await toggle(page, choice).click();
	await toggle(page, "guozhanPool.packs.guozhan_buchen_shang").click();
	await assertJinRoster(page, false);
	await mode(page, "hanjin_shibei");
	await tab(page, "武将");
	assert.equal(await toggle(page, choice).getAttribute("aria-checked"), "true");
	assert.match(await field(page, choice).innerText(), /晋仅在汉晋应变/);
	await assertJinRoster(page, true);
	await shot(page, "character");
	await mode(page, "hanjin");
	await tab(page, "武将");
	await assertJinRoster(page, false);
	await toggle(page, "guozhanPool.hanjinAdaptation").click();
	await assertJinRoster(page, true);
	await toggle(page, "guozhanPool.hanjinAdaptation").click();
	await toggle(page, "guozhanPool.packs.guozhan_buchen_shang").click();
	await assertJinRoster(page, true);
	await toggle(page, "guozhanPool.hanjinLordDisabled.gz_hj_zouyu_fan").click();
	assert.equal(await toggle(page, "guozhanPool.hanjinLordDisabled.gz_hj_zouyu_fan").getAttribute("aria-checked"), "true");
	await toggle(page, "characterPack", "mode_guozhan").click();
	assert.equal(await toggle(page, "characterPack", "mode_guozhan").getAttribute("aria-checked"), "false");

	await cardDetail(page);
	assert.match(await field(page, "bannedcards", "guohe").innerText(), /固定牌堆/);
	await toggle(page, "bannedcards", "guohe").click();
	await toggle(page, "zhinang_tricks", "guohe").click();
	assert.equal(await toggle(page, "bannedcards", "guohe").getAttribute("aria-checked"), "true");
	const detail = await panel(page).locator(".dedicated-settings-detail").boundingBox();
	assert.ok(detail.width >= 240 && detail.x >= 0 && detail.x + detail.width <= 390);
	await shot(page, "cards");
	await panel(page).getByRole("button", { name: "返回" }).click();
	await toggle(page, "cardPack", "standard").click();
	assert.equal(await toggle(page, "cardPack", "standard").getAttribute("aria-checked"), "false");
	await close(page, "取消");
	assert.deepEqual(await preferences(page), unchanged);
	assert.deepEqual(await page.evaluate(() => [menuProbe.requests.length, menuProbe.releases.length]), [0, 1]);

	const saved = {
		...draftCase.snapshot,
		settings: {
			...draftCase.snapshot.settings, banned: [],
			guozhanPool: { ...draftCase.snapshot.settings.guozhanPool, packs: { ...draftCase.snapshot.settings.guozhanPool.packs, guozhan_shi: false } },
		},
		revision: 4,
	};
	await mount(page, { result: { ok: true, value: { snapshot: saved, application: "rejoinRequired" } } });
	await tab(page, "武将");
	assert.equal(await toggle(page, shi).getAttribute("aria-checked"), "true");
	await toggle(page, shi).click();
	await panel(page).getByText("标准", { exact: true }).click();
	await (await linked(panel(page), ".guozhan-card-grid .character", "link", "gz_caocao")).click();
	assert.equal(await toggle(page, "banned", "gz_caocao").getAttribute("aria-checked"), "true");
	await toggle(page, "banned", "gz_caocao").click();
	await panel(page).getByRole("button", { name: "返回" }).click();
	await panel(page).getByRole("button", { name: "保存设置" }).click();
	await status(page).getByText(/已保存，需重新加入房间/).waitFor();
	assert.match(await status(page).innerText(), /尚未生效/);
	assert.deepEqual(await page.evaluate(() => menuProbe.requests), [draftCase.request]);
	await shot(page, "rejoin");
	await close(page, "关闭");

	const restricted = {
		...saved, canEdit: false,
		settings: { ...saved.settings, guozhan_mode: "hanjin_shibei", guozhanPool: { ...saved.settings.guozhanPool, factions: { jin: true } } },
		effective: { ...saved.effective, guozhanPool: { factions: { jin: false } } },
		restrictions: { [choice]: "势备永久关闭应变，晋不可入池" },
	};
	await mount(page, { snapshot: restricted });
	await tab(page, "武将");
	assert.equal(await toggle(page, choice).getAttribute("aria-disabled"), "true");
	assert.match(await field(page, choice).innerText(), /房间限制：势备永久关闭应变/);
	assert.match(await field(page, choice).innerText(), /保存版本的有效值：关闭/);
	assert.equal(await panel(page).getByRole("button", { name: "保存设置" }).count(), 0);
	await panel(page).getByText("标准", { exact: true }).click();
	await (await linked(panel(page), ".guozhan-card-grid .character", "link", "gz_caocao")).click();
	assert.equal(await toggle(page, "banned", "gz_caocao").getAttribute("aria-disabled"), "true");
	await toggle(page, "banned", "gz_caocao").dispatchEvent("click");
	assert.equal(await toggle(page, "banned", "gz_caocao").getAttribute("aria-checked"), "false");
	await panel(page).getByRole("button", { name: "返回" }).click();
	await close(page, "关闭");

	for (const code of ["NO_PAIRS", "REVISION_CONFLICT", "FORBIDDEN"]) {
		await mount(page, { result: { ok: false, error: { code, path: shi, revision: code === "REVISION_CONFLICT" ? 4 : undefined } } });
		await tab(page, "武将");
		await toggle(page, shi).click();
		await panel(page).getByRole("button", { name: "保存设置" }).click();
		const expected = { NO_PAIRS: /八席配将/, REVISION_CONFLICT: /当前版本 4/, FORBIDDEN: /编辑权限已丢失/ };
		await status(page).getByText(expected[code]).waitFor();
		assert.equal(await toggle(page, shi).getAttribute("aria-checked"), String(code === "FORBIDDEN"));
		await close(page, "关闭");
	}

	await mount(page);
	await mode(page, "old");
	await page.evaluate(() => {
		menuProbe.handle.update(menuProbe.snapshot, { ...menuProbe.context, roomId: "room-b", generation: 3 });
	});
	await panel(page).waitFor({ state: "detached" });
	await resize(page, 844, 390);
	const touch = await page.context().newCDPSession(page);
	const previous = await page.evaluate(() => {
		const state = { touchscreen: ds.lib.config.touchscreen, touchconfirmed: ds._status.touchconfirmed };
		ds.lib.config.touchscreen = true;
		document.addEventListener("touchstart", ds.ui.click.touchconfirm);
		return state;
	});
	try {
		await touch.send("Emulation.setTouchEmulationEnabled", { enabled: true });
		await mount(page, { context: { ...draftCase.request, roomId: "room-b", generation: 3 } });
		assert.match(await field(page, "guozhan_mode").innerText(), /原版/);
		await shot(page, "landscape");
		await tap(touch, field(page, "guozhan_mode").getByRole("button"));
		await tap(touch, await linked(panel(page), ".dedicated-settings-popup .menu > div", "_link", "old"));
		assert.match(await field(page, "guozhan_mode").innerText(), /怀旧/);
		await tap(touch, panel(page).locator(".menu-tab").getByText("武将", { exact: true }));
		await tap(touch, toggle(page, shi));
		assert.equal(await toggle(page, shi).getAttribute("aria-checked"), "false");
		await tap(touch, panel(page).getByRole("button", { name: "取消" }));
		await panel(page).waitFor({ state: "detached" });
	} finally {
		await page.evaluate(({ touchscreen, touchconfirmed }) => {
			ds.lib.config.touchscreen = touchscreen;
			ds._status.touchconfirmed = touchconfirmed;
			document.removeEventListener("touchstart", ds.ui.click.touchconfirm);
		}, previous);
		await touch.send("Emulation.setTouchEmulationEnabled", { enabled: false });
		await touch.detach();
	}
	assert.deepEqual(await preferences(page), unchanged);
}

async function traditional(host, guest) {
	const { page } = host;
	await page.evaluate(() => ds.ui.roomInfo.click());
	const old = page.locator(".menu-container:not(.hidden) .online-menu").first();
	await old.waitFor();
	assert.equal(await old.locator(".menu-tab .active").innerText(), "模式");
	await choose(page, page.locator("#window"), await linked(old, ".right .config", "config", "connect_choice_num"), "8");
	await tab(page, "武将", old);
	await old.getByText("将池开关", { exact: true }).click();
	await old.getByRole("switch", { name: "势", exact: true }).click();
	// The hidden auto button overlaps the old tab on Windows with Edge.
	await old.locator(".menu-tab").getByText("模式", { exact: true }).evaluate(node => node.click());
	await old.getByText("应用设置", { exact: true }).click();
	await guest.page.waitForFunction(() => ds.lib.configOL.choice_num === "8" && ds.lib.configOL.guozhanPool?.packs?.guozhan_shi === true);
	assert.deepEqual(await page.evaluate(() => [
		ds.lib.configOL.choice_num,
		ds.lib.config.mode_config.guozhan.connect_choice_num,
		ds.lib.config.connect_guozhan_pool.packs.guozhan_shi,
	]), ["8", "8", true]);
	assert.equal(await guest.page.locator(".dedicated-settings-container").count(), 0);
	evidence.legacy.online = "旧大厅创建八席汉晋应变房；设置应用后双端候选数为 8，势包开启";
	const roomId = await page.evaluate(() => ds.game.roomId);
	await page.close();
	await guest.page.waitForFunction(id => !window.ds || ds.game.roomId !== id || ds.game.ws?.readyState !== WebSocket.OPEN, roomId);
	evidence.legacy.ownerExit = "房主关闭后客机退出原房";
}

async function offline(browser, origin) {
	const page = await browser.newPage({ viewport: { width: 1080, height: 760 }, serviceWorkers: "block" });
	try {
		await page.route("**/*", route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
		await page.addInitScript(() => localStorage.setItem("gplv3_noname_alerted", "true"));
		page.on("dialog", dialog => dialog.dismiss());
		await page.goto(origin);
		const splash = page.locator('#splash > div[link="guozhan"]');
		await splash.waitFor();
		await page.evaluate(async () => {
			const { game, lib } = await import("/noname.js");
			game.saveConfig("version", lib.version);
		});
		await page.locator(".home-settings").click();
		await page.getByRole("button", { name: "高级设置", exact: true }).click();
		await page.getByRole("button", { name: "开局并打开旧版菜单" }).click();
		const old = page.locator(".menu-container:not(.hidden) .responsive-menu");
		await old.waitFor();
		await choose(page, page.locator("#window"), await linked(old, ".right .config", "config", "guozhan_mode"), "old");
		await tab(page, "武将", old);
		await old.getByText("将池开关", { exact: true }).click();
		await old.getByRole("switch", { name: "势", exact: true }).click();
		await tab(page, "卡牌", old);
		await (await linked(old, ".menu-content .menubutton", "mode", "standard")).click();
		assert.ok(await old.locator(".right .card").count() > 0);
		assert.deepEqual(await page.evaluate(async () => {
			const { lib } = await import("/noname.js");
			return [lib.config.mode_config.guozhan.guozhan_mode, lib.config.guozhan_pool.packs.guozhan_shi, !!lib.config.connect_guozhan_pool];
		}), ["old", true, false]);
		evidence.legacy.offline = "旧单机选将时打开传统菜单，保存怀旧和势包，浏览标准卡包";
	} catch (error) {
		await page.screenshot({ path: output + "/offline-failure.png" }).catch(() => {});
		throw error;
	} finally {
		await page.close();
	}
}

try {
	scope.browser = await launchBrowser();
	evidence.browser = scope.browser.version();
	const service = await legacy(scope);
	await offline(scope.browser, service.endpoint.origin);
	const host = await connect(scope, service.endpoint, "03B旧房主", true);
	const roomId = await createRoom(host);
	const guest = await connect(scope, service.endpoint, "03B旧客机");
	await join(guest, roomId);
	host.page.setDefaultTimeout(15000);
	await resize(host.page, 390, 844);
	await component(host.page);
	await resize(host.page, 1440, 900);
	await traditional(host, guest);
	for (const client of scope.clients) {
		assert.ok(!client.report.failed && !client.report.exceptionCount && !client.report.crashed);
	}
	await writeFile(output + "/result.json", JSON.stringify(evidence, null, 2));
	console.log("T20/T23/T28/T29 组件；T33/T13/T16 传统单机与隔离旧房间", output, version);
} catch (error) {
	for (const { page, owner } of scope.clients) {
		if (!page.isClosed()) await page.screenshot({ path: output + (owner ? "/owner-failure.png" : "/guest-failure.png") }).catch(() => {});
	}
	throw error;
} finally {
	await scope.browser?.close();
	for (const service of scope.services) await stop(service);
}
