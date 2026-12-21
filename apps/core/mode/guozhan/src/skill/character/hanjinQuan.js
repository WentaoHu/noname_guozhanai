import { game, get, lib, ui, _status } from "noname";

const sameFaction = (first, second) => first === second || first.isFriendOf(second);
const otherFaction = (first, second) => first !== second && !first.isFriendOf(second) && first.identity !== second.identity;

/** @type {Record<string, Skill>} */
export default {
	gz_hj_changling: {
		trigger: { player: "phaseZhunbeiBegin" },
		filter: (_event, player) => player.countCards("h") && game.hasPlayer(current => otherFaction(current, player)),
		async content(_event, _trigger, player) {
			const candidates = game.filterPlayer(target => otherFaction(target, player));
			if (!candidates.length) return;
			const given = await player.chooseCardTarget({
				filterCard: true,
				position: "h",
				filterTarget: (_card, _source, target) => get.event().changlingTargets.includes(target),
				prompt: "常令：交给一名其他势力角色一张手牌并发起军令",
			}).set("changlingTargets", candidates).forResult();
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
		filter: (_event, player) => player.countCards("he") && game.hasPlayer(target => lib.skill.gz_hj_zhengbi.filterTarget(null, player, target)),
		filterTarget(_card, player, target) {
			const count = player.getStorage("gz_hj_zhengbi_used").filter(current => current === target).length;
			const limit = target.isUnseen(0) || target.isUnseen(1) ? 2 : 1;
			return count < limit;
		},
		async content(event, _trigger, player) {
			const given = await player.chooseCard("he", true, "征辟：交给其一张牌").forResult();
			if (!given.bool) return;
			const used = player.storage.gz_hj_zhengbi_used ??= [];
			used.push(event.target);
			player.addTempSkill("gz_hj_zhengbi_clear");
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
	gz_hj_yajun: {
		trigger: { player: "phaseDrawBegin2" },
		filter: event => !event.numFixed,
		async content(_event, trigger, player) {
			trigger.num++;
			const { targets } = await player.chooseTarget("雅俊：与一名角色拼点", (_card, source, target) => source.canCompare(target)).forResult();
			const target = targets?.[0];
			if (!target) return;
			const compared = await player.chooseToCompare(target).forResult();
			if (compared?.cancelled) return;
			const hidden = game.filterPlayer().reduce((sum, current) =>
				sum + [0, 1].filter(slot => current["name" + (slot + 1)] && current.isUnseen(slot)).length, 0);
			player.storage.gz_hj_yajun_mod = compared?.bool ? Math.max(1, hidden) : -1;
			player.addTempSkill("gz_hj_yajun_mod", { global: "phaseAfter" });
			player.markSkill("gz_hj_yajun_mod");
		},
		subSkill: {
			mod: {
				charlotte: true,
				onremove: true,
				mark: true,
				marktext: "雅",
				intro: {
					name: "雅俊",
					content(amount) {
						return `本回合手牌上限${amount > 0 ? "+" : ""}${amount}。`;
					},
				},
				mod: { maxHandcard: (player, num) => num + (player.storage.gz_hj_yajun_mod || 0) },
			},
		},
	},
	gz_hj_daixing: {
		locked: true,
		global: "gz_hj_daixing_sync",
	},
	gz_hj_daixing_sync: {
		charlotte: true,
		trigger: { global: ["gameDrawAfter", "enterGame", "showCharacterAfter", "hideCharacterAfter", "changeCharacterAfter", "removeCharacterAfter", "dieAfter"] },
		forced: true,
		silent: true,
		filter: (_event, player) => player === game.findPlayer(() => true),
		async content() {
			const cuiyan = game.findPlayer(current => (current.name1 === "gz_cuiyan" && !current.isUnseen(0))
				|| (current.name2 === "gz_cuiyan" && !current.isUnseen(1)));
			const lord = cuiyan && game.findPlayer(current => !current.isUnseen(0) && get.is.jun(current.name1) && sameFaction(current, cuiyan));
			const holder = lord || cuiyan;
			for (const current of game.filterPlayer2()) {
				if (current !== holder && current.additionalSkills?.gz_hj_daixing) current.removeAdditionalSkill("gz_hj_daixing");
			}
			if (holder && !holder.hasSkill("gz_jianxiong")) holder.addAdditionalSkill("gz_hj_daixing", "gz_jianxiong");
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
				prompt: "定军：选择两张手牌和一名收牌角色，然后指定【杀】的目标",
			}).forResult();
			if (!given.bool) return;
			const recipient = given.targets[0];
			const victim = await player.chooseTarget("定军：选择【杀】的目标", (_card, source, target) => target !== source && target !== get.event().dingjunRecipient)
				.set("dingjunRecipient", recipient).forResult();
			const target = victim.targets?.[0];
			if (!target) return;
			await player.give(given.cards, recipient);
			const options = get.inpileVCardList(link => link[2] === "sha");
			const used = await recipient.chooseButton(
				[`定军：选择一种【杀】对${get.translation(target)}使用，或取消并交还至少两张牌`, [options, "vcard"]]
			).set("filterButton", button => {
				const event = get.event();
				return event.player.canUse({ name: "sha", nature: button.link[3], isCard: true }, event.dingjunTarget, false);
			}).set("dingjunTarget", target)
				.set("ai", button => {
					const event = get.event();
					return get.effect(event.dingjunTarget, { name: "sha", nature: button.link[3] }, event.player, event.player);
				}).forResult();
			if (used.bool) await recipient.useCard({ name: "sha", nature: used.links[0][3], isCard: true }, target, false);
			else if (recipient.countCards("he") >= 2) await recipient.chooseToGive(player, "he", [2, Infinity], true, "定军：交给至少两张牌");
		},
	},
	gz_hj_enyuan: {
		forced: true,
		trigger: { player: ["gainAfter", "damageEnd"] },
		filter(event, player) {
			if (event.name === "damage") return event.source && event.source !== player;
			return event.player === player && event.cards?.length >= 2 && event.giver?.isIn() && event.giver !== player;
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
			const friends = [];
			for (const target of game.filterPlayer().sortBySeat()) {
				if (!sameFaction(target, player) && player.identity !== "ye" && target.identity === "unknown") {
					if (!target.wontYe(player.identity)) continue;
					const slots = [0, 1].filter(slot => {
						const name = target["name" + (slot + 1)];
						return name && target.isUnseen(slot) && get.character(name)?.group === player.identity && !get.is.double(name)
							&& game.checkMod(target, name, "unchanged", "guozhanRevealEnabled", target) !== false;
					});
					const choices = slots.map(slot => slot === 0 ? "明置主将" : "明置副将");
					if (slots.length === 2) choices.push("明置双将");
					if (!choices.length) continue;
					const { control } = await target.chooseControl([...choices, "cancel2"])
						.set("prompt", "将略：是否明置武将牌，增加1点体力上限并回复1点体力？")
						.set("ai", () => 0).forResult();
					const index = choices.indexOf(control);
					if (index < 0) continue;
					await target.showCharacter(slots[index] ?? 2, undefined, true);
				}
				if (target.isIn() && sameFaction(target, player)) friends.push(target);
			}
			for (const target of friends) {
				await target.gainMaxHp(true);
				await target.recover();
			}
			await player.draw(friends.length);
			const recipients = friends.filter(target => target !== player && target.isIn());
			if (!recipients.length) return;
			const gift = await player.chooseCardTarget({
				filterCard: true,
				selectCard: [1, recipients.length],
				position: "he",
				filterTarget: (_card, source, target) => target !== source && get.event().jianglueFriends.includes(target),
				selectTarget: () => ui.selected.cards.length,
				prompt: "将略：可以交给同势力其他角色各一张牌",
			}).set("jianglueFriends", recipients).forResult();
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
			if (!target) return;
			await target.useCard({ name: "sha", nature: "ice", isCard: true, cards: [card] }, [card], player, false);
			player.storage.gz_hj_jueyan_bonus = 3;
			player.storage.gz_hj_jueyan_range = 0;
			player.addTempSkill("gz_hj_jueyan_bonus", { global: "phaseAfter" });
			player.markSkill("gz_hj_jueyan_bonus");
		},
		subSkill: {
			bonus: {
				charlotte: true,
				mark: true,
				marktext: "堰",
				intro: { name: "决堰", content: "剩余#点，本回合未分配的点数计入额外【杀】次数。" },
				onremove(player) {
					delete player.storage.gz_hj_jueyan_bonus;
					delete player.storage.gz_hj_jueyan_range;
				},
				group: "gz_hj_jueyan_range",
				mod: {
					cardUsable: (card, player, num) => card.name === "sha" ? num + (player.storage.gz_hj_jueyan_bonus || 0) : undefined,
					attackRange: (player, range) => range + (player.storage.gz_hj_jueyan_range || 0),
				},
				trigger: { player: "phaseDrawBegin2" },
				direct: true,
				filter: (event, player) => !event.numFixed && player.storage.gz_hj_jueyan_bonus > 0,
				async content(_event, trigger, player) {
					const options = Array.from({ length: player.storage.gz_hj_jueyan_bonus }, (_, index) => `多摸${index + 1}张`);
					const { control } = await player.chooseControl([...options, "cancel2"]).set("prompt", "决堰：分配点数来增加本次摸牌数")
						.set("ai", () => Math.max(0, get.event().controls.length - 2)).forResult();
					const count = options.indexOf(control) + 1;
					if (!count) return;
					trigger.num += count;
					player.storage.gz_hj_jueyan_bonus -= count;
					player.markSkill("gz_hj_jueyan_bonus");
				},
			},
			range: {
				charlotte: true,
				enable: "phaseUse",
				available(player) {
					const spentSha = Math.max(0, (player.getStat("card")?.sha || 0) - 1);
					return Math.max(0, player.storage.gz_hj_jueyan_bonus - spentSha);
				},
				filter: (_event, player) => lib.skill.gz_hj_jueyan_range.available(player) > 0,
				async content(_event, _trigger, player) {
					const options = Array.from({ length: lib.skill.gz_hj_jueyan_range.available(player) }, (_, index) => `攻击范围+${index + 1}`);
					const { control } = await player.chooseControl([...options, "cancel2"]).set("prompt", "决堰：分配剩余点数来增加本回合攻击范围").forResult();
					const count = options.indexOf(control) + 1;
					if (!count) return;
					player.storage.gz_hj_jueyan_bonus -= count;
					player.storage.gz_hj_jueyan_range += count;
					player.syncStorage("gz_hj_jueyan_range");
					player.markSkill("gz_hj_jueyan_bonus");
				},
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
		group: ["gz_hj_keshou_wuxie", "gz_hj_keshou_fish"],
		subSkill: {
			wuxie: {
				enable: ["chooseToUse", "chooseToRespond"],
				filterCard: true,
				selectCard: 2,
				position: "hes",
				viewAs: { name: "wuxie" },
				prompt: "将两张牌当【无懈可击】使用",
			},
			fish: {
				trigger: { player: ["useCard1", "respond"] },
				direct: true,
				filter(event, player) {
					return ["gz_hj_keshou", "gz_hj_keshou_wuxie"].includes(event.skill)
						&& player.identity === "wu" && !game.hasPlayer(target => target !== player && target.identity === "wu");
				},
				async content(_event, _trigger, player) {
					const choices = ["获得阴阳鱼"];
					if (player.hasMark("yinyang_mark")) choices.push("消耗阴阳鱼并摸牌");
					const { control } = await player.chooseControl([...choices, "cancel2"]).set("prompt", "恪守：你是场上唯一的吴势力角色").forResult();
					if (control === choices[0]) player.addMark("yinyang_mark", 1);
					else if (control === "消耗阴阳鱼并摸牌") {
						player.removeMark("yinyang_mark", 1);
						await player.draw();
					}
				},
			},
		},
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
			const result = await player
				.chooseTarget("附敌：对其势力中体力最大的角色造成伤害", (_card, _player, target) => get.event().fudiTargets.includes(target))
				.set("fudiTargets", mates.filter(target => target.hp === max))
				.forResult();
			if (result.targets?.[0]) await result.targets[0].damage(player);
		},
	},
	gz_hj_yongsi: {
		enable: "phaseUse",
		usable: 1,
		filterTarget: (_card, player, target) => target !== player && target.hasHistory("gain", gain => gain.getParent()?.name === "draw"),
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
	gz_hj_weidi: { inherit: "gzyongsi" },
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
		trigger: { source: "damageEnd" },
		forced: true,
		filter: event => event.card?.name === "sha" && event.num > 0 && event.player.isIn() && _status.currentPhase,
		async content(_event, trigger, player) {
			const target = trigger.player;
			const layers = target.storage.gz_wudang_block ??= [];
			layers.push(player);
			target.addTempSkill("gz_wudang_block", { global: "phaseAfter" });
			target.markSkill("gz_wudang_block");
		},
		subSkill: {
			block: {
				charlotte: true,
				mark: true,
				marktext: "无当",
				intro: { name: "无当", content: "还有#层无当。" },
				onremove: true,
				trigger: { player: "recoverBefore", global: "phaseEnd" },
				forced: true,
				silent: true,
				filter: (_event, player) => player.getStorage("gz_wudang_block").length > 0,
				async content(_event, trigger, player) {
					const layers = player.getStorage("gz_wudang_block");
					if (trigger.name === "recover") {
						for (const source of [...new Set(layers)]) {
							if (!source.isIn()) continue;
							const prevent = await source.chooseBool(`无当飞军：是否阻止${get.translation(player)}这次回复？`)
								.set("ai", () => get.attitude(get.player(), get.event().wudangTarget) < 0)
								.set("wudangTarget", player).forResultBool();
							if (!prevent) continue;
							trigger.cancel();
							layers.splice(layers.indexOf(source), 1);
							if (layers.length) player.markSkill("gz_wudang_block");
							else player.removeSkill("gz_wudang_block");
							return;
						}
					} else {
						const count = layers.length;
						player.removeSkill("gz_wudang_block");
						for (let index = 0; index < count && player.isIn(); index++) {
							for (const position of ["h", "e", "j"]) {
								if (player.countCards(position)) await player.chooseToDiscard(position, 1, true);
							}
						}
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
			if (player.getCards("h").includes(card) && player.hasUseTarget(card)) {
				const use = await player.chooseBool("胡车儿：是否使用这张装备？").forResult("bool");
				if (use && player.getCards("h").includes(card)) await player.chooseUseTarget(card, true);
			}
			if (wasInRange && !trigger.player.inRange(player)) await player.draw();
		},
	},
};
