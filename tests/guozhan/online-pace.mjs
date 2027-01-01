import assert from "node:assert/strict";
import { installPayment } from "./online-commander.mjs";

// Reuse the fixed eight-seat draft, with the guest at Wang Ping. Stop only
// the fixture between plays so the guest can reconnect through the lobby.
async function installPace() {
	const { game, lib, _status } = window.match;
	game.phaseLoop = () => {
		const next = game.createEvent("testPace");
		next.setContent(async () => {
			const actor = game.players.find(p => p.name1 === "gz_zhaoyun");
			const target = game.players.find(p => p.name1 === "gz_zhangliao");
			// The fixture replaces phaseLoop. Mirror the first phase's lobby signal
			// so the real server accepts a returning player in a started room.
			lib.configOL.observe = lib.configOL.observeReady = true;
			game.send("server", "config", lib.configOL);
			_status.currentPhase = actor;
			game.broadcastAll(player => { player.hp = 4; player.update(); }, target);
			const durations = window.durations = [];
			for (let i = 0; i < 3; i++) {
				await new Promise(resolve => { window.playNext = resolve; });
				window.playNext = null;
				const card = game.createCard2("sha", "club", 6 + i);
				actor.directgain([card]);
				const start = performance.now();
				await actor.useCard(card, target);
				durations.push(Math.round(performance.now() - start));
			}
			// Keep the fourth title from replacing the third before the guest
			// samples it. This fixture gate is outside both timing measurements.
			await new Promise(resolve => { window.playResponse = resolve; });
			const guest = game.players.find(p => p.ws);
			const dodge = game.createCard2("shan", "heart", 2);
			guest.directgain([dodge]);
			const card = game.createCard2("sha", "club", 9);
			actor.directgain([card]);
			window.responseStart = performance.now();
			await actor.useCard(card, guest);
			window.finished = { health: guest.hp, hand: guest.countCards("h") };
			await new Promise(resolve => { window.volley = resolve; });
			const linked = game.players.filter(p => p !== game.me && ["gz_zhanghe", "gz_sunjian", "gz_zhouyu", "gz_sunquan"].includes(p.name1)).slice(0, 3);
			const targets = linked.slice(0, 2);
			targets[1].directgain([game.createCard2("shan", "diamond", 2)]);
			const volley = game.createCard2("wanjian", "heart", 1);
			actor.directgain([volley]);
			await actor.useCard(volley, targets);
			window.volleyHp = targets.map(p => p.hp);
			await new Promise(resolve => { window.chain = resolve; });
			for (const player of linked) await player.link(true);
			const fire = game.createCard2("sha", "heart", 4, "fire");
			actor.directgain([fire]);
			await actor.useCard(fire, linked[0]);
			window.chainHp = linked.map(p => p.hp);
		});
		return next;
	};
	lib.config.ai_play_delay = "standard";
}

export async function verifyPace([host, guest], reports, observe, lobby) {
	await host.evaluate(installPayment);
	await host.evaluate(installPace);
	await guest.evaluate(async () => {
		const { game } = window.match;
		game.saveConfig("ai_play_delay", "slow");
		await new Promise(resolve => game.saveConfig("show_ai_action_bar", false, false, resolve));
	});
	await host.evaluate(() => match.ui.connectStartButton.click());
	await host.waitForFunction(() => window.playNext);
	await guest.waitForFunction(() => match.game.me?.name1 === "gz_wangping");
	const guestId = await guest.evaluate(() => match.game.me.playerid);
	const timeout = await host.evaluate(() => match.lib.configOL.choose_timeout);
	const enableDisplay = () => { window.__guozhanInstant = false; };
	await host.evaluate(enableDisplay);
	await guest.evaluate(enableDisplay);
	for (let i = 0; i < 3; i++) {
		if (i === 1) {
			await guest.reload();
			const splash = guest.locator('#splash > div[link="connect"]');
			await guest.locator('#splash > div[link="connect"]:visible, .connect-address-actions:visible').first().waitFor();
			await guest.evaluate(observe, { name: "客机", lobby });
			if (await splash.isVisible()) await splash.click();
			await guest.getByLabel("大厅地址", { exact: true }).fill(lobby);
			await guest.locator(".connect-address-actions").getByText("连接", { exact: true }).click();
			await guest.waitForFunction(id => match.game.online && match.game.me?.playerid === id && match.game.players.length === 8, guestId);
			await guest.evaluate(enableDisplay);
			assert.deepEqual(await guest.evaluate(() => [match.lib.config.show_ai_action_bar, match.lib.config.ai_play_delay]), [false, "slow"]);
			console.log("客机已重连原席，保留关闭和慢速");
		}
		if (i === 2) {
			await guest.evaluate(() => match.game.saveConfig("show_ai_action_bar", true));
			await host.evaluate(() => match.game.saveConfig("show_ai_action_bar", false));
		}
		await host.waitForFunction(() => window.playNext);
		await host.evaluate(() => window.playNext());
		await guest.waitForFunction(hp => match.game.players.find(p => p.name1 === "gz_zhangliao")?.hp === hp, 3 - i);
		const shown = i === 2 ? guest : host;
		const muted = i === 2 ? host : guest;
		assert.match(await shown.locator("#gz-action-bar strong").textContent(), /赵云对张辽使用【杀】/);
		assert.equal(await muted.locator("#gz-action-bar").count(), 0);
		assert.equal(await muted.locator(".gz-action-source").count(), 1);
		assert.equal(await muted.locator(".gz-action-hit").count(), 1);
	}
	await host.waitForFunction(() => window.playResponse);
	await host.evaluate(() => window.playResponse());
	await guest.waitForFunction(() => match._status.imchoosing && match._status.event.type === "respondShan");
	const promptMs = await host.evaluate(() => Math.round(performance.now() - window.responseStart));
	assert.match(await guest.locator("#gz-action-bar strong").textContent(), /赵云对王平使用【杀】/);
	console.log("客机响应窗口已打开，主机经过 ms", promptMs);
	await guest.locator("#handcards1 .card.selectable").first().click();
	await guest.evaluate(() => { if (match.ui.confirm && match._status.imchoosing) match.ui.click.ok(); });
	await host.waitForFunction(() => window.finished);
	assert.deepEqual(await host.evaluate(() => window.finished), { health: 1, hand: 0 });
	// Sample both pages while the card resolves. By the time useCard returns
	// (after animations) the result may already have disappeared.
	async function groupRows(trigger, count) {
		const [a, b] = await Promise.all([
			...[host, guest].map(async page => {
				const snapshot = await page.waitForFunction(count => {
					const bar = document.querySelector("#gz-action-bar.grouped");
					if (!bar || getComputedStyle(bar).visibility !== "visible") return;
					const rows = Array.from(bar.lastChild.children, node => node.textContent);
					if (rows.length === count && !rows.some(row => row.endsWith("结算中"))) return rows;
				}, count, { timeout: 10000 });
				return snapshot.jsonValue();
			}),
			host.evaluate(trigger),
		]);
		assert.deepEqual(a, b);
		return a;
	}
	const results = await groupRows(() => {
		match.game.saveConfig("show_ai_action_bar", true);
		window.volley();
	}, 2);
	await host.waitForFunction(() => window.volleyHp);
	assert.deepEqual(await host.evaluate(() => window.volleyHp), [2, 3]);
	assert.ok(results.some(row => row.endsWith("出【闪】")));
	assert.ok(results.some(row => row.endsWith("受到1点伤害")));
	console.log("主客机万箭结果", results);
	const chain = await groupRows(() => window.chain(), 3);
	await host.waitForFunction(() => window.chainHp);
	assert.deepEqual(await host.evaluate(() => window.chainHp), [1, 2, 2]);
	assert.match(chain[0], /受到1点火焰伤害$/);
	assert.match(chain[1], /连环 ×1 · 1点火伤$/);
	assert.match(chain[2], /连环 ×2 · 1点火伤$/);
	console.log("主客机火杀结果", chain);
	const durations = await host.evaluate(() => window.durations);
	console.log("主机用牌耗时 ms", durations);
	assert.ok(durations[0] >= 790 && durations[1] >= 590);
	for (const [i, page] of [host, guest].entries()) {
		assert.equal(await page.locator("#arenalog > div").count(), 0);
		assert.match(await page.evaluate(() => match.ui.sidebar.textContent), /赵云.*张辽.*杀/);
		await page.evaluate(() => window.flushGuozhanDiagnostics());
		reports[i].state = await page.evaluate(() => window.readMatch());
		assert.equal(await page.evaluate(() => match.lib.configOL.choose_timeout), timeout);
		assert.equal(reports[i].exceptionCount, 0);
		assert.deepEqual(reports[i].errors, []);
	}
}
