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
	assert.equal(manifest.filter(path => path.startsWith("image/guozhan/card/")).length, 82);
	const dialog = page.locator(".deck-panel");
	const gallery = dialog.locator(".card-gallery");
	const cards = () => gallery.locator(".card");
	const equipment = name => gallery.locator('[data-card-name="' + name + '"]');
	const button = name => dialog.getByRole("button", { name, exact: true });
	const nativeArt = ["jiu", "sha", "tao", "chiling", "gz_hj_xuehai_mowangzun"];
	async function checkHanjinArt() {
		assert.deepEqual(await gallery.locator(".card:not(.complete-face)").evaluateAll(nodes =>
			[...new Set(nodes.map(node => node.dataset.cardName))].sort()), [...nativeArt].sort());
		for (const name of nativeArt) {
			const illustrations = await equipment(name).evaluateAll(nodes => nodes.map(node => ({
				name: getComputedStyle(node.querySelector(".name")).display,
				image: getComputedStyle(node.querySelector(".image")).backgroundImage,
			})));
			assert.ok(illustrations.length && illustrations.every(art =>
				art.name !== "none" && art.image.includes(`/image/card/${name}.png`)), name);
		}
		assert.equal(await gallery.locator(".card.complete-face > .image").evaluateAll(nodes =>
			nodes.every(node => getComputedStyle(node).backgroundImage.includes("/image/guozhan/card/"))), true);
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
		range: getComputedStyle(node.querySelector(".printed-range")).display,
		info: getComputedStyle(node.querySelector(".info")).left,
		size: getComputedStyle(node.querySelector(".image")).backgroundSize,
		image: getComputedStyle(node.querySelector(".image")).backgroundImage,
		width: node.offsetWidth,
		height: node.offsetHeight,
		cardid: node.cardid,
	}));
	assert.equal(art.completeFace, true);
	assert.equal(art.name, "none");
	assert.equal(art.range, "none");
	assert.equal(art.size, "100% 100%");
	assert.match(art.image, /gz_han_chixiao\.png/);
	assert.equal(art.info, "5px");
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

	await button("汉晋势备").click();
	const shibeiCount = await page.evaluate(async () => {
		const { buildHanjinShibeiPile } = await import("/mode/guozhan/src/info/hanjinPile.js");
		return buildHanjinShibeiPile(["wei","shu","wu","qun","han"],false).length;
	});
	assert.equal(await cards().count(), shibeiCount);
	assert.equal(await equipment("tongque").count(), 0);
	assert.equal(await dialog.getByRole("checkbox", {name:"启用应变"}).count(), 0);
	await checkHanjinArt();
	await button("汉晋应变").click();
	await equipment("gz_hj_dragon_phoenix").waitFor();
	const hanjinCount = await page.evaluate(async () => {
		const { buildHanjinPile } = await import("/mode/guozhan/src/info/hanjinPile.js");
		return buildHanjinPile(["wei","shu","wu","qun","han"], false).length;
	});
	assert.equal(await cards().count(), hanjinCount);
	await checkHanjinArt();
	assert.equal(await equipment("gz_hj_zouyu_fan").count(), 0);
	assert.equal(await equipment("huxinjing").count(), 1);
	assert.equal(await equipment("tongque").count(), 1);
	assert.ok(await gallery.locator(".cardtag").count() > 0);
	// Every background file shown by the live renderer must be loadable.
	await gallery.locator(".card > .image").evaluateAll(async images => {
		const urls = new Set(images.map(node => getComputedStyle(node).backgroundImage.match(/^url\("?(.*?)"?\)$/)?.[1]).filter(Boolean));
		await Promise.all([...urls].map(async url => {
			const img = new Image();
			img.src = url;
			await img.decode();
			if (!img.naturalWidth) throw new Error("Missing image: " + url);
		}));
	});
	await dialog.getByRole("button", {name: /^君主装备 ·/}).click();
	const lordCards = dialog.locator(".lord-grid .equip");
	assert.equal(await lordCards.count(), 14);
	assert.equal(await dialog.locator(".lord-grid .card.complete-face").count(), 13);
	assert.equal(await dialog.locator('.lord-grid .card[data-card-name="gz_hj_xuehai_mowangzun"]:not(.complete-face)').count(), 1);
	const columns = await lordCards.evaluateAll(nodes => new Set(nodes.map(node => node.getBoundingClientRect().left)).size);
	assert.ok(columns > 1, "desktop lord cards auto-wrap across columns");
	const dragon = lordCards.filter({ hasText: "飞龙夺凤" });
	await dragon.locator("input").uncheck();
	assert.match(await dragon.innerText(), /预览中未加入/);
	await dialog.getByRole("button", {name: /^牌面 ·/}).click();
	assert.equal(await equipment("gz_hj_dragon_phoenix").count(), 0);
	assert.equal(await equipment("cixiong").count(), 1);
	await dialog.getByRole("checkbox", {name: "启用应变"}).uncheck();
	assert.equal(await equipment("tongque").count(), 0);
	assert.equal(await cards().count(), hanjinCount - 1);
	assert.ok(await gallery.locator(".cardtag").count() > 0, "lianheng tags survive");

	await page.setViewportSize({width:390,height:800});
	await dialog.getByRole("button", {name: /^君主装备 ·/}).click();
	assert.ok(await dialog.locator(".deck-scroll").evaluate(node => node.scrollWidth <= node.clientWidth + 1), "mobile grid has no horizontal overflow");
	await button("关闭").click();
	assert.equal(await dialog.isVisible(), false);
	console.log("Deck preview: legacy/HanJin cards, complete faces, live replacement, adaptation toggle, image loading, responsive lord grid passed");
} finally {
	await browser.close();
}
