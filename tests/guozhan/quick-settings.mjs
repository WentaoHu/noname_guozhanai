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
	const panel = page.locator(".gz-settings[open]");
	const tap = text => panel.getByText(text, { exact: true }).tap();
	await page.goto(origin);
	await splash.waitFor();
	await page.evaluate(async () => {
		const { game, lib } = await import("/noname.js");
		game.saveConfig("version", lib.version);
		game.saveConfig("phonelayout", true);
		await new Promise(resolve => game.saveConfig("touchscreen", true, false, resolve));
	});
	await page.reload();
	await page.locator(".adjust").tap();
	await panel.locator("select").first().selectOption("6");
	await tap("完成");
	await page.locator(".home-settings").tap();
	await tap("显示与操作");
	await panel.locator("select").first().selectOption("fast");
	await tap("完成");
	await page.getByRole("button", { name: "牌堆", exact: true }).tap();
	await page.locator('input[name="deck"]').last().check();
	await page.locator(".deck-panel header button").tap();
	assert.match(await splash.innerText(), /6 人 · 汉晋应变/);
	await page.reload();
	await splash.waitFor();
	assert.match(await splash.innerText(), /6 人 · 汉晋应变/);
	await splash.tap();
	const character = page.locator(".dialog .button.character.selectable").first();
	await character.waitFor();
	assert.deepEqual(await page.evaluate(async () => {
		const { game, lib } = await import("/noname.js");
		return [game.players.length, lib.config.game_speed];
	}), [6, "fast"]);

	const menu = page.locator("#roundmenu");
	await menu.tap();
	await panel.locator('input[type="range"]').first().fill("3");
	await tap("国战规则");
	assert.ok((await panel.locator("article").innerText()).length > 50);
	await tap("返回");
	await tap("继续游戏");
	await panel.waitFor({ state: "hidden" });
	await character.tap();
	await page.locator(".dialog .button.character.selected").first().waitFor();
	await menu.tap();
	await tap("高级设置");
	await tap("旧版菜单");
	await page.locator(".menu-container:not(.hidden) .menu-tab").first().waitFor();
	assert.deepEqual(await page.evaluate(async () => {
		const { lib, _status } = await import("/noname.js");
		return [lib.config.volumn_audio, _status.paused2];
	}), [3, true]);
	await page.close();

	// 桌面端的「选项」按钮走系统栏点击路径，需覆盖真实鼠标事件冒泡。
	const desktop = await browser.newPage({ viewport: { width: 1440, height: 900 } });
	desktop.on("pageerror", error => errors.push(error.message));
	desktop.on("dialog", async dialog => {
		if (dialog.message().includes("返回主屏")) await dialog.accept();
		else await dialog.dismiss();
	});
	await serveGuozhan(desktop);
	await desktop.addInitScript(() => localStorage.setItem("gplv3_noname_alerted", "true"));
	await desktop.goto(origin);
	const start = desktop.locator('#splash > div[link="guozhan"]');
	await start.waitFor();
	await desktop.evaluate(async () => {
		const { game, lib } = await import("/noname.js");
		game.saveConfig("version", lib.version);
	});
	await start.click();
	await desktop.locator(".menu-container.hidden").first().waitFor({ state: "attached" });
	await desktop.getByText("选项", { exact: true }).first().click();
	await desktop.locator(".gz-settings[open]").getByText("返回主屏", { exact: true }).click();
	await start.waitFor();
	assert.deepEqual(errors, []);
	console.log("主屏规则、牌堆与速度保存、触屏开局、快捷菜单、继续选将和旧版菜单通过");
} finally {
	await browser.close();
}
