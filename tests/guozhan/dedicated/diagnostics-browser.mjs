import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join as pathJoin } from "node:path";
import { createRoomConfig } from "../../../packages/dedicated-server/config/index.mjs";
import { openConfigProbe } from "../../../packages/dedicated-server/config/probe.mjs";
import { createHost } from "../../../packages/dedicated-server/host/index.mjs";
import { startRuntime } from "../../../packages/dedicated-server/runtime/index.mjs";
import { importMatchReplay } from "../../../apps/core/noname/util/matchReplay.js";
import { connect, join, select } from "./fixtures/clients.mjs";
import { freePair, until } from "./fixtures/services.mjs";

const directory = await mkdtemp(pathJoin(tmpdir(), "noname-zhibi-diagnostics-"));
const signal = AbortSignal.timeout(120000);
const scope = { signal, clients: new Set() };
const parse = text => text.trim().split("\n").map(JSON.parse);
let runtime, host, playback, completed = false;
try {
	const [webPort, lobbyPort] = await freePair();
	const options = { webPort, lobbyPort, humans: 2, maxAI: 6 };
	runtime = await startRuntime({ options, signal, emit() {}, diagnosticsDirectory: directory });
	scope.browser = {
		newPage: options => runtime.browser.newPage({ ...options, isMobile: true, viewport: { width: 390, height: 844 } }),
	};
	const context = await runtime.browser.newContext();
	const configPath = pathJoin(directory, "profile.json");
	await writeFile(configPath, JSON.stringify({
		schemaVersion: 1, profileId: "default", revision: 1,
		settings: { choice_num: "5", guozhanPool: { factions: { han: false } } },
	}));
	const probe = await openConfigProbe(runtime);
	const profile = createRoomConfig({
		projection: probe.projection,
		preflight: probe.preflight,
		configPath,
	});
	const roomConfig = await profile.read().finally(() => probe.close());
	host = await createHost({ ...runtime, context, options, generation: 1, signal, roomConfig });
	assert.equal(host.appliedRevision, roomConfig.revision);
	const endpoint = { origin: runtime.origin, lobby: runtime.lobby };
	const viewer = await connect(scope, endpoint, "知己知彼使用者");
	const viewerId = await join(viewer, host.roomId);
	scope.browser = runtime.browser;
	const target = await connect(scope, endpoint, "被查看者", false, true);
	const targetId = await join(target, host.roomId);
	for (const client of [viewer, target]) {
		client.page.on("dialog", dialog => console.error(`${client.config.name}：${dialog.message().split("\n")[0]}`));
	}

	await viewer.page.evaluate(({ targetId }) => {
		const handler = ds.lib.message.client.dsMatchProbe;
		ds.lib.message.client.dsMatchProbe = (room, id, cards, reason) => {
			if (room === ds.game.roomId && reason === "zhibi-view-hand") ds.lib.playerOL[targetId].node.count.textContent = "3";
			handler(room, id, cards);
		};
	}, { targetId });

	await context.pages()[0].evaluate(async ({ viewerId, targetId }) => {
		const { game, get, lib, ui } = await import("/noname.js");
		const draft = game.chooseCharacterOL;
		game.chooseCharacterOL = function () {
			const pairs = [
				["gz_guanyu", "gz_zhangfei"], ["gz_zhouyu", "gz_zhoutai"],
				["gz_caocao", "gz_zhangliao"], ["gz_lvbu", "gz_diaochan"],
				["gz_liubei", "gz_ganfuren"], ["gz_sunquan", "gz_ganning"],
				["gz_zhaoyun", "gz_huangzhong"], ["gz_simayi", "gz_xiahoudun"],
			];
			const otherSeats = game.players.filter(player => player.playerid !== viewerId && player.playerid !== targetId);
			const getChoice = game.getCharacterChoice;
			game.getCharacterChoice = function (pool, _count, remaining) {
				const player = game.players[game.players.length - remaining];
				if (remaining === 1) game.getCharacterChoice = getChoice;
				const pair = pairs[player.playerid === viewerId ? 0 : player.playerid === targetId ? 1 : 2 + otherSeats.indexOf(player)];
				if (!pair.every(name => pool.includes(name)) || !get.guozhanCanChoosePair(...pair)) throw Error("诊断测试的固定武将配对不可用");
				return pair;
			};
			return draft.call(this);
		};
		// Run after the normal opening draw and before any phase skills can open another prompt.
		game.phaseLoop = function () {
			const opening = game.createEvent("diagnosticsOpening", false);
			opening.setContent(async () => {
				const viewer = lib.playerOL[viewerId];
				const target = lib.playerOL[targetId];
				await target.showCharacter(2);
				await target.lose(target.getCards("h"), ui.discardPile).set("_triggered", null);
				// 让目标持有无懈可击，验证本场景能直接到达待检查的手牌弹窗。
				await target.gain(game.createCard2("wuxie", "spade", 11), "gain2");
				await viewer.useCard({ name: "zhibi", isCard: true }, target, "nowuxie");
			});
			return opening;
		};
	}, { viewerId, targetId });
	const snapshots = host.snapshots[Symbol.asyncIterator]();
	await until(async () => (await snapshots.next()).value?.humans.length === 2, "两台客机入座", 15000, signal);
	assert.equal(await host.start(), true);
	await Promise.all([select(viewer), select(target)]);

	const { page } = viewer;
	await page.waitForFunction(() => ds._status.event?.name === "chooseControl" &&
		[...document.querySelectorAll(".dialog")].some(dialog => dialog.textContent.includes("的手牌")), null, { timeout: 30000 });
	const viewerCounts = await page.evaluate(id => {
		const player = ds.lib.playerOL[id];
		return [player.countCards("h"), player.node.count.textContent];
	}, targetId);
	assert.deepEqual(viewerCounts, [1, "3"]);
	const rows = async () => parse(await readFile(pathJoin(directory, "latest-match.jsonl"), "utf8"));
	const checkpoint = await until(async () => {
		const data = await rows();
		const probe = data.find(row => row.type === "checkpoint" && row.reason === "zhibi-view-hand");
		if (probe && data.filter(row => row.type === "hand-observation" && row.checkpoint === probe.checkpoint).length === 2) return probe;
	}, "录像和双客机手牌对照实时写入", 5000, signal);
	const live = await rows();
	assert.equal(live.find(row => row.type === "settings")?.config.choice_num, "5");
	assert.ok(live.some(row => row.type === "replay" && row.entry.type === "init"));
	assert.ok(live.some(row => row.type === "opening" && row.players.length === 8));
	assert.ok(live.some(row => row.type === "deck" && row.order.length));
	assert.ok(live.some(row => row.type === "replay" && row.entry.type === "log" && row.entry.content.includes("观看了")));
	assert.equal(live.some(row => row.type === "ended"), false);
	const replay = importMatchReplay(await readFile(pathJoin(directory, "latest-match.jsonl"), "utf8"));
	assert.equal(replay.mode, "guozhan");
	assert.ok(replay.video.some(entry => entry.type === "log" && entry.content.includes("观看了")));
	const views = live.filter(row => row.type === "hand-observation" && row.checkpoint === checkpoint.checkpoint).flatMap(row => row.counts);
	assert.deepEqual(views.map(row => [row.hostHand, row.guestHand, row.guestBadge, row.stage]).sort(), [
		[1, 1, 1, "in-sync"], [1, 1, 3, "guest-badge"],
	]);

	const guessed = await page.request.get(endpoint.origin + "/__noname/match-diagnostics/00000000-0000-0000-0000-000000000000");
	assert.equal(guessed.status(), 404);
	await page.evaluate(() => ds.ui.click.pause());
	const button = page.locator(".game-log-actions").getByRole("button", { name: "标记并导出本局" });
	const bounds = await button.boundingBox();
	assert.ok(bounds && bounds.x > 195 && bounds.x + bounds.width <= 390, JSON.stringify(bounds));
	const downloaded = page.waitForEvent("download");
	await button.click();
	const download = await downloaded;
	assert.equal(download.suggestedFilename(), "match-" + host.roomId + ".jsonl");
	const shared = parse(await readFile(await download.path(), "utf8"));
	assert.equal(shared[0].roomId, host.roomId);
	const mark = shared.find(row => row.type === "mark");
	assert.ok(mark?.counts.some(count => count.stage === "guest-badge"));
	assert.ok(mark.lastCheckpoint >= checkpoint.checkpoint && Number.isFinite(Date.parse(mark.clientTime)));
	assert.ok(shared.some(row => row.type === "hand-observation" && row.checkpoint === checkpoint.checkpoint));
	assert.equal(shared.some(row => ["deck", "opening", "settings"].includes(row.type) ||
		row.type === "replay" && !["log", "update"].includes(row.entry.type)), false);

	const phone = target.page;
	const originalUrl = phone.url();
	await phone.evaluate(() => {
		ds.exportSocket = ds.game.ws;
		Object.defineProperties(navigator, {
			canShare: { configurable: true, value: ({ files }) => files[0].type === "text/plain" },
			share: { configurable: true, async value({ files: [file] }) {
				if (!navigator.userActivation.isActive) throw Error("缺少分享手势");
				if (!ds.cancelledShare) {
					ds.cancelledShare = true;
					throw new DOMException("取消分享", "AbortError");
				}
				ds.sharedFile = { name: file.name, text: await file.text() };
			} },
		});
		ds.ui.click.pause();
	});
	const startExport = phone.getByRole("button", { name: "标记并导出本局" });
	await startExport.tap();
	const share = phone.getByRole("dialog", { name: "导出本局日志" });
	const save = share.getByRole("button", { name: "保存或分享日志" });
	await save.tap();
	await phone.waitForFunction(() => ds.cancelledShare);
	assert.ok(await share.isVisible());
	await save.tap();
	await share.waitFor({ state: "detached" });
	const file = await phone.evaluate(() => ds.sharedFile);
	assert.equal(file.name, `match-${host.roomId}.jsonl.txt`);
	assert.equal(parse(file.text)[0].roomId, host.roomId);
	assert.ok(parse(file.text).some(row => row.type === "mark"));

	await phone.evaluate(() => Object.defineProperty(navigator, "canShare", { value: () => false }));
	await startExport.tap();
	const manual = phone.getByRole("dialog", { name: "手动复制本局日志" });
	assert.equal(parse(await manual.getByRole("textbox").inputValue())[0].roomId, host.roomId);
	await manual.getByRole("button", { name: "返回记录" }).tap();
	await phone.getByRole("button", { name: "继续游戏" }).tap();
	await phone.locator(".game-log-actions").waitFor({ state: "hidden" });
	assert.equal(phone.url(), originalUrl);
	assert.ok(await phone.evaluate(() => ds.game.ws === ds.exportSocket && ds.game.ws.readyState === WebSocket.OPEN));

	playback = await runtime.browser.newPage({ serviceWorkers: "block" });
	await playback.addInitScript(() => localStorage.setItem("gplv3_noname_alerted", "true"));
	await playback.goto(runtime.origin);
	await playback.locator('#splash > div[link="guozhan"]').waitFor();
	const reloaded = playback.waitForEvent("framenavigated", { predicate: frame => frame === playback.mainFrame() });
	await Promise.all([reloaded, playback.evaluate(async video => {
		const { game, lib } = await import("/noname.js");
		await new Promise((resolve, reject) => {
			const tx = lib.db.transaction(["video"], "readwrite");
			tx.oncomplete = resolve;
			tx.onerror = reject;
			tx.objectStore("video").put(video);
		});
		game.playVideo(video.time, video.mode);
	}, replay)]);
	await playback.waitForLoadState("domcontentloaded");
	const playbackState = await playback.evaluateHandle(async () => {
		const { ui, _status } = await import("/noname.js");
		return { ui, _status };
	});
	await playback.waitForFunction(({ ui, _status }) => _status.video && ui.sidebar?.textContent.includes("观看了"),
		playbackState, { timeout: 30000 });
	console.log("PASS 专用主机实时写入、竖屏下载、iPhone 分享与复制后继续游戏、原生回放。知己知彼主机 1、客机牌区 1、角标 3，定位为 guest-badge。");
	completed = true;
} catch (error) {
	for (const { config, report } of scope.clients) {
		console.error(config.name, report.exceptionSnapshots?.at(-1)?.rawStack ?? "无客机异常栈");
	}
	console.error("失败现场保留在", directory);
	throw error;
} finally {
	// 客机仍在线时关闭大厅会触发自动重连和浏览器提示。
	await Promise.allSettled([playback?.close(), ...Array.from(scope.clients, ({ page }) => page.close())]);
	await host?.dispose();
	await runtime?.stop();
	if (completed) await rm(directory, { recursive: true, force: true });
}
