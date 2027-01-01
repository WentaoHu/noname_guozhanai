/* global ds, document, innerHeight, innerWidth, navigator */
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { test } from "node:test";
import { sandbox, start, shutdown } from "./host.mjs";
import { connect, join, closeClients } from "../fixtures/clients.mjs";

const sizes = [
	[390, 844],
	[844, 390],
	[320, 568],
	[568, 320],
	[360, 640],
	[667, 375],
	[430, 932],
	[768, 1024],
	[1024, 600],
	[1280, 800],
	[1920, 1080],
	[2560, 1440],
];
const room = page => page.locator(".ds-room[open]");
const click = async (page, name) => {
	const button = room(page).getByRole("button", { name, exact: true });
	if (await page.evaluate(() => navigator.maxTouchPoints > 0)) await button.tap();
	else await button.click();
};

test("独立房间等待页、横竖屏切换、设置与双端聊天", async t => {
	const box = await sandbox(t);
	const match = await start(box, ["--start-policy", "confirm-first"]);
	const clients = [];
	for (const name of ["手机", "电脑"]) {
		const client = await connect(match.scope, match.service.endpoint, name, false, name === "手机");
		clients.push(client);
		client.page.setDefaultTimeout(6000);
		await join(client, match.service.trace.current.roomId);
		await room(client.page).waitFor();
	}
	const [a, b] = clients.map(c => c.page);
	assert.ok(await a.evaluate(() => ds.lib.config.touchscreen && ds.lib.config.phonelayout));
	await room(a).locator("button.seat").waitFor();
	assert.equal(await room(a).locator(".me .admin").count(), 1);
	assert.equal(await room(b).locator(".me .admin").count(), 0);
	const output = "test-results/dedicated/layout";
	await mkdir(output, { recursive: true });
	for (const [width, height] of sizes) {
		const a = width >= 1024 || width === 768 ? clients[1].page : clients[0].page;
		await a.setViewportSize({ width, height });
		for (const view of ["等待", "模式", "武将", "卡牌"]) {
			if (view !== "等待") await click(a, view === "模式" ? (a === b ? "查看设置" : "房间设置") : view);
			if (view === "模式") await room(a).locator("select").waitFor();
			if ([390, 844, 1280].includes(width)) await a.screenshot({ path: output + "/" + width + view + ".png" });
			const issues = await room(a).evaluate(el =>
				[...el.querySelectorAll(".frame,main,footer,header,.seat,footer button,.panel,nav,.tabs")]
					.filter(n => {
						const r = n.getBoundingClientRect();
						return n.scrollWidth > n.clientWidth + 1 || r.x < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || r.y < -1 || (n.matches("footer button") && (r.height < 44 || !n.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))));
					})
					.map(n => n.className || n.tagName)
			);
			assert.deepEqual(issues, [], width + " " + view);
			if (view === "等待") assert.equal(await room(a).locator(".seat").count(), 8);
			if (view === "模式") assert.doesNotMatch(await room(a).innerText(), /鏖战|群雄割据|神武将选择势力|观看下家副将|珠联璧合/);
			if (view === "武将") {
				assert.equal(await room(a).getByRole("switch").count(), 21);
				assert.deepEqual(await room(a).locator('[data-setting-path^="guozhanPool.packs."]').allTextContents(), ["国战标准", "阵", "势", "变", "权", "不臣·上", "不臣·中", "不臣·下", "矢", "弩", "发", "分壁"]);
				assert.doesNotMatch(await room(a).innerText(), /通用武将包|戢鳞潜翼/);
			}
			if (view === "卡牌") assert.deepEqual(await room(a).locator(".deck b").allTextContents(), ["原版", "汉晋势备", "汉晋应变"]);
		}
		await click(a, "返回房间");
		await b.getByText("等待管理员确认", { exact: true }).waitFor();
	}
	await a.setViewportSize({ width: 390, height: 844 });
	for (const page of [a, b]) await click(page, "聊天");
	for (const [from, to, msg] of [
		[a, b, "手机发出"],
		[b, a, "电脑回复"],
	]) {
		await room(from).getByLabel("聊天消息").fill(msg);
		await click(from, "发送");
		await room(to).getByRole("log").getByText(msg, { exact: false }).waitFor();
	}
	await a.screenshot({ path: output + "/chat.png" });
	for (const page of [a, b]) await click(page, "返回");
	await click(a, "分享");
	assert.ok((await room(a).locator("textarea").inputValue()).includes(match.service.endpoint.lobby));
	await click(a, "返回");
	await click(a, "更多");
	await click(a, "退出联机");
	await click(a, "返回");
	await click(a, "房间设置");
	await click(a, "武将");
	const pack = room(a).locator('[data-setting-path="guozhanPool.packs.guozhan_zhen"]');
	await pack.tap();
	await a.setViewportSize({ width: 844, height: 390 });
	assert.equal(await pack.getAttribute("aria-checked"), "true");
	await click(a, "放弃修改");
	await b.getByText("等待管理员确认", { exact: true }).waitFor();
	await room(a).locator("button.seat").tap();
	await click(a, "确认移交");
	await room(b).locator(".me .admin").waitFor();
	await b.setViewportSize({ width: 1280, height: 800 });
	await b.screenshot({ path: output + "/desktop.png" });
	await click(b, "确认开局");
	await match.scope.wait(() => match.service.trace.phase === "playing", "确认开局");
	for (const page of [a, b]) await room(page).waitFor({ state: "hidden" });
	assert.equal(match.events.filter(e => e.type === "started").length, 1);
	await closeClients(clients);
	await shutdown(match);
});
