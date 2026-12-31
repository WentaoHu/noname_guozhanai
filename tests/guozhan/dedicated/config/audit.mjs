/* global AbortController */
import assert from "node:assert/strict";
import console from "node:console";
import { once } from "node:events";
import { createServer } from "node:net";
import { createHost } from "../../../../packages/dedicated-server/host/index.mjs";
import { parseOptions, startRuntime } from "../../../../packages/dedicated-server/runtime/index.mjs";

import { fields } from "./baseline.mjs";
import { defaults, exclusions, missingOnUpdate, packIds } from "./samples.mjs";

const options = parseOptions([]);
assert.deepEqual([options.humans, options.maxAI], [2, 6]);
const probes = [];
try {
	for (const key of ["webPort", "lobbyPort"]) {
		const server = createServer();
		probes.push(server);
		server.listen(0, "0.0.0.0");
		await once(server, "listening");
		options[key] = server.address().port;
	}
} finally {
	await Promise.all(probes.map(server => new Promise(resolve => server.close(resolve))));
}
const { signal } = new AbortController();
const runtime = await startRuntime({ options, signal, emit() {} });
try {
	const { browser, origin, lobby } = runtime;
	const context = await browser.newContext();
	const host = await createHost({ context, origin, lobby, options, signal, generation: 1 });
	try {
		const result = await context.pages()[0].evaluate(inspect);
		console.log(JSON.stringify(result, null, 2));
		assert.equal(Number(result.number), 8);
		assert.deepEqual(result.packs.map(([, id]) => id).sort(), [...packIds].sort());
		for (const [key, definition] of Object.entries(fields)) {
			// The traditional player limit is dynamic. DS pins eight seats.
			if (key !== "player_number") assert.deepEqual(result.fields[key], definition, key);
			if (key === "junzhu") assert.ok(!Object.hasOwn(result.initial, key));
			else assert.equal(result.initial[key], definition[1], key);
		}
		assert.deepEqual(Object.keys(result.fields).sort(), Object.keys(fields).sort());
		assert.deepEqual(result.excluded, [exclusions.connect_characters, exclusions.connect_cards]);
		for (const [i, key] of ["characterPack", "cardPack"].entries()) {
			assert.deepEqual(result.initial[key], result.available[i].filter(id => !result.excluded[i].includes(id)));
		}
		for (const key of ["banned", "bannedcards", "zhinang_tricks"]) assert.deepEqual(result.initial[key], defaults[key]);
		assert.deepEqual(result.initial.guozhanPool, {});
		assert.deepEqual(result.missing.sort(), [...missingOnUpdate].sort());
		assert.deepEqual(result.beforeApply, {
			choice_num: "7", guozhanPool: {}, bannedcards: ["guohe"],
			zhinang_tricks: defaults.zhinang_tricks.filter(id => id !== "guohe"),
		});
		assert.deepEqual(result.waiting, {
			...Object.fromEntries(missingOnUpdate.map(key => [key, result.initial[key]])),
			...result.beforeApply, choice_num: "8", guozhanPool: { packs: { guozhan_shi: true } },
		});
		assert.deepEqual(result.local, {
			connect_characters: ["diy", "standard"], connect_cards: ["guozhan", "yingbian", "standard"],
			connect_guozhan_banned: ["gz_caocao"], connect_guozhan_bannedcards: ["guohe"],
		});
		assert.deepEqual(result.characterMenuPacks, ["mode_guozhan"]);
		assert.ok(result.rosters.base.includes("gz_caocao"));
		assert.ok(!result.rosters.banned.includes("gz_caocao"));
		assert.ok(result.rosters.jin.includes("gz_hanjin_jin_simayi"));
		assert.ok(!result.rosters.base.includes("gz_hanjin_jin_simayi"));
		assert.deepEqual(result.rosters.noAdaptation, result.rosters.base);
		assert.deepEqual(result.rosters.shibei, result.rosters.base);
		for (const [id, { added, outsidePack }] of Object.entries(result.packChanges)) {
			assert.ok(added > 0, id);
			assert.deepEqual(outsidePack, [], id);
		}
	} finally {
		await host.dispose();
	}
} finally {
	await runtime.stop();
}

async function inspect() {
	const { lib, game, ui, get, _status } = await import("/noname.js");
	const pool = await import("/mode/guozhan/src/pool.js");
	const ol = lib.configOL;
	const connect = Object.entries(lib.mode.guozhan.connect).filter(([k]) => k.startsWith("connect_"));
	const keys = [...connect.map(([k]) => k.slice(8)), "guozhanPool", "zhinang_tricks", "banned", "bannedcards", "characterPack", "cardPack"];
	const initial = JSON.parse(JSON.stringify(Object.fromEntries(keys.map(k => [k, ol[k]]))));
	const fields = Object.fromEntries(connect.map(([k, v]) => [k.slice(8), [v.name, v.init, Object.keys(v.item || {})]]));
	const packs = pool.guozhanExpansionSwitches;
	const number = ol.number;
	const available = [lib.connectCharacterPack.slice(), lib.connectCardPack.slice()];
	const excluded = [lib.config.connect_characters.slice(), lib.config.connect_cards.slice()];
	const panel = ui.connectMenuContainer;
	const select = (selector, matches, root = panel) => {
		const node = [...root.querySelectorAll(selector)].find(matches);
		if (!node) throw Error(`联机菜单未找到 ${selector} 对应控件`);
		node.click();
		return node;
	};
	const tab = label => select(".menu-tab > div", node => node.textContent === label);
	const choosePack = id => select(".menu-content .left .menubutton", node => node.mode === id);
	const control = name => select(".menu-content .config", node => node._link?.config?._name === name);

	if (panel.classList.contains("hidden")) ui.click.connectMenu();
	tab("模式");
	const choice = control("connect_choice_num");
	[...choice._link.menu.children].find(node => node._link === "8").click();
	tab("武将");
	select(".guozhan-category", node => node.textContent === "将池开关");
	select(".guozhan-pool-toggle", node => node._link?.config?.name === "势");
	const characterMenuPacks = [...new Set([...panel.querySelectorAll(".menu-content .left .menubutton")].map(node => node.mode).filter(Boolean))];
	tab("卡牌");
	choosePack("standard");
	select(".menu-content .card", node => node.link?.[2] === "guohe");
	for (const key of ["connect_guozhan_bannedcards", "connect_zhinang_tricks"]) {
		select(".configpopped .config", node => node.bannedname === key, ui.window);
	}
	ui.window.querySelector(".poplayer").click();
	control("standard");
	// Stage the preferences that the room builder accepts even without a usable editor here.
	lib.config.connect_characters = [...excluded[0], "standard"];
	lib.config.connect_guozhan_banned = ["gz_caocao"];
	const local = Object.fromEntries(["connect_characters", "connect_cards", "connect_guozhan_banned", "connect_guozhan_bannedcards"].map(key => [key, lib.config[key]]));
	tab("模式");
	const beforeApply = globalThis.structuredClone({ choice_num: ol.choice_num, guozhanPool: ol.guozhanPool, bannedcards: ol.bannedcards, zhinang_tricks: ol.zhinang_tricks });
	const submitted = [];
	const broadcast = game.broadcastAll;
	try {
		game.broadcastAll = function (fn, ...args) {
			if (args[0]?.guozhanPool) submitted.push(...Object.keys(args[0]));
			return broadcast.call(this, fn, ...args);
		};
		panel.querySelector(".menu-start-button").click();
	} finally {
		game.broadcastAll = broadcast;
	}
	const missing = Object.keys(initial).filter(key => !submitted.includes(key));
	const waiting = Object.fromEntries(["choice_num", "guozhanPool", "zhinang_tricks", ...missing].map(key => [key, ol[key]]));
	// Replay the engine filters on this disposable page without starting the match.
	const roster = (mode, settings, banned = []) => {
		_status.mode = mode;
		ol.guozhanPool = settings;
		ol.banned = banned;
		return get.guozhanEnabledCharacters();
	};
	const factions = { jin: true };
	const rosters = {
		base: roster("normal", {}),
		banned: roster("normal", {}, ["gz_caocao"]),
		jin: roster("hanjin", { factions }),
		noAdaptation: roster("hanjin", { factions, hanjinAdaptation: false }),
		shibei: roster("hanjin_shibei", { factions }),
	};
	const membership = pool.guozhanPackMembership(lib.characterSort.mode_guozhan);
	const packChanges = Object.fromEntries(packs.map(([, id]) => {
		const before = new Set(roster("hanjin", { factions, packs: { [id]: false } }));
		const added = roster("hanjin", { factions, packs: { [id]: true } }).filter(name => !before.has(name));
		const eligible = id === "guozhan_default" ? pool.guozhanCategories.find(category => category.standard).packs : [id];
		return [id, { added: added.length, outsidePack: added.filter(name => !eligible.includes(membership[name])) }];
	}));
	return { initial, fields, number, available, excluded, characterMenuPacks, local, beforeApply, submitted, waiting, missing, packs, rosters, packChanges };
}
