/* global localStorage */
import { launchBrowser, serveGuozhan, origin } from "./harness/browser.mjs";

import { test } from "node:test";
import assert from "node:assert/strict";

test("国战选择经 GameEvent.send 后仍以同一观察者对合法候选评分", async t => {
	const browser = await launchBrowser();
	t.after(() => browser.close());
	const page = await browser.newPage({ serviceWorkers: "block" });
	await serveGuozhan(page);
	await page.addInitScript(() => localStorage.setItem("gplv3_noname_alerted", "true"));
	await page.goto(origin + "/");
	await page.locator('#splash > div[link="guozhan"]').waitFor();
	const out = await page.evaluate(async () => {
		const { game, get, lib, ui, _status } = await import("/noname.js");
		const { default: skills } = await import("/mode/guozhan/src/skill/index.js");
		const { pack } = await import("/mode/guozhan/src/character/index.js");
		// Three seats with a fixed friendly and hostile candidate. Only the transport is intercepted.
		const players = Array.from({ length: 3 }, () => ui.create.player());
		const [player, target, third] = players;
		Object.assign(lib.skill, skills);
		Object.assign(get, (await import("/mode/guozhan/src/patch/index.js")).getPatch);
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
							const input = kind === "chooseBool" ? event.getParent() : argument;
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
		return result;
	});
	assert.equal(out.length, 19);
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
	assert.deepEqual(scores("gz_tuxi", "ai"), [[true], [-2, 3]]);
	assert.deepEqual(scores("gz_chizhong", "ai2"), [[3, -2]]);
});
