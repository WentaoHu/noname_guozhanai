/* global ds */
import assert from "node:assert/strict";
import { test } from "node:test";
import { parseOptions, startRuntime } from "../../../packages/dedicated-server/runtime/index.mjs";
import { createHost } from "../../../packages/dedicated-server/host/index.mjs";
import { runSessions } from "../../../packages/dedicated-server/session/index.mjs";
import { closeClients, connect, join, select } from "./fixtures/clients.mjs";
import { freePair, until } from "./fixtures/services.mjs";

async function setupTable(id) {
	const { game, lib, _status } = await import("/noname.js");
	lib.config.game_speed = "vvfast";
	lib.configOL.guozhanPool = { factions: { han: false }, packs: { guozhan_zhen: true } };
	const draft = game.chooseCharacterOL;
	game.chooseCharacterOL = function () {
		const seat = game.players.findIndex(player => player.playerid === id);
		const order = Array.from({ length: 8 }, (_, i) => game.players[(seat + i) % 8]);
		const pairs = [
			["gz_jiangwei", "gz_pangtong"], ["gz_zhouyu", "gz_zhoutai"],
			["gz_caocao", "gz_zhangliao"], ["gz_lvbu", "gz_diaochan"],
			["gz_liubei", "gz_ganfuren"], ["gz_sunquan", "gz_ganning"],
			["gz_zhaoyun", "gz_zhurong"], ["gz_simayi", "gz_xiahoudun"],
		];
		const draw = game.getCharacterChoice;
		game.getCharacterChoice = function (_pool, _count, remaining) {
			if (remaining === 1) game.getCharacterChoice = draw;
			return pairs[order.indexOf(game.players[8 - remaining])];
		};
		game.phaseLoop = function () {
			const opening = game.createEvent("bazhenOpening", false);
			opening.setContent(async () => {
				const [follower, actor] = order;
				await follower.showCharacter(2, false);
				follower.reinit(follower.name2, "gz_shibing_bazhen", false);
				await actor.showCharacter(2, false);
				for (const player of order) await player.loseToDiscardpile(player.getCards("h"));
				_status.currentPhase = actor;
				game.roundNumber = 2;
				const phase = game.createEvent("phaseUse", false);
				phase.player = actor;
				phase.setContent(async event => {
					await event.trigger("phaseUseBegin");
					const use = follower.getHistory("useCard").find(use => use.skill === "gz_bazhen");
					window.afterBazhen = {
						card: use?.card.name,
						target: use?.targets[0]?.playerid,
						removed: actor.hasSkill("diaohulishan"),
						temporaryWuxieCleared: !actor.hasSkill("gz_bazhen_wuxie"),
					};
				});
				await phase;
			});
			return opening;
		};
		return draft.call(this);
	};
}

test("周瑜出牌阶段开始时，联机客机以八阵兵对周瑜使用调虎离山", { timeout: 120000 }, async t => {
	const [webPort, lobbyPort] = await freePair();
	const options = { ...parseOptions([]), webPort, lobbyPort };
	const controller = new AbortController();
	const runtime = await startRuntime({ options, emit() {} });
	const clients = new Set();
	const scope = { browser: runtime.browser, signal: controller.signal, clients };
	const endpoint = { origin: runtime.origin, lobby: runtime.lobby };
	let owner, room;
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
		for (const { config, report } of clients) {
			for (const { rawStack } of report.exceptionSnapshots) t.diagnostic(`${config.name}\n${rawStack}`);
		}
		controller.abort();
		try {
			await session.catch(error => { if (error.name !== "AbortError") throw error; });
		} finally {
			await closeClients([...clients]);
			await runtime.stop();
		}
	});
	const wait = (read, label) => until(() => {
		for (const { report } of clients) {
			if (report.exceptionStack) throw Error(report.exceptionStack);
			assert.ok(!report.failed && !report.crashed && !report.dialog && !report.exceptionCount, "客机页面异常");
		}
		return read();
	}, label, 25000, controller.signal);
	await wait(() => room, "等待国战房");
	const [guest, other] = await Promise.all([
		connect(scope, endpoint, "八阵兵客机"),
		connect(scope, endpoint, "第二客机"),
	]);
	const id = await join(guest, room.roomId);
	await owner.evaluate(setupTable, id);
	owner.on("pageerror", error => controller.abort(error));
	await join(other, room.roomId, true);
	await Promise.all([guest, other].map(select));
	const { page } = guest;
	await wait(() => page.evaluate(() => {
		const { _status, ui } = ds;
		if (!_status.imchoosing || _status.event.name !== "chooseBool" || _status.event._modparent?.skill !== "gz_bazhen") return false;
		ui.click.ok();
		return true;
	}), "客机确认发动八阵兵");
	await wait(() => page.evaluate(() => ds._status.imchoosing && ds._status.event.name === "chooseTarget"), "客机收到八阵兵请求");
	const request = await page.evaluate(() => {
		const { game, ui, _status } = ds;
		const event = _status.event;
		const target = game.players.find(player => player.name1 === "gz_zhouyu");
		const state = {
			online: game.online && event.player === game.me,
			vice: game.me.name2,
			parent: event._modparent?.name,
			auto: _status.auto,
			selfSelectable: game.me.classList.contains("selectable"),
			targetSelectable: target.classList.contains("selectable"),
			aiScore: event.ai(target),
			target: target.playerid,
		};
		ui.click.target.call(target);
		ui.click.ok();
		return state;
	});
	const { target, ...choice } = request;
	assert.deepEqual(choice, {
		online: true, vice: "gz_shibing_bazhen", parent: "gz_bazhen", auto: false,
		selfSelectable: false, targetSelectable: true, aiScore: 0,
	});
	assert.deepEqual(await wait(() => owner.evaluate(() => window.afterBazhen), "房主结算调虎离山"), {
		card: "diaohulishan", target, removed: true, temporaryWuxieCleared: true,
	});
});
