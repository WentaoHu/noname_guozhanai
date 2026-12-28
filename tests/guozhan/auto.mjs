import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { launchBrowser, origin, serveGuozhan } from "./harness/browser.mjs";

const { values, positionals } = parseArgs({
	allowPositionals: true,
	options: { verbose: { type: "boolean", default: false } },
});
const count = Number(positionals[0] ?? 10);
if (positionals.length > 1 || !Number.isSafeInteger(count) || count < 1) throw Error("请指定正整数局数");
const verbose = values.verbose;
const log = message => { if (verbose) console.log(message); };
const gameLog = (index, message) => log("[Game " + index + "/" + count + "] " + message);
const output = join("test-results", "guozhan", new Date().toISOString().replaceAll(":", "-"));
await mkdir(output, { recursive: true });

async function setupMatch() {
	const { lib, game, ui, _status } = await import("/noname.js");
	const mode = (await import("/mode/guozhan/index.js")).default;
	const packs = mode.characterSort.mode_guozhan;
	const enabled = ["guozhan_bingqing_shi", "guozhan_bingqing_nu", "guozhan_bingqing_fa", "guozhan_buchen_shang"];
	const pool = new Set(enabled.flatMap(key => packs[key]));
	if (pool.size !== 51) throw Error("请核对矢弩发与不臣上将池");
	lib.config.guozhan_pool = {
		packs: Object.fromEntries(Object.keys(packs).map(key => [key, enabled.includes(key)])),
		factions: { jin: true },
		showUnmaintained: true,
	};
	lib.config.mode_config.guozhan.player_number = 8;
	lib.config.mode_config.guozhan.guozhan_mode = "normal";
	delete lib.config.continue_name;
	lib.config.version = lib.version;
	lib.config.game_speed = "vvfast";
	lib.config.ignore_error = false;
	lib.config.auto_confirm = true;

	const seen = new WeakSet();
	const recent = [];
	let events = 0;
	lib.announce.subscribe("Noname.Game.Event.Changed", ([event]) => {
		if (!event || seen.has(event)) return;
		// 选将前开启托管，让引擎为我方也走 chooseCharacter 的随机配对分支。
		if (event.name === "chooseCharacter" && !_status.auto) ui.click.auto("forced");
		seen.add(event);
		events++;
		recent.push({ event: event.name, skill: event.skill, seat: event.player?.getSeatNum?.() });
		if (recent.length > 30) recent.shift();
	});
	let ending;
	const over = game.over;
	game.over = function (result, ...args) {
		const ret = over.call(this, result, ...args);
		ending = { result: String(result), round: game.roundNumber, phase: game.phaseNumber };
		return ret;
	};
	window.matchAudit = () => ({
		events, recent, ending, over: !!_status.over, auto: !!_status.auto,
		round: game.roundNumber, phase: game.phaseNumber, alive: game.players.length,
	});
	window.readSeats = () => {
		if (!game.me?.name1 || !game.players.every(p => p.name2)) return;
		const seats = game.players.map(p => [p.name1, p.name2]);
		if (seats.length !== 8 || new Set(seats.flat()).size !== 16 || seats.flat().some(id => !pool.has(id))) throw Error("座次或分包异常 " + JSON.stringify(seats));
		if (!_status.auto) throw Error("托管未开启");
		return seats;
	};
}

async function play(browser, index) {
	const started = Date.now();
	const page = await browser.newPage({ viewport: { width: 1280, height: 760 }, serviceWorkers: "block" });
	const report = { index, status: "failed", errors: [], resourceErrors: 0 };
	const record = (type, message) => {
		const error = report.errors.find(item => item.type === type && item.message === message);
		if (error) error.count++;
		else {
			report.errors.push({ type, message, count: 1 });
			gameLog(index, message.split("\n")[0]);
		}
	};
	page.on("pageerror", error => record("pageerror", error.stack || error.message));
	page.on("crash", () => record("crash", "浏览器页面崩溃"));
	page.on("console", message => {
		if (message.type() !== "error") return;
		if (message.text().startsWith("Failed to load resource")) {
			report.resourceErrors++;
			(report.resources ??= []).push(message.location().url);
		} else record("console", message.text());
	});
	page.on("dialog", dialog => {
		record("dialog", dialog.message());
		void dialog.dismiss().catch(() => {});
	});
	try {
		await serveGuozhan(page);
		await page.addInitScript(() => localStorage.setItem("gplv3_noname_alerted", "true"));
		await page.goto(origin + "/");
		await page.evaluate(setupMatch);
		await page.locator('#splash > div[link="guozhan"]').click();
		const ok = page.getByText("确定", { exact: true }).last();
		while (!report.seats && Date.now() - started < 30000) {
			await page.waitForTimeout(500);
			if (await ok.isVisible()) {
				try {
					await ok.click({ timeout: 3000 });
				} catch (error) {
					if (error.name !== "TimeoutError") throw error;
				}
			}
			report.seats = await page.evaluate(() => window.readSeats());
		}
		if (!report.seats) throw Error("选将超时");
		gameLog(index, report.seats.length + " players initialized");
		const autoStart = Date.now();
		let lastChange = autoStart, previous = -1, nextProgress = autoStart + 10000;
		while (true) {
			const wait = verbose ? Math.max(1, Math.min(4000, nextProgress - Date.now())) : 4000;
			await page.waitForTimeout(wait);
			const state = await page.evaluate(() => window.matchAudit());
			report.state = state;
			if (verbose && Date.now() >= nextProgress) {
				const seconds = Math.floor((Date.now() - autoStart) / 1000);
				gameLog(index, seconds + "s | Round " + (state.round ?? "?") + " | Alive " + state.alive + " | Events " + state.events);
				nextProgress = autoStart + (Math.floor((Date.now() - autoStart) / 10000) + 1) * 10000;
			}
			if (state.over && state.ending) {
				await page.waitForTimeout(800);
				report.status = "finished";
				break;
			}
			if (state.events !== previous) lastChange = Date.now();
			if (Date.now() - lastChange >= 12000 && report.errors.some(e => e.type === "pageerror" || /\w+Error:/.test(e.message))) {
				report.status = "exception";
				break;
			}
			previous = state.events;
			if (Date.now() - lastChange >= 90000) {
				report.status = "stalled";
				break;
			}
			if (Date.now() - autoStart >= 900000) {
				report.status = "timeout";
				break;
			}
		}
		report.autoSeconds = Math.round((Date.now() - autoStart) / 1000);
	} catch (error) {
		record("runner", error.stack || error.message);
	} finally {
		report.seconds = Math.round((Date.now() - started) / 1000);
		await page.close().catch(() => {});
	}
	return report;
}

const results = [];
const started = Date.now();
log("[Batch] Starting " + count + " games");
const browser = await launchBrowser();
try {
	for (let index = 1; index <= count; index++) {
		gameLog(index, "Starting...");
		const report = await play(browser, index).catch(error => ({
			index, status: "failed", resourceErrors: 0, errors: [{ type: "runner", message: error.message, count: 1 }],
		}));
		await writeFile(join(output, "game-" + index + ".json"), JSON.stringify(report, null, 2));
		if (report.errors[0]?.type === "runner" && report.seconds == null) gameLog(index, report.errors[0].message.split("\n")[0]);
		gameLog(index, "Report saved: game-" + index + ".json");
		results.push(report);
	}
} finally {
	await browser.close();
}
const failures = results.filter(r => r.status !== "finished" || r.errors.length);
const summary = {
	requested: count,
	finished: results.filter(r => r.status === "finished").length,
	clean: count - failures.length,
	seconds: Math.round((Date.now() - started) / 1000),
	resourceErrors: results.reduce((sum, r) => sum + r.resourceErrors, 0),
	games: results.map(r => ({
		index: r.index, status: r.status, seconds: r.seconds, rounds: r.state?.round,
		turns: r.state?.phase, events: r.state?.events, result: r.state?.ending?.result,
	})),
	errors: failures.map(r => ({
		index: r.index,
		messages: [...new Set(r.errors.map(error => error.message.split("\n")[0]))].slice(0, 4),
	})),
	output,
};
await writeFile(join(output, "summary.json"), JSON.stringify(summary, null, 2));
console.log(JSON.stringify(summary));
if (failures.length) process.exitCode = 1;
