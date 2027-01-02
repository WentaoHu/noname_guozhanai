import assert from "node:assert/strict";
import { launchBrowser, origin, serveGuozhan } from "./harness/browser.mjs";

async function checkLayout(page, menu, width, height, chapter) {
	await page.setViewportSize({ width, height });
	await menu
		.locator("nav button")
		.nth(chapter - 1)
		.click();
	const result = await menu.evaluate(async dialog => {
		const images = [...dialog.querySelectorAll(".preview img")];
		await Promise.all(images.map(image => image.decode()));
		const rect = selector => dialog.querySelector(selector).getBoundingClientRect();
		const button = rect(".primary");
		const article = dialog.querySelector(".lesson article");
		return {
			separated: images.every(image => image.getBoundingClientRect().bottom <= rect("ol").top),
			readable: article.scrollWidth <= article.clientWidth && rect("article").bottom <= button.top,
			reachable: button.bottom <= innerHeight && button.right <= innerWidth && button.left >= 0,
		};
	});
	assert.deepEqual(result, { separated: true, readable: true, reachable: true }, width + " × " + height + " chapter " + chapter);
}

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
	// 1323 × 1006 display at 150% scaling, plus narrow and landscape touch layouts.
	for (const args of [
		[882, 671, 1],
		[882, 671, 6],
		[1366, 768, 10],
		[320, 568, 10],
		[390, 844, 1],
		[844, 390, 6],
	]) {
		await checkLayout(page, menu, ...args);
	}
	await menu.locator("nav button").first().tap();
	await menu.locator(".primary").tap();
	const player = page.locator(".player.lesson-focus");
	await player.tap();
	await page.locator(".skill-reader-close.lesson-focus").waitFor();
	assert.deepEqual(await page.locator(".guozhan-skill-list > p").allTextContents(), ["教学1无可用技能", "教学1无可用技能"]);
	await page.locator(".skill-reader-close.lesson-focus").tap();
	await player.waitFor();
	assert.deepEqual(
		await player.evaluate(node => {
			const style = getComputedStyle(node);
			return [style.animationName, style.animationIterationCount, node.name1];
		}),
		["lesson-pulse", "infinite", "gz_xiahoudun"]
	);
	await player.tap();
	await page.locator(".card.lesson-focus").tap();
	await page.locator(".lesson-return.lesson-focus").tap();
	await guide.locator("footer .lesson-focus").filter({ hasText: "查看记录" }).tap();
	await page.waitForFunction(async () => !(await import("/noname.js"))._status.pausing);
	await page.locator(".pausedbg .lesson-return.lesson-focus").tap();
	await guide.locator("footer .lesson-focus").filter({ hasText: "下一节" }).waitFor();
	await guide.getByText("‹ 目录").tap();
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
	await guide.locator("footer .lesson-focus").filter({ hasText: "下一节" }).tap();
	await guide.getByText(/用【闪】|打出【闪】/).waitFor();
	await page.locator(".card.lesson-focus").tap();
	await page.locator("#control .lesson-focus").filter({ hasText: "确定" }).waitFor();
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
