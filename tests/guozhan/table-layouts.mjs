/* global document, innerWidth, innerHeight, localStorage */
import { log } from "node:console";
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
		await new Promise(resolve => game.saveConfig("touchscreen", true, false, () => resolve(true)));
	});
	await page.reload();
	await splash.waitFor();
	await page.evaluate(async () => {
		const { lib } = await import("/noname.js");
		lib.config.mode_config.guozhan.change_card = "once";
		lib.config.mode_config.guozhan.player_number = 8;
	});
	await splash.tap();
	await page.locator(".dialog .button.character").first().waitFor();
	await page.locator(".dialog .button.character.selectable").first().tap({ timeout: 3000 });
	await page.locator(".dialog .button.character.selected").first().waitFor({ timeout: 3000 });
	await page.locator(".dialog .button.character.selectable:not(.selected)").first().tap();
	await page.locator(".guozhan-selection-actions button.primary").tap();
	await page.getByText("是否使用手气卡？", { exact: true }).waitFor();
	await page.locator("#handcards1 .card").first().waitFor();

	const layouts = await page.evaluate(async () => {
		const { lib } = await import("/noname.js");
		return Object.keys(lib.configMenu.appearence.config.layout.item);
	});
	const viewports = [[1004, 443], [568, 320], [667, 375], [844, 390], [1280, 720], [1440, 900],
		[1024, 768], [390, 844], [360, 740], [768, 1024]];
	const players = page.locator("#arena > .player[data-position]");
	assert.equal(await players.count(), 8);
	for (const layout of layouts) {
		await page.evaluate(async key => {
			const { lib } = await import("/noname.js");
			lib.configMenu.appearence.config.layout.onclick(key);
		}, layout);
		await page.waitForFunction(async key => {
			const { ui } = await import("/noname.js");
			return ui.css.layout.href.endsWith("/" + key + "/layout.css") && !!ui.css.layout.sheet && !document.querySelector(".loading-screen");
		}, layout);
		for (const [width, height] of viewports) {
			await page.setViewportSize({ width, height });
			// 缩放、牌桌位置和手牌的 transform 先后变化，避免把旋转过程的中间帧当作最终布局。
			async function measure() {
				return players.evaluateAll((nodes, type) => {
					const boxes = nodes.map(node => node.getBoundingClientRect());
					const issues = [];
					if (boxes.length !== 8) issues.push("座位不足八个");
					if (type === "newlayout") {
						const me = nodes.find(node => node.dataset.position === "0").getBoundingClientRect();
						for (const card of document.querySelectorAll("#handcards1 .card, #handcards2 .card")) {
							const r = card.getBoundingClientRect();
							if (r.right > me.left + 1 && r.left < me.right - 1 && r.bottom > me.top && r.top < me.bottom) {
								issues.push("手牌遮挡自己的武将框");
							}
						}
					}
					for (const [i, box] of boxes.entries()) {
						const seat = nodes[i].dataset.position;
						if (box.width <= 0 || box.height <= 0 || box.left < -1 || box.top < -1 || box.right > innerWidth + 1 || box.bottom > innerHeight + 1) {
							issues.push(seat + " 号位越界 " + [box.left, box.top, box.right, box.bottom].map(Math.round).join(","));
						}
						for (let j = 0; j < i; j++) {
							const other = boxes[j];
							const w = Math.min(box.right, other.right) - Math.max(box.left, other.left);
							const h = Math.min(box.bottom, other.bottom) - Math.max(box.top, other.top);
							if (w > 1 && h > 1) issues.push(seat + " 与 " + nodes[j].dataset.position + " 重叠 " + w + " × " + h);
						}
					}
					return issues;
				}, layout);
			}
			await page.waitForFunction(async ([width, height]) => {
				const { ui } = await import("/noname.js");
				return !ui._updatexr && Math.abs(ui.arena.getBoundingClientRect().width - width * 0.94) < 2 &&
					Math.abs(document.body.getBoundingClientRect().height - height) < 2;
			}, [width, height]);
			let issues = await measure();
			for (let retry = 0; issues.length && retry < 8; retry++) {
				await page.waitForTimeout(150);
				issues = await measure();
			}
			assert.deepEqual(issues, [], layout + " " + width + "×" + height + " " + issues.join("，"));
		}
	}
	assert.deepEqual(errors, []);
	log("国战八人局 " + layouts.length + " 种布局 × " + viewports.length + " 种视口，武将框均无重叠及越界");
} finally {
	await browser.close();
}
