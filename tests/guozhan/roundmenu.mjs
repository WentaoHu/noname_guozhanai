import assert from "node:assert/strict";
import { launchBrowser, origin, serveGuozhan } from "./harness/browser.mjs";

const browser = await launchBrowser();
try {
	const page = await browser.newPage({ hasTouch: true, viewport: { width: 1100, height: 600 } });
	const errors = [];
	page.on("pageerror", error => errors.push(error.message));
	page.on("dialog", async dialog => {
		if (!dialog.message().includes("是否切换到触屏模式")) errors.push(dialog.message());
		await dialog.dismiss();
	});
	await serveGuozhan(page);
	await page.addInitScript(() => {
		localStorage.setItem("gplv3_noname_alerted", "true");
		window.reports = [];
		window.requests = 0;
		window.releases = 0;
		window.addEventListener("noname-error-report", event => reports.push(event.detail));
		Object.defineProperty(navigator, "wakeLock", {
			value: {
				async request() {
					requests++;
					if (requests !== 2) throw new DOMException("Permission was denied", "NotAllowedError");
					const lock = new EventTarget();
					lock.release = async () => releases++;
					return lock;
				},
			},
		});
	});

	// 触屏事件在初始化阶段绑定，先保存设置再重新加载。
	const splash = page.locator('#splash > div[link="guozhan"]');
	await page.goto(origin);
	await splash.waitFor();
	await page.evaluate(async () => {
		const { game, lib } = await import("/noname.js");
		game.saveConfig("phonelayout", true);
		game.saveConfig("version", lib.version);
		game.saveConfig("keep_awake", true);
		await new Promise(resolve => game.saveConfig("touchscreen", true, false, () => resolve(true)));
	});
	await page.reload();
	await splash.tap();
	await page.locator(".dialog .button.character").first().waitFor();
	await page.waitForFunction(() => window.noSleep);
	const menu = page.locator("#roundmenu");
	await menu.waitFor();
	const box = await menu.boundingBox();
	const session = await page.context().newCDPSession(page);
	const dx = 80;
	for (const [type, offset] of [["touchStart", 0], ["touchMove", dx], ["touchEnd", 0]]) {
		const touch = { x: box.x + box.width / 2 + offset, y: box.y + box.height / 2 };
		await session.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [touch] });
	}
	assert.equal((await menu.boundingBox()).x, box.x + 80);
	assert.equal(await page.evaluate(() => requests), 1);
	await page.evaluate(async () => {
		const { lib } = await import("/noname.js");
		const setting = lib.configMenu.general.config.keep_awake;
		setting.onclick(false);
		setting.onclick(true);
	});
	await menu.tap();
	await page.waitForFunction(() => window.noSleep.enabled);
	await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
	await page.waitForFunction(() => requests === 3 && !window.noSleep.enabled);
	await page.evaluate(async () => {
		const { lib } = await import("/noname.js");
		lib.configMenu.general.config.keep_awake.onclick(false);
	});
	assert.equal(await page.evaluate(() => releases), 1);
	assert.deepEqual(await page.evaluate(async () => {
		const { _status, lib } = await import("/noname.js");
		return [_status.event.name, _status.event.parent.name, lib.config.roundmenu_transform, reports];
	}), ["chooseButton", "chooseCharacter", [80, 0], []]);
	assert.deepEqual(errors, []);
	console.log("选将拖动菜单、常亮权限拒绝、重新开启与前台恢复通过");
} finally {
	await browser.close();
}
