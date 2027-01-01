import assert from "node:assert/strict";
import { test } from "node:test";
import { launchBrowser, origin, serveGuozhan } from "./harness/browser.mjs";

const browser = await launchBrowser();
try {
	for (const kind of ["chooseBool", "chooseButton", "chooseTarget"]) {
		await test(kind, async () => {
			const page = await browser.newPage({ serviceWorkers: "block" });
			try {
				await serveGuozhan(page);
				await page.addInitScript(() => globalThis.localStorage.setItem("gplv3_noname_alerted", "true"));
				await page.goto(origin + "/");
				await page.locator('#splash > div[link="guozhan"]').waitFor();
				const result = await page.evaluate(async kind => {
					const { game, get, lib, ui, _status } = await import("/noname.js");
					const player = ui.create.player();
					game.me = player;
					player.isOnline = () => true;
					player.wait = game.pause = game.resume = player.applySkills = () => {};
					const choose = player[kind];
					let answer;
					let inspect;
					player[kind] = function (...args) {
						const host = choose.apply(this, args);
						host.forResult = async () => {
							// Capture GameEvent.send and replay its receiver after the engine's wire conversion.
							player.send = (...message) => {
								const wire = JSON.parse(JSON.stringify(message.map(arg => get.stringifiedResult(arg))));
								const [receive, ...args] = wire.map(arg => get.parsedResult(arg));
								player[kind] = (...args) => {
									const guest = choose.apply(player, args);
									_status.event = guest;
									return guest;
								};
								try {
									receive(...args);
									answer = inspect(_status.event);
								} finally {
									player[kind] = intercept;
								}
							};
							host.send();
							return answer.result;
						};
						return host;
					};
					const intercept = player[kind];

					if (kind === "chooseTarget") {
						const { default: skills } = await import("/mode/guozhan/src/skill/character/buchen.js");
						Object.assign(lib.skill, skills);
						const fuhai = skills.gz_bc_fuhai;
						lib.card.zhuge ??= { type: "equip", subtype: "equip1" };
						const [source, blocked, other] = Array.from({ length: 3 }, () => ui.create.player());
						const seats = [player, source, other, blocked];
						game.players = seats;
						seats.forEach((seat, i) => {
							seat.previous = seats[(i + 3) % 4];
							seat.next = seats[(i + 1) % 4];
							seat.getVCards = zone => zone === "e" && seat !== player && seat !== other ? [{ name: "zhuge" }] : [];
							seat.canEquip = () => seat === player;
							seat.isMin = () => false;
						});
						get.attitude = (_from, to) => to === player ? 1 : -1;
						get.effect = get.value = () => 1;
						inspect = guest => ({
							legal: guest.filterTarget(null, player, source),
							empty: guest.filterTarget(null, player, other),
							ai: guest.ai(source),
							result: { bool: true, targets: [source] },
						});
						const event = {};
						await fuhai.cost(event, null, player);
						// A legal move is unavailable if both neighbors have no equip slot,
						// even when a non-neighbor could accept the equipment.
						player.canEquip = () => false;
						blocked.canEquip = () => true;
						const noNeighbor = !fuhai.filter({ name: "damage" }, player);
						return [answer.legal, answer.empty, answer.ai, event.result.targets[0] === source, noNeighbor];
					}

					const { default: skills } = await import("/mode/guozhan/src/skill/character/rest.js");
					const skill = "gz_test_hidden_skill";
					const source = { name: "damage" };
					const main = "gz_caocao";
					const vice = "gz_xiahoudun";
					player.name1 = main;
					player.name2 = vice;
					lib.character[main] = ["male", "wei", 4, kind === "chooseButton" ? [skill] : []];
					lib.character[vice] = ["male", "wei", 4, [skill]];
					let accept;
					lib.skill[skill] = { check: (event, actor) => event === source && actor === player && accept };
					get.guozhanReveal = (_actor, slots) => ({ slot: slots.includes(1) ? 1 : -1 });
					let revealed;
					player.showCharacter = index => { revealed = index; };
					inspect = guest => {
						if (kind === "chooseBool") {
							const bool = guest.ai ? guest.ai(guest.getParent(), player) : guest.choice;
							return { result: { bool } };
						}
						const scores = [main, vice].map(link => guest.ai({ link }));
						const links = [main, vice].filter((_link, i) => scores[i] > 0);
						return { scores, result: { bool: links.length > 0, links } };
					};
					const outcomes = [];
					for (accept of [true, false]) {
						revealed = null;
						let untriggered = false;
						const trigger = { skill, _trigger: source, untrigger: () => { untriggered = true; } };
						await skills._mingzhi2.content({}, trigger, player);
						outcomes.push([revealed, !!trigger.revealed, !!trigger.cancelled, untriggered, answer.scores ?? null]);
					}
					return outcomes;
				}, kind);
				if (kind === "chooseTarget") {
					assert.deepEqual(result, [true, false, 1, true, true]);
				} else {
					assert.deepEqual(result, [
						[1, true, false, false, kind === "chooseButton" ? [0, 1] : null],
						[null, false, true, true, kind === "chooseButton" ? [0, 0] : null],
					]);
				}
			} finally {
				await page.close();
			}
		});
	}
} finally {
	await browser.close();
}
