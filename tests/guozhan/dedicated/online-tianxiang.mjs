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
async function setupTable({ id, pair }) {
	const { game, lib, ui } = await import("/noname.js");
	lib.config.game_speed = "vvfast";
	lib.configOL.guozhanPool = { factions: { han: false } };
	const draft = game.chooseCharacterOL;
	game.chooseCharacterOL = function () {
		const seat = game.players.findIndex(p => p.playerid === id);
		// Rotate the fixture so the first guest always controls the fifth pair.
		const order = Array.from({ length: 8 }, (_, i) => game.players[(seat + 4 + i) % 8]);
		const pairs = [
			["gz_guanyu", "gz_zhangfei"], ["gz_caocao", "gz_zhenji"],
			["gz_lvbu", "gz_diaochan"], ["gz_liubei", "gz_ganfuren"],
			pair, ["gz_sunquan", "gz_ganning"],
			pair[0] === "gz_xiahoudun" ? ["gz_xuhuang", "gz_caoren"] :
				pair[0] === "gz_zhanghe" ? ["gz_caopi", "gz_caoren"] : ["gz_zhaoyun", "gz_zhurong"],
			["gz_simayi", "gz_dianwei"],
		];
		const draw = game.getCharacterChoice;
		game.getCharacterChoice = function (pool, count, remaining) {
			const pair = pairs[order.indexOf(game.players[8 - remaining])];
			if (remaining === 1) game.getCharacterChoice = draw;
			return pair;
		};
		game.phaseLoop = function () {
			const event = game.createEvent("guestOpening", false);
			event.setContent(async () => {
				const victim = order[4];
				const source = order[6];
				await victim.showCharacter(2, false);
				await source.showCharacter(2, false);
				if (victim.name1 === "gz_zhangliao") {
					// 固定上一步突袭所选角色，获得牌、扣减摸牌数、是否展示走原技能。
					await source.loseToDiscardpile(source.getCards("he"));
					const peach = game.createCard("tao", "heart", 6);
					await source.gain(peach, "gain2");
					const draw = { player: victim, num: 2 };
					const skill = game.createEvent("gz_tuxi", false);
					skill.player = victim;
					skill.targets = [source];
					skill._trigger = draw;
					skill.setContent(lib.skill.gz_tuxi.content);
					await skill;
					window.settlement = { gained: victim.getCards("h").includes(peach), remaining: draw.num, shown: peach.hasGaintag("gz_tuxi_sha") };
					return;
				}
				if (victim.name1 === "gz_zhanghe") {
					// 固定放逐的上一步选人，实际翻面、摸牌、弃牌和结算由技能完成。
					await victim.loseToDiscardpile(victim.getCards("he"));
					victim.hp = 1;
					victim.update();
					await victim.gain(["sha", "sha", "sha", "sha"].map(() => game.createCard("sha", "club", 5)), "gain2");
					for (let i = 0; i < 2; i++) ui.cardPile.prepend(game.createCard("tao", "heart", 3));
					const skill = game.createEvent("gz_fangzhu", false);
					skill.player = source;
					skill.targets = [victim];
					skill.setContent(lib.skill.gz_fangzhu.content);
					await skill;
					window.settlement = { hand: victim.countCards("h"), hp: victim.hp, flipped: victim.isTurnedOver() };
					return;
				}
				if (victim.name1 === "gz_xiahoudun") {
					await victim.loseToDiscardpile(victim.getCards("he"));
					const cards = Array.from({ length: victim.hp + 1 }, () => game.createCard("sha", "club", 5));
					await victim.gain(cards, "gain2");
					window.settlement = {
						hand: victim.countCards("h") - victim.hp,
						moved: game.players.filter(p => p !== victim).flatMap(p => p.getCards("h")).filter(c => cards.includes(c)).length,
					};
					return;
				}
				if (victim.name1 === "gz_xuhuang") {
					const hands = game.players.map(p => p.countCards("h"));
					source.skip("phaseDraw");
					await source.phaseDraw();
					window.settlement = {
						draw: game.players.reduce((sum, p, i) => sum + p.countCards("h") - hands[i], 0),
						uses: victim.getHistory("useSkill").filter(u => u.skill === "gz_duanliang_draw").length,
					};
					return;
				}
				await victim.loseToDiscardpile(victim.getCards("he"));
				const heart = game.createCard("huogong", "heart", 2);
				await victim.gain(heart, "gain2");
				const attack = game.createCard("nanman", "spade", 13);
				await source.gain(attack, "gain2");
				const hp = victim.hp;
				await source.useCard(attack, [victim], "nowuxie");
				window.settlement = {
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

const scenarios = [
	{
		title: "张辽突袭获得桃后保留原牌",
		pair: ["gz_zhangliao", "gz_caoren"],
		parent: "gz_tuxi",
		settlement: { gained: true, remaining: 1, shown: false },
	},
	{
		title: "曹丕放逐后客机组合四张牌保命",
		pair: ["gz_zhanghe", "gz_zhangliao"],
		parent: "gz_fangzhu",
		settlement: { hand: 2, hp: 1, flipped: false },
	},
	{
		title: "南蛮入侵触发副将小乔天香",
		pair: ["gz_huanggai", "gz_xiaoqiao"],
		parent: "gz_tianxiang_cost",
		card: "nanman",
		settlement: { source: ["gz_zhaoyun", "gz_zhurong"], prevented: true, used: [0], hasCard: false, targets: [1] },
	},
	{
		title: "夏侯惇摸牌阶段外得牌触发持重",
		pair: ["gz_xiahoudun", "gz_zhangliao"],
		parent: "gz_chizhong_cost",
		settlement: { hand: 0, moved: 1 },
	},
	{
		title: "另一角色跳过摸牌触发徐晃断粮",
		pair: ["gz_xuhuang", "gz_zhangliao"],
		parent: "gz_duanliang_draw_cost",
		settlement: { draw: 1, uses: 1 },
	},
];

for (const scenario of scenarios) {
	test(scenario.title + "，联机客机收到选择后切托管", { timeout: 120000 }, t => play(t, scenario));
}

async function play(t, scenario) {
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
	console.log(scenario.title, room.roomId);
	const guest = await connect(scope, endpoint, "托管客机");
	const other = await connect(scope, endpoint, "第二客机");
	const id = await join(guest, room.roomId);
	await owner.evaluate(setupTable, { id, pair: scenario.pair });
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
		if (["chooseCardTarget", "chooseTarget", "chooseToDiscard", "chooseBool"].includes(_status.event.name)) return true;
		if (_status.event.name === "chooseToRespond" || _status.event.type === "wuxie") ui.click.cancel();
		return false;
	}), "客机收到技能选择");
	// Switching before the request would let the host AI make the choice.
	const input = await page.evaluate(() => {
		const { ui, game, _status } = ds;
		const event = _status.event;
		const socket = window.testSockets.get(game.ws);
		const state = {
			online: game.online && game.me === event.player,
			pair: [game.me.name1, game.me.name2],
			kind: event.name,
			parent: event._modparent?.name,
			card: event.getTrigger()?.card?.name,
			auto: _status.auto,
			sent: socket.sent.result ?? 0,
		};
		ui.click.auto();
		return state;
	});
	const { sent, ...request } = input;
	console.log("客机选择", request);
	assert.deepEqual(request, {
		online: true,
		pair: scenario.pair,
		kind: ({ gz_duanliang_draw_cost: "chooseTarget", gz_fangzhu: "chooseToDiscard", gz_tuxi: "chooseBool" })[scenario.parent] ?? "chooseCardTarget",
		parent: scenario.parent,
		card: scenario.card,
		auto: false,
	});
	const result = await waitFor(() => owner.evaluate(() => window.settlement), "房主收到客机选择并结算");
	console.log("房主结算", result);
	assert.deepEqual(result, scenario.settlement);
	assert.ok(await page.evaluate(before => ds._status.auto && window.testSockets.get(ds.game.ws).sent.result > before, sent));
	checkClients();
}
