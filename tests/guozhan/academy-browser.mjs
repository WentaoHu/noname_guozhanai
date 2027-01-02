import assert from "node:assert/strict";
import { launchBrowser, origin, serveGuozhan } from "./harness/browser.mjs";

const browser = await launchBrowser();
try {
	const errors = [];
	const page = await browser.newPage({ hasTouch: true, viewport: { width: 844, height: 390 } });
	page.setDefaultTimeout(40000);
	page.on("pageerror", error => errors.push(error.message));
	page.on("dialog", dialog => dialog.dismiss());
	await serveGuozhan(page);
	await page.addInitScript(() => localStorage.setItem("gplv3_noname_alerted", "true"));
	await page.goto(origin);
	const home = page.locator('#splash [aria-label="教学"]');
	await home.waitFor();
	await page.evaluate(async () => {
		const { game, lib } = await import("/noname.js");
		game.saveConfig("version", lib.version);
		game.saveConfig("player_number", "6", "guozhan");
		await new Promise(resolve => game.saveConfig("touchscreen", true, false, resolve));
	});
	await page.reload();
	await home.tap();
	const menu = page.locator(".academy[open]");
	const guide = page.locator("#gz-academy");
	await menu
		.getByText(/杀与闪/)
		.first()
		.tap();
	await menu.locator(".primary").tap();
	await guide.getByText("手册", { exact: true }).tap();
	await guide.getByText("返回牌桌").tap();
	await page.locator(".card.lesson-focus").tap();
	await page.locator(".player.lesson-focus").tap();
	await page.locator("#control .lesson-focus").tap();
	await guide.getByText(/下一节/).tap();
	await guide.getByText(/用【闪】|打出【闪】/).waitFor();
	await guide.getByText("‹ 目录").tap();
	await menu.getByText(/继续第 2 节/).waitFor();
	assert.equal(await page.evaluate(async () => (await import("/noname.js")).get.config("player_number", "guozhan")), "6");
	await menu.getByText(/返回首页/).tap();
	await home.waitFor();
	assert.deepEqual(errors, []);
	console.log("触屏教学入口、手册、选牌与目标、真实攻击、跨节续学及人数配置隔离通过");
} finally {
	await browser.close();
}
