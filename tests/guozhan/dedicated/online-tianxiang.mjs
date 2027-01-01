/* global ds, window */
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseOptions } from "../../../packages/dedicated-server/runtime/options.mjs";
import { startRuntime } from "../../../packages/dedicated-server/runtime/index.mjs";
import { createHost } from "../../../packages/dedicated-server/host/index.mjs";
import { runSessions } from "../../../packages/dedicated-server/session/index.mjs";
import { freePair, until } from "./fixtures/services.mjs";
import { closeClients, connect, join, select } from "./fixtures/clients.mjs";

// PR #292, f5c9a8d8, sequences 43, 605, 1146-1152. Set up the draft and the
// opening action only. Damage, the skill, its wire callback and AI are live.
async function setupTable(id) {
	const { game, lib } = await import("/noname.js");
	lib.config.game_speed = "vvfast";
	lib.configOL.guozhanPool = { factions: { han: false } };
	const draft = game.chooseCharacterOL;
	game.chooseCharacterOL = function () {
		const seat = game.players.findIndex(p => p.playerid === id);
		// Rotate the fixture so the first guest always controls the fifth pair.
		const order = Array.from({ length: 8 }, (_, i) => game.players[(seat + 4 + i) % 8]);
		const pairs = [
			["gz_guanyu", "gz_zhangfei"], ["gz_caocao", "gz_zhangliao"],
			["gz_lvbu", "gz_diaochan"], ["gz_liubei", "gz_ganfuren"],
			["gz_huanggai", "gz_xiaoqiao"], ["gz_sunquan", "gz_ganning"],
			["gz_zhaoyun", "gz_zhurong"], ["gz_simayi", "gz_xiahoudun"],
		];
		const draw = game.getCharacterChoice;
		game.getCharacterChoice = function (pool, count, remaining) {
			const pair = pairs[order.indexOf(game.players[8 - remaining])];
			if (remaining === 1) game.getCharacterChoice = draw;
			return pair;
		};
		game.phaseLoop = function () {
			const event = game.createEvent("tianxiangOpening", false);
			event.setContent(async () => {
				const victim = order[4];
				const source = order[6];
				await victim.showCharacter(2, false);
				await source.showCharacter(2, false);
				await victim.loseToDiscardpile(victim.getCards("he"));
				const heart = game.createCard("huogong", "heart", 2);
				await victim.gain(heart, "gain2");
				const attack = game.createCard("nanman", "spade", 13);
				await source.gain(attack, "gain2");
				const hp = victim.hp;
				await source.useCard(attack, [victim], "nowuxie");
				window.afterTianxiang = {
					source: [source.name1, source.name2],
					prevented: victim.hp === hp,
					used: victim.storage.gz_tianxiang_used ?? [],
					hasCard: victim.getCards("h").includes(heart),
					targets: victim.getHistory("useSkill").filter(use => use.skill === "gz_tianxiang").map(use => use.targets?.length),
				};
			});
			return event;
		};
		return draft.call(this);
	};
}

test("南蛮入侵触发副将小乔天香，联机客机在选牌选目标时切托管", { timeout: 120000 }, async t => {
	const [webPort, lobbyPort] = await freePair();
	const options = { ...parseOptions([]), webPort, lobbyPort };
	const controller = new AbortController();
	const runtime = await startRuntime({ options, emit() {} });
	const clients = new Set();
	const scope = { browser: runtime.browser, signal: controller.signal, clients };
	const endpoint = { origin: runtime.origin, lobby: runtime.lobby };
	let owner;
	let room;
	const session = runSessions({
		runtime, options, signal: controller.signal,
		emit(event) {
			if (event.type === "waiting") room = event;
		},
		async createHost(args) {
			const host = await createHost(args);
			[owner] = args.context.pages();
			return host;
		},
	});
	void session.catch(error => controller.abort(error));
	t.after(async () => {
		controller.abort();
		try {
			await session.catch(error => { if (error.name !== "AbortError") throw error; });
		} finally {
			await closeClients([...clients]);
			await runtime.stop();
		}
	});
	const wait = (read, label) => until(read, label, 25000, controller.signal);
	await wait(() => room, "等待国战房");
	const guest = await connect(scope, endpoint, "天香客机");
	const other = await connect(scope, endpoint, "第二客机");
	const id = await join(guest, room.roomId);
	await owner.evaluate(setupTable, id);
	const { page } = guest;
	owner.on("pageerror", error => controller.abort(error));

	await join(other, room.roomId, true);
	await Promise.all([guest, other].map(select));
	function checkClients() {
		for (const { report } of clients) {
			if (report.exceptionStack) throw Error(report.exceptionStack);
			assert.ok(!report.failed && !report.crashed && !report.dialog && !report.exceptionCount, "客机页面异常");
		}
	}
	const waitFor = (fn, label) => wait(() => {
		checkClients();
		return fn();
	}, label);
	await waitFor(() => page.evaluate(() => {
		const { _status, ui } = ds;
		if (!_status.imchoosing) return false;
		if (_status.event.name === "chooseCardTarget") return true;
		if (_status.event.name === "chooseToRespond" || _status.event.type === "wuxie") ui.click.cancel();
		return false;
	}), "客机收到天香请求");
	// Switching before the request would let the host AI make the choice.
	const input = await page.evaluate(() => {
		const { ui, game, _status } = ds;
		const event = _status.event;
		const socket = window.testSockets.get(game.ws);
		const state = {
			online: game.online && game.me === event.player,
			pair: [game.me.name1, game.me.name2],
			parent: event._modparent?.name,
			card: event.getTrigger()?.card?.name,
			auto: _status.auto,
			sent: socket.sent.result ?? 0,
		};
		ui.click.auto();
		return state;
	});
	const { sent, ...request } = input;
	assert.deepEqual(request, {
		online: true,
		pair: ["gz_huanggai", "gz_xiaoqiao"],
		parent: "gz_tianxiang_cost",
		card: "nanman",
		auto: false,
	});
	const result = await waitFor(() => owner.evaluate(() => window.afterTianxiang), "房主收到客机选择并结算");
	assert.deepEqual(result, {
		source: ["gz_zhaoyun", "gz_zhurong"],
		prevented: true,
		used: [0],
		hasCard: false,
		targets: [1],
	});
	assert.ok(await page.evaluate(before => ds._status.auto && window.testSockets.get(ds.game.ws).sent.result > before, sent));
	checkClients();
});
