import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { loadPublicRoster } from "./public-roster.mjs";
import { launchBrowser, origin, serveGuozhan } from "./harness/browser.mjs";

const assets = JSON.parse(await readFile("dist/web/game/asset.json", "utf8"));
assert.ok(assets.includes("image/character/default_silhouette_male.jpg"));
const archived = /db_wenyang\.|\/db(quedi|zhuifeng|chongjian|choujue)\d+\.mp3$/;
assert.deepEqual(assets.filter(file => archived.test(file)), []);
// 同名正式武将播放国战专用文件，展品的旧音频不随网页发布。
const audioIndex = JSON.parse(await readFile("dist/web/web-files.json", "utf8"));
for (const id of ["caozhen", "fuwan", "gaoshun", "chengpu", "sunhao", "caochun"]) {
	assert.ok(!audioIndex["audio/die"][1].includes(id + ".mp3"), id);
	assert.ok(!assets.includes("audio/die/" + id + ".mp3"), id);
}

const browser = await launchBrowser();
try {
	const page = await browser.newPage({ serviceWorkers: "block", hasTouch: true, viewport: { width: 390, height: 800 } });
	page.setDefaultTimeout(8000);
	await serveGuozhan(page);
	await page.addInitScript(() => localStorage.setItem("gplv3_noname_alerted", "true"));
	await page.goto(origin + "/");
	const dialog = page.locator(".roster-dialog");
	const button = name => dialog.getByRole("button", { name, exact: true });
	const toggle = name => dialog.getByRole("switch", { name, exact: true });
	const open = async () => {
		await page.locator('#splash [aria-label="将池"]').click();
		await button("不臣").click();
	};
	// 模拟旧存档中仍开启双势力旧包的情况。
	await page.locator('#splash [aria-label="将池"]').waitFor();
	await page.evaluate(async () => {
		const { game, lib } = await import("/noname.js");
		const { guozhanPoolConfigKey } = await import("/mode/guozhan/src/pool.js");
		const key = guozhanPoolConfigKey(false);
		game.saveConfig(key, { ...lib.config[key], showUnmaintained: true, packs: { ...lib.config[key]?.packs, guozhan_double: true, guozhan_others: true, guozhan_sp: true, guozhan_other: true } });
	});
	await page.getByRole("button", { name: /调整规则/ }).click();
	const rules = page.getByRole("dialog", { name: "对局设置" });
	const setting = name => rules.getByRole("switch", { name, exact: true });
	const tab = name => rules.getByRole("navigation").getByRole("button", { name, exact: true });
	const done = () => rules.getByRole("button", { name: "完成" }).click();
	const browse = () => rules.getByRole("button", { name: "浏览武将" }).click();
	await tab("武将").click();
	assert.equal(await setting("汉").getAttribute("aria-checked"), "true");
	assert.deepEqual(await rules.getByRole("region", { name: "分包" }).getByRole("switch").allTextContents().then(labels => labels.map(label => label.trim())), ["国战标准", "阵", "势", "变", "权", "不臣·上", "不臣·中", "不臣·下", "矢", "弩", "发", "分壁"]);
	await setting("国战标准").click();
	await done();
	await open();
	const configButton = await button("将池配置").boundingBox();
	const tabs = await dialog.getByRole("navigation", { name: "武将分类" }).boundingBox();
	assert.ok(configButton && tabs && configButton.y + configButton.height <= tabs.y);
	await button("将池配置").click();
	assert.equal(await setting("国战标准").getAttribute("aria-checked"), "false");
	await setting("国战标准").click();
	await browse();
	// 不开启晋势力也能查阅各分包。双势力按卡面第一势力排序，保留另一侧的标注。
	const factionOrder = [..."汉魏蜀吴群晋"];
	for (const [label, counts] of [
		["阵势变权", [12, 12, 12, 12]],
		["矢弩发", [12, 12, 6]],
		["不臣", [21, 21, 22]],
		["分壁", [6]],
		["君主", [5]],
		["偏将&士兵", [24]],
	]) {
		await button(label).click();
		const sections = await dialog.locator(".roster-section").evaluateAll(nodes =>
			nodes.map(node => [...node.querySelectorAll("[data-character] small")].map(el => el.textContent[0]))
		);
		assert.deepEqual(sections.map(groups => groups.length), counts, label);
		for (const groups of sections) {
			assert.deepEqual(groups, groups.slice().sort((a, b) => factionOrder.indexOf(a) - factionOrder.indexOf(b)), label);
		}
		if (label === "阵势变权") {
			assert.equal(await dialog.locator("[data-character]").first().locator("small").innerText(), "汉");
			assert.equal(await dialog.locator('[data-character="gz_hj_weiguan"]').count(), 1);
		}
	}
	await button("标准").click();
	assert.deepEqual(await dialog.locator(".roster-section h3").allTextContents(), factionOrder);
	assert.equal(await button("晋标准").count(), 0);
	assert.equal(await dialog.locator('[data-character^="gz_hanjin_jin_"]').count(), 15);
	const caoren = dialog.locator('[data-character="gz_caoren"]');
	await caoren.getByText("统领").waitFor();
	await caoren.click();
	assert.match(await dialog.locator(".retinue").innerText(), /偏将（限一） · 牛金/);
	await dialog.locator(".profile img").evaluateAll(images => Promise.all(images.map(async image => {
		await image.decode();
		if (image.src.includes("default_silhouette")) throw Error(image.src);
	})));
	await button("返回列表").click();
	await dialog.locator('[data-character="gz_zhangliao"]').click();
	assert.match(await dialog.locator(".retinue").innerText(), /翼从 · 并州狼骑/);
	assert.match(await dialog.locator(".retinue p").innerText(), /决斗/);
	await button("返回列表").click();
	await dialog.locator('[data-character="gz_caocao"]').click();
	assert.equal(await dialog.locator(".retinue").count(), 0);
	const readRating = panel => panel.evaluate(element => ({
		score: element.querySelector("strong").textContent,
		dimensions: Array.from(element.querySelectorAll("meter"), meter => [meter.getAttribute("aria-label"), meter.value]),
	}));
	const caoRating = await readRating(dialog.locator(".rating"));
	assert.equal(caoRating.score, "45");
	assert.deepEqual(caoRating.dimensions.map(([label]) => label), ["过牌能力", "输出", "控制", "生存", "团队辅助", "技能频率"]);
	const checkExplanation = async panel => {
		const info = panel.locator(".rating-info");
		const summary = info.locator("summary");
		const explanation = info.locator("p");
		assert.equal(await explanation.isVisible(), false);
		await summary.click();
		await explanation.waitFor();
		assert.match(await explanation.innerText(), /暗将、势力分布和座次/);
		await summary.click();
		assert.equal(await explanation.isVisible(), false);
	};
	await checkExplanation(dialog.locator(".rating"));
	await button("返回列表").click();
	await button("不臣").click();
	const rows = await page.evaluate(async () => {
		const mode = (await import("/mode/guozhan/index.js")).default;
		const pool = await import("/mode/guozhan/src/pool.js");
		return ["shang", "zhong", "xia"].map(part => {
			const pack = "guozhan_buchen_" + part;
			const settings = { showUnmaintained: true, factions: { jin: true }, packs: { [pack]: true } };
			return mode.characterSort.mode_guozhan[pack].map(id => {
				const info = mode.characterPack.mode_guozhan[id];
				return { id, name: mode.translate[id], groups: pool.guozhanCharacterFactions(info),
					enabled: pool.guozhanCharacterEnabled(settings, id, info, pack),
					expansion: pool.guozhanCharacterEnabled({ ...settings, hanjinAdaptation: true,
						packs: { ...settings.packs, guozhan_default: false } }, id, info, pack, "hanjin"),
					jinOff: pool.guozhanCharacterEnabled({ ...settings, hanjinAdaptation: true,
						factions: { jin: false }, packs: { ...settings.packs, guozhan_default: false } }, id, info, pack, "hanjin") };
			});
		});
	});
	assert.deepEqual(rows.map(row => row.length), [21, 21, 22]);
	assert.equal(await dialog.getByLabel("显示未维护武将").count(), 0);
	assert.equal(await button("EX").count(), 0);
	assert.equal(await dialog.getByRole("switch", { name: "SP" }).count(), 0);
	assert.equal(await dialog.locator(".roster-tabs button").last().innerText(), "历史博物馆");
	await button("历史博物馆").click();
	const museum = dialog.getByRole("region", { name: "历史博物馆" });
	assert.equal(await museum.getByRole("switch").count(), 0);
	assert.equal(await museum.getByRole("note").innerText(), "本包所有武将无法开启，因为没有对应的AI升级，仅仅是展示和读取武将技能之用，代表他们曾经来过");
	for (const [label, count] of [["文德武备", 17], ["紫气东来", 5], ["受命于天", 4]]) {
		assert.equal(await museum.getByRole("region", { name: label }).getByRole("button").count(), count);
	}
	const exhibits = museum.locator(".museum-grid button");
	assert.ok(await exhibits.count() > 100);
	assert.equal(await exhibits.first().innerText(), "王异");
	assert.equal(await museum.locator(".museum-grid img").evaluateAll(async images => {
		for (const img of images) img.loading = "eager";
		await Promise.all(images.map(img => img.decode()));
		return images.filter(img => !img.naturalWidth).length;
	}), 0);
	await exhibits.first().click();
	assert.match(await museum.locator("dialog").innerText(), /贞烈/);
	await page.keyboard.press("Escape");
	// 清空、历史分包全开和博物馆开启标志均不得影响游戏，包括联机取将所用模式。
	const blockedExhibits = await page.evaluate(async () => {
		const mode = (await import("/mode/guozhan/index.js")).default;
		const pool = await import("/mode/guozhan/src/pool.js");
		const characters = mode.characterPack.mode_guozhan;
		const membership = pool.guozhanPackMembership(mode.characterSort.mode_guozhan);
		const packs = Object.fromEntries(Object.values(membership).map(pack => [pack, true]));
		const settings = { packs: { ...packs, guozhan_other: true }, factions: { jin: true }, showUnmaintained: true, jun: true, wild: true };
		const exhibition = pool.guozhanCategoryPacks({ museum: true }, membership, Object.keys(characters));
		return Object.entries(characters).filter(([id, info]) => {
			const pack = membership[id] || "guozhan_other";
			return exhibition.includes(pack) && (pool.guozhanPackEnabled(settings, pack) ||
				pool.guozhanCharacterEnabled(settings, id, info, pack, "hanjin"));
		}).map(([id]) => id);
	});
	assert.deepEqual(blockedExhibits, []);
	const list = dialog.locator(".roster-body");
	const box = await list.boundingBox();
	const mouseX = box.x + box.width / 2;
	const mouseY = box.y + box.height / 2;
	await page.evaluate(() => {
		window.museumLeak = [];
		for (const name of ["touchstart", "touchmove", "pointermove", "wheel"]) {
			window.addEventListener(name, event => window.museumLeak.push(event.type), { passive: true, once: true });
		}
	});
	const cdp = await page.context().newCDPSession(page);
	const finger = dy => [{ x: mouseX, y: mouseY - dy }];
	await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: finger(0) });
	for (const dy of [20, 50, 80, 110]) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: finger(dy) });
	await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
	await page.waitForFunction(() => document.querySelector(".roster-body").scrollTop > 0, null, { timeout: 5000 });
	await cdp.detach();
	await page.mouse.move(mouseX, mouseY);
	await page.mouse.wheel(0, 604);
	await list.evaluate(el => { el.scrollTop = el.scrollHeight; });
	await page.mouse.wheel(0, 400);
	assert.deepEqual(await page.evaluate(() => window.museumLeak), []);
	await exhibits.last().click();
	const detail = museum.locator("dialog");
	assert.equal(await detail.locator("audio, video, .skill-voice").count(), 0);
	assert.match(await detail.innerText(), /王祥[\s\S]*冰心/);
	assert.equal(await detail.getByRole("switch").count(), 0);
	await detail.locator("img").evaluate(image => image.decode());
	await detail.getByRole("button", { name: "返回展厅" }).click();
	assert.ok(await list.evaluate(el => el.scrollTop > 0));
	await button("不臣").click();
	assert.equal(await button("双势力旧将").count(), 0);
	const legacy = await page.evaluate(async () => {
		const mode = (await import("/mode/guozhan/index.js")).default;
		const ids = ["gz_db_wenyang", "guozhan_double", "gz_quedi", "gz_zhuifeng", "gz_chongjian"];
		return ids.filter(id => mode.characterPack.mode_guozhan[id] || mode.characterSort.mode_guozhan[id] || mode.skill[id] || mode.translate[id]);
	});
	assert.deepEqual(legacy, []);
	assert.deepEqual(rows[2].find(row => row.id === "gz_wenqin")?.groups, ["wei", "wu"]);
	for (const [index, part] of ["shang", "zhong", "xia"].entries()) {
		const doc = await readFile("docs/skill_source/hanjin_buchen_" + part + "_generals.md", "utf8");
		const titles = [...doc.matchAll(/^## ([A-Z&]+)\d[\d&]* .*? \d+ ([^（\r\n ]+)/gm)];
		for (const { id, name, groups, enabled, expansion, jinOff } of rows[index]) {
			const expected = titles.filter(match => match[2] === name).map(match => match[1].toLowerCase().split("&"));
			assert.deepEqual(expected, [groups], id);
			assert.equal(enabled, !groups.includes("jin"), id);
			assert.equal(jinOff, !groups.includes("jin"), id);
			assert.equal(expansion, true, id);
			assert.equal(await dialog.locator('[data-character="' + id + '"]').count(), Number(expansion), id);
		}
	}
	const mengda = dialog.locator('[data-character="gz_mengda"]');
	assert.match(await mengda.innerText(), /魏 \/ 蜀/);
	await mengda.click();
	assert.match(await dialog.locator("h3").innerText(), /孟达 · 魏 \/ 蜀/);
	await button("返回列表").click();
	await button("将池配置").click();
	assert.equal(await setting("晋").count(), 1);
	assert.equal(await setting("双势力旧将").count(), 0);
	assert.equal(await setting("晋标准").count(), 0);
	assert.equal(await setting("晋").isDisabled(), true);
	assert.equal(await setting("晋").getAttribute("aria-checked"), "false");
	assert.equal(await setting("国战标准").getAttribute("aria-checked"), "true");
	const changeDeck = async (enabled) => {
		await tab("卡牌").click();
		const name = enabled == null ? "汉晋势备" : "汉晋应变";
		await rules.getByRole("button", { name, exact: true }).click();
		const adaptation = setting("启用应变");
		if (enabled == null) assert.equal(await adaptation.count(), 0);
		else await adaptation.setChecked(enabled);
		await tab("武将").click();
	};
	// 联机房间取实际模式，即便历史配置显式开启晋将，原版与关闭应变的牌堆也必须拦截。
	const matrix = await page.evaluate(async () => {
		const { guozhanCharacterEnabled, guozhanFactionEnabled } = await import("/mode/guozhan/src/pool.js");
		const pack = "guozhan_hanjin_jin";
		// 旧分包开关和显示未维护设置都不能代替晋势力开关。
		for (const settings of [{}, { packs: { [pack]: true, guozhan_jin: true, guozhan_jinEX1: true }, showUnmaintained: true }]) {
			if (guozhanFactionEnabled(settings, "jin", "hanjin") ||
				guozhanCharacterEnabled(settings, "gz_hanjin_jin_simayan", { group: "jin" }, pack, "hanjin")) {
				throw Error("首次启用应变或加载旧配置时自动开放了晋将");
			}
		}
		const standardOff = { factions: { jin: true }, packs: { guozhan_default: false, [pack]: true } };
		if (!guozhanFactionEnabled(standardOff, "jin", "hanjin") ||
			guozhanCharacterEnabled(standardOff, "gz_hanjin_jin_simayan", { group: "jin" }, pack, "hanjin") ||
			guozhanCharacterEnabled(standardOff, "gz_hanjin_jin_simayan", { group: "jin" }, undefined, "hanjin") ||
			guozhanCharacterEnabled(standardOff, "gz_han_liuchong", { group: "han" }, "guozhan_han", "hanjin")) {
			throw Error("国战标准开关影响了势力偏好或遗漏汉晋标准武将");
		}
		return [["normal", true], ["hanjin_shibei", true], ["old", true], ["yingbian", true], ["hanjin", false], ["hanjin", true]].map(([mode, enabled]) => {
			const settings = { hanjinAdaptation: enabled, packs: { guozhan_default: true, [pack]: false }, factions: { jin: true }, showUnmaintained: true };
			return [
				guozhanFactionEnabled(settings, "jin", mode),
				guozhanCharacterEnabled(settings, "gz_hanjin_jin_simayan", { group: "jin" }, pack, mode),
				guozhanCharacterEnabled(settings, "gz_hanjin_jin_simayan", { group: "jin" }, undefined, mode),
				guozhanCharacterEnabled(settings, "gz_caocao", { group: "wei" }, "guozhan_default", mode),
				guozhanCharacterEnabled(settings, "gz_jin_simayi", { group: "jin" }, pack, mode),
				guozhanCharacterEnabled(settings, "gz_jin_guohuai", { group: "jin" }, pack, mode),
			];
		});
	});
	assert.deepEqual(matrix, [false, false, false, false, false, true].map(open => [open, open, open, true, false, false]));
	await changeDeck(null);
	assert.equal(await setting("晋").isDisabled(), true);
	await changeDeck(false);
	assert.equal(await setting("晋").isDisabled(), true);
	await changeDeck(true);
	assert.equal(await setting("晋").isEnabled(), true);
	assert.equal(await setting("晋").getAttribute("aria-checked"), "false");
	await setting("国战标准").click();
	await setting("晋").click();
	assert.equal(await setting("晋").getAttribute("aria-checked"), "true");
	assert.equal(await setting("国战标准").getAttribute("aria-checked"), "false");
	await setting("国战标准").click();
	assert.equal(await setting("晋").getAttribute("aria-checked"), "true");
	await setting("晋").click();
	assert.equal(await setting("国战标准").getAttribute("aria-checked"), "true");
	await setting("晋").click();
	await setting("魏").click();
	await setting("群").click();
	await setting("不臣·上").click();
	await browse();
	await toggle("唐咨").click();
	// saveConfig 异步写入，等最后一次禁将设置落库后再重载。
	await page.waitForFunction(async () => {
		const { game } = await import("/noname.js");
		return (await game.getDB("config", "guozhan_banned"))?.includes("gz_tangzi");
	});
	await page.reload();
	await open();
	await button("标准").click();
	assert.deepEqual(await dialog.locator(".roster-section h3").allTextContents(), factionOrder);
	assert.equal(await toggle("司马炎").innerText(), "已启用");
	await button("不臣").click();
	assert.equal(await toggle("唐咨").getAttribute("aria-checked"), "false");
	assert.equal(await toggle("孟达").innerText(), "已启用");
	await mengda.locator("img").evaluate(image => { image.loading = "eager"; return image.decode(); });
	assert.match(await mengda.locator("img").getAttribute("src"), /gz_mengda.jpg$/);
	await button("关闭").click();
	await page.setViewportSize({ width: 1280, height: 800 });
	// 首次启动的更新日志会暂停选将。
	await page.evaluate(async () => {
		const { game, lib } = await import("/noname.js");
		game.saveConfig("version", lib.version);
	});
	await page.locator('#splash > div[link="guozhan"]').click();
	await page.waitForFunction(async () => (await import("/noname.js"))._status.guozhanActiveFactions);
	await page.locator(".dialog .button.character").first().waitFor({ timeout: 20000 });
	const openReader = id => page.evaluate(async id => {
		const { ui } = await import("/noname.js");
		const button = document.createElement("div");
		button.className = "button character";
		button.link = id;
		document.createDocumentFragment().append(button);
		ui.click.intro.call(button, new MouseEvent("contextmenu"));
	}, id);
	const reader = page.locator(".player-skill-reader:not(.removing)");
	await openReader("gz_zhangjiao");
	const commander = reader.locator(".commander-details");
	assert.equal(await reader.getByRole("button", { name: "统领信息" }).count(), 0);
	assert.match(await reader.innerText(), /雷击[\s\S]*鬼道[\s\S]*翼从 · 黄巾雷使/);
	assert.match(await commander.innerText(), /印牌【铁索连环】[\s\S]*每回合首次有角色不因使用手牌/);
	await commander.locator("img").evaluate(image => image.decode());
	await commander.locator("summary").click();
	assert.match(await commander.innerText(), /同势力有士兵的角色可以将士兵升级为翼从/);
	await reader.getByRole("button", { name: "武将点评" }).click();
	assert.equal(await commander.isVisible(), false);
	await reader.locator(".skill-reader-close").click();
	await reader.waitFor({ state: "detached" });
	await openReader("gz_caocao");
	assert.equal(await commander.count(), 0);
	await reader.getByRole("button", { name: "武将点评" }).click();
	assert.deepEqual(await readRating(reader.locator(".skill-reader-rules:visible")), caoRating);
	await checkExplanation(reader.locator(".skill-reader-rules:visible"));
	const panel = reader.locator(".skill-reader-rules:visible");
	const original = panel.locator(".author-tips");
	assert.match(await panel.innerText(), /奸雄先摸再弃/);
	assert.equal(await original.locator("p").isVisible(), false);
	await original.locator("summary").click();
	assert.match(await original.locator("p").innerText(), /弃一才捡牌/);
	await original.locator("summary").click();
	assert.equal(await original.locator("p").isVisible(), false);
	const ids = (await loadPublicRoster()).map(row => row.id);
	const missing = await page.evaluate(async ids => {
		const { lib } = await import("/noname.js");
		const { createCharacterReaderPanels } = await import("/noname/ui/ruleNotes.js");
		return ids.filter(id => {
			const notes = createCharacterReaderPanels([id]).find(([label]) => label === "武将点评")?.[1];
			const text = lib.translate[id + "_play_notes"];
			return !text || notes?.querySelector("section > p")?.textContent !== text;
		});
	}, ids);
	assert.deepEqual(missing, []);
	const seat = await page.evaluate(async () => {
		const { createCommanderDetails, createGuozhanPlayerPanels, visibleGuozhanGenerals } = await import("/noname/ui/ruleNotes.js");
		const player = { name1: "gz_zhangjiao", name2: "gz_guanyu", isUnseen: slot => slot === 1 };
		const visible = createCommanderDetails(visibleGuozhanGenerals(player));
		const tabs = createGuozhanPlayerPanels(player, []).map(([label]) => label);
		player.isUnseen = () => false;
		const both = createCommanderDetails(visibleGuozhanGenerals(player));
		return { tabs, visible: visible.textContent, both: both.textContent };
	});
	assert.deepEqual(seat.tabs, ["武将技巧"]);
	assert.match(seat.visible, /黄巾雷使/);
	assert.doesNotMatch(seat.visible, /关羽|周仓|披肝沥胆/);
	assert.match(seat.both, /黄巾雷使[\s\S]*偏将（限一） · 周仓/);
	const publicNotes = await page.evaluate(async () => {
		const { createGuozhanPlayerPanels } = await import("/noname/ui/ruleNotes.js");
		const other = { name1: "gz_han_jianshuo", name2: "gz_han_zhangrang", isUnseen: slot => slot === 1 };
		return createGuozhanPlayerPanels(other, [])[0][1].textContent;
	});
	assert.match(publicNotes, /集兵前/);
	assert.equal(publicNotes.split("西园军人少").length - 1, 1);
	assert.doesNotMatch(publicNotes, /张让|滔乱/);
	await reader.getByRole("button", { name: "技能说明" }).click();
	assert.equal(await reader.locator("meter:visible").count(), 0);
	await reader.locator(".skill-reader-close").click();
	const openSeatReader = (hidden, { observing = false, equipped = true } = {}) => page.evaluate(async ({ hidden, observing, equipped }) => {
		const { game, get, ui, _status } = await import("/noname.js");
		const player = ui.create.player();
		player.init("gz_caocao", "gz_caoren");
		const ownSkills = get.character(player.name1, 3);
		const viceSkills = get.character(player.name2, 3);
		player.isUnseen = slot => hidden && slot === 1;
		player.skills = [...ownSkills, ...(hidden ? [] : viceSkills), get.character("gz_zhangjiao", 3)[0]];
		player.hiddenSkills = hidden ? viceSkills.slice() : [];
		if (equipped) player.node.equips.append(ui.create.card().init(["club", 1, "zhuge"]));
		if (!hidden) player.addMark("yinyang_mark", 2, false);
		const { me, observe } = game;
		if (observing) {
			game.me = player;
			game.observe = true;
		}
		const started = _status.gameStarted;
		try {
			_status.gameStarted = true;
			ui.click.intro.call(player, new MouseEvent("contextmenu"));
		} finally {
			_status.gameStarted = started;
			game.me = me;
			game.observe = observe;
		}
		return { main: ownSkills.map(id => get.translation(id)), vice: viceSkills.map(id => get.translation(id)) };
	}, { hidden, observing, equipped });
	const skillNames = await openSeatReader(false);
	const seatTabs = ["技能说明", "装备区", "标志区", "武将技巧"];
	const seatTab = name => reader.locator(".skill-reader-controls").getByRole("button", { name, exact: true });
	assert.deepEqual(await reader.locator(".skill-reader-controls button").allTextContents(), seatTabs);
	const visibleGroups = reader.locator(".guozhan-skill-group:visible");
	for (const [width, height, count] of [[1440, 900, 2], [1024, 768, 2], [844, 390, 1], [320, 568, 1], [390, 844, 1]]) {
		await page.setViewportSize({ width, height });
		// The table updates its zoom and bounds through its resize handler.
		await page.waitForFunction(expected => {
			const dialog = document.querySelector(".player-skill-reader:not(.removing)");
			const { x, y, right, bottom } = dialog.getBoundingClientRect();
			const groups = [...dialog.querySelectorAll(".guozhan-skill-group")].filter(group => group.getClientRects().length);
			const bottomSheet = innerWidth <= 600 && innerHeight >= innerWidth;
			const centered = Math.abs(x + right - innerWidth) < 2 && Math.abs((bottomSheet ? bottom : y + bottom) - innerHeight) < 2;
			return centered && groups.length === expected && x >= -1 && y >= -1 && right <= innerWidth + 1 && bottom <= innerHeight + 1;
		}, count);
		if (count === 1) {
			await reader.locator(".guozhan-skill-selector").getByRole("button", { name: "曹仁" }).tap();
			assert.match(await visibleGroups.innerText(), /曹仁/);
		}
		if (count === 2) assert.equal(await visibleGroups.locator(".guozhan-skill-portrait:visible").count(), 2);
		if (width <= 600 || width >= 1024) {
			assert.equal(await seatTab("技能说明").evaluate(button => getComputedStyle(button).fontSize), width <= 600 ? "12px" : "15px");
			assert.equal(await visibleGroups.locator(".player-skill-entry").first().evaluate(entry => getComputedStyle(entry).fontSize), width <= 600 ? "14px" : "15px");
		}
		const bounds = await reader.boundingBox();
		for (const name of [...seatTabs.slice(1), seatTabs[0]]) {
			await seatTab(name).tap();
			assert.deepEqual(await reader.boundingBox(), bounds, [width, height, name].join(" "));
		}
	}
	for (const [role, id, list] of [["主将", "gz_caocao", skillNames.main], ["副将", "gz_caoren", skillNames.vice]]) {
		const group = reader.locator('.guozhan-skill-group[aria-label^="' + role + '"]');
		const content = await group.locator(".skill").allTextContents();
		assert.ok(list.every(skill => content.includes(skill)), role);
		const score = await page.evaluate(async id => (await import("/noname.js")).get.guozhanBaseScore(id), id);
		assert.equal(await group.locator("h3 .guozhan-skill-score").textContent(), `综合评分 ${score}/100`);
	}
	assert.match(await reader.locator(".guozhan-skill-extras").innerText(), /其他技能/);
	assert.equal(await reader.locator(".guozhan-skill-extras .skill").count(), 1);
	assert.equal(await reader.locator(".guozhan-skill-layout .card").count(), 0);
	await seatTab("装备区").tap();
	assert.equal(await reader.getByRole("region", { name: "装备区" }).locator(".card").count(), 1);
	await seatTab("标志区").tap();
	const marks = reader.getByRole("region", { name: "标志区" });
	const yinYang = marks.locator(".guozhan-mark-entry");
	assert.match(await yinYang.innerText(), /阴阳鱼[\s\S]*手牌上限\+2/);
	assert.equal(await yinYang.locator(".markcount").textContent(), "2");
	assert.equal(await yinYang.locator(".mark").evaluate(mark => getComputedStyle(mark).pointerEvents), "none");
	assert.equal(await marks.getByText("查看资料", { exact: true }).count(), 0);
	const emotions = marks.getByRole("group", { name: "发送交互表情" }).getByRole("button");
	assert.deepEqual(await emotions.allTextContents(), ["鲜花", "鸡蛋", "酒杯", "拖鞋"]);
	const emotionBoxes = await Promise.all((await emotions.all()).map(button => button.boundingBox()));
	const markBox = await yinYang.boundingBox();
	assert.ok(emotionBoxes.every(box => box.y === emotionBoxes[0].y && box.y + box.height < markBox.y));
	await emotions.locator("img").evaluateAll(images => Promise.all(images.map(image => image.decode())));
	const sentEmotion = await page.evaluateHandle(async () => {
		const { game } = await import("/noname.js");
		const sent = [];
		const original = game.me.throwEmotion;
		game.me.throwEmotion = function (target, emotion) {
			this.throwEmotion = original;
			sent.push([target.name1, emotion]);
		};
		return sent;
	});
	await marks.getByRole("button", { name: "鲜花", exact: true }).tap();
	await reader.waitFor({ state: "detached" });
	assert.deepEqual(await sentEmotion.jsonValue(), [["gz_caocao", "flower"]]);
	await sentEmotion.dispose();
	for (const observing of [false, true]) {
		await openSeatReader(true, { observing, equipped: false });
		assert.equal(await reader.locator(".guozhan-skill-group").count(), 1);
		assert.equal(await reader.locator(".guozhan-skill-score").count(), 1);
		assert.doesNotMatch(await reader.innerText(), /曹仁/);
		const bounds = await reader.boundingBox();
		await seatTab("装备区").tap();
		const emptyEquipment = reader.getByRole("region", { name: "装备区" }).locator(".guozhan-info-empty");
		assert.equal(await emptyEquipment.innerText(), "暂无装备");
		const equipmentSize = await emptyEquipment.evaluate(card => [card.offsetWidth, card.offsetHeight]);
		assert.deepEqual(await reader.boundingBox(), bounds);
		await seatTab("标志区").tap();
		const emptyMarks = marks.locator(".guozhan-info-empty");
		assert.equal(await emptyMarks.innerText(), "暂无标记");
		const markSize = await emptyMarks.evaluate(card => [card.offsetWidth, card.offsetHeight]);
		assert.deepEqual(markSize, equipmentSize);
		assert.equal(await emotions.count(), observing ? 0 : 4);
		await reader.locator(".skill-reader-close").click();
	}
	const activationPrompts = await page.evaluate(async () => {
		const { get, game } = await import("/noname.js");
		return ["gz_hj_pingyu_shan", "gz_wusheng_heart"].map(skill => get.prompt(skill, null, game.me));
	});
	assert.deepEqual(activationPrompts, ["是否发动【屏御】？", "是否发动【武圣】？"]);
	await page.setViewportSize({ width: 1280, height: 800 });
	const result = await page.evaluate(async () => {
		const { get, lib, _status } = await import("/noname.js");
		const checkJinArchive = async () => {
			const mode = (await import("/mode/guozhan/index.js")).default;
			const generals = mode.characterPack.mode_guozhan;
			for (const old of ["gz_jin_simayi", "gz_new_jin_simayi", "gz_jun_jin_simayi", "gz_duyu", "gz_malong", "gz_jin_guohuai", "gz_yangjun"]) {
				if (generals[old] || mode.translate[old]) throw Error("归档晋将仍在运行时注册：" + old);
			}
			for (const key of ["gz_yidu", "gz_zhefu", "gz_jiaping", "gz_chengxi", "gz_jiantong", "gz_sanchen"]) {
				if (mode.skill[key] || mode.translate[key + "_info"]) throw Error("旧技能进入本版：" + key);
			}
			for (const [name, info] of Object.entries(generals)) {
				if (info.group !== "jin" && !info.doubleGroup?.includes("jin")) continue;
				if (name.startsWith("gz_shibing")) continue;
				for (const key of info.skills) {
					if (!/^(?:gz_hanjin_jin_|gz_hj_|gz_bq_|gz_bc_)/.test(key)) throw Error(name + " 跨版技能 " + key);
					if (!mode.skill[key] || !mode.translate[key + "_info"]) throw Error(name + " 未注册技能 " + key);
				}
			}
		};
		await checkJinArchive();
		const members = get.guozhanEnabledCharacters();
		if (members.includes("gz_wangyi") || members.includes("gz_hetaihou")) throw Error("历史展品进入选将池");
		const ids = get.guozhanPrepareChoicePool(members);
		if (ids.filter(id => id.startsWith("gz_hanjin_jin_")).length !== 15) throw Error("晋标准选将人数异常");
		const { guozhanRosterCharacterVisible } = await import("/mode/guozhan/src/pool.js");
		if (ids.some(id => !guozhanRosterCharacterVisible(lib.character[id], id))) throw Error("归档旧晋将混入选将池");
		if (ids.includes("gz_db_wenyang")) throw Error("旧配置使已归档文鸯回到选将池");
		const vice = lib.element.Player.prototype.getGuozhanGroup.call({ name1: "gz_zhonghui", name2: "gz_mengda" }, 1);
		return {
			vice, mengda: ids.includes("gz_mengda"), tangzi: ids.includes("gz_tangzi"),
			groups: get.is.double("gz_mengda", true),
			wei: get.guozhanCanChoosePair("gz_mengda", "gz_caocao"),
			shu: get.guozhanCanChoosePair("gz_mengda", "gz_liubei"),
			jin: _status.guozhanActiveFactions.includes("jin"),
		};
	});
	assert.deepEqual(result, { vice: "shu", mengda: true, tangzi: false, groups: ["wei", "shu"], wei: false, shu: true, jin: true });
	// 联机从房间配置读取分包。旧档即使勾选过展品，也只能选本版登记的晋将。
	const online = await page.evaluate(async () => {
		const { get, lib, _status } = await import("/noname.js");
		const { guozhanExpansionSwitches, guozhanCharacterFactions } = await import("/mode/guozhan/src/pool.js");
		_status.connectMode = true;
		_status.mode = "hanjin";
		delete _status.guozhanPoolSettings;
		const packs = Object.fromEntries(guozhanExpansionSwitches.map(([, pack]) => [pack, true]));
		lib.configOL = {
			...lib.configOL,
			characterPack: ["mode_guozhan"],
			banned: [],
			guozhanPool: { packs: { ...packs, guozhan_jin: true, guozhan_sp: true }, factions: { jin: true }, hanjinAdaptation: true },
		};
		const count = () => get.guozhanEnabledCharacters().filter(id => guozhanCharacterFactions(lib.character[id]).includes("jin")).length;
		const all = count();
		lib.configOL.guozhanPool.packs.guozhan_default = false;
		const expansions = count();
		lib.configOL.guozhanPool.factions.jin = false;
		const disabled = count();
		lib.configOL.guozhanPool.factions.jin = true;
		lib.configOL.guozhanPool.hanjinAdaptation = false;
		return [all, expansions, disabled, count()];
	});
	assert.deepEqual(online, [48, 33, 0, 0]);
	console.log("PASS 双势力旧将归档、不臣三篇势力、晋将按维护名单与汉晋应变条件开放、主页将池保存、立绘及禁魏后的孟达配将");
} finally {
	await browser.close();
}
