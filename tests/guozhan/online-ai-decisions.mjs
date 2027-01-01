/* global localStorage */
import { launchBrowser, serveGuozhan, origin } from "./harness/browser.mjs";

import { callbacks } from "./online-ai-scope.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";

const methods = [...new Set(callbacks.flatMap(({ source }) => source.match(/lib\.skill\.\w+\.\w+(?=\()/g) ?? []))];
const list = callbacks.filter(c => /^(ai\d*|processAI|junlingAI|junlingTargetAI)$/.test(c.field));
test("国战选择经 GameEvent.send 后仍以同一观察者对合法候选评分", async t => {
	const browser = await launchBrowser();
	t.after(() => browser.close());
	const page = await browser.newPage({ serviceWorkers: "block" });
	await serveGuozhan(page);
	await page.addInitScript(() => localStorage.setItem("gplv3_noname_alerted", "true"));
	await page.goto(origin + "/");
	await page.locator('#splash > div[link="guozhan"]').waitFor();
	const out = await page.evaluate(
		async ({ methods, list }) => {
			const { game, get, lib, ui, _status } = await import("/noname.js");
			const { default: skills } = await import("/mode/guozhan/src/skill/index.js");
						// Three seats with a fixed friendly and hostile candidate. Only the transport is intercepted.
			const players = Array.from({ length: 3 }, () => ui.create.player());
			const [player, target, third] = players;
			Object.assign(lib.skill, skills);
			Object.assign(get, (await import("/mode/guozhan/src/patch/index.js")).getPatch);

			// 加载本地模块后再经过引擎的源码往返，核对所有连接到技能表的方法。
			for (const method of methods) {
				const [, , id, name] = method.split(".");
				if (typeof skills[id]?.[name] !== "function") throw Error("客机未注册 " + method);
			}
			for (const { at, source } of list) {
				const normalized = source
					.replace(/^export /, "")
					.replace(/^(?:async\s+)?[\w$]+\s*\(/, m => (m.startsWith("function") ? m : "function ("));
				try {
					const fn = Function("return (" + normalized + ")")();
					const guest = get.parsedResult(JSON.parse(JSON.stringify(get.stringifiedResult(fn))));
					if (typeof guest !== "function" || guest.toString().replace(/\s/g, "").endsWith("(){}")) throw Error("函数还原失败");
				} catch (error) {
					throw Error(at + " " + source.slice(0, 64) + " " + error);
				}
			}
			game.players = players;
			game.me = player;
			for (const [i, p] of players.entries()) {
				p.playerid = "guest" + i;
				p.next = players[(i + 1) % 3];
				p.previous = players[(i + 2) % 3];
				p.hp = 2;
				p.maxHp = 4;
				p.countCards = () => 3;
				p.hasSkill = () => false;
				p.hasSkillTag = () => false;
				p.getCards = () => [];
			}
			lib.playerOL = Object.fromEntries(players.map(p => [p.playerid, p]));
			player.isOnline = () => true;
			player.wait = game.pause = game.resume = player.applySkills = () => {};
			get.attitude = (_, to) => (to === third ? -2 : 3);
			get.guozhanFocusScore = (_from, _to, { engine }) => engine;
			get.effect = () => 1;
			get.inpileVCardList = () => [["基本", "", "sha"]];
			get.value = () => 3;
			get.damageEffect = () => -1;
			for (const p of players) {
				p.identity = p === third ? "shu" : "wei";
				p.isUnseen = () => false;
				p.canUse = () => true;
				p.inRange = () => true;
				p.isIn = () => true;
				p.isTurnedOver = () => false;
			}

			const result = [];
			const card = { name: "sha", suit: "heart", number: 8 };
			const trx = async (id, method, kind, field, invoke) => {
				const part = id.split(".");
				const obj = part.reduce((v, k) => v[k], skills);
				const choose = player[kind];
				let phase = "host",
					received = false;
				player[kind] = function (...args) {
					const host = choose.apply(this, args);
					const send = async () => {
						player.send = (...msg) => {
							phase = "receive";
							// Use the real receiver, including _args, _set and the modified parent.
							const wire = JSON.parse(JSON.stringify(msg.map(arg => get.stringifiedResult(arg))));
							const [receive, ...params] = wire.map(arg => get.parsedResult(arg));
							player[kind] = (...args) => {
								const guest = choose.apply(player, args);
								_status.event = guest;
								return guest;
							};
							receive(...params);
							received = true;
							phase = "guest";
							const evt = _status.event;
							host.getTrigger = evt.getTrigger = () => ({ source: target, player });
							const argument = field === "ai1" ? card : target;
							const compare = event => {
								_status.event = event;
								if (field === "processAI")
									return event.processAI(event.list).map(row => row.reduce((total, c) => 10 * total + c.number, 0));
								const input = kind === "chooseBool" ? event.getParent() : argument;
								if (id === "gz_hj_dingjun" && field === "ai2") {
									const eligible = [player, target, third].filter(t => event.filterTarget(card, player, t));
									const expected = ui.selected.targets.length ? [third] : [target, third];
									if (eligible.length !== expected.length || eligible.some((t, i) => t !== expected[i])) throw Error("定军合法候选变化");
								}
								const values = [event[field](input, player)];
								if (kind === "chooseTarget" || field === "ai2") values.push(event[field](third, player));
								return values;
							};
							const value = compare(evt);
							const original = compare(host);
							_status.event = evt;
							result.push({ id, field, value, original });
						};
						host.send();
						return { bool: false, targets: [], cards: [] };
					};
					host.forResult = send;
					host.forResultBool = async () => (await send()).bool;
					return host;
				};
				try {
					await invoke(obj[method]);
					if (!received) result.push({ id, phase: "no callback" });
				} catch (e) {
					result.push({ id, kind, field, phase, error: e.name + ": " + e.message, stack: e.stack?.split("\n").slice(1, 3) });
				} finally {
					player[kind] = choose;
				}
			};
			await trx("gz_tuxi", "content", "chooseBool", "ai", async f => {
				let cards = [];
				player.getCards = () => cards;
				player.gainMultiple = async () => {
					cards = [card];
				};
				await f({ targets: [target] }, { num: 2 }, player);
				player.getCards = () => [];
			});
			await trx("gz_tuxi", "content", "chooseBool", "ai", async f => {
				let cards = [];
				player.getCards = () => cards;
				player.gainMultiple = async () => {
					cards = [{ name: "tao" }];
				};
				await f({ targets: [target] }, { num: 1 }, player);
				player.getCards = () => [];
			});
			const cost = f => f({ skill: "gz_tianxiang" }, { num: 2, player: target }, player);
			await trx("gz_chizhong", "cost", "chooseCardTarget", "ai2", cost);
			await trx("gz_tuxi", "cost", "chooseTarget", "ai", cost);
			await trx("gz_duanliang.subSkill.draw", "cost", "chooseTarget", "ai", cost);
			ui.selected.cards.push(card);
			await trx("gz_jieyue", "cost", "chooseCardTarget", "ai2", cost);
			ui.selected.cards.length = 0;
			await trx("fake_huyuan", "cost", "chooseCardTarget", "ai2", cost);
			await trx("gz_bq_pindi.subSkill.hurt", "cost", "chooseCardTarget", "ai2", cost);
			await trx("gz_kurou", "content", "chooseCardTarget", "ai2", async f => {
				player.loseHp = async () => {};
				player.isIn = () => true;
				await cost(f);
			});
			await trx("gz_bq_zhouyou", "content", "chooseCardTarget", "ai2", cost);
			await trx("gz_hj_dingjun", "cost", "chooseCardTarget", "ai2", cost);
			ui.selected.targets.push(target);
			await trx("gz_hj_dingjun", "cost", "chooseCardTarget", "ai2", cost);
			ui.selected.targets.length = 0;
			await trx("gz_hj_dingjun", "cost", "chooseCardTarget", "ai1", cost);
			await trx("gz_chizhong", "cost", "chooseCardTarget", "ai1", cost);

			for (const skill of ["gz_jieming", "gz_fangzhu", "gz_zaiqi", "gz_fenji"])
				await trx(skill, "cost", "chooseTarget", "ai", async f => {
					get.getDiscarded = () => [card];
					get.color = () => "red";
					await cost(f);
				});
			await trx("gz_jieyue", "cost", "chooseCardTarget", "ai1", cost);
			await trx("gz_tianxiang", "cost", "chooseCardTarget", "ai2", cost);
			// 军令的 AI 在父事件设置，在子选择中执行。双方执行者相同，发令者不同。
			await trx("gzduwu", "respondOrder", "chooseControl", "ai", async f => {
				const { chooseJunlingControl } = await import("/mode/guozhan/src/patch/content.js");
				get.effect = () => 1;
				get.junlingEffect = (source, name, actor, list, viewer) =>
					source === target && name === "junling1" && actor === player && list[0] === third && viewer === player ? 100 : -100;
				const order = game.createEvent("chooseJunlingControl", false);
				Object.assign(order, {
					player,
					source: target,
					junling: "junling1",
					targets: [third],
					ai: () => lib.skill.gzduwu.respondOrder(),
				});
				await chooseJunlingControl(order, undefined, player);
			});
			// 回合中的首次失血可以发生在两个阶段之间。弃牌数为 0 也表示已经算过。
			player.sameIdentityAs = () => false;
			third.skipList = [];
			third.getHandcardLimit = () => 3;
			third.countCards = () => 4;
			third.hp = 3;
			for (const phase of [undefined, { name: "phaseDiscard" }, { name: "phaseDiscard", num: 0 }]) {
				const loss = { player: third, getParent: matches => (phase && matches(phase) ? phase : undefined) };
				await trx("gz_bq_kangrui", "content", "chooseControl", "ai", f => f({}, loss, player));
			}
			const trigger = { target, card, getParent: () => ({}) };
			player.sameIdentityAs = () => true;
			target.isDamaged = () => false;
			await trx("gz_bq_yuexian", "cost", "chooseControl", "ai", f => f({}, trigger, player));
			// 模拟固定牌序，仅在选择完成后截断移牌，保留真实技能入口及选择构造。
			const cards = [1, 4, 2, 3].map(number => ({ name: "sha", number }));
			get.cards = count => cards.slice(0, count);
			get.value = card => card.number;
			game.cardsGotoOrdering = game.cardsGotoPile = game.addCardKnower = () => {};
			for (const phase of [player, target]) {
				_status.currentPhase = phase;
				await trx("gz_hj_xunxun", "content", "chooseToMove", "processAI", f => f({}, {}, player));
			}
			return result;
		},
		{ methods, list }
	);
	assert.equal(out.length, 27);
	for (const row of out) {
		assert.ok(!row.error, JSON.stringify(row));
		assert.ok(row.value && row.original, row.id);
		assert.deepEqual(row.value, row.original, row.id);
		for (const n of row.value) assert.ok(typeof n === "boolean" || Number.isFinite(n), row.id);
	}
	const scores = (id, field) => out.filter(r => r.id === id && r.field === field).map(r => r.value);
	assert.deepEqual(scores("gz_hj_dingjun", "ai2"), [
		[1, 0],
		[0, 1],
	]);
	assert.deepEqual(scores("gz_jieyue", "ai2"), [[8, 5]]);
	assert.deepEqual(scores("gz_tuxi", "ai"), [[true], [false], [-2, 3]]);
	assert.deepEqual(scores("gzduwu", "ai"), [[0]]);
	assert.deepEqual(scores("gz_bq_kangrui", "ai"), [
		[2], // 不在任何阶段中，取消。
		[1], // 正在进入弃牌阶段，清零仍能多弃牌。
		[2], // 弃牌数已确定为零，取消。
	]);
	assert.deepEqual(scores("gz_bq_yuexian", "ai"), [[0]]);
	assert.deepEqual(scores("gz_hj_xunxun", "processAI"), [
		[43, 21],
		[41, 0],
	]);
	assert.deepEqual(scores("gz_chizhong", "ai2"), [[3, -2]]);
	assert.deepEqual(scores("gz_duanliang.subSkill.draw", "ai"), [[3, -2]]);
	// 第一轮评分选中友方，第二轮只能选其可杀的敌方。突袭的首选则相反。
	const winners = (id, field) => scores(id, field).map(pair => pair.indexOf(Math.max(...pair)));
	assert.deepEqual(winners("gz_hj_dingjun", "ai2"), [0, 1]);
	assert.deepEqual(winners("gz_tuxi", "ai").at(-1), 1);
});
