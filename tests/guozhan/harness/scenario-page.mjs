import { origin, serveGuozhan } from "./browser.mjs";
import { acceptPageError, installDiagnostics } from "./diagnostics.mjs";

export async function runPage(page, scenario, errors, diagnostics, timeout = 20000, direct = false, freezePlanner = false, overlay) {
	await serveGuozhan(page, "harness/game.mjs", false, freezePlanner ? "frozen" : scenario.plannerClock);
	if (overlay) await overlay(page, origin);
	await installDiagnostics(page, diagnostics, message => errors.push(message));
	await page.addInitScript(({ data, direct, loadTimeout }) => {
		localStorage.setItem("gplv3_noname_alerted", "true");
		// Scenario start is replaced by the harness; slow CI must not hit the app's
		// 10s startup reset watchdog before the bounded scenario assertions finish.
		localStorage.setItem("noname_0.9_loadtime", String(loadTimeout));
		// A fresh context still loads all packs, the mode and the scenario.
		if (direct) localStorage.setItem("noname_0.9_directstart", "true");
		window.scenario = data;
		let state = data.seed;
		Math.random = () => {
			state = (Math.imul(1664525, state) + 1013904223) >>> 0;
			return state / 4294967296;
		};
	}, { data: scenario, direct, loadTimeout: Math.max(60000, timeout) });
	page.on("pageerror", error => {
		acceptPageError(diagnostics, error);
		errors.push(error.stack || error.message);
	});
	page.on("dialog", async dialog => {
		errors.push(dialog.message());
		await dialog.dismiss();
	});
	await page.goto(origin + "/", { timeout: 20000 });
	if (!direct) await page.locator('#splash > div[link="guozhan"]').click({ timeout: Number(process.env.HARNESS_SPLASH_TIMEOUT_MS || 12000) });
	await page.waitForFunction(() => window.report, null, { timeout });
	const report = await page.evaluate(async () => {
		await window.flushGuozhanDiagnostics();
		return window.report;
	});
	if (report.error) throw Error(report.error);
	if (errors.length || diagnostics.exceptionCount) throw Error("浏览器执行异常");
	return report;
}
