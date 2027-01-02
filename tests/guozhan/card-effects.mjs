/* global document, innerWidth, innerHeight, localStorage */
import assert from "node:assert/strict";
import { launchBrowser, origin, serveGuozhan } from "./harness/browser.mjs";

const browser = await launchBrowser();
const sizes = [
	[568, 320],
	[667, 375],
	[740, 360],
	[844, 390],
	[852, 393],
	[932, 430],
	[1004, 443],
	[1024, 768],
	[1180, 820],
	[1280, 720],
	[1440, 900],
	[1920, 1080],
];
const viewports = sizes.flatMap(([w, h]) => [
	[w, h],
	[h, w],
]);
try {
	const page = await browser.newPage({ hasTouch: true, viewport: { width: 390, height: 844 } });
	const errors = [];
	page.on("pageerror", e => errors.push(e.message));
	page.on("dialog", d => d.dismiss());
	await serveGuozhan(page, "harness/card-effects.mjs", false, null, { presentation: true });
	await page.addInitScript(() => {
		globalThis.__guozhanInstant = false;
		localStorage.setItem("gplv3_noname_alerted", "true");
		localStorage.setItem("noname_0.9_directstart", "true");
		localStorage.setItem(
			"noname_0.9_config",
			JSON.stringify({ layout: "long2", touchscreen: true, phonelayout: true, animation: true, background_music: "music_off" })
		);
	});
	await page.goto(origin, { waitUntil: "domcontentloaded" });
	await page.waitForFunction(() => window.effectsReady, null, { timeout: 45000 });
	const layouts = await page.evaluate(async () => {
		const { lib } = await import("/noname.js");
		await document.fonts.ready;
		return Object.keys(lib.configMenu.appearence.config.layout.item);
	});
	for (const layout of layouts) {
		await page.evaluate(async key => {
			const { lib } = await import("/noname.js");
			lib.configMenu.appearence.config.layout.onclick(key);
		}, layout);
		await page.waitForFunction(async key => {
			const { ui } = await import("/noname.js");
			return ui.css.layout.href.endsWith("/" + key + "/layout.css") && !!ui.css.layout.sheet && !document.querySelector(".loading-screen");
		}, layout);
		for (const [width, height] of viewports) {
			await page.setViewportSize({ width, height });
			await page.waitForTimeout(850);
			const problems = await page.evaluate(async () => {
				const { game, lib, get } = await import("/noname.js");
				const failures = [];
				function check(node, description) {
					if (!node) {
						failures.push(description + " missing");
						return;
					}
					const rect = node.getBoundingClientRect();
					if (
						rect.width < 1 ||
						rect.height < 1 ||
						rect.x < -0.5 ||
						rect.y < -0.5 ||
						rect.right > innerWidth + 0.5 ||
						rect.bottom > innerHeight + 0.5
					)
						failures.push(description + " " + JSON.stringify(rect));
					if (getComputedStyle(node).pointerEvents !== "none") failures.push(description + " blocks taps");
				}
				const skills = [
					"guanshi_skill",
					"bagua_skill",
					"yuxi_skill",
					"qinglong_guozhan",
					"zhangba_skill",
					"zhuge_skill",
					"zhuque_skill",
					"gz_han_chixiao_skill",
				];
				for (const [i, player] of game.players.entries()) {
					const card = player.getVCards("e")[0];
					const before = document.querySelectorAll(".weapon-effect-cue").length;
					player.trySkillAnimate(skills[i], skills[i]);
					if (lib.skill[skills[i]].deferEquipEffect) {
						if (document.querySelectorAll(".weapon-effect-cue").length !== before) failures.push(skills[i] + " played before resolving");
						player.tryResolvedEquipEffect(skills[i]);
					}
					const cues = document.querySelectorAll(".weapon-effect-cue");
					if (cues.length !== before + 1) {
						failures.push(skills[i] + " activation missing " + JSON.stringify(player.node.equips.firstElementChild?.getBoundingClientRect()));
						continue;
					}
					const cue = cues[cues.length - 1];
					if (cue.textContent !== get.translation(card.name)) failures.push(card.name + " label " + cue.textContent);
					if (i < 3 && cue.dataset.family !== ["chop", "guard", "treasure"][i]) failures.push(card.name + " wrong family");
					check(cue, card.name);
					check(cue.querySelector(".weapon-effect-name"), card.name + " label");
				}
				for (const [suit, n, name, faction] of lib.card.zhaoshu.factionTricks) {
					game.me.$factionTrickEffect([[suit, n, name, null], faction]);
					const cue = document.querySelector(".faction-trick-effect:last-child");
					check(cue, name);
					if (!cue) continue;
					const title = cue.querySelector(".faction-trick-name");
					check(title, name + " caption");
					if (title.children.length !== 4 || title.textContent !== get.translation(name)) failures.push(name + " wrong title");
					const box = cue.getBoundingClientRect();
					if (Math.abs(box.x + box.width / 2 - innerWidth / 2) > 1 || box.width > innerWidth * 0.5) failures.push(name + " not centered");
					const hand = document.querySelector("#handcards1 .card")?.getBoundingClientRect();
					if (hand && title.getBoundingClientRect().bottom > hand.top + 2) failures.push(name + " overlaps hand");
				}
				return failures;
			});
			assert.deepEqual(problems, [], layout + " " + width + "x" + height + " " + JSON.stringify(problems));
		}
		console.log(layout, viewports.length, "viewports passed");
	}
	await page.waitForFunction(() => !document.querySelector(".weapon-effect-cue,.faction-trick-effect"));
	// Exercise the other weapon families through their real equipment registrations.
	const artPaths = await page.evaluate(async () => {
		const { game, lib, get } = await import("/noname.js");
		const cards = [
			"guanshi",
			"qinglong",
			"qinggang",
			"cixiong",
			"hanbing",
			"qilin",
			"zhangba",
			"zhuge",
			"fangtian",
			"sanjian",
			"zhuque",
			"wutiesuolian",
			"wuxinghelingshan",
			"jilinqianyi",
			"gz_han_chixiao",
			"feilongduofeng",
			"gz_hj_dragon_phoenix",
			"gz_hj_shenshou_sizhao",
			"bagua",
			"baiyin",
			"tengjia",
			"yuxi",
			"muniu",
			"dinglanyemingzhu",
		];
		const urls = [];
		for (const name of cards) {
			const me = game.me;
			for (const card of me.getVCards("e")) me.removeVirtualEquip(card);
			me.directequip([game.createCard2(name, "spade", 1)]);
			const skill = lib.card[name].skills[0];
			const previous = document.querySelectorAll(".weapon-effect-cue").length;
			me.trySkillAnimate(skill, skill);
			if (lib.skill[skill].deferEquipEffect) me.tryResolvedEquipEffect(skill);
			const effects = document.querySelectorAll(".weapon-effect-cue");
			const cue = effects[effects.length - 1];
			if (effects.length !== previous + 1 || cue.textContent !== get.translation(name)) throw Error(name + " source mismatch");
			const url = getComputedStyle(cue.querySelector(".card-fx-art")).backgroundImage;
			urls.push(url.slice(5, -2));
		}
		for (const url of [...urls, lib.assetURL + "image/cardEffects/factions.webp"]) {
			const image = new Image();
			image.src = url;
			try {
				await image.decode();
			} catch {
				throw Error("Missing art: " + url);
			}
		}
		for (const card of game.me.getVCards("e")) game.me.removeVirtualEquip(card);
		game.me.directequip([game.createCard2("guanshi", "diamond", 5)]);
		return new Set(urls).size;
	});
	assert.equal(artPaths, 24);

	await page.waitForFunction(() => !document.querySelector(".weapon-effect-cue"));
	await page.emulateMedia({ reducedMotion: "reduce" });
	assert.equal(
		await page.evaluate(async () => {
			const { game } = await import("/noname.js");
			game.me.trySkillAnimate("guanshi_skill", "guanshi_skill");
			game.me.$factionTrickEffect([["heart", 1, "gz_guguoanbang"], "wu"]);
			return document.querySelectorAll(".weapon-effect-cue,.faction-trick-effect").length;
		}),
		0
	);
	assert.deepEqual(errors, []);
	console.log("Passed", layouts.length * viewports.length, "layouts, cleanup and reduced motion");
} finally {
	await browser.close();
}
