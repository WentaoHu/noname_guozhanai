// Supplement auto.mjs (whose deck audit is specific to the Han-Jin deck).
// Observe one normal opening, no replacement start routine or strategy.
import assert from "node:assert/strict";
import { launchBrowser, origin, serveGuozhan } from "./harness/browser.mjs";
import { publicPacks } from "./public-roster.mjs";

const browser = await launchBrowser();
try {
	const page = await browser.newPage({ serviceWorkers: "block" });
	await serveGuozhan(page);
	await page.addInitScript(() => {
		localStorage.setItem("gplv3_noname_alerted", "true");
		localStorage.setItem("noname_0.9_loadtime", "60000");
	});
	page.on("pageerror", error => console.error(error));
	await page.goto(origin + "/");
	await page.evaluate(async packs => {
		const { lib, game, ui, _status } = await import("/noname.js");
		const mode = (await import("/mode/guozhan/index.js")).default;
		lib.config.guozhan_pool = { packs: Object.fromEntries(Object.keys(mode.characterSort.mode_guozhan)
			.map(key => [key, packs.includes(key)])), factions: { jin: false }, showUnmaintained: false };
		Object.assign(lib.config.mode_config.guozhan, { player_number: 8, guozhan_mode: "normal" });
		lib.config.game_speed = "vvfast";
		lib.config.version = lib.version;
		lib.config.auto_confirm = true;
		lib.config.ignore_error = false;
		delete lib.config.continue_name;
		lib.announce.subscribe("Noname.Game.Event.Changed", ([event]) => {
			if (event.name === "chooseCharacter" && !_status.auto) ui.click.auto("forced");
		});
		const stats = window.audit = { calls: 0, fineRanks: 0, fallback: 0 };
		for (const [method, key] of [["guozhanSelectDraftPair", "calls"], ["guozhanBaseRank", "fineRanks"], ["guozhanRandomChoice", "fallback"]]) {
			const original = mode.get[method];
			mode.get[method] = function (...args) {
				stats[key]++;
				return original.apply(this, args);
			};
		}
		const cards = ui.create.cards;
		ui.create.cards = function (...args) {
			const result = cards.apply(this, args);
			const key = ([suit, number, name, nature]) => JSON.stringify([suit, number, name, nature ?? null]);
			const actual = Array.from(ui.cardPile.childNodes, c => key([c.suit, c.number, c.name, c.nature])).sort();
			const expected = mode.guozhanPile.filter(c => c[2] !== "jilinqianyi" || lib.card.list.some(x => x[2] === c[2])).map(key).sort();
			stats.mode = _status.mode;
			stats.actual = actual.length;
			stats.expected = expected.length;
			stats.match = JSON.stringify(actual) === JSON.stringify(expected);
			return result;
		};
		window.opened = () => game.players.length === 8 && game.players.every(p => p.name2);
	}, publicPacks);
	await page.locator('#splash > div[link="guozhan"]').click();
	const ok = page.getByText("确定", { exact: true }).last();
	const start = Date.now();
	while (!await page.evaluate(() => window.opened() && window.audit.actual)) {
		if (Date.now() - start > 60000) throw Error("Opening timed out " + JSON.stringify(await page.evaluate(() => window.audit)));
		if (await ok.isVisible()) await ok.click({ timeout: 3000 });
		await page.waitForTimeout(500);
	}
	const result = await page.evaluate(() => window.audit);
	console.log("AI-04 normal opening", result);
	assert.equal(result.mode, "normal");
	assert.ok(result.match && result.actual > 0);
	assert.equal(result.calls, 8);
	assert.ok(result.fineRanks >= 16);
	assert.equal(result.fallback, 0);
} finally {
	await browser.close();
}
