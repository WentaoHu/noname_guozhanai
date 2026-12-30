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
	await splash.waitFor();
	await page.evaluate(async () => {
		const { lib } = await import("/noname.js");
		lib.config.mode_config.guozhan.free_choose = true;
		lib.config.mode_config.guozhan.change_card = "once";
		lib.config.mode_config.guozhan.player_number = 8;
	});
	await splash.tap();
	await page.locator(".dialog .button.character").first().waitFor();
	const candidates = page.locator("#arena.choose-character .dialog:not(.removing):visible .button.character");
	async function checkBadges() {
		const cards = await candidates.evaluateAll(async nodes => {
			const { get } = await import("/noname.js");
			return nodes.map(node => ({
				id: node.link,
				commander: Boolean(get.guozhanCommanderInfo(node.link)),
				badges: Array.from(node.querySelectorAll(".commander-badge"), badge => badge.textContent),
			}));
		});
		assert.ok(cards.length);
		for (const card of cards) assert.deepEqual(card.badges, card.commander ? ["统领"] : [], card.id);
	}
	await checkBadges();
	await page.getByRole("button", { name: "自由选将" }).tap();
	await page.getByRole("button", { name: "返回候选" }).waitFor();
	await candidates.locator(".commander-badge").first().waitFor();
	await checkBadges();
	await page.getByRole("button", { name: "返回候选" }).tap();
	await page.getByRole("button", { name: "自由选将" }).waitFor();
	await checkBadges();
	const menu = page.locator("#roundmenu");
	const session = await page.context().newCDPSession(page);
	async function checkPosition(width, height) {
		await page.setViewportSize({ width, height });
		await page.waitForFunction(portrait => document.querySelector("#window").classList.contains("guozhan-portrait") === portrait, width < height);
		await page.waitForFunction(w => Math.abs(document.querySelector("#arena").getBoundingClientRect().width - w * 0.94) < 2, width);
		// 旋转时竞技区和手牌区会分别过渡到新位置。
		await page.waitForFunction(() => ["#arena", "#me", "#roundmenu"].every(selector =>
			document.querySelector(selector).getAnimations().every(animation => !(animation instanceof CSSTransition))
		));
		const box = await menu.boundingBox();
		assert.ok(box.width >= 43.9 && box.height >= 43.9);
		const hand = await page.locator("#me").boundingBox();
		assert.ok(width - box.x - box.width >= 0 && width - box.x - box.width < width * 0.08);
		const gap = hand.y - box.y - box.height;
		assert.ok(gap > 0 && gap < 16, `菜单与手牌区的间距异常 ${width} × ${height}，间距 ${gap}px`);
		const overlap = await page.locator("#arena > .player, #handcards1 .card, #control .control, .guozhan-selection-actions, .dialog .button.character").evaluateAll((nodes, menu) =>
			nodes.some(node => {
				const rect = node.getBoundingClientRect();
				return rect.left < menu.x + menu.width && rect.right > menu.x && rect.top < menu.y + menu.height && rect.bottom > menu.y;
			}), box);
		assert.equal(overlap, false);
		return box;
	}
	for (const [width, height] of [[844, 390], [390, 844]]) {
		const box = await checkPosition(width, height);
		const start = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
		for (const [type, touchPoints] of [["touchStart", [start]], ["touchMove", [{ ...start, x: start.x - 80 }]], ["touchEnd", []]]) {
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
	await page.locator(".dialog .button.character.selectable:not(.selected)").first().tap();
	await page.locator(".guozhan-selection-actions button.primary").tap();
	await page.getByText("是否使用手气卡？", { exact: true }).waitFor();
	await page.locator("#handcards1 .card").first().waitFor();
	await checkPosition(390, 844);
	await menu.tap();
	await page.getByRole("button", { name: "继续游戏" }).tap();
	await page.waitForFunction(() => [...document.querySelectorAll("#system > div")].every(bar => bar.getBoundingClientRect().bottom <= 0));
	await page.getByText("是否使用手气卡？", { exact: true }).waitFor();
	await checkPosition(667, 375);
	await menu.tap();
	await page.locator("#shortcut:not(.hidden)").waitFor();
	assert.deepEqual(await page.evaluate(async () => (await import("/noname.js")).lib.config.roundmenu_transform), [80, 40]);
	assert.deepEqual(errors, []);
	console.log("国战横竖屏选将和手气卡阶段的菜单定位、滑动防误触与轻点打开通过");
} finally {
	await browser.close();
}
