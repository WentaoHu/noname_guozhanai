import assert from "node:assert/strict";
import { launchBrowser, origin, serveGuozhan } from "./harness/browser.mjs";

const browser = await launchBrowser();
try {
	const page = await browser.newPage({
		hasTouch: true,
		isMobile: true,
		viewport: { width: 390, height: 844 },
		serviceWorkers: "block",
	});
	await serveGuozhan(page);
	await page.addInitScript(() => {
		localStorage.setItem("gplv3_noname_alerted", "true");
		window.copies = [];
		Object.defineProperty(navigator, "clipboard", { value: { writeText: async text => window.copies.push(text) } });
	});
	page.on("dialog", dialog => dialog.dismiss());
	await page.goto(origin);
	const splash = page.locator('#splash > div[link="guozhan"]');
	await splash.waitFor();
	await page.evaluate(async () => {
		const { game, lib } = await import("/noname.js");
		game.saveConfig("phonelayout", true);
		game.saveConfig("version", lib.version);
		await new Promise(resolve => game.saveConfig("touchscreen", true, false, resolve));
	});
	await page.reload();
	await splash.tap();
	await page.locator(".dialog .button.character").first().waitFor();
	await page.evaluate(async () => {
		const { game, lib, ui, _status } = await import("/noname.js");
		lib.configOL.bannedcards = [];
		_status.connectMode = true;
		ui.sidebar.replaceChildren();
		function appendLogs(prefix, count) {
			for (let n = 1; n <= count; n++) {
				const entry = document.createElement("div");
				entry.textContent = prefix + n;
				ui.sidebar.prepend(entry);
			}
		}
		appendLogs("异常前出牌 ", 65);
		const event = new lib.element.GameEvent("chooseToUse", false);
		event.player = game.me;
		event.selectTarget = [1, 1];
		event.filterTarget = function brokenTargetFilter() {
			throw new ReferenceError("模拟联机目标过滤器故障");
		};
		_status.eventManager.setStatusEvent(event, true);
		let failure;
		try {
			game.Check.target(event, false);
		} catch (error) {
			failure = error;
		}
		if (!failure) throw Error("测试未触发选目标异常");
		const pending = window.onerror(failure.message, undefined, undefined, undefined, failure);
		// 在堆栈定位完成前模拟超时托管，盖过整个普通日志窗口。
		_status.auto = true;
		event.name = "afterTimeout";
		appendLogs("托管后出牌 ", 75);
		_status.eventManager.popStatusEvent();
		await pending;
		_status.auto = false;
	});

	const popup = page.locator("dialog.noname-error-dialog");
	const report = await popup.locator("textarea").inputValue();
	assert.match(report, /event\.name: chooseToUse/);
	assert.match(report, /构建提交: [a-f0-9]{40}/);
	assert.match(report, /选择回调: filterTarget[\s\S]+brokenTargetFilter/);
	assert.match(report, /原始调用栈[\s\S]+模拟联机目标过滤器故障/);
	assert.match(report, /异常前最近 60 条出牌记录\n异常前出牌 6\n/);
	assert.ok(report.endsWith("异常前出牌 65"));
	assert.doesNotMatch(report, /托管后出牌|afterTimeout/);
	await popup.getByText("复制崩溃现场", { exact: true }).tap();
	await popup.getByText("关闭", { exact: true }).tap();
	await page.evaluate(async () => {
		const { ui, _status } = await import("/noname.js");
		_status.gameStarted = true;
		ui.pause.classList.remove("hidden");
		ui.click.pause();
	});
	const actions = page.locator(".pausedbg .game-log-actions");
	const recent = actions.getByText("复制最近60条", { exact: true });
	const bounds = await recent.boundingBox();
	assert.ok(bounds && bounds.x > 195 && bounds.x + bounds.width <= 390 && bounds.y > 250, "复制按钮应出现在竖屏右侧可触达区域");
	await recent.tap();
	await actions.getByText("复制崩溃现场", { exact: true }).tap();
	const copies = await page.evaluate(() => window.copies);
	assert.equal(copies[0], report);
	assert.equal(copies[1], Array.from({ length: 60 }, (_, index) => "托管后出牌 " + (16 + index)).join("\n"));
	assert.equal(copies[2], report);

	await page.evaluate(async () => {
		const { lib } = await import("/noname.js");
		lib.config.debug = false;
		const caught = new lib.element.GameEvent("onlineCaughtError", false);
		// 此探针独立执行，主对局此时仍在等待选将。
		caught.waitNext = async () => {};
		caught.setContent(async event => {
			event.finish();
			throw new Error("模拟事件循环捕获的联机异常");
		});
		await caught.loop();
		navigator.clipboard.writeText = async () => { throw new DOMException("Clipboard denied", "NotAllowedError"); };
	});
	assert.equal(await popup.isVisible(), false, "内部捕获的联机异常不应自动打开弹窗");
	try {
		await actions.getByText("复制崩溃现场", { exact: true }).tap({ timeout: 5000 });
	} catch (error) {
		throw new Error(await popup.locator("textarea").inputValue(), { cause: error });
	}
	const fallback = await popup.locator("textarea").inputValue();
	assert.match(fallback, /event\.name: onlineCaughtError/);
	assert.match(fallback, /原始调用栈[\s\S]+模拟事件循环捕获的联机异常/);
	assert.ok(fallback.endsWith("托管后出牌 75"));
	console.log("PASS 竖屏右侧复制、实时日志、报错瞬间快照及无剪贴板权限时的回看");
} finally {
	await browser.close();
}
