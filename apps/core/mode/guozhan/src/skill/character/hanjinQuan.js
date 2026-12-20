import { game, get, ui } from "noname";

const sameFaction = (first, second) => first === second || first.isFriendOf(second);
const otherFaction = (first, second) => first !== second && !first.isFriendOf(second) && first.identity !== second.identity;

/** @type {Record<string, Skill>} */
export default {
	gz_hj_changling: {
		trigger: { player: "phaseZhunbeiBegin" },
		filter: (_event, player) => player.countCards("h") && game.hasPlayer(current => otherFaction(current, player)),
		async content(_event, _trigger, player) {
			const given = await player.chooseCardTarget({
				filterCard: true,
				position: "h",
				filterTarget: (_card, source, target) => otherFaction(target, source),
				prompt: "常令：交给一名其他势力角色一张手牌并发起军令",
			}).forResult();
			if (!given.bool) return;
			const target = given.targets[0];
			await player.give(given.cards, target);
			const { junling, targets } = await player.chooseJunlingFor(target).forResult();
			const { index } = await target.chooseJunlingControl(player, junling, targets).set("choiceList", ["执行军令，于禁摸一张牌", "拒绝军令，于禁本回合摸牌阶段多摸三张"]).forResult();
			if (index === 0) {
				await target.carryOutJunling(player, junling, targets);
				await player.draw();
			} else player.addTempSkill("gz_hj_changling_draw");
		},
		subSkill: { draw: { charlotte: true, trigger: { player: "phaseDrawBegin2" }, forced: true, filter: event => !event.numFixed, async content(_event, trigger) { trigger.num += 3; } } },
	},
	gz_hj_zhengbi: {
		enable: "phaseUse",
		filter: (_event, player) => player.countCards("he") && game.hasPlayer(target => (player.getStorage("gz_hj_zhengbi_used").filter(name => name === target).length) < ((target.isUnseen(0) || target.isUnseen(1)) ? 2 : 1)),
		filterTarget: (_card, player, target) => player.getStorage("gz_hj_zhengbi_used").filter(name => name === target).length < ((target.isUnseen(0) || target.isUnseen(1)) ? 2 : 1),
		async content(event, _trigger, player) {
			player.markAuto("gz_hj_zhengbi_used", [event.target]);
			player.addTempSkill("gz_hj_zhengbi_clear");
			const given = await player.chooseCard("he", true, "征辟：交给其一张牌").forResult();
			await player.give(given.cards, event.target);
			const back = await event.target.chooseCard("he", [1, 2], true, "征辟：交给其一张非基本牌，或两张基本牌", card => {
				const selected = ui.selected.cards;
				if (!selected.length) return true;
				if (selected.length === 1 && get.type(selected[0]) === "basic") return get.type(card) === "basic";
				return false;
			}).forResult();
			const cards = back.cards || [];
			const ok = cards.length === 2 && cards.every(card => get.type(card) === "basic") || cards.length === 1 && get.type(cards[0]) !== "basic";
			if (ok) await event.target.give(cards, player);
		},
		ai: { order: 6, result: { target: -1 } },
		subSkill: {
			clear: {
				charlotte: true,
				onremove(player) {
					delete player.storage.gz_hj_zhengbi_used;
				},
			},
		},
	},
	gz_hj_fengying: {
		limited: true,
		enable: "chooseToUse",
		filter: (event, player) => player.countCards("h") && event.filterCard({ name: "xietianzi" }, player, event),
		viewAs: { name: "xietianzi" },
		filterCard: true,
		selectCard: -1,
		position: "h",
		async precontent(event, _trigger, player) {
			player.awakenSkill("gz_hj_fengying");
			for (const target of game.filterPlayer(current => sameFaction(current, player)).sortBySeat()) await target.drawTo(target.maxHp);
		},
		prompt: "将所有手牌当【挟天子以令诸侯】使用",
	},
	gz_hj_yajun: {
		trigger: { player: "phaseDrawBegin2" },
		filter: event => !event.numFixed,
		async content(_event, trigger, player) {
			trigger.num++;
			const result = await player.chooseTarget("雅俊：与一名角色拼点").forResult();
			const target = result.targets?.[0];
			if (!target) return;
			const compared = await player.chooseToCompare(target).forResult();
			const hidden = game.filterPlayer().reduce((sum, current) => sum + (current.isUnseen(0) ? 1 : 0) + (current.isUnseen(1) ? 1 : 0), 0);
			player.storage.gz_hj_yajun_mod = compared?.bool ? Math.max(1, hidden) : -1;
			player.addTempSkill("gz_hj_yajun_mod");
		},
		subSkill: { mod: { charlotte: true, onremove: true, mod: { maxHandcard: (player, num) => num + (player.storage.gz_hj_yajun_mod || 0) } } },
	},
	gz_hj_daixing: {
		forced: true,
		trigger: { global: ["gameDrawAfter", "enterGame", "showCharacterAfter", "dieAfter"] },
		async content(_event, _trigger, player) {
			const shown = (player.name1 === "gz_cuiyan" && !player.isUnseen(0)) || (player.name2 === "gz_cuiyan" && !player.isUnseen(1));
			if (!shown) return;
			const lord = game.findPlayer(current => get.is.jun(current.name1) && !current.isUnseen(0) && current.identity === player.identity);
			const holder = lord || player;
			game.filterPlayer(current => current !== holder && current.hasSkill("gz_jianxiong") && current.additionalSkills?.gz_hj_daixing).forEach(current => current.removeAdditionalSkill("gz_hj_daixing"));
			if (!holder.hasSkill("gz_jianxiong")) holder.addAdditionalSkill("gz_hj_daixing", "gz_jianxiong");
		},
	},
	gz_hj_dingjun: {
		trigger: { player: "phaseDrawEnd" },
		filter: (_event, player) => player.countCards("h") >= 2 && game.countPlayer(current => current !== player) >= 2,
		async content(_event, _trigger, player) {
			const given = await player.chooseCardTarget({
				filterCard: true,
				selectCard: 2,
				position: "h",
				filterTarget: (_card, source, target) => target !== source,
				prompt: "定军：交给一名其他角色两张手牌",
			}).forResult();
			if (!given.bool) return;
			const recipient = given.targets[0];
			await player.give(given.cards, recipient);
			const victim = await player.chooseTarget("定军：选择杀的目标", (_card, _player, target) => target !== recipient).forResult();
			const target = victim.targets?.[0];
			if (!target) return;
			const used = await recipient.chooseToUse(`定军：视为对${get.translation(target)}使用一种【杀】，否则交给法正至少两张牌`, { name: "sha" })
				.set("filterTarget", (_card, _source, aim) => aim === target).forResult();
			if (!used?.bool && recipient.countCards("he") >= 2) await recipient.chooseToGive(player, "he", [2, Infinity], true, "定军：交给至少两张牌");
		},
	},
	gz_hj_enyuan: {
		forced: true,
		trigger: { target: "gainAfter", player: "damageEnd" },
		filter(event, player) {
			if (event.name === "damage") return event.source && event.source !== player;
			return event.player !== player && (event.cards?.length || 0) >= 2 && event.giver && event.giver !== player;
		},
		async content(_event, trigger, player) {
			if (trigger.name === "damage") {
				const heart = await trigger.source.chooseCard("he", card => get.suit(card) === "heart", "恩怨：展示并交给一张红桃牌，否则失去1点体力").forResult();
				if (heart?.bool) {
					await trigger.source.showCards(heart.cards);
					await trigger.source.give(heart.cards, player);
				} else await trigger.source.loseHp();
				return;
			}
			if (trigger.giver?.isIn()) await trigger.giver.draw();
		},
	},
	gz_hj_jianglue: {
		limited: true,
		enable: "phaseUse",
		async content(_event, _trigger, player) {
			player.awakenSkill("gz_hj_jianglue");
			const friends = game.filterPlayer(current => sameFaction(current, player));
			for (const target of friends.sortBySeat()) {
				await target.gainMaxHp();
				await target.recover();
			}
			await player.draw(friends.length);
			const gift = await player.chooseCardTarget({
				filterCard: true,
				selectCard: [1, friends.length],
				position: "he",
				filterTarget: (_card, _source, target) => friends.includes(target),
				selectTarget: () => ui.selected.cards.length,
				prompt: "将略：可以交给同势力角色各一张牌",
			}).forResult();
			if (!gift.bool) return;
			for (let index = 0; index < gift.targets.length; index++) {
				const card = gift.cards[index];
				const target = gift.targets[index];
				if (!card || !target) continue;
				await player.give(card, target);
				await target.chooseToUse("将略：是否使用一张牌？");
			}
		},
		ai: { order: 1, result: { player: 1 } },
	},
	gz_hj_jueyan: {
		mainSkill: true,
		init(player) {
			if (player.checkMainSkill("gz_hj_jueyan")) player.removeMaxHp();
		},
		trigger: { player: "phaseZhunbeiBegin" },
		filter: (_event, player) => player.countCards("hej"),
		async content(_event, _trigger, player) {
			const picked = await player.chooseCard("hej", "决堰：选择一张牌，令其他角色当冰杀对你使用").forResult();
			const card = picked.cards?.[0];
			if (!card) return;
			const result = await player.chooseTarget("决堰：选择使用者", (_card, source, target) => target !== source).forResult();
			const target = result.targets?.[0];
			if (target) await target.useCard({ name: "sha", nature: "ice", isCard: true, cards: [card] }, [card], player, false);
			player.storage.gz_hj_jueyan_bonus = 3;
			player.addTempSkill("gz_hj_jueyan_bonus");
		},
		subSkill: {
			bonus: {
				charlotte: true,
				onremove: true,
				mod: {
					cardUsable: (card, player, num) => card.name === "sha" ? num + 1 : undefined,
					attackRange: (player, range) => range + 1,
				},
				trigger: { player: "phaseDrawBegin2" },
				forced: true,
				filter: event => !event.numFixed,
				async content(_event, trigger) { trigger.num++; },
			},
		},
	},
	gz_hj_keshou: {
		enable: ["chooseToUse", "chooseToRespond"],
		filterCard: true,
		selectCard: 2,
		position: "hes",
		viewAs: { name: "shan" },
		prompt: "将两张牌当【闪】使用",
		group: "gz_hj_keshou_wuxie",
		subSkill: {
			wuxie: {
				enable: ["chooseToUse", "chooseToRespond"],
				filterCard: true,
				selectCard: 2,
				position: "hes",
				viewAs: { name: "wuxie" },
				prompt: "将两张牌当【无懈可击】使用",
			},
		},
	},
	gz_hj_buyi: {
		usable: 1,
		trigger: { global: "dyingAfter" },
		filter: (event, player) => event.player.isIn() && sameFaction(event.player, player) && event.source?.isIn(),
		async content(_event, trigger, player) {
			const { junling, targets } = await player.chooseJunlingFor(trigger.source).forResult();
			const { index } = await trigger.source.chooseJunlingControl(player, junling, targets).set("choiceList", ["执行军令", "不执行，该角色回复1点体力"]).forResult();
			if (index === 0) await trigger.source.carryOutJunling(player, junling, targets);
			else await trigger.player.recover();
		},
	},
	gz_hj_ganlu: {
		enable: "phaseUse",
		usable: 1,
		filterTarget: (_card, player, target) => true,
		selectTarget: 2,
		multitarget: true,
		filter: (_event, player) => game.hasPlayer(first => game.hasPlayer(second => second !== first && Math.abs(first.countCards("e") - second.countCards("e")) <= player.getDamagedHp())),
		async content(event) {
			const [first, second] = event.targets;
			if (Math.abs(first.countCards("e") - second.countCards("e")) > event.player.getDamagedHp()) return;
			const firstCards = first.getCards("e");
			const secondCards = second.getCards("e");
			if (secondCards.length) await first.gain(secondCards, second, "giveAuto");
			if (firstCards.length) await second.gain(firstCards, first, "giveAuto");
			for (const card of secondCards) if (first.canEquip(card, true) && get.owner(card) === first) await first.equip(card);
			for (const card of firstCards) if (second.canEquip(card, true) && get.owner(card) === second) await second.equip(card);
		},
		ai: { order: 6, result: { target: 0 } },
	},
	gz_hj_congjian: {
		forced: true,
		trigger: { global: "damageBegin1" },
		filter(event, player) {
			if (_status.currentPhase === player) return event.source && event.source !== player;
			return event.source === player && _status.currentPhase !== player;
		},
		async content(_event, trigger) { trigger.num++; },
	},
	gz_hj_fudi: {
		trigger: { player: "damageEnd" },
		filter: (event, player) => event.source?.isIn() && player.countCards("h"),
		async content(_event, trigger, player) {
			const given = await player.chooseCard("h", "附敌：交给来源一张手牌").forResult();
			if (!given.bool) return;
			await player.give(given.cards, trigger.source);
			const mates = game.filterPlayer(current => sameFaction(current, trigger.source) && current.hp >= player.hp);
			if (!mates.length) return;
			const max = Math.max(...mates.map(current => current.hp));
			const result = await player.chooseTarget("附敌：对其势力中体力最大的角色造成伤害", (_card, _player, target) => mates.includes(target) && target.hp === max).forResult();
			if (result.targets?.[0]) await result.targets[0].damage(player);
		},
	},
	gz_hj_yongsi: {
		enable: "phaseUse",
		usable: 1,
		filterTarget: (_card, player, target) => target !== player && target.getHistory("draw").length,
		async content(event, _trigger, player) {
			const target = event.target;
			const { junling, targets } = await player.chooseJunlingFor(target).forResult();
			const { index } = await target.chooseJunlingControl(player, junling, targets).set("choiceList", ["执行军令", "不执行，袁术获得你的手牌后再交给你等量的牌"]).forResult();
			if (index === 0) {
				await target.carryOutJunling(player, junling, targets);
				return;
			}
			const hands = target.getCards("h");
			if (hands.length) await player.gain(hands, target, "giveAuto");
			if (player.countCards("he") >= hands.length && hands.length) await player.chooseToGive(target, "he", hands.length, true, "庸肆：交还等量的牌");
		},
		ai: { order: 6, result: { target: -1 } },
	},
	gz_hj_weidi: {
		forced: true,
		trigger: { target: "useCardToTargeted" },
		filter: event => event.card?.name === "zhibi",
		async content(_event, _trigger, player) {
			if (player.countCards("h")) await player.showHandcards();
		},
		mod: {
			attackRange() {},
		},
		group: "gz_hj_weidi_yuxi",
		subSkill: {
			yuxi: {
				charlotte: true,
				forced: true,
				trigger: { global: ["loseAfter", "equipAfter", "phaseBegin"] },
				async content(_event, _trigger, player) {
					const exists = game.hasPlayer(current => current.getCards("e").some(card => card.name === "yuxi"));
					if (!exists && !player.getCards("e").some(card => card.name === "yuxi")) player.markSkill("gz_hj_weidi");
					else player.unmarkSkill("gz_hj_weidi");
				},
				intro: { content: "场上没有玉玺时，你视为装备着玉玺" },
			},
		},
	},
	gz_hj_chengxi: {
		trigger: { player: "phaseZhunbeiBegin" },
		async content(_event, _trigger, player) {
			const result = await player.chooseTarget("乘隙：令一名角色视为使用【以逸待劳】").forResult();
			const target = result.targets?.[0];
			if (!target) return;
			await target.chooseUseTarget({ name: "yiyi", isCard: true }, true);
		},
	},
	gz_hj_zhuizhu: {
		round: 1,
		trigger: { global: "damageBegin4" },
		filter: event => event.player.hp <= event.num,
		async content(_event, trigger, player) {
			const { junling, targets } = await player.chooseJunlingFor(trigger.player).forResult();
			const { index } = await trigger.player.chooseJunlingControl(player, junling, targets).set("choiceList", ["执行军令，卫瓘可以防止此伤害", "拒绝军令，此伤害翻倍"]).forResult();
			if (index === 0) {
				await trigger.player.carryOutJunling(player, junling, targets);
				const prevent = await player.chooseBool("追诛：是否防止此伤害？").forResult("bool");
				if (prevent) trigger.cancel();
			} else trigger.num *= 2;
		},
	},
	gz_hj_shangbai: {
		trigger: { source: "damageEnd" },
		filter: event => event.player !== event.source,
		async content(_event, trigger, player) {
			for (const position of ["h", "e", "j"]) {
				if (trigger.player.countCards(position)) await player.discardPlayerCard(trigger.player, position, true);
			}
		},
	},
	gz_hj_feilu: {
		trigger: { global: "dying" },
		filter: (event, player) => !player.getStorage("gz_hj_feilu_used").includes(event.player),
		async content(_event, trigger, player) {
			player.markAuto("gz_hj_feilu_used", [trigger.player]);
			const control = await trigger.player.chooseControl("移除武将", "失去废戮").set("prompt", "废戮：移除一个武将并回复1点体力，或令贾南风失去此技能并且你死亡").forResult("control");
			if (control === "移除武将") {
				const slot = trigger.player.name2 ? await player.chooseControl("主将", "副将").forResult("index") : 0;
				await trigger.player.removeCharacter(slot);
				await trigger.player.recover();
			} else {
				player.removeSkill("gz_hj_feilu");
				trigger.player.die();
			}
		},
	},
	gz_hj_huibian: {
		enable: "phaseUse",
		usable: 1,
		filterTarget: (_card, player, target) => target.identity === "wei" || (target.isFriendOf(player) && player.identity === "wei"),
		selectTarget: 2,
		multitarget: true,
		complexTarget: true,
		async content(event, _trigger, player) {
			const [hurt, heal] = event.targets;
			await hurt.damage(player);
			if (hurt.isIn()) await hurt.draw(2);
			if (heal.isIn() && heal !== hurt) await heal.recover();
		},
		ai: { order: 5, result: { target: 1 } },
	},
	gz_hj_zongyu: {
		trigger: { player: "damageEnd" },
		async content(_event, _trigger, player) {
			const field = game.filterPlayer().reduce((list, current) => list.concat(current.getCards("e", card => card.name === "liulongcanjia")), []);
			const discard = Array.from(ui.discardPile.childNodes).filter(card => card.name === "liulongcanjia");
			const cards = field.concat(discard);
			if (!cards.length) return;
			const card = cards[0];
			if (player.canEquip(card, true)) await player.equip(card);
		},
	},
	gz_wudang: {
		trigger: { source: "damageBegin1" },
		filter: event => event.card?.name === "sha",
		async content(_event, trigger) {
			const block = await trigger.source.chooseBool(`无当飞军：是否防止${get.translation(trigger.player)}本回合下一次回复？`).forResult("bool");
			if (!block) return;
			trigger.player.addTempSkill("gz_wudang_block", { global: "phaseAfter" });
		},
		subSkill: {
			block: {
				charlotte: true,
				trigger: { player: "recoverBefore", global: "phaseEnd" },
				forced: true,
				async content(event, trigger, player) {
					if (trigger.name === "recover" && trigger.player === player) {
						trigger.cancel();
						player.storage.gz_wudang_blocked = true;
						return;
					}
					if (player.storage.gz_wudang_blocked) return;
					for (const position of ["h", "e", "j"]) {
						if (player.countCards(position)) await player.chooseToDiscard(position, true);
					}
				},
			},
		},
	},
	gz_huche: {
		round: 1,
		trigger: { global: "phaseUseBegin" },
		filter(event, player) {
			return event.player !== player && event.player.inRange(player) && player.inRange(event.player) && event.player.countCards("e");
		},
		async content(_event, trigger, player) {
			const wasInRange = trigger.player.inRange(player);
			const picked = await player.choosePlayerCard(trigger.player, "e", "胡车儿：获得一张装备并可使用").forResult();
			const card = picked.cards?.[0];
			if (!card) return;
			await player.gain(card, trigger.player, "giveAuto");
			if (player.canEquip(card, true)) {
				const use = await player.chooseBool("胡车儿：是否使用这张装备？").forResult("bool");
				if (use) await player.equip(card);
			}
			if (wasInRange && !trigger.player.inRange(player)) await player.draw();
		},
	},
};
