import { chromium } from "playwright-core";
import { readFile, stat, readdir } from "node:fs/promises";
import { resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const testRoot = resolve(fileURLToPath(new URL(".", import.meta.url)));
const pattern = process.argv[2] || "";
const scenarios = [];
for (const dir of ["skills", "rules"]) {
	const files = await readdir(resolve(testRoot, dir), { recursive: true });
	for (const file of files.sort()) {
		if (!file.endsWith(".test.mjs")) continue;
		const suite = await import(new URL(dir + "/" + file.replaceAll(sep, "/"), import.meta.url));
		scenarios.push(...suite.scenarios.filter(s => s.name.includes(pattern)));
	}
}
if (!scenarios.length) throw Error("没有匹配的用例 " + pattern);

const root = resolve(testRoot, "../../dist/web");
const origin = "http://127.0.0.1:8991";
const modePath = "/mode/guozhan/index.js";
const mode = await readFile(resolve(root, "mode/guozhan/index.js"), "utf8");
const hooked = mode.replace(/^\s*start,\s*$/m, "\n\tstart: runScenario,");
if (mode === hooked) throw Error("找不到国战 start 入口，请检查网页构建");
const browser = await chromium.launch({
	channel: process.env.HARNESS_BROWSER || (process.platform === "win32" ? "msedge" : "chrome"),
	headless: true,
	args: ["--mute-audio"],
});

async function run(scenario) {
	const errors = [];
	const page = await browser.newPage({ serviceWorkers: "block" });
	try {
		await page.route("**/*", async route => {
			const url = new URL(route.request().url());
			if (url.origin !== origin) return route.abort();
			const path = decodeURIComponent(url.pathname);
			if (["image", "media", "font"].includes(route.request().resourceType())) return route.abort();
			if (path === modePath) {
				return route.fulfill({
					contentType: "text/javascript",
					body: 'import { runScenario } from "/tests/harness/game.mjs";\n' + hooked,
				});
			}
			const test = path.startsWith("/tests/");
			const base = test ? testRoot : root;
			const file = resolve(base, test ? path.slice(7) : path.slice(1) || "index.html");
			if (!file.startsWith(base + sep) || !(await stat(file).catch(() => null))?.isFile()) {
				return route.fulfill({ status: 404 });
			}
			return route.fulfill({ path: file });
		});
		await page.addInitScript(data => {
			localStorage.setItem("gplv3_noname_alerted", "true");
			window.scenario = data;
			let state = data.seed;
			Math.random = () => {
				state = (Math.imul(1664525, state) + 1013904223) >>> 0;
				return state / 4294967296;
			};
		}, scenario);
		page.on("pageerror", error => errors.push(error.stack));
		page.on("dialog", async dialog => {
			errors.push(dialog.message());
			await dialog.dismiss();
		});
		await page.goto(origin + "/", { timeout: 20000 });
		await page.locator('#splash > div[link="guozhan"]').click({ timeout: 12000 });
		await page.waitForFunction(() => window.report, null, { timeout: 20000 });
		const report = await page.evaluate(() => window.report);
		if (report.error) throw Error(report.error);
		if (errors.length) throw Error("浏览器执行异常");
		console.log("PASS", scenario.name);
		if (process.env.HARNESS_TRACE) console.log(await page.evaluate(() => window.trace));
	} catch (error) {
		process.exitCode = 1;
		const debug = await page.evaluate(() => ({ trace: window.trace?.slice(-50), actual: window.report?.state })).catch(() => null);
		console.error("FAIL", scenario.name, error.message, JSON.stringify({ scenario, errors, ...debug }, null, 2));
	} finally {
		await page.close();
	}
}

try {
	for (const scenario of scenarios) await run(scenario);
} finally {
	await browser.close();
}
