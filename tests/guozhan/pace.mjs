import assert from "node:assert/strict";
import { launchBrowser, origin, serveGuozhan } from "./harness/browser.mjs";

const browser = await launchBrowser();
const viewport = { width: 390, height: 844 };
const dir = "test-results/pace";
async function play(show) {
	const video = show && process.argv.includes("--record") ? { dir, size: viewport } : undefined;
	const page = await browser.newPage({ viewport, hasTouch: true, recordVideo: video });
	page.setDefaultTimeout(60000);
	const errors = [];
	page.on("dialog", dialog => dialog.dismiss());
	page.on("pageerror", error => { errors.push(error.message); console.error(error); });
	await serveGuozhan(page, "harness/pace.mjs", false, null, { presentation: true });
	await page.addInitScript(show => {
		localStorage.setItem("gplv3_noname_alerted", "true");
		window.showPace = show;
		let seed = 521;
		Math.random = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
	}, show);
	await page.goto(origin);
	const splash = page.locator('#splash > div[link="guozhan"]');
	await splash.waitFor();
	await page.evaluate(async show => {
		const { game, lib } = await import("/noname.js");
		game.saveConfig("version", lib.version);
		game.saveConfig("touchscreen", true);
		game.saveConfig("phonelayout", true);
		if (show) game.saveConfig("show_log", "center"); // 旧存档也只在菜单里显示历史。
		await new Promise(resolve => game.saveConfig("ai_play_delay", show ? "standard" : "slow", false, resolve));
	}, show);
	await page.reload();
	await splash.tap();
	await page.waitForFunction(() => window.ready || window.report);
	await page.waitForTimeout(750);
	await page.evaluate(() => {
		const frames = window.framesSeen = {};
		const arenaLog = document.querySelector("#arenalog");
		window.maxLogRows = 0;
		function sample() {
			window.maxLogRows = Math.max(window.maxLogRows, arenaLog.childElementCount);
			const bar = document.querySelector("#gz-action-bar");
			if (bar && getComputedStyle(bar).visibility === "visible") {
				const { x, y, width, height } = bar.getBoundingClientRect();
				const info = frames[bar.innerText] ??= { count: 0, x, y, width, height };
				info.count++;
				if (bar.classList.contains("grouped")) {
					const list = bar.lastChild;
					info.rows = [...list.children].map(line => line.textContent);
					info.capacity = list.clientHeight / parseFloat(getComputedStyle(list).lineHeight);
					if (list.scrollHeight - list.scrollTop > list.clientHeight + 1) info.clipped = true;
					if ([...list.querySelectorAll("span")].some(node => node.scrollWidth > node.clientWidth)) info.clipped = true;
				}
				if ([...bar.children].some(node => node.scrollWidth > node.clientWidth)) info.clipped = true;
				if (bar.contains(document.elementFromPoint(x + 5, y + 5))) info.blocked = true;
				for (const node of document.querySelectorAll("#arena > .player, #arena > .card, #arena > .dialog, #control > .control, #roundmenu, #me")) {
					if (!node.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
					const r = node.getBoundingClientRect();
					if (r.width && r.height && r.left < x + width && r.right > x && r.bottom > y && r.top < y + height) info.overlap = node.id || node.className;
				}
			}
			if (!window.report) requestAnimationFrame(() => setTimeout(sample, 0));
		}
		requestAnimationFrame(sample);
		window.go?.();
	});
	await page.waitForFunction(() => window.report);
	const state = await page.evaluate(() => ({ ...window.report, frames: window.framesSeen, maxLogRows: window.maxLogRows }));
	console.log(state);
	console.log(JSON.stringify(state.outcomes));
	assert.ifError(state.error);
	assert.equal(state.maxLogRows, 0, "出牌时不应在牌桌上叠放记录");
	if (show) {
		const panel = page.locator(".gz-settings[open]");
		await page.locator("#roundmenu").tap();
		await panel.getByRole("button", { name: "记录", exact: true }).tap();
		const history = page.locator(".pausedbg #sidebar");
		await history.waitFor({ timeout: 3000 });
		const log = await history.innerText();
		assert.match(log, /张郃.*火杀/);
		assert.match(log, /孙权.*火属性伤害/);
		assert.match(log, /张辽.*雷属性伤害/);
		assert.match(log, /孙权.*解除连环/);
		await page.waitForTimeout(video ? 1800 : 600);
		await history.tap();
		await history.waitFor({ state: "hidden" });
		assert.equal(await page.locator("#arenalog > div").count(), 0, "完整记录不应叠在牌桌上");
		// One more result than the display limit. Keep the last row in view,
		// then dismiss the entire group through the normal settings menu.
		const overflow = await page.evaluate(async () => {
			const { game } = await import("/noname.js");
			const [, defender, actor, , ally, , saved] = game.players;
			window.sendHint = data => game.guozhanPace().receive(data, data.help ? ally : actor, data.help ? saved : defender);
			const { receive } = game.guozhanPace();
			receive({ id: 101, title: "张飞对8人用【桃园结义】", grouped: true }, actor);
			for (const [i, player] of game.players.entries()) {
				receive({ id: 101, row: { name: (i + 1) + "号位", outcome: "回复1点体力" }, help: true }, actor, player);
			}
			await new Promise(resolve => requestAnimationFrame(resolve));
			const list = document.querySelector("#gz-action-bar.grouped > span");
			return [list.childElementCount, list.scrollTop, list.clientHeight, list.scrollHeight];
		});
		assert.equal(overflow[0], 8);
		assert.ok(overflow[1] > 0 && overflow[2] <= 126 && overflow[1] + overflow[2] === overflow[3], String(overflow));
		await page.locator("#roundmenu").tap();
		await panel.getByText("操作设置", { exact: true }).tap();
		const bar = panel.getByRole("switch", { name: "显示中央文字条" });
		await bar.tap();
		assert.equal(await page.locator("#gz-action-bar").count(), 0);
		assert.equal(await page.locator(".gz-action-source").count(), 1);
		assert.equal(await page.locator(".gz-action-help").count(), 1);
		if (video) await page.waitForTimeout(650);
		await panel.getByText("继续游戏", { exact: true }).tap();
		await page.evaluate(() => window.sendHint({ id: 102, title: "张飞对张辽使用【杀】", detail: "结算中" }));
		assert.equal(await page.locator("#gz-action-bar").count(), 0);
		assert.equal(await page.locator(".gz-action-hit").count(), 1);
		if (video) await page.waitForTimeout(800);
		await page.locator("#roundmenu").tap();
		await panel.getByText("操作设置", { exact: true }).tap();
		await bar.tap();
		await page.evaluate(() => window.sendHint({ id: 102, detail: "迟到响应" }));
		assert.equal(await page.locator("#gz-action-bar").count(), 0);
		await panel.getByText("继续游戏", { exact: true }).tap();
		await page.evaluate(() => {
			window.sendHint({ id: 103, title: "刘备对王平使用【桃】", detail: "救援", help: true });
			window.sendHint({ id: 101, detail: "旧结果" });
		});
		await page.locator("#gz-action-bar").waitFor();
		assert.equal(await page.locator("#gz-action-bar span").textContent(), "救援");
		await page.waitForTimeout(500);
		const cancel = await page.evaluate(async () => {
			const { game, lib, ui, _status } = await import("/noname.js");
			const phase = { name: "phaseUse", player: game.me };
			lib.config.ai_play_delay = "long";
			const start = performance.now();
			const pending = game.guozhanPace().settle(phase);
			ui.click.auto("forced");
			await pending;
			return [Boolean(pending), _status.auto, Boolean(game.guozhanPace().settle(phase)), performance.now() - start];
		});
		assert.deepEqual(cancel.slice(0, 3), [true, false, false]);
		assert.ok(cancel[3] < 1000, "取消托管仍等待两秒");
	}
	assert.deepEqual(errors, []);
	await page.close();
	if (video) console.log(await page.video().path());
	return state;
}
try {
	const visible = await play(true);
	const titles = visible.updates.filter(row => row.title);
	assert.equal(titles.length, 14);
	assert.match(titles[1].title, /杀】 ×2$/);
	assert.match(titles[2].title, /张郃使用【杀】$/);
	assert.deepEqual(visible.updates.filter(row => row.id === titles[3].id && row.detail?.startsWith("正在结算")).map(row => row.target), [4, 5, 6, 7, 8, 1, 2]);
	function results(name) {
		const frames = Object.entries(visible.frames).filter(([title]) => title.split("\n")[0].includes("【" + name + "】"));
		return frames.map(([, frame]) => frame).findLast(frame => frame.rows?.length && !frame.rows.some(row => row.endsWith("结算中")));
	}
	const group = results("万箭齐发");
	assert.deepEqual(group?.rows, [
		"张郃受到1点伤害", "刘备出【闪】", "孙权受到1点伤害", "王平受到1点伤害",
		"曹丕受到1点伤害", "孙坚出【闪】", "张辽受到1点伤害",
	]);
	assert.equal(group.capacity, 7);
	assert.deepEqual(results("南蛮入侵")?.rows, [
		"张郃受到1点伤害", "刘备受到1点伤害", "孙权受到1点伤害", "王平受到1点伤害",
		"曹丕受到1点伤害", "孙坚出【杀】", "张辽出【杀】",
	]);
	assert.deepEqual(results("桃园结义")?.rows, ["张飞", "张郃", "刘备", "孙权", "曹丕", "孙坚", "张辽"].map(name => name + "回复1点体力"));
	const { linkFire, fire, linkThunder, thunder, nanman, taoyuan } = visible.outcomes;
	assert.deepEqual(nanman.delta, [0, 0, 0, -1, -1, -1, -1, -1]);
	assert.deepEqual(taoyuan.delta, [1, 1, 1, 1, 1, 1, 0, 1]);
	assert.deepEqual(linkFire.linked, [5, 6, 8]);
	assert.deepEqual(linkThunder.linked, [1, 2, 5]);
	assert.deepEqual(fire, { delta: [0, 0, 0, 0, -1, -1, 0, -1], linked: [] });
	assert.deepEqual(thunder, { delta: [-1, -1, 0, 0, -1, 0, 0, 0], linked: [] });
	for (const [card, nature, first, second] of [["火杀", "火焰", "孙权", "曹丕"], ["雷杀", "雷电", "孙坚", "张辽"]]) {
		const title = titles.find(row => row.title === "张郃对刘备使用【" + card + "】");
		assert.equal(title.grouped, false);
		const packets = visible.updates.filter(row => row.id === title.id);
		assert.equal(packets.filter(row => row.previous).length, 1);
		assert.equal(packets.at(-1).done, true);
		assert.deepEqual(results(card)?.rows, [
			"刘备受到1点" + nature + "伤害",
			first + "连环 ×1 · 1点" + nature[0] + "伤",
			second + "连环 ×2 · 1点" + nature[0] + "伤",
		]);
	}
	assert.ok(group.height <= 171);
	assert.ok(visible.updates.some(row => row.id === titles[3].id && row.done));
	assert.equal(visible.updates.find(row => row.detail === "张辽响应【闪】").id, titles[0].id);
	for (const [i, min] of [[0, 800], [1, 600], [2, 800], [3, 1800], [4, 1200], [5, 1200], [6, 1200], [7, 800]]) {
		assert.ok(titles[i + 1].at - titles[i].at >= min - 3, titles[i].title);
	}
	for (const key of ["张辽响应【闪】", "×2", "万箭齐发", "明置", "仁德", "王平回复", "连环 ×1"]) {
		assert.ok(Object.keys(visible.frames).some(text => text.includes(key)), key);
	}
	for (const [text, frame] of Object.entries(visible.frames)) {
		assert.ok(!frame.blocked && !frame.clipped && !frame.overlap, JSON.stringify({ text, frame }));
	}
	const auto = await play(false);
	assert.deepEqual(visible.outcomes, auto.outcomes);
	assert.deepEqual(visible.uses, auto.uses);
	assert.deepEqual(visible.hp, auto.hp);
	assert.equal(auto.setting, "slow");
	assert.equal(auto.instant, true);
	assert.deepEqual(auto.updates, []);
	assert.deepEqual(auto.pauses, []);
	assert.ok(visible.pauses.includes("phaseUse"));
} finally {
	await browser.close();
}
