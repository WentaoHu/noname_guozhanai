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
			if (key !== "junzhu") assert.equal(result.initial[key], definition[1], key);
		}
		assert.deepEqual(Object.keys(result.fields).sort(), Object.keys(fields).sort());
		assert.deepEqual(result.excluded, [exclusions.connect_characters, exclusions.connect_cards]);
		for (const [i, key] of ["characterPack", "cardPack"].entries()) {
			assert.deepEqual(result.initial[key], result.available[i].filter(id => !result.excluded[i].includes(id)));
		}
		for (const key of ["banned", "bannedcards", "zhinang_tricks"]) assert.deepEqual(result.initial[key], defaults[key]);
		assert.deepEqual(result.initial.guozhanPool, {});
		assert.deepEqual(result.missing.sort(), [...missingOnUpdate].sort());
		assert.equal(result.updated, "8");
		assert.ok(result.rosters.base.includes("gz_caocao"));
		assert.ok(!result.rosters.banned.includes("gz_caocao"));
		assert.ok(result.rosters.jin.includes("gz_hanjin_jin_simayi"));
		assert.ok(!result.rosters.base.includes("gz_hanjin_jin_simayi"));
		assert.ok(!result.rosters.noAdaptation.includes("gz_hanjin_jin_simayi"));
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
	const available = [lib.connectCharacterPack, lib.connectCardPack];
	const excluded = [lib.config.connect_characters, lib.config.connect_cards];
	const waiting = [];
	const broadcast = game.broadcastAll;
	try {
		lib.config.mode_config.guozhan.connect_choice_num = "8";
		if (ui.connectMenuContainer.classList.contains("hidden")) ui.click.connectMenu();
		game.broadcastAll = function (fn, ...args) {
			if (args[0]?.guozhanPool) waiting.push(...Object.keys(args[0]));
			return broadcast.call(this, fn, ...args);
		};
		ui.connectMenuContainer.querySelector(".menu-start-button").click();
	} finally {
		game.broadcastAll = broadcast;
	}
	const missing = Object.keys(initial).filter(key => !waiting.includes(key));
	// Replay only the engine filters on this disposable page. No start, no persistent writes.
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
	};
	return { initial, fields, number, available, excluded, waiting, missing, packs, updated: ol.choice_num, rosters };
}
