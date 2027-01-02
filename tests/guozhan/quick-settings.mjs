/* global document, localStorage */
import { log } from "node:console";
import assert from "node:assert/strict";
import { launchBrowser, origin, serveGuozhan } from "./harness/browser.mjs";

// 无论菜单内容有多长，按钮都要在打开时可见并能直接点到。
async function checkQuickMenu(panel) {
	const layout = await panel.evaluate(dialog => {
		const controls = [...dialog.querySelectorAll("button, label")];
		const rects = controls.map(el => el.getBoundingClientRect());
		const inaccessible = controls.filter((el, index) => {
			const r = rects[index];
			const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
			return !el.contains(hit) || rects.slice(index + 1).some(other =>
				other.left < r.right && other.right > r.left && other.top < r.bottom && other.bottom > r.top
			);
		});
		const main = dialog.querySelector("main");
		return [main.scrollHeight - main.clientHeight, main.scrollWidth - main.clientWidth, inaccessible.map(el => el.innerText)];
	});
	const { width, height } = panel.page().viewportSize();
	assert.deepEqual(layout, [0, 0, []], `${width}×${height} 快捷菜单`);
}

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
	// 从真实触屏入口切换样式，验证手机旋转、热区和刷新后的偏好。
	const appearance = page.getByRole("button", { name: "界面设置", exact: true });
	for (const [style, name] of [["style1", "武将竖牌"], ["style2", "铁骑方阵"]]) {
		await appearance.tap();
		await panel.locator(".styles img").evaluateAll(images => Promise.all(images.map(image => image.decode())));
		await panel.getByRole("button", { name }).tap();
		assert.equal(await splash.evaluate(card => card.parentElement.dataset.splash_style), style);
		await tap("完成");
		await page.reload();
		await splash.waitFor();
		assert.equal(await splash.evaluate(card => card.parentElement.dataset.splash_style), style);
		for (const [width, height] of [[320, 568], [393, 852], [844, 390]]) {
			await page.setViewportSize({ width, height });
			await splash.evaluate(card => Promise.all(card.getAnimations({ subtree: true }).map(animation => animation.finished)));
			const result = await splash.evaluate(card => {
				const root = card.parentElement;
				const tiles = [...root.querySelectorAll(":scope > div[role=button]")].map(node => node.getBoundingClientRect());
				const title = card.querySelector(".splashtext").getBoundingClientRect();
				const rules = card.querySelector(".adjust").getBoundingClientRect();
				const settings = root.querySelector(".home-settings").getBoundingClientRect();
				return {
					visible: tiles.every(box => box.x >= 0 && box.y >= 0 && box.right <= innerWidth && box.bottom <= innerHeight),
					columns: new Set(tiles.slice(0, 4).map(box => box.left)).size,
					tappable: rules.height >= 44 && rules.width >= 92 && settings.height >= 44 && rules.top >= title.bottom,
					cover: card.querySelector(".avatar").style.backgroundImage,
				};
			});
			assert.equal(result.visible && result.tappable, true, style + " " + width);
			assert.equal(result.columns, width < height ? 2 : 4);
			assert.ok(result.cover.includes("/" + style + "/guozhan.jpg"));
		}
	}
	await page.setViewportSize({ width: 393, height: 852 });
	await page.locator(".adjust").tap();
	const matchSettings = page.getByRole("dialog", { name: "对局设置" });
	const done = matchSettings.getByRole("button", { name: "完成" });
	await matchSettings.getByRole("combobox", { name: "对局人数" }).selectOption("6");
	await matchSettings.getByRole("combobox", { name: "候选武将数" }).selectOption("5");
	for (const [width, height] of [[320, 568], [844, 390], [1024, 768], [1440, 900]]) {
		await page.setViewportSize({ width, height });
		for (const tab of ["武将", "卡牌", "模式"]) {
			await matchSettings.getByRole("button", { name: tab, exact: true }).tap();
			const fits = await matchSettings.evaluate(dialog => {
				const main = dialog.querySelector("main");
				const footer = dialog.querySelector("footer button");
				const r = footer.getBoundingClientRect();
				return {
					scroll: main.scrollWidth - main.clientWidth, available: main.clientHeight > 0,
					inView: r.bottom <= innerHeight + 1, touchSize: r.height >= 44,
					reachable: footer.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)),
				};
			});
			assert.deepEqual(fits, { scroll: 0, available: true, inView: true, touchSize: true, reachable: true }, width + " " + tab);
		}
	}
	await done.tap();
	await page.setViewportSize({ width: 844, height: 390 });
	await page.locator(".home-settings").tap();
	await tap("高级设置");
	await tap("国战规则");
	await panel.locator("article").waitFor();
	assert.ok(await panel.locator("article > div").evaluateAll(titles =>
		titles.length > 0 && titles.every(title => title.getBoundingClientRect().bottom <= title.nextElementSibling.getBoundingClientRect().top)
	));
	assert.ok((await panel.locator("article").innerText()).length > 50);
	assert.equal(await panel.locator("main").evaluate(main => {
		main.scrollTop = main.scrollHeight;
		return main.scrollTop > 0 && main.scrollWidth <= main.clientWidth;
	}), true);
	await tap("新手手册 · 常用牌和联机");
	assert.ok(await panel.locator("main.book article").count() > 0);
	await tap("返回");
	assert.equal(await panel.getByRole("heading", { name: "国战规则" }).count(), 1);
	await tap("返回");
	assert.equal(await panel.getByRole("heading", { name: "高级设置" }).count(), 1);
	await tap("返回");
	await tap("显示与操作");
	const effects = panel.getByRole("switch", { name: "游戏特效" });
	assert.equal(await effects.isChecked(), true);
	await effects.tap();
	assert.equal(await page.evaluate(async () => (await import("/noname.js")).lib.config.animation), false);
	await panel.getByRole("combobox", { name: /^游戏速度/ }).selectOption("fast");
	const interval = panel.getByRole("combobox", { name: /^电脑出牌间隔/ });
	assert.equal(await interval.inputValue(), "standard");
	const bar = panel.getByRole("switch", { name: "显示中央文字条" });
	assert.equal(await bar.isChecked(), true);
	assert.equal(await interval.evaluate(el => el.closest("label").nextElementSibling.innerText.trim()), "显示中央文字条");
	await bar.tap();
	await interval.selectOption("medium");
	await tap("背景");
	const [background] = await panel.locator("select").first().selectOption({ index: 1 });
	await tap("手牌");
	await panel.locator("select").first().selectOption("wood");
	await panel.locator("select").nth(2).selectOption("oblong");
	assert.equal(await panel.locator(".hand.oblong .card").count(), 4);
	const [back] = await panel.locator("select").nth(1).selectOption({ index: 0 });
	// 首次打开时先暂停预览的样式响应，独立立绘请求也暂不可用。
	const portraitRequests = /\/image\/guozhan\/character\/gz_(caocao|guanyu|huanggai|liubei|simayi|sunquan|zhangfei|zhaoyun|zhouyu)\.jpg$/;
	const blockPortrait = route => route.abort();
	await page.route(portraitRequests, blockPortrait);
	let releasePreviewCss;
	const delayedPreviewCss = new Promise(resolve => { releasePreviewCss = resolve; });
	const baseCss = "**/layout/default/layout.css";
	const delayPreviewCss = async route => {
		if (route.request().frame().parentFrame()) await delayedPreviewCss;
		await route.fallback();
	};
	await page.route(baseCss, delayPreviewCss);
	try {
		await tap("武将");
		await panel.getByText("加载双将预览…", { exact: true }).waitFor();
		assert.equal(await panel.locator(".general-preview iframe").isVisible(), false);
	} finally {
		releasePreviewCss();
	}
	await panel.locator(".general-preview iframe").waitFor();
	await page.unroute(baseCss, delayPreviewCss);
	const seats = await panel.locator(".display-preview .seats img").evaluateAll(images => Promise.all(images.map(async image => {
		await image.decode();
		return [image.alt, image.src];
	})));
	assert.equal(seats.length, 9);
	assert.equal(new Set(seats.map(([, src]) => src)).size, 9);
	const samplePortraits = Object.fromEntries(seats);
	await panel.locator("select").first().selectOption("wood");
	await panel.locator("select").nth(1).selectOption("gold");

	const layout = panel.locator("label").filter({ hasText: "布局" }).locator("select");
	const layouts = await page.evaluate(async () => {
		const { lib } = await import("/noname.js");
		return Object.keys(lib.configMenu.appearence.config.layout.item);
	});
	assert.deepEqual(await layout.locator("option").evaluateAll(items => items.map(item => item.value)), layouts);
	const playerPreview = panel.locator(".general-preview iframe");
	for (const style of layouts) {
		await layout.selectOption(style);
		await panel.locator('.display-preview[data-layout="' + style + '"]').waitFor();
		await page.waitForFunction(layout => {
			const frame = document.querySelector(".general-preview iframe.ready");
			const preview = frame?.contentDocument;
			const sheet = preview?.querySelector('link[href$="/' + layout + '/layout.css"]')?.sheet;
			const rect = preview?.querySelector('.player[data-position="0"]')?.getBoundingClientRect();
			return sheet && rect?.width > 0 && rect?.height > 0 &&
				rect.top >= 0 && rect.bottom <= frame.clientHeight &&
				rect.left >= 0 && rect.right <= frame.clientWidth;
		}, style);
		const pair = await playerPreview.evaluate(async frame => {
			const doc = frame.contentDocument;
			const player = doc.querySelector('.player[data-position="0"]');
			const [main, deputy] = player.querySelectorAll(".avatar, .avatar2");
			const portraits = await Promise.all([main, deputy].map(async portrait => {
				const style = doc.defaultView.getComputedStyle(portrait);
				const image = doc.createElement("img");
				image.src = style.backgroundImage.slice(5, -2);
				await image.decode();
				return [image.src, style.backgroundSize];
			}));
			return {
				portraits,
				names: [...player.querySelectorAll(".name")].map(name => name.textContent),
				stacked: deputy.offsetTop > main.offsetTop && deputy.offsetLeft === main.offsetLeft,
				sideBySide: deputy.offsetLeft > main.offsetLeft && deputy.offsetTop === main.offsetTop,
			};
		});
		assert.deepEqual(pair.portraits, [[samplePortraits["关羽"], "cover"], [samplePortraits["张飞"], "cover"]]);
		assert.deepEqual(pair.names, ["关羽", "张飞"]);
		assert.equal(style === "long2" ? pair.stacked : pair.sideBySide, true, style);
		const table = await panel.locator(".seats").evaluate(table => {
			const bounds = table.getBoundingClientRect();
			const seats = [...table.querySelectorAll("[data-seat]")];
			const boxes = seats.map(seat => seat.getBoundingClientRect());
			const fits = boxes.every(box => box.width > 0 && box.height > 0 &&
				box.left >= bounds.left - 1 && box.right <= bounds.right + 1 &&
				box.top >= bounds.top - 1 && box.bottom <= bounds.bottom + 1);
			const overlaps = boxes.some((box, i) => boxes.slice(i + 1).some(other =>
				box.left < other.right - 1 && box.right > other.left + 1 &&
				box.top < other.bottom - 1 && box.bottom > other.top + 1
			));
			return [seats.length, fits, overlaps];
		});
		assert.deepEqual(table, [8, true, false], style);
	}
	await layout.selectOption("long2");
	await panel.locator('.display-preview[data-layout="long2"] .seats').waitFor();
	await layout.selectOption("mobile");
	await page.waitForFunction(async () => {
		const { ui } = await import("/noname.js");
		return ui.css.layout.href.endsWith("/mobile/layout.css") && !!ui.css.layout.sheet;
	});
	await page.unroute(portraitRequests, blockPortrait);
	await tap("完成");
	await page.getByRole("button", { name: "牌堆", exact: true }).tap();
	await page.locator(".deck-panel").getByRole("button", { name: "牌堆设置" }).tap();
	await matchSettings.getByRole("button", { name: "汉晋应变", exact: true }).tap();
	await done.tap();
	assert.match(await splash.innerText(), /6 人 · 汉晋应变/);
	await page.reload();
	await splash.waitFor();
	assert.match(await splash.innerText(), /6 人 · 汉晋应变/);
	await splash.tap();
	const character = page.locator(".dialog .button.character.selectable").first();
	await character.waitFor();
	assert.deepEqual(await page.evaluate(async () => {
		const { game, lib } = await import("/noname.js");
		return [game.players.length, lib.config.game_speed, lib.config.ai_play_delay, lib.config.mode_config.guozhan.choice_num];
	}), [6, "fast", "medium", "5"]);

	assert.deepEqual(await page.evaluate(async () => {
		const { lib, ui } = await import("/noname.js");
		return [lib.config.image_background, lib.config.card_style, lib.config.cardback_style,
			lib.config.player_style, lib.config.border_style, ui.css.player_stylesheet.sheet.cssRules[0].style.backgroundImage.includes("wood.jpg")];
	}), [background, "wood", back, "wood", "gold", true]);

	assert.deepEqual(await page.evaluate(async () => {
		const { lib, game, ui } = await import("/noname.js");
		return [lib.config.layout, game.layout, ui.css.layout.href.endsWith("/mobile/layout.css"), ui.arena.classList.contains("mobile")];
	}), ["mobile", "mobile", true, true]);
	const menu = page.locator("#roundmenu");
	const expanded = page.locator("#system > .shown");
	await page.evaluate(async () => {
		const { lib } = await import("/noname.js");
		lib.config.round_menu_func = "system";
	});
	await menu.tap();
	assert.equal(await expanded.count(), 2);
	for (const [width, height] of [[844, 390], [1004, 443], [667, 375], [568, 320], [390, 844], [360, 740], [320, 568], [1024, 768], [1440, 900]]) {
		await page.setViewportSize({ width, height });
		await checkQuickMenu(panel);
	}
	await page.setViewportSize({ width: 844, height: 390 });
	await tap("操作设置");
	assert.equal(await effects.isChecked(), false);
	await effects.tap();
	assert.equal(await page.evaluate(async () => (await import("/noname.js")).lib.config.animation), true);
	assert.equal(await panel.getByRole("combobox", { name: /^游戏速度/ }).inputValue(), "fast");
	assert.equal(await interval.inputValue(), "medium");
	assert.equal(await bar.isChecked(), false);
	await bar.tap();
	assert.equal(await bar.isChecked(), true);
	assert.equal(await interval.inputValue(), "medium");
	assert.equal(await panel.getByText("武将", { exact: true }).count(), 0);
	await tap("返回");
	await panel.locator('input[type="range"]').first().fill("3");
	assert.equal(await panel.getByRole("button", { name: "国战规则" }).count(), 0);
	await tap("高级设置");
	assert.equal(await panel.getByRole("heading", { name: "高级设置" }).count(), 1);
	assert.equal(await panel.getByRole("button", { name: "国战规则" }).count(), 0);
	await page.keyboard.press("Escape");
	assert.equal(await panel.getByRole("heading", { name: "快捷菜单" }).count(), 1);
	await tap("继续游戏");
	await panel.waitFor({ state: "hidden" });
	await expanded.first().waitFor({ state: "detached" });
	await character.tap();
	await page.locator(".dialog .button.character.selected").first().waitFor();
	await menu.tap();
	await panel.waitFor();
	await page.keyboard.press("Escape");
	await panel.waitFor({ state: "hidden" });
	await expanded.first().waitFor({ state: "detached" });
	// 旋转回竖屏，选将时轻点圆钮应只打开一次菜单。
	await page.setViewportSize({ width: 390, height: 844 });
	await page.waitForFunction(() => document.querySelector("#window").classList.contains("guozhan-portrait"));
	await menu.tap();
	await page.touchscreen.tap(8, 10);
	await panel.waitFor({ state: "hidden" });
	await expanded.first().waitFor({ state: "detached" });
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
		// 首次打开新构建，上次进入的是联机，国战人数尚未写入本地模式配置。
		await new Promise(resolve => game.saveConfig("mode", "connect", false, resolve));
	});
	await desktop.reload();
	await start.waitFor();
	assert.match(await start.innerText(), /8 人/);
	assert.equal(await desktop.evaluate(async () => {
		const { lib } = await import("/noname.js");
		return lib.config.mode_config.guozhan.player_number;
	}), undefined);
	await start.click();
	await desktop.locator(".dialog .button.character.selectable").first().waitFor();
	assert.equal(await desktop.locator('#arena[data-number="8"] > .player').count(), 8);
	await desktop.locator(".menu-container.hidden").first().waitFor({ state: "attached" });
	await desktop.getByText("选项", { exact: true }).first().click();
	await desktop.locator(".gz-settings[open]").getByText("返回主屏", { exact: true }).click();
	await start.waitFor();
	assert.deepEqual(errors, []);
	log("国战双卡面、九种视口快捷菜单、主页布局保存与开局应用、系统栏收起、规则排版及旧版菜单通过");
} finally {
	await browser.close();
}
