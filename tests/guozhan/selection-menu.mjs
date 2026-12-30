import assert from "node:assert/strict";
import { launchBrowser, origin, serveGuozhan } from "./harness/browser.mjs";

const browser = await launchBrowser();
try {
	const page = await browser.newPage({ hasTouch: true, viewport: { width: 844, height: 390 } });
	page.setDefaultTimeout(10000);
	const errors = [];
	page.on("pageerror", error => errors.push(error.message));
	page.on("dialog", async dialog => {
		if (!dialog.message().includes("是否切换到触屏模式")) errors.push(dialog.message());
		await dialog.dismiss();
	});
	await serveGuozhan(page);
	await page.addInitScript(() => localStorage.setItem("gplv3_noname_alerted", "true"));
	const splash = page.locator('#splash > div[link="guozhan"]');
	await page.goto(origin);
	await splash.waitFor();
	await page.evaluate(async () => {
		const { game, lib } = await import("/noname.js");
		game.saveConfig("phonelayout", true);
		game.saveConfig("version", lib.version);
		game.saveConfig("remember_round_button", true);
		game.saveConfig("roundmenu_transform", [80, 40]);
		await new Promise(resolve => game.saveConfig("touchscreen", true, false, () => resolve(true)));
	});
	await page.reload();
	await splash.tap();
	await page.locator(".dialog .button.character").first().waitFor();
	const menu = page.locator("#roundmenu");
	const session = await page.context().newCDPSession(page);
	for (const [width, height] of [[844, 390], [390, 844]]) {
		await page.setViewportSize({ width, height });
		await page.waitForFunction(portrait => document.querySelector("#window").classList.contains("guozhan-portrait") === portrait, width < height);
		await page.waitForFunction(() => document.querySelector("#roundmenu").getBoundingClientRect().width >= 43.9);
		const box = await menu.boundingBox();
		assert.ok(box.x >= 0 && box.x < 50 && box.y >= 0 && box.y < 90);
		assert.ok(box.width >= 43.9 && box.height >= 43.9);
		const start = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
		for (const [type, touchPoints] of [["touchStart", [start]], ["touchMove", [{ ...start, x: start.x + 80 }]], ["touchEnd", []]]) {
			await session.send("Input.dispatchTouchEvent", { type, touchPoints });
		}
		assert.deepEqual(await menu.boundingBox(), box);
		assert.equal(await page.locator("#shortcut.hidden").count(), 1);
	}
	await menu.tap();
	await page.locator("#shortcut:not(.hidden)").waitFor();
	await page.locator("#shortcut").tap({ position: { x: 12, y: 180 } });
	await page.locator("#shortcut.hidden").waitFor({ state: "attached" });
	await page.locator(".dialog .button.character.selectable").first().tap({ timeout: 3000 });
	await page.locator(".dialog .button.character.selected").first().waitFor({ timeout: 3000 });
	// 模拟选将结束，检查对局中原先保存的位置。
	await page.evaluate(async () => {
		const { ui } = await import("/noname.js");
		ui.arena.classList.remove("choose-character");
	});
	await page.waitForFunction(async () => {
		const { ui } = await import("/noname.js");
		return getComputedStyle(ui.roundmenu).transform === "matrix(1, 0, 0, 1, 80, 40)";
	}, null, { timeout: 3000 });
	assert.deepEqual(errors, []);
	console.log("选将菜单横竖屏定位、滑动防误触、轻点打开和对局位置恢复通过");
} finally {
	await browser.close();
}
