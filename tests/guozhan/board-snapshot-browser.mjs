import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { launchBrowser, origin, serveGuozhan } from "./harness/browser.mjs";

const browser = process.env.HARNESS_BROWSER_EXECUTABLE
	? await chromium.launch({ executablePath: process.env.HARNESS_BROWSER_EXECUTABLE, args: ["--mute-audio"] })
	: await launchBrowser();
try {
	const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: "block" });
	const errors = [];
	page.on("pageerror", error => errors.push(error.message));
	page.on("console", message => {
		if (message.text().startsWith("无法记录 AI 出牌前的场上状况")) errors.push(message.text());
	});
	await serveGuozhan(page, "harness/board-snapshot.mjs");
	await page.addInitScript(() => {
		localStorage.setItem("gplv3_noname_alerted", "true");
		Object.defineProperty(navigator, "clipboard", { configurable: true, value: {
			async writeText(text) {
				if (window.blockClipboard) throw Error("Clipboard denied");
				window.copiedText = text;
			},
		} });
	});
	await page.goto(origin + "/");
	const splash = page.locator('#splash > div[link="guozhan"]');
	await splash.waitFor();
	await page.evaluate(async () => {
		const { game } = await import("/noname.js");
		await new Promise(resolve => game.saveConfig("phonelayout", true, false, resolve));
		await new Promise(resolve => game.saveConfig("touchscreen", true, false, resolve));
	});
	await page.reload();
	await splash.tap();
	const { human, bot } = await (await page.waitForFunction(() => window.snapshotReady)).jsonValue();
	const pause = page.locator(".pausedbg");
	const copy = pause.getByRole("button", { name: "复制当前场上状况" });
	const copyAi = pause.getByRole("button", { name: "复制最近 AI 出牌现场" });
	const copyLog = pause.getByRole("button", { name: "复制最近60条" });
	const parseSnapshot = text => JSON.parse(text.match(/```json\n([^\n]+)\n```/)[1]);
	const menu = page.locator("#roundmenu");
	const quickPause = page.getByRole("button", { name: "暂停并查看记录" });
	await quickPause.waitFor();
	const [menuBox, pauseBox] = await Promise.all([menu.boundingBox(), quickPause.boundingBox()]);
	for (const { width, height } of [menuBox, pauseBox]) {
		assert.ok(Math.abs(width - 44) < 1 && Math.abs(height - 44) < 1, JSON.stringify({ width, height }));
	}
	assert.ok(pauseBox.x >= 0 && pauseBox.x + pauseBox.width < menuBox.x);
	const settings = page.locator("dialog.gz-settings");
	await menu.tap();
	await settings.waitFor();
	await settings.getByRole("button", { name: "继续游戏" }).tap();
	await settings.waitFor({ state: "detached" });
	await quickPause.tap();
	await pause.getByText("已暂停", { exact: true }).waitFor();
	assert.equal(await page.evaluate(async () => (await import("/noname.js"))._status.paused2), true);
	await page.evaluate(() => window.queuePausedLog());
	await copyLog.tap();
	await pause.getByRole("button", { name: "已复制60条" }).waitFor();
	const log = (await page.evaluate(() => window.copiedText)).split("\n");
	assert.equal(log.length, 60);
	assert.match(log[0], /快照测试日志 6$/);
	assert.match(log.at(-1), /快照测试日志 65$/);
	await copy.tap();
	await pause.getByRole("button", { name: "已复制场上状况" }).waitFor();
	const text = await page.evaluate(() => window.copiedText);
	const snapshot = parseSnapshot(text);
	assert.equal(snapshot.schemaVersion, 2);
	assert.equal(snapshot.board.turnPlayer, bot);
	assert.equal(snapshot.board.auto, true);
	assert.equal(snapshot.recentLog.length, 10);
	assert.match(snapshot.recentLog[0], /快照测试日志 56$/);
	assert.match(snapshot.recentLog.at(-1), /快照测试日志 65$/);
	const humanNow = snapshot.board.players.find(player => player.id === human);
	assert.equal(humanNow.hp, 1);
	assert.deepEqual(humanNow.hiddenGenerals, [false, true]);
	assert.equal(humanNow.hand[0].name, "shan");
	assert.equal(humanNow.judgment[0].name, "lebu");
	for (const key of ["nextSeatPlayer", "armor", "linked", "equipment", "expansion", "special"]) {
		assert.equal(Object.hasOwn(humanNow, key), false, key);
	}
	assert.equal(snapshot.board.players.find(player => player.id === bot).equipment[0].name, "bagua");
	assert.equal(Object.hasOwn(snapshot, "recentAiDecisions"), false);
	const action = snapshot.recentAiActions.find(entry => entry.card === "lebu");
	assert.equal(action.player, bot);
	assert.deepEqual(action.targets, [human]);
	assert.equal(Object.hasOwn(action, "before"), false);

	await copyAi.tap();
	await pause.getByRole("button", { name: "已复制 AI 出牌现场" }).waitFor();
	const aiText = await page.evaluate(() => window.copiedText);
	const aiSnapshot = parseSnapshot(aiText);
	assert.equal(Object.hasOwn(aiSnapshot, "board"), false);
	assert.equal(Object.hasOwn(aiSnapshot, "recentLog"), false);
	const decision = aiSnapshot.aiDecision;
	assert.equal(decision.action.card.name, "lebu");
	assert.deepEqual(decision.action.targets, [human]);
	assert.equal(decision.before.players.find(player => player.id === bot).hand[0].name, "lebu");
	const humanBefore = decision.before.players.find(player => player.id === human);
	assert.deepEqual(humanBefore.judgment, []);
	assert.deepEqual(humanBefore.knownHand, []);

	await page.evaluate(() => { window.blockClipboard = true; });
	await copy.tap();
	const fallback = pause.getByRole("dialog", { name: "手动复制场上状况" });
	assert.equal(await fallback.getByRole("textbox").inputValue(), text);
	await fallback.getByRole("button", { name: "关闭" }).tap();
	await fallback.waitFor({ state: "detached" });
	assert.equal(await pause.count(), 1);
	await copyAi.tap();
	assert.equal(await fallback.getByRole("textbox").inputValue(), aiText);
	await fallback.getByRole("button", { name: "关闭" }).tap();
	await fallback.waitFor({ state: "detached" });

	// The Clipboard API is missing on a dedicated host's LAN HTTP address.
	await page.evaluate(async () => {
		Object.defineProperty(navigator, "clipboard", { value: undefined });
		const { game } = await import("/noname.js");
		game.prompt = () => { throw new Error("复制最近记录不应打开旧的单行弹窗"); };
	});
	await copyLog.tap();
	await pause.getByRole("button", { name: "已复制60条" }).waitFor();
	const logFallback = pause.getByRole("dialog", { name: "手动复制最近记录" });
	assert.equal(await logFallback.count(), 0);
	await page.evaluate(() => {
		const input = document.createElement("textarea");
		input.id = "clipboard-paste-target";
		document.body.appendChild(input);
	});
	const pasteTarget = page.locator("#clipboard-paste-target");
	await pasteTarget.press("Control+v");
	assert.equal(await pasteTarget.inputValue(), log.join("\n"));
	await pasteTarget.evaluate(input => input.remove());
	await page.evaluate(() => { document.execCommand = () => false; });
	await copyLog.tap();
	const logText = logFallback.getByRole("textbox");
	assert.equal(await logText.inputValue(), log.join("\n"));
	const logBounds = await logText.boundingBox();
	assert.ok(logBounds.width >= 280 && logBounds.height >= 280, JSON.stringify(logBounds));
	await logText.evaluate(input => input.setSelectionRange(0, 1));
	await logFallback.getByRole("button", { name: "全选" }).tap();
	assert.deepEqual(await logText.evaluate(input => [input.selectionStart, input.selectionEnd]), [0, log.join("\n").length]);
	await logFallback.getByRole("button", { name: "返回记录" }).tap();
	await logFallback.waitFor({ state: "detached" });
	assert.equal(await pause.count(), 1);

	const delayedLog = page.getByText("恢复后才写入的测试日志", { exact: true });
	assert.equal(await delayedLog.count(), 0);
	await pause.getByRole("button", { name: "继续游戏" }).tap();
	await pause.waitFor({ state: "detached" });
	await page.waitForFunction(async () => {
		const { _status, ui } = await import("/noname.js");
		return !_status.paused2 && ui.sidebar.textContent.includes("恢复后才写入的测试日志");
	});
	await quickPause.tap();
	for (const flags of [{ status: { connectMode: true } }, { game: { online: true } }, { game: { observe: true } }, { status: { video: true } }]) {
		await page.waitForFunction(() => !document.querySelector(".pausedbg.start"));
		await page.evaluate(() => window.closePause());
		await pause.waitFor({ state: "detached" });
		await page.evaluate(options => window.openPause(options), flags);
		await copyLog.waitFor();
		assert.equal(await copy.count(), 0, JSON.stringify(flags));
		assert.equal(await copyAi.count(), 0, JSON.stringify(flags));
		assert.equal(await quickPause.count(), 0, JSON.stringify(flags));
		const { width } = await menu.boundingBox();
		assert.ok(Math.abs(width - 44) < 1, JSON.stringify({ flags, width }));
	}
	assert.deepEqual(errors, []);
	console.log("PASS mobile pause and resume, one-tap log copy and paste without Clipboard API, snapshot fallback, and offline-only buttons");
} finally {
	await browser.close();
}
