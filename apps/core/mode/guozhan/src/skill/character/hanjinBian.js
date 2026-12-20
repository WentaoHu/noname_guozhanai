import { game, get, lib, _status } from "noname";

const sameFaction = (first, second) => first === second || first.isFriendOf(second);

/** @type {Record<string, Skill>} */
export default {
	gz_hj_yuejian: {
		round: 1,
		trigger: { global: "phaseZhunbeiBegin" },
		filter: (event, player) => sameFaction(event.player, player),
		logTarget: "player",
		async content(_event, trigger) {
			const target = trigger.player;
			target.storage.gz_hj_yuejian_base = target.maxHp;
			target.addTempSkill("gz_hj_yuejian_limit");
		},
		subSkill: {
			limit: {
				charlotte: true,
				onremove: true,
				mod: { maxHandcardBase: player => player.storage.gz_hj_yuejian_base },
				trigger: { player: "phaseDiscardEnd" },
				forced: true,
				filter: event => !event.cards?.length,
				async content(_event, _trigger, player) {
					await player.draw();
				},
			},
		},
	},
	gz_hj_qice: {
		enable: "phaseUse",
		usable: 1,
		filter: (_event, player) => player.countCards("h"),
		async content(_event, _trigger, player) {
			const hands = player.getCards("h");
			const tricks = lib.inpile.filter(name => get.type(name) === "trick" && name !== "xietianzi" && get.info({ name })?.selectTarget !== -1);
			const result = await player.chooseButton(true, ["奇策：将所有手牌当普通锦囊使用", [tricks, "vcard"]]).set("filterButton", button => {
				const info = get.info({ name: button.link[2] });
				const max = info?.selectTarget;
				const limit = Array.isArray(max) ? max[1] : max;
				return limit !== -1 && (typeof limit !== "number" || limit <= hands.length);
			}).forResult();
			const name = result.links?.[0]?.[2];
			if (!name) return;
			await player.chooseUseTarget({ name }, hands, true);
			if (player.name2) {
				const change = await player.chooseBool("奇策：是否变更副将？").forResult("bool");
				if (change) await player.changeVice();
			}
		},
		ai: { order: 1, result: { player: 1 } },
	},
	gz_hj_zhiyu: {
		trigger: { player: "damageEnd" },
		filter: event => event.source?.isIn(),
		async content(_event, trigger, player) {
			await player.draw();
			if (player.countCards("h")) await player.showHandcards();
			const colors = player.getCards("h").map(card => get.color(card)).filter(color => color && color !== "none");
			if (colors.length && colors.every(color => color === colors[0]) && trigger.source.countCards("h")) await trigger.source.chooseToDiscard("h", true);
		},
	},
	gz_hj_sanyao: {
		enable: "phaseUse",
		usable: 1,
		filterCard: true,
		selectCard: 1,
		filterTarget(_card, _player, target) {
			const maxHp = Math.max(...game.filterPlayer().map(current => current.hp));
			const maxHand = Math.max(...game.filterPlayer().map(current => current.countCards("h")));
			return target.hp === maxHp || target.countCards("h") === maxHand;
		},
		async content(event) {
			await event.target.damage();
		},
		ai: { order: 6, result: { target: -1 } },
	},
	gz_hj_zhiman: {
		trigger: { source: "damageBegin2" },
		filter: event => event.player !== event.source && event.player.countCards("hej"),
		logTarget: "player",
		async content(_event, trigger, player) {
			trigger.cancel();
			await player.gainPlayerCard(trigger.player, "hej", true);
			if (sameFaction(trigger.player, player) && !trigger.player.storage.gz_hj_zhiman_changed && trigger.player.name2) {
				const change = await trigger.player.chooseBool("制蛮：是否变更副将？").forResult("bool");
				if (change) {
					trigger.player.storage.gz_hj_zhiman_changed = true;
					await trigger.player.changeVice();
				}
			}
		},
	},
	gz_hj_diaodu: {
		trigger: { player: "phaseZhunbeiBegin", global: "equipAfter" },
		filter(event, player) {
			if (event.name === "equip") return sameFaction(event.player, player) && !event.player.hasHistory("equip", evt => evt !== event);
			return game.hasPlayer(current => sameFaction(current, player) && current.countCards("e"));
		},
		async content(_event, trigger, player) {
			if (trigger.name === "equip") {
				await trigger.player.draw();
				return;
			}
			const result = await player.chooseTarget("调度：获得或移动一张同势力装备", (_card, _player, target) => sameFaction(target, player) && target.countCards("e")).forResult();
			const owner = result.targets?.[0];
			if (!owner) return;
			const picked = await player.choosePlayerCard(owner, "e", true).forResult();
			const card = picked.cards?.[0];
			if (!card) return;
			const move = await player.chooseTarget("调度：移动给一名角色，或取消以获得", (_card, _player, target) => target.canEquip(card, true)).set("ai", () => 0).forResult();
			if (move.bool && move.targets?.[0]) await move.targets[0].equip(card);
			else await player.gain(card, owner, "give");
		},
	},
	gz_hj_huaxing: {
		usable: 1,
		enable: "phaseUse",
		trigger: { player: "damageEnd", global: "dyingAfter" },
		filter(event, player) {
			if (event.name === "damage") return event.num > 0;
			return event.name !== "dying" || (event.player !== player && event.player.isIn() && event.player.hp > 0);
		},
		async content(_event, _trigger, player) {
			const pool = Object.keys(lib.character).filter(name => name.startsWith("gz_") && !name.startsWith("gz_shibing") && !game.hasPlayer(current => current.name1 === name || current.name2 === name));
			const count = player.storage.gz_hj_huaxing_first ? 1 : 3;
			player.storage.gz_hj_huaxing_first = true;
			const picked = await player.chooseButton(true, [count, `化形：扣置${count}张武将牌`, [pool.slice(0, 12), "character"]]).forResult();
			if (picked.links?.length) await player.addToExpansion(picked.links.map(name => game.createCard("gz_hj_huaxing", "none", name)), "gain2").gaintag.add("gz_hj_huaxing");
			const souls = player.getExpansions("gz_hj_huaxing");
			if (!souls.length) return;
			const control = await player.chooseControl("移去一张", "变更副将").set("prompt", "化形").forResult("control");
			if (control === "移去一张") await player.loseToDiscardpile(souls[0]);
			else if (player.name2 && souls[0]) await player.reinit(player.name2, souls[0].number || player.name2, false);
		},
		ai: { order: 5 },
	},
	gz_hj_xiongsuan: {
		limited: true,
		unique: true,
		enable: "phaseUse",
		filter: (_event, player) => player.countCards("h") && game.hasPlayer(current => sameFaction(current, player)),
		filterCard: true,
		filterTarget: (_card, player, target) => sameFaction(target, player),
		async content(event, _trigger, player) {
			player.awakenSkill("gz_hj_xiongsuan");
			await event.target.damage(player);
			await player.draw(3);
			event.target.addTempSkill("gz_hj_xiongsuan_reset", "phaseAfter");
			event.target.markAuto("gz_hj_xiongsuan_reset", [player]);
		},
		subSkill: {
			reset: {
				charlotte: true,
				onremove: true,
				trigger: { global: "phaseEnd" },
				forced: true,
				async content(_event, _trigger, player) {
					const limited = player.getSkills().filter(skill => get.info(skill)?.limited && player.awakenedSkills?.includes(skill));
					if (!limited.length) return;
					const control = await player.chooseControl(limited.map(skill => get.translation(skill)).concat("cancel2")).set("prompt", "凶算：重置一个限定技").forResult("control");
					const skill = limited.find(name => get.translation(name) === control);
					if (skill) player.restoreSkill(skill);
				},
			},
		},
		ai: { order: 1, result: { target: -1, player: 1 } },
	},
	gz_hj_naoxi: {
		usable: 1,
		trigger: { player: "useCardAfter" },
		filter: event => get.type(event.card) === "trick",
		async content(_event, trigger, player) {
			await player.loseMaxHp();
			const banned = new Set(trigger.targets || []);
			await player.chooseUseTarget({ name: trigger.card.name, isCard: true }, `挠袭：视为再使用【${get.translation(trigger.card.name)}】，不能包含原目标`)
				.set("filterTarget", (card, source, target) => !banned.has(target) && lib.filter.targetEnabled(card, source, target));
		},
	},
	gz_hj_sidao: {
		usable: 1,
		trigger: { player: "useCardAfter" },
		filter(event, player) {
			if (!event.targets?.some(target => target !== player)) return false;
			const color = get.color(event.card);
			return event.targets.some(target => target !== player && player.getHistory("useCard", evt => evt.targets?.includes(target) && get.color(evt.card) === color).length >= 2);
		},
		async content(_event, trigger, player) {
			const color = get.color(trigger.card);
			const targets = trigger.targets.filter(target => target !== player && player.getHistory("useCard", evt => evt.targets?.includes(target) && get.color(evt.card) === color).length >= 2);
			const result = await player.chooseTarget("伺盗：将一张手牌当【顺手牵羊】使用", (_card, _player, target) => targets.includes(target)).forResult();
			const target = result.targets?.[0];
			if (target && player.countCards("h")) await player.chooseToUse({ name: "shunshou" }, target).set("filterCard", true);
		},
	},
	gz_hj_yingzheng: {
		trigger: { global: "useCardAfter" },
		filter(event, player) {
			if (!sameFaction(event.player, player) || _status.currentPhase !== event.player) return false;
			if (!event.card?.yingbian) return false;
			return !event.player.getStorage("gz_hj_yingzheng_used").includes(player);
		},
		async content(_event, trigger, player) {
			trigger.player.markAuto("gz_hj_yingzheng_used", [player]);
			trigger.player.addTempSkill("gz_hj_yingzheng_clear");
			const give = await trigger.player.chooseBool(`应政：是否令${get.translation(player)}获得此牌？`).forResult("bool");
			if (!give) return;
			const cards = (trigger.cards || []).filter(card => get.position(card, true) === "d");
			if (cards.length) await player.gain(cards, "gain2");
		},
		subSkill: { clear: { charlotte: true, onremove(player) { delete player.storage.gz_hj_yingzheng_used; } } },
	},
	gz_hj_bolv: {
		enable: "phaseUse",
		usable: 1,
		filterTarget: true,
		async content(event, _trigger, player) {
			const recast = await player.chooseCard("h", true, "拨律：重铸一张手牌").forResult();
			const card = recast.cards?.[0];
			if (!card) return;
			const suit = get.suit(card, player);
			await player.recast(card);
			const map = { spade: "富甲", heart: "残躯", club: "助战", diamond: "空巢" };
			event.target.storage.gz_hj_bolv_suit = map[suit] || suit;
			event.target.addTempSkill("gz_hj_bolv_mark", { player: "useCardAfter" });
		},
		subSkill: { mark: { charlotte: true, onremove: true, intro: { content: storage => `下一张应变牌条件改为${storage}` } } },
		ai: { order: 6, result: { target: 1 } },
	},
	gz_hj_huru: {
		usable: 1,
		trigger: { player: "damageBegin2", source: "damageBegin2" },
		filter: event => event.source?.countCards("h") && event.player.countCards("h"),
		async content(_event, trigger, player) {
			const sourceCard = (await trigger.source.chooseCard("h", true, "忽辱：展示一张手牌").forResult()).cards?.[0];
			const hurtCard = (await trigger.player.chooseCard("h", true, "忽辱：展示一张手牌").forResult()).cards?.[0];
			if (!sourceCard || !hurtCard) return;
			await trigger.source.showCards([sourceCard]);
			await trigger.player.showCards([hurtCard]);
			if (get.suit(sourceCard) === get.suit(hurtCard)) await player.gain([sourceCard, hurtCard], "gain2");
			if (get.type2(sourceCard) === get.type2(hurtCard)) trigger.num--;
		},
	},
	gz_hj_wudu: {
		enable: "phaseUse",
		usable: 1,
		filterCard: true,
		filterTarget: (_card, _player, target) => target.countCards("h"),
		async content(event, _trigger, player) {
			const control = await event.target.chooseControl("展示手牌", "受到伤害").set("prompt", "武督").forResult("control");
			if (control === "展示手牌") {
				event.target.addTempSkill("gz_hj_wudu_show", { player: "phaseAfter" });
				event.target.markSkill("gz_hj_wudu_show");
			} else await event.target.damage(player);
		},
		subSkill: { show: { charlotte: true, mark: true, intro: { content: "手牌对所有角色可见" } } },
		ai: { order: 6, result: { target: -1 } },
	},
	gz_hj_lianzi: {
		enable: "phaseUse",
		usable: 1,
		filterCard: true,
		async content(event, _trigger, player) {
			const count = game.countPlayer(current => current.identity === "wu" && (player === current || player.inRange(current) || current.inRange(player)));
			const cards = get.cards(Math.max(1, count));
			await game.cardsGotoOrdering(cards);
			const type = get.type2(event.cards[0]);
			const matched = cards.filter(card => get.type2(card) === type);
			if (matched.length) await player.gain(matched, "gain2");
			const rest = cards.filter(card => !matched.includes(card));
			if (rest.length) await game.cardsDiscard(rest);
			const gained = player.getHistory("gain").reduce((sum, evt) => sum + (evt.cards?.length || 0), 0);
			if (gained >= game.countPlayer()) {
				player.removeSkill("gz_hj_lianzi");
				await player.addSkills("gz_zhiheng");
			}
		},
		ai: { order: 7, result: { player: 1 } },
	},
	gz_feixiong: {
		limited: true,
		enable: "phaseUse",
		filterTarget: (_card, player, target) => target !== player && target.hp === player.hp,
		async content(event, _trigger, player) {
			player.awakenSkill("gz_feixiong");
			const target = event.target;
			if (player.canUse({ name: "shunshou" }, target, false)) await player.useCard({ name: "shunshou", isCard: true }, target, false);
			if (target.isIn() && player.canUse({ name: "sha" }, target, false)) await player.useCard({ name: "sha", isCard: true }, target, false);
		},
		ai: { order: 8, result: { target: -2 } },
	},
};
