import { lib, game, ui, _status } from "noname";
import { createCard, snapshot } from "./cards.mjs";
import { initPlayer } from "./player.mjs";
import { execute } from "./phases.mjs";
import { observe } from "./trace.mjs";
import { assertState } from "./assertions.mjs";

async function setup(event, scenario) {
	_status.mode = "normal";
	// 对局内移除、替换武将会修改公共将池。每局使用独立副本。
	_status.characterlist = scenario.characterPool?.slice() || [];
	lib.config.ignore_error = false;
	lib.config.background_speak = false;
	lib.config.game_speed = "vvfast";
	if (scenario.hanjin) {
		const { buildHanjinPile } = await import("/mode/guozhan/src/info/hanjinPile.js");
		_status.mode = "hanjin";
		lib.card.list = buildHanjinPile(["wei", "shu", "wu", "qun", "han", "jin"], false);
	} else lib.card.list = lib.guozhanPile.slice();
	if (scenario.inpile) lib.inpile = [...new Set(lib.card.list.map(card => card[2]).filter(name => lib.card[name]))].sort(lib.sort.card);
	if (scenario.commanders != null) _status.guozhanPoolSettings = { commanders: scenario.commanders };
	game.fixedPile = true;
	game.prepareArena(scenario.players.length);
	game.players.forEach((player, index) => initPlayer(player, scenario.players[index], index));

	// 禁止 onfree 稍后把随机牌堆追加到场景牌堆。
	delete _status.waitingForCards;
	ui.cardPile.replaceChildren(...scenario.deck.map(createCard));
	ui.discardPile.replaceChildren(...(scenario.discard || []).map(createCard));
	await event.trigger("gameStart");
	// gameDrawEnd 开启装备、失牌等触发器。空目标可保留预设手牌。
	await game.gameDraw(game.me, 0, []);
}

export async function runScenario(event) {
	const scenario = window.scenario;
	const decisions = scenario.decisions.slice();
	const trace = window.trace = [];
	window.guozhanDiagnosticState = () => ({ game, status: _status, recent: trace, events: trace.length });
	let player;
	try {
		if (!scenario.deck.length) throw Error("请为场景提供有序牌堆");
		await setup(event, scenario);
		player = game.players[(scenario.expectPlayer ?? scenario.action.player) - 1];
		if (!player) throw Error("断言座位无效");
		if (scenario.bots === "all") _status.auto = true;
		observe(decisions, trace, scenario.bots);
		// 保留初始座次，便于同时核对伤害、资源与离场角色。
		const seats = game.players.slice();
		await execute(scenario.action);
		if (window.report?.error) return;
		const actual = snapshot(player);
		actual.phases = trace.filter(entry => lib.phaseName.includes(entry.event)).map(entry => entry.event);
		actual.orders = trace.filter(entry => entry.event === "chooseJunlingControl").map(entry => [entry.player, entry.junling]);
		assertState(actual, scenario.expect, trace);
		for (const [seat, expected] of Object.entries(scenario.expectSeats || {})) {
			try {
				assertState(snapshot(seats[Number(seat) - 1]), expected, trace);
			} catch (error) {
				throw Error(seat + "号位 " + error.message);
			}
		}
		if (decisions.length) throw Error("未消费决策 " + JSON.stringify(decisions));
		window.report = { state: actual };
	} catch (error) {
		window.captureGuozhanException?.("scenario", error);
		// A secondary snapshot failure must not obscure the original exception.
		let state;
		try { state = player && snapshot(player); } catch {}
		window.report = { error: error.stack || String(error), state };
	}
}
