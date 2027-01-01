import { chromium } from "playwright-core";
import { scopeOpeningSource, scopePlannerClock } from "./opening-hooks.mjs";
import { readFile, stat } from "node:fs/promises";
import { resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const testRoot = resolve(fileURLToPath(new URL("../", import.meta.url)));
const root = resolve(testRoot, "../../dist/web");
export const origin = "http://127.0.0.1:8991";
const modePath = "/mode/guozhan/index.js";
// Fixed scenarios run in fresh contexts against one immutable build. Share
// bytes only, keeping DOM, storage, experiment hooks and responses page-local.
const scripts = new Map();
const mode = await readFile(resolve(root, "mode/guozhan/index.js"), "utf8");

export const launchBrowser = ({ drain = false } = {}) => chromium.launch({
	handleSIGINT: !drain, handleSIGTERM: !drain,
	channel: process.env.HARNESS_BROWSER || (process.platform === "win32" ? "msedge" : "chrome"),
	headless: true,
	args: ["--mute-audio"],
});

// 只有场景测试替换 start 入口。整局托管按原样加载网页和资源。
export async function serveGuozhan(page, entry, experiment = false, plannerClock = null, { presentation = false } = {}) {
	await page.addInitScript(() => { globalThis.__guozhanInstant = true; });
	const hooked = mode.replace(/^\s*start,\s*$/m, "\n\tstart: runScenario,");
	if (entry && mode === hooked) throw Error("找不到国战 start 入口，请检查网页构建");
	await page.route("**/*", async route => {
		const url = new URL(route.request().url());
		if (url.origin !== origin) return route.abort();
		const path = decodeURIComponent(url.pathname);
		if (!presentation && (entry || plannerClock) && ["image", "media", "font"].includes(route.request().resourceType())) return route.abort();
		if (entry && path === modePath) {
			return route.fulfill({
				contentType: "text/javascript",
				body: `import { runScenario } from "/tests/${entry}";\n` + hooked,
			});
		}
		const test = path.startsWith("/tests/");
		const base = test ? testRoot : root;
		const file = resolve(base, test ? path.slice(7) : path.slice(1) || "index.html");
		if (!file.startsWith(base + sep)) return route.fulfill({ status: 404 });
		if (["frozen", "rank-timeout", "projection-timeout"].includes(plannerClock) && path === "/mode/guozhan/src/ai/planner/index.js") {
			const body = scopePlannerClock(await readFile(file, "utf8"), plannerClock);
			return route.fulfill({ contentType: "text/javascript", body });
		}
		const opening = experiment && ["/mode/guozhan/src/main.js", "/mode/guozhan/src/patch/content.js"].includes(path);
		if ((entry || plannerClock) && !opening && !test && file.endsWith(".js")) {
			if (!scripts.has(file)) scripts.set(file, readFile(file).catch(error => {
				if (error.code !== "ENOENT" && error.code !== "ENOTDIR") throw error;
				return null;
			}));
			const body = await scripts.get(file);
			if (!body) return route.fulfill({ status: 404 });
			return route.fulfill({ contentType: "text/javascript", body });
		}
		if (!(await stat(file).catch(() => null))?.isFile()) {
			return route.fulfill({ status: 404 });
		}
		if (opening) {
			const body = scopeOpeningSource(path, await readFile(file, "utf8"));
			return route.fulfill({ contentType: "text/javascript", body });
		}
		return route.fulfill({ path: file });
	});
}
