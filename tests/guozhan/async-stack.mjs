import assert from "node:assert/strict";
import { launchBrowser, origin, serveGuozhan } from "./harness/browser.mjs";

const browser = await launchBrowser();
try {
	const page = await browser.newPage({ serviceWorkers: "block" });
	await serveGuozhan(page);
	await page.addInitScript(() => localStorage.setItem("gplv3_noname_alerted", "true"));
	await page.goto(origin + "/");
	await page.locator('#splash > div[link="guozhan"]').waitFor();
	const requests = [];
	page.on("request", request => requests.push(decodeURIComponent(new URL(request.url()).pathname)));

	// V8 对具名函数使用括号，匿名异步帧的 async 则可能被解析成文件名的一部分。
	const path = "/noname/library/element/gameEvent.js";
	const report = await page.evaluate(async url => {
		const error = new Error("async frame regression");
		error.stack = [
			error.toString(),
			"    at async GameEvent.loop (" + url + ":241:11)",
			"    at async " + url + ":206:7",
			"    at async " + url + ":291:9",
		].join("\n");
		const result = new Promise(resolve => {
			window.addEventListener("noname-error-report", event => resolve(event.detail), { once: true });
		});
		await window.onerror(error.message, url, 241, 11, error);
		return result;
	}, origin + path);
	assert.deepEqual(requests.filter(url => url.startsWith("/async ")), []);
	assert.ok(requests.includes(path));
	assert.match(report, /gameEvent\.js:206:7/);
	assert.match(report, /gameEvent\.js:291:9/);
	console.log("PASS 异步堆栈使用原始脚本地址，保留行列号");
} finally {
	await browser.close();
}
