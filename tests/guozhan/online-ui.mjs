import assert from "node:assert/strict";

const sizes = [
	[320, 568], [360, 800], [390, 844], [430, 932], [568, 320], [667, 375],
	[844, 390], [932, 430], [768, 1024], [1024, 768], [1280, 720], [1366, 768],
	[1920, 1080], [2560, 1440], [3440, 1440], [3840, 2160],
];

const splash = '#splash > div[link="connect"]';
const activeMenu = ".menu-container:not(.hidden) .online-menu";
const home = ".online-screen header button:first-child";
const settings = ".online-screen header button:last-child";

async function verify(page, name, controls, folder, errors) {
	await page.waitForSelector(controls[0]);
	await page.waitForTimeout(700);
	for (const [width, height] of sizes) {
		await page.setViewportSize({ width, height });
		if (name === "waiting") {
			// 在视口 resize 之后的首帧检查等待房间，捕捉座位遮挡按钮的回归。
			await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => resolve())));
		} else {
			// 其余页面仍需等待 500 ms 的 resize 防抖和面板过渡。
			await page.waitForTimeout(900);
		}
		const failures = await page.evaluate(selectors => {
			const problems = [];
			for (const selector of selectors) {
				const node = document.querySelector(selector);
				if (!node) {
					problems.push(selector + " 缺失");
					continue;
				}
				const { x, y, width, height, right, bottom } = node.getBoundingClientRect();
				const hit = document.elementFromPoint(x + width / 2, y + height / 2);
				if (x < -1 || y < -1 || right > innerWidth + 1 || bottom > innerHeight + 1 || !node.contains(hit)) {
					problems.push([selector, Math.round(x), Math.round(y), Math.round(width), Math.round(height), hit?.className]);
				}
			}
			if (selectors[0].startsWith(".online-waiting")) {
				const barBottom = document.querySelector(".online-waiting")?.getBoundingClientRect().bottom ?? 0;
				const actions = [...document.querySelectorAll("#window > .connectbutton")];
				const actionsTop = Math.min(...actions.map(node => node.getBoundingClientRect().top));
				const rects = [...document.querySelectorAll("#window > .player.connect")].map(node => node.getBoundingClientRect());
				for (const [index, rect] of rects.entries()) {
					if (rect.top < barBottom - 1 || rect.bottom > actionsTop + 1) {
						problems.push([`房间座位 ${index} 超出可用区域`, Math.round(rect.top), Math.round(rect.bottom)]);
					}
					if (rects.slice(index + 1).some(other => Math.min(other.right, rect.right) - Math.max(other.left, rect.left) > 2 &&
						Math.min(other.bottom, rect.bottom) - Math.max(other.top, rect.top) > 2)) problems.push("房间座位重叠");
				}
			}
			return problems;
		}, controls);

		if (failures.length) {
			await page.screenshot({ path: folder + "/" + name + "-" + width + ".png" });
			console.error(name, width, height, JSON.stringify(failures));
			errors.push(name + " " + width + "x" + height);
		}
	}
	console.log(name, sizes.length, "个全屏尺寸已检查");
}

export async function checkOnlineUI(browser, origin, lobby, folder, result) {
	const errors = [];
	result.sizes = sizes;
	result.failures = errors;
	const page = await browser.newPage({ hasTouch: true });
	page.setDefaultTimeout(18000);
	page.on("pageerror", error => errors.push(error.message));
	page.on("dialog", async dialog => {
		if (!dialog.message().includes("受信任") && !dialog.message().includes("触屏模式")) errors.push(dialog.message());
		await dialog.dismiss();
	});
	await page.addInitScript(() => localStorage.setItem("gplv3_noname_alerted", "true"));
	await page.addInitScript(() => { globalThis.__guozhanInstant = true; });
	await page.goto(origin);
	await page.waitForSelector(splash);
	await page.evaluate(async () => {
		const { game, lib } = await import("/noname.js");
		game.saveConfig("version", lib.version);
		game.saveConfig("phonelayout", true);
		await new Promise(resolve => game.saveConfig("touchscreen", true, false, resolve));
	});
	await page.reload();
	async function enter() {
		await page.tap(splash);
		await page.waitForSelector("#lobby-address");
		await page.fill("#lobby-address", lobby);
	}
	async function back(button) {
		await page.tap(button);
		await page.waitForSelector(splash);
		await page.waitForSelector(".online-screen", { state: "detached" });
	}
	async function join() {
		await page.locator(".online-primary").tap();
		await page.waitForSelector(".online-lobby");
	}
	await enter();
	await verify(page, "address", [home, settings, "#lobby-address", ".online-address select", ".online-primary"], folder, errors);
	await page.tap(settings);
	const quick = ".gz-settings[open]";
	await verify(page, "settings", [quick + " header button", quick + " footer button:last-child"], folder, errors);
	assert.equal(await page.locator(quick + " footer button").count(), 1);
	await page.locator(quick).getByText("联机资料与网络", { exact: true }).tap();
	await verify(page, "profile", [quick + " header button", quick + " input[maxlength]", quick + " input[role=switch]"], folder, errors);
	await page.fill(quick + " input[maxlength]", "联机测试");
	await page.locator(quick + " input[role=switch]").tap();
	await page.locator(quick + " header button").first().tap();
	await page.locator(quick + " header button").tap();
	await back(home);
	await enter();
	await join();
	await verify(page, "lobby", [home, settings, ".online-lobby .left2", ".online-lobby nav > .left"], folder, errors);
	await back(home);
	await enter();
	await join();
	await page.waitForFunction(async () => {
		const { ui } = await import("/noname.js");
		return !!ui.connectMenuContainer;
	});
	await page.tap(".online-lobby .left2");
	await verify(page, "room", [activeMenu + " .online-close", activeMenu + " .menu-start-button", activeMenu + " .menu-tab > div:first-child"], folder, errors);
	for (const index of [2, 3]) {
		await page.tap(activeMenu + " .menu-tab > div:nth-child(" + index + ")");
		await verify(page, "tab" + index, [activeMenu + " .online-close", activeMenu + " .menu-tab > .active", activeMenu + " .menu-content .left.pane"], folder, errors);
	}
	await page.tap(activeMenu + " .menu-tab > div:first-child");
	await page.tap(activeMenu + " .menu-start-button");
	await verify(page, "waiting", [".online-waiting button:first-of-type", ".online-waiting button:last-child", ".connectbutton1", ".connectbutton2"], folder, errors);
	await page.tap(".online-waiting button:last-child");
	await verify(page, "waiting-menu", [quick + " header button", quick + " footer button:last-child"], folder, errors);
	await back(quick + " footer button:last-child");
	assert.deepEqual(errors, []);
}
