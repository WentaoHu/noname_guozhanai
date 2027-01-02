import { lib, game, ui, get, ai, _status } from "noname";
import { createCard, snapshot } from "./cards.mjs";
import { initPlayer } from "./player.mjs";
import { execute } from "./phases.mjs";
import { observe } from "./trace.mjs";
import { assertState } from "./assertions.mjs";
import { installAIExperiment, testPolicies } from "./ai-experiment.mjs";

export async function setup(event, scenario) {
	_status.mode = "normal";
	// 对局内移除、替换武将会修改公共将池。每局使用独立副本。
	_status.characterlist = scenario.characterPool?.slice() || [];
	lib.config.ignore_error = false;
	lib.config.background_speak = false;
	lib.config.game_speed = "vvfast";
	if (scenario.shibei) {
		const { buildHanjinShibeiPile } = await import("/mode/guozhan/src/info/hanjinPile.js");
		_status.mode = "hanjin_shibei";
		lib.card.list = buildHanjinShibeiPile(["wei", "shu", "wu", "qun", "han"], false);
	} else if (scenario.hanjin) {
		const { buildHanjinPile } = await import("/mode/guozhan/src/info/hanjinPile.js");
		_status.mode = "hanjin";
		lib.card.list = buildHanjinPile(["wei", "shu", "wu", "qun", "han", "jin"], false);
	} else lib.card.list = lib.guozhanPile.slice();
	const { startKnowledge } = await import("/mode/guozhan/src/ai/knowledge/index.js");
	startKnowledge(lib.card.list);
	if (scenario.inpile) lib.inpile = [...new Set(lib.card.list.map(card => card[2]).filter(name => lib.card[name]))].sort(lib.sort.card);
	if (scenario.poolSettings || scenario.commanders != null) {
		_status.guozhanPoolSettings = { ...scenario.poolSettings, commanders: scenario.commanders };
	}
	if (scenario.poolSettings) {
		const available = new Set(get.guozhanEnabledCharacters());
		for (const { main, vice } of scenario.players) {
			if (!available.has(main) || !available.has(vice) || !get.guozhanCanChoosePair(main, vice)) {
				throw Error("场景配置不允许配将 " + main + "/" + vice);
			}
		}
	}
	game.fixedPile = !scenario.benchmark;
	game.prepareArena(scenario.players.length, Boolean(scenario.benchmark));
	game.players.forEach((player, index) => initPlayer(player, scenario.players[index], index));

	// 禁止 onfree 稍后把随机牌堆追加到场景牌堆。
	delete _status.waitingForCards;
	if (scenario.benchmark) {
		ui.cardPile.replaceChildren();
		ui.create.cards();
	} else {
		ui.cardPile.replaceChildren(...scenario.deck.map(createCard));
	}
	ui.discardPile.replaceChildren(...(scenario.discard || []).map(createCard));
	await event.trigger("gameStart");
	// gameDrawEnd 开启装备、失牌等触发器。空目标可保留预设手牌。
	if (scenario.benchmark?.team) await game.gameDraw(game.players[scenario.benchmark.team.firstSeat - 1], 0, []);
	else if (scenario.benchmark && !scenario.benchmark.id) await game.gameDraw(game.me);
	else await game.gameDraw(game.me, 0, []);
}

export async function runScenario(event) {
	const scenario = window.scenario;
	if (scenario.commonLoop) {
		try {
			const { play } = await import("../loop/play.mjs");
			window.report = await play(event, scenario, setup);
		} catch (error) {
			window.report = { error: error.stack || String(error) };
		}
		return;
	}
	if (scenario.benchmark) {
		try {
			const { playBenchmark } = await import("./benchmark-game.mjs");
			await playBenchmark(event, scenario, setup);
		} catch (error) {
			window.report = { error: error.stack || String(error) };
		}
		return;
	}
	const decisions = scenario.decisions.slice();
	const trace = window.trace = [];
	window.guozhanDiagnosticState = () => ({ game, status: _status, recent: trace, events: trace.length });
	let player, probe;
	try {
		if (!scenario.deck.length) throw Error("请为场景提供有序牌堆");
		await setup(event, scenario);
		let router;
		if (scenario.commonProbe) {
			const { commonRouter } = await import("./common-router.mjs");
			router = commonRouter(scenario.commonProbe, undefined, scenario.b2Host ? get : undefined);
			router.start(game.players);
			if (scenario.disabled) get.guozhanStrategyEnabled = () => false;
			if (scenario.nativeOff) get.guozhanStrategyEnabled = (_, key) => ["AI-14", "AI-14B", "AI-15"].includes(key);
		}
		let registry;
		if (scenario.shadowProbe) {
			registry = testPolicies();
			registry.registerPolicy("shadow-error", "1", () => {
				Math.random();
				throw Error("shadow-only");
			});
		}
		const experiment = scenario.aiExperiment && installAIExperiment({ ai, game, ui, get, lib, _status, eventIndex: () => trace.length }, scenario.aiExperiment, registry);
		if (experiment) {
			// For AI-02 use the real deck constructor with a tiny frozen list.
			// Other scenarios still run their original fixed, ordered deck.
			if (scenario.aiExperiment.shuffleDeck) {
				ui.cardPile.replaceChildren();
				lib.card.list = scenario.deck.map(spec => {
					const [name, suit, number = 7, nature] = spec.split(":");
					return [suit, Number(number), name, nature];
				});
				ui.create.cards();
			}
			experiment.captureOpening(game.players[0]);
			experiment.captureHands(true);
		}
		player = game.players[(scenario.expectPlayer ?? scenario.action.player) - 1];
		if (!player) throw Error("断言座位无效");
		if (scenario.bots === "all") _status.auto = true;
		observe(decisions, trace, scenario.bots);
		// 只固定穿心亮出的三名翼从。合法将池由技能计算，选将和换将仍走原决策流程。
		if (scenario.chuanxinFollowers) {
			const shown = scenario.chuanxinFollowers;
			lib.skill.gz_hj_chuanxin.drawFollowers = pool => {
				if (shown.length !== 3 || new Set(shown).size !== 3 || !shown.every(id => pool.includes(id))) {
					throw Error("穿心场景须提供三名不同且可用的翼从：" + shown.join("、"));
				}
				return shown.slice();
			};
		}
		// 保留初始座次，便于同时核对伤害、资源与离场角色。
		const seats = game.players.slice();
		if (router) probe = () => ({ audit: router.snapshot(), final: seats.map(snapshot) });
		const popups = [];
		if (scenario.expectPopup) {
			const popup = player.popup;
			player.popup = function (text, ...args) {
				popups.push(text);
				return popup.call(this, text, ...args);
			};
		}
		const skillPortraits = [];
		if (scenario.expectSkillPortraits) {
			const addVideo = game.addVideo;
			game.addVideo = function (type, actor, data) {
				if (type === "skillPortrait" && actor === player) skillPortraits.push(data[0]);
				return addVideo.call(this, type, actor, data);
			};
		}
		await execute(scenario.action);
		if (scenario.expectPopup && !popups.includes(scenario.expectPopup)) {
			throw Error("缺少头像提示 " + scenario.expectPopup + "，实际 " + JSON.stringify(popups));
		}
		if (scenario.expectSkillPortraits && JSON.stringify(skillPortraits) !== JSON.stringify(scenario.expectSkillPortraits)) {
			throw Error("技能特效标题应为 " + JSON.stringify(scenario.expectSkillPortraits) + "，实际 " + JSON.stringify(skillPortraits));
		}
		if (window.report?.error) return;
		const actual = snapshot(player);
		actual.phases = trace.filter(entry => lib.phaseName.includes(entry.event)).map(entry => entry.event);
		actual.orders = trace.filter(entry => entry.event === "chooseJunlingControl").map(entry => [entry.player, entry.junling]);
		assertState(actual, scenario.expect, trace);
		if (scenario.expectLogs) {
			const lines = Array.from(ui.sidebar.children, entry => entry.textContent.trim());
			for (const expected of scenario.expectLogs) {
				if (!lines.includes(expected)) throw Error("记录缺少 " + expected + "，实际记录 " + JSON.stringify(lines));
			}
		}
		for (const [seat, expected] of Object.entries(scenario.expectSeats || {})) {
			try {
				assertState(snapshot(seats[Number(seat) - 1]), expected, trace);
			} catch (error) {
				throw Error(seat + "号位 " + error.message);
			}
		}
		let experimentCheck;
		if (experiment) {
			const report = experiment.snapshot();
			const decision = report.decisions.find(entry => entry.kind === "chooseTarget");
			if (scenario.aiExperiment.trace && (!decision || !decision.candidates.length || decision.selected[0]?.seat !== scenario.action.target)) throw Error("AI-02 decision trace mismatch");
			if (!scenario.aiExperiment.trace && report.decisions.length) throw Error("AI-02 tracing must be disabled");
			const seat = scenario.action.player;
			const policy = report.opening.seats[seat - 1].strategy;
			if (!report.calls.some(call => call.seat === seat && call.policy.id === policy.id &&
				call.policy.version === policy.version && call.kind === "chooseTarget" && call.effectiveCalls > 0)) throw Error("AI-02 policy adapter was not called");
			if (scenario.shadowProbe) {
				const { rankings } = await import("./paired-policies.mjs");
				const errors = decision.candidates.filter(c => c.shadow?.error === "shadow-only");
				if (scenario.shadowProbe === "error" ? !errors.length :
					rankings(decision).some(p => p.changed) !== (scenario.shadowProbe === "different") ||
					!rankings(decision).length) throw Error("Unexpected shadow ranking or error");
			}
			if (actual.hand.length !== 1) throw Error("AI-02 must draw exactly one card");
			experimentCheck = { opening: report.opening, actionSequence: report.actionSequence, calls: report.calls, hand: actual.hand, deck: actual.deck };
		}
		if (decisions.length) throw Error("未消费决策 " + JSON.stringify(decisions));
		window.report = { state: actual, ...probe?.(), ...(experimentCheck ? { experimentCheck } : {}) };
	} catch (error) {
		window.captureGuozhanException?.("scenario", error);
		// A secondary snapshot failure must not obscure the original exception.
		let state;
		try { state = player && snapshot(player); } catch {}
		window.report = { error: error.stack || String(error), state };
		// A timing assertion can fail after a real choice. Preserve the
		// original error as well as the independent switch / action evidence.
		if (scenario.b2Host && probe) {
			try { Object.assign(window.report, probe()); } catch {}
		}
	}
}
