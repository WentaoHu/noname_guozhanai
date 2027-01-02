import assert from "node:assert/strict";
import { launchBrowser, origin, serveGuozhan } from "./harness/browser.mjs";

const browser = await launchBrowser();
try {
	const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
	const errors = [];
	page.on("pageerror", e => errors.push(e.message));
	page.on("dialog", d => d.dismiss());
	await serveGuozhan(page, "harness/armor-effects.mjs", false, null, { presentation: true });
	await page.addInitScript(() => {
		localStorage.setItem("gplv3_noname_alerted", "true");
		localStorage.setItem("noname_0.9_directstart", "true");
		localStorage.setItem(
			"noname_0.9_config",
			JSON.stringify({ layout: "long2", phonelayout: true, animation: true, background_music: "music_off" })
		);
	});
	await page.goto(origin, { waitUntil: "domcontentloaded" });
	await page
		.waitForFunction(() => window.armorDone || document.querySelector(".noname-error-dialog"), null, { timeout: 55000 })
		.catch(() => {
			console.log(errors);
		});
	const { checks, done, dialog } = await page.evaluate(() => ({
		checks: window.armorChecks,
		done: window.armorDone,
		dialog: document.querySelector(".noname-error-dialog textarea")?.value || document.body.innerText.slice(-480),
	}));

	assert.ok(done, dialog);
	assert.deepEqual(errors, []);
	for (const { label, damage, expected, effect, videos, judged, events } of checks) {
		if (label.includes("judgement")) assert.equal(judged, label !== "decline judgement", label);
		assert.equal(damage, expected, label);
		assert.equal(videos, effect ? 1 : 0, label);
		assert.deepEqual(
			events.map(row => row[0]),
			effect ? [effect] : [],
			label
		);
		if (effect === "bagua") assert.equal(events[0][2], "shan", label);
	}
	console.log(checks.length, "armor cases passed");
} finally {
	await browser.close();
}
