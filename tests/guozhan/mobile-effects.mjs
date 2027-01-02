/* global document, localStorage */
import assert from "node:assert/strict";
import { launchBrowser, origin, serveGuozhan } from "./harness/browser.mjs";

// Exercise first-touch initialization, not just a phone-sized desktop browser.
const agents = {
	ios: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
	android: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
};
const browser = await launchBrowser();
try {
	for (const [device, userAgent] of Object.entries(agents)) {
		const page = await browser.newPage({ userAgent, hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
		const errors = [];
		page.on("pageerror", error => errors.push(error.message));
		page.on("dialog", dialog => dialog.type() === "beforeunload" ? dialog.accept() : dialog.dismiss());
		await serveGuozhan(page, "harness/card-effects.mjs", false, null, { presentation: true });
		await page.addInitScript(() => {
			globalThis.__guozhanInstant = false;
			localStorage.setItem("gplv3_noname_alerted", "true");
			localStorage.setItem("noname_0.9_directstart", "true");
		});
		await page.goto(origin, { waitUntil: "domcontentloaded" });
		await page.waitForFunction(() => window.effectsReady, null, { timeout: 45000 });
		await page.waitForFunction(() => document.querySelector("#window").dataset.portraitLayout);
		const state = await page.evaluate(async () => {
			const { game, lib } = await import("/noname.js");
			await document.fonts.ready;
			window.probeEffects = () => {
				game.me.trySkillAnimate("jianxiong", "jianxiong", "main");
				game.me.trySkillAnimate("guanshi_skill", "guanshi_skill");
				game.me.$factionTrickEffect([["heart", 1, "gz_guguoanbang"], "wu"]);
				return [".skill-portrait-effect", ".weapon-effect-cue", ".faction-trick-effect"].map(selector => document.querySelectorAll(selector).length);
			};
			return [lib.device, lib.config.low_performance, lib.config.animation, window.probeEffects()];
		});
		assert.deepEqual(state, [device, false, true, [1, 1, 1]]);
		await page.waitForFunction(() => !document.querySelector(".skill-portrait-effect,.weapon-effect-cue,.faction-trick-effect"));
		// Reproduce the settings saved by older mobile installs.
		await page.evaluate(async () => {
			const { lib } = await import("/noname.js");
			lib.configMenu.general.config.low_performance.onclick(true);
		});
		assert.deepEqual(await page.evaluate(() => window.probeEffects()), [0, 0, 0]);
		const readSettings = () => page.evaluate(async () => {
			const { lib, ui } = await import("/noname.js");
			return [lib.config.animation, lib.config.low_performance, ui.window.classList.contains("low_performance")];
		});
		const panel = page.locator(".gz-settings[open]");
		await page.locator("#roundmenu").tap();
		await panel.getByText("操作设置", { exact: true }).tap();
		const effects = panel.getByRole("switch", { name: "游戏特效" });
		assert.equal(await effects.isChecked(), false);
		await effects.tap();
		assert.deepEqual(await readSettings(), [true, false, false]);
		await panel.getByText("返回", { exact: true }).tap();
		await panel.getByText("继续游戏", { exact: true }).tap();
		assert.deepEqual(await page.evaluate(() => window.probeEffects()), [1, 1, 1]);
		await page.waitForFunction(() => !document.querySelector(".skill-portrait-effect,.weapon-effect-cue,.faction-trick-effect"));
		await page.emulateMedia({ reducedMotion: "reduce" });
		assert.deepEqual(await page.evaluate(() => window.probeEffects()), [0, 0, 0]);
		await page.reload({ waitUntil: "domcontentloaded" });
		await page.waitForFunction(() => window.effectsReady, null, { timeout: 45000 });
		assert.deepEqual(await readSettings(), [true, false, false]);
		assert.deepEqual(errors, []);
		console.log(device, "first launch, quick settings, effects, reduced motion and persistence passed");
		await page.close();
	}
} finally {
	await browser.close();
}
