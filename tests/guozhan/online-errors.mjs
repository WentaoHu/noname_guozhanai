import assert from "node:assert/strict";
import { launchBrowser, origin, serveGuozhan } from "./harness/browser.mjs";

const browser = await launchBrowser();
try {
	const page = await browser.newPage();
	await serveGuozhan(page);
	await page.addInitScript(() => localStorage.setItem("gplv3_noname_alerted", "true"));
	await page.goto(origin);
	await page.waitForSelector("#splash");
	const result = await page.evaluate(async () => {
		const { game, lib, _status, ui } = await import("/noname.js");
		// 联机事件循环记录异常后会再次调用 content。最后一步抛错时不能再执行越界步骤。
		const event = new lib.element.GameEvent("onlineRetry", false);
		event.setContent([() => {
			throw Error("original");
		}]);
		const errors = [];
		for (let attempt = 0; attempt < 2; attempt++) {
			try {
				await event.content(event);
			} catch (error) {
				errors.push(error.message);
			}
		}
		// 全新客机直接进房，未在本地保存过鏖战音乐设置。
		_status._aozhan = true;
		delete lib.config.mode_config.guozhan.aozhan_bgm;
		ui.backgroundMusic = new Audio();
		game.playBackgroundMusic();
		return {
			errors, finished: event.finished, music: _status.currentAozhan,
			defaultMusic: lib.mode.guozhan.config.aozhan_bgm.init,
		};
	});
	assert.deepEqual(result.errors, ["original"]);
	assert.equal(result.finished, true);
	assert.ok(result.defaultMusic);
	assert.equal(result.music, result.defaultMusic);
	console.log("联机事件异常恢复和鏖战默认音乐通过");
} finally {
	await browser.close();
}
