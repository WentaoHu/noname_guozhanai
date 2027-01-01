import assert from "node:assert/strict";
import { launchBrowser, origin, serveGuozhan } from "./harness/browser.mjs";

const browser = await launchBrowser();
try {
	const page = await browser.newPage({ serviceWorkers: "block", viewport: { width: 1280, height: 800 } });
	page.setDefaultTimeout(15000);
	await serveGuozhan(page);
	await page.addInitScript(() => localStorage.setItem("gplv3_noname_alerted", "true"));
	await page.goto(origin + "/");
	const manifest = await page.evaluate(async () => (await fetch("/game/asset.json")).json());
	assert.equal(manifest.some(path => path.startsWith("image/guozhan/card/")), false);
	const dialog = page.locator(".deck-panel");
	const gallery = dialog.locator(".card-gallery");
	const cards = () => gallery.locator(".card");
	const equipment = name => gallery.locator('[data-card-name="' + name + '"]');
	const button = name => dialog.getByRole("button", { name, exact: true });
	const settings = page.getByRole("dialog", { name: "对局设置" });
	const editDeck = () => button("牌堆设置").click();
	async function applyDeck(name) {
		await editDeck();
		await settings.getByRole("button", { name, exact: true }).click();
		if (name === "汉晋势备") assert.equal(await settings.getByRole("switch", { name: "启用应变" }).count(), 0);
		await settings.getByRole("button", { name: "浏览牌面" }).click();
		await gallery.waitFor();
	}
	async function checkNativeArt(scope) {
		assert.equal(await scope.locator(".card.complete-face").count(), 0);
		const illustrations = await scope.locator(".card").evaluateAll(nodes => nodes.map(node => ({
			id: node.dataset.cardName,
			name: getComputedStyle(node.querySelector(".name")).display,
			image: getComputedStyle(node.querySelector(".image")).backgroundImage,
		})));
		assert.ok(illustrations.length);
		for (const art of illustrations) {
			assert.notEqual(art.name, "none", art.id);
			assert.match(art.image, /\/image\/card\/[^/]+\.png/, art.id);
		}
		await scope.locator(".card > .image").evaluateAll(async nodes => {
			const urls = new Set(nodes.map(node => getComputedStyle(node).backgroundImage.match(/^url\("?(.*?)"?\)$/)[1]));
			await Promise.all([...urls].map(async url => {
				const img = new Image();
				img.src = url;
				await img.decode();
				if (!img.naturalWidth) throw new Error("Missing image: " + url);
			}));
		});
	}

	await page.locator('#splash [aria-label="牌堆"]').click();
	await gallery.waitFor();
	// Wait for the actual engine nodes, not just the Vue wrappers.
	await equipment("gz_han_chixiao").waitFor();
	const oldCount = await page.evaluate(async () => {
		const { normal } = await import("/mode/guozhan/src/info/pile.js");
		return normal.filter(card => card[2] !== "jilinqianyi").length;
	});
	assert.equal(await cards().count(), oldCount, "all physical legacy cards have real previews");

	const art = await equipment("gz_han_chixiao").evaluate(node => ({
		completeFace: node.classList.contains("complete-face"),
		name: getComputedStyle(node.querySelector(".name")).display,
		range: node.querySelector(".range").textContent,
		info: node.querySelector(".info").textContent,
		image: getComputedStyle(node.querySelector(".image")).backgroundImage,
		width: node.offsetWidth,
		height: node.offsetHeight,
		cardid: node.cardid,
	}));
	assert.equal(art.completeFace, false);
	assert.notEqual(art.name, "none");
	assert.match(art.range, /范围.*3/);
	assert.match(art.info, /♥.*9/);
	assert.match(art.image, /\/image\/card\/gz_han_chixiao\.png/);
	assert.equal(art.width, 104);
	const expectedHeight = await page.evaluate(async () => {
		const { game, lib } = await import("/noname.js");
		return lib.config.cardshape === "oblong" && ["mobile", "long2", "nova", "long"].includes(game.layout) ? 120 : 104;
	});
	assert.equal(art.height, expectedHeight);
	assert.equal(art.cardid, undefined, "preview does not register physical card ids");
	const legacy = await equipment("jueying").first().evaluate(node => ({
		name: getComputedStyle(node.querySelector(".name")).display,
		completeFace: node.classList.contains("complete-face"),
		width: node.offsetWidth,
		height: node.offsetHeight,
	}));
	assert.notEqual(legacy.name, "none");
	assert.equal(legacy.completeFace, false);
	assert.equal(legacy.width, art.width);
	assert.equal(legacy.height, art.height);
	await gallery.getByRole("button", {name: "赤霄剑 ♥9"}).click();
	assert.match(await dialog.locator(".deck-detail").innerText(), /赤霄剑/);

	await applyDeck("汉晋势备");
	const shibeiCount = await page.evaluate(async () => {
		const { buildHanjinShibeiPile } = await import("/mode/guozhan/src/info/hanjinPile.js");
		return buildHanjinShibeiPile(["wei","shu","wu","qun","han"],false).length;
	});
	assert.equal(await cards().count(), shibeiCount);
	assert.equal(await equipment("tongque").count(), 0);
	await checkNativeArt(gallery);
	await applyDeck("汉晋应变");
	await equipment("gz_hj_dragon_phoenix").waitFor();
	const hanjinCount = await page.evaluate(async () => {
		const { buildHanjinPile } = await import("/mode/guozhan/src/info/hanjinPile.js");
		return buildHanjinPile(["wei","shu","wu","qun","han"], false).length;
	});
	assert.equal(await cards().count(), hanjinCount);
	await checkNativeArt(gallery);
	assert.equal(await equipment("gz_hj_zouyu_fan").count(), 0);
	assert.equal(await equipment("huxinjing").count(), 1);
	assert.equal(await equipment("tongque").count(), 1);
	assert.ok(await gallery.locator(".cardtag").count() > 0);
	await dialog.getByRole("button", {name: /^君主装备 ·/}).click();
	const lordCards = dialog.locator(".lord-grid .equip");
	assert.equal(await lordCards.count(), 14);
	for (const id of await lordCards.locator(".card").evaluateAll(nodes => nodes.map(node => node.dataset.cardName))) {
		assert.ok(manifest.includes(`image/card/${id}.png`), id);
	}
	await checkNativeArt(dialog.locator(".lord-grid"));
	await dialog.locator(".lord-grid .card > .image").evaluateAll(async nodes => {
		for (const node of nodes) {
			const img = new Image();
			img.src = getComputedStyle(node).backgroundImage.match(/^url\("?(.*?)"?\)$/)[1];
			await img.decode();
			const canvas = document.createElement("canvas");
			canvas.width = img.naturalWidth;
			canvas.height = img.naturalHeight;
			const context = canvas.getContext("2d");
			context.drawImage(img, 0, 0);
			const top = context.getImageData(0, 0, canvas.width, Math.floor(canvas.height / 5)).data;
			let transparent = 0;
			for (let index = 3; index < top.length; index += 4) {
				if (top[index] < 24) transparent++;
			}
			if (transparent < top.length / 8) throw Error("Lord illustration covers the native rank area: " + img.src);
		}
	});
	const columns = await lordCards.evaluateAll(nodes => new Set(nodes.map(node => node.getBoundingClientRect().left)).size);
	assert.ok(columns > 1, "desktop lord cards auto-wrap across columns");
	const dragon = lordCards.filter({ hasText: "飞龙夺凤" });
	await editDeck();
	await settings.getByText("君主装备", { exact: true }).click();
	await settings.getByRole("switch", { name: "禁用飞龙夺凤" }).check();
	await settings.getByRole("button", { name: "浏览牌面" }).click();
	assert.equal(await equipment("gz_hj_dragon_phoenix").count(), 0);
	assert.equal(await equipment("cixiong").count(), 1);
	await dialog.getByRole("button", {name: /^君主装备 ·/}).click();
	assert.match(await dragon.innerText(), /预览中未加入/);
	await editDeck();
	await settings.getByRole("switch", { name: "启用应变" }).uncheck();
	await settings.getByRole("button", { name: "浏览牌面" }).click();
	assert.equal(await equipment("tongque").count(), 0);
	assert.equal(await cards().count(), hanjinCount - 1);
	assert.ok(await gallery.locator(".cardtag").count() > 0, "lianheng tags survive");

	await page.setViewportSize({width:390,height:800});
	await dialog.getByRole("button", {name: /^君主装备 ·/}).click();
	assert.ok(await dialog.locator(".deck-scroll").evaluate(node => node.scrollWidth <= node.clientWidth + 1), "mobile grid has no horizontal overflow");
	await button("关闭").click();
	assert.equal(await dialog.isVisible(), false);
	console.log("Deck preview: native HanJin illustrations, live replacement, adaptation toggle, image loading, responsive lord grid passed");
} finally {
	await browser.close();
}
