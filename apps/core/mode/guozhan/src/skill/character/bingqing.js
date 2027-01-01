import { rotation } from "./jinArsenalAI.js";
import { attitudeOf } from "../../ai/queries.js";
import { game, get, lib, ui, _status } from "noname";
import * as shiAI from "./bingqingShiAI.js";
import { offerSwap } from "../../generalSwap.js";
import { attackSkills } from "./bingqingWeapons.js";
import { voices } from "./bingqingVoices.js";

const ally = (a, b) => a === b || a.isFriendOf(b);
const teammate = (player, target) => player !== target && ally(player, target);
const slotOf = (player, name) => [player.name1, player.name2].indexOf("gz_bq_" + name);
const cardBan = {
	cardEnabled() { return false; },
	cardRespondable() { return false; },
	cardSavable() { return false; },
};

async function exchangeThis(player, target, name, reason, forced = false) {
	const first = slotOf(player, name);
	if (first >= 0) await offerSwap(forced ? player : target, player, target, reason, { first, forced });
}

function canOrder(a, b) {
	return a.countCards("h", { color: "black" }) >= 2 && a.canUse({ name: "sha" }, b, false);
}

function partners(event, player) {
	const result = [];
	const gain = event.getg(player) || [];
	for (const other of game.players) {
		if (other !== player && other.isIn() && player.countCards("h") > other.countCards("h") &&
			(event.getg(other)?.some(c => event.getl(player)?.cards2.includes(c)) ||
			 gain.some(c => event.getl(other)?.cards2.includes(c)))) result.push(other);
	}
	return result;
}

const skills = {
	fengyin: {
		forced: true,
		trigger: { global: "useCardToTargeted" },
		filter(event, player) {
			return event.card.name === "sha" && !get.nature(event.card) && ally(player, event.player)
				&& player !== event.target && get.distance(player, event.target, "pure") === 1;
		},
		async content(event, trigger) {
			trigger.getParent().directHit.add(trigger.target);
		},
	},
	jingchu: {
		legalTarget(_card, _player, target) {
			return canLeave(target);
		},
		scoreTarget: shiAI.leaveScore,
		trigger: { player: "useCardAfter" },
		filter: (_event, player) => _status.currentPhase === player && game.hasPlayer(canLeave),
		async cost(event, trigger, player) {
			event.result = await player.chooseTarget(get.prompt2(event.skill), (_card, _player, target) => lib.skill.gz_bq_jingchu.legalTarget(_card, _player, target))
				.set("ai", target => lib.skill.gz_bq_jingchu.scoreTarget(target)).forResult();
		},
		async content(event, trigger, player) {
			const target = event.targets[0];
			if (!canLeave(target)) return;
			target.addTempSkill("diaohulishan", { global: "phaseAfter" });
			const remaining = game.filterPlayer();
			if (remaining.length !== 2 || !remaining.includes(player)) return;
			const mate = remaining.find(p => p !== player);
			await player.draw(2);
			if (mate.isIn() && player.countCards("he")) await player.chooseToGive(mate, "he", 1, true);
			if (teammate(player, mate)) await exchangeThis(player, mate, "tianchou", "径出");
		},
	},
	suoling: {
		enable: "phaseUse",
		usable: 1,
		position: "h",
		filterCard: { color: "black" },
		discard: false,
		lose: false,
		selectTarget: 2,
		multitarget: true,
		targetprompt: ["收牌", "指定"],
		filterTarget: (_card, player, target) => ui.selected.targets.length ? target !== ui.selected.targets[0] : player !== target,
		async content(event, trigger, player) {
			const [a, b] = event.targets;
			await player.give(event.cards, a);
			if (!a.isIn() || !b.isIn()) return;
			if (canOrder(a, b)) {
				const result = await a.chooseCard("h", 2, { color: "black" },
					"唆令：选择两张黑色手牌当【杀】对" + get.translation(b) + "使用，否则其可以对你使用任意张【杀】")
					.set("ai", card => get.event().attack ? 6 - get.value(card) : 0)
					.set("attack", shiAI.acceptOrder(a, b)).forResult();
				if (result.bool) {
					await a.useCard({ name: "sha", cards: result.cards }, result.cards, b, false);
					return;
				}
			}
			while (a.isIn() && b.isIn() && b.canUse("sha", a, false)) {
				const used = await b.chooseToUse("唆令：可继续对" + get.translation(a) + "使用【杀】", { name: "sha" })
					.set("targetRequired", true).set("complexSelect", true).set("addCount", false).set("nodistance", true)
					.set("filterTarget", (card, player, target) => target === get.event().victim && player.canUse(card, target, false))
					.set("victim", a).forResultBool();
				if (!used) break;
			}
		},
		ai: { order: 6, result: { target: shiAI.orderTarget } },
	},
	qufeng: {
		trigger: { global: ["gainAfter", "loseAsyncAfter"] },
		usable: 1,
		filter: (event, player) => partners(event, player).length > 0,
		async cost(event, trigger, player) {
			const list = partners(trigger, player);
			event.result = await player.chooseTarget(get.prompt2(event.skill), (_card, _player, target) => get.event().list.includes(target))
				.set("list", list).set("ai", target => get.guozhanAttitudeOf(get.player(), target) + 1).forResult();
		},
		async content(event, trigger, player) {
			await game.asyncDraw([player, event.targets[0]]);
		},
	},
	danli: {
		scoreControl() {
			return shiAI.courageChoice(get.player(), get.event().scoreSource, get.event().scoreDiff);
		},
		trigger: { player: "damageEnd" },
		direct: true,
		async content(event, trigger, player) {
			const source = trigger.source;
			const diff = source?.isIn() ? Math.min(5, source.countCards("h") - player.countCards("h")) : 0;
			const choices = [];
			if (diff > 0) choices.push("摸" + get.cnNumber(diff) + "张牌");
			if (player.canRemoveCharacter()) choices.push("移除副将并回复体力");
			if (!choices.length) return;
			const choice = await player.chooseControl(...choices, "cancel2").set("prompt", get.prompt(event.name))
				.set("scoreSource", source).set("scoreDiff", diff)
				.set("ai", () => lib.skill.gz_bq_danli.scoreControl()).forResult("control");
			if (choice === "cancel2") return;
			player.logSkill(event.name);
			if (diff > 0 && choice === choices[0]) {
				await player.draw(diff);
				return;
			}
			await player.removeCharacter(1);
			await player.recover();
			const excess = source?.isIn() ? source.countCards("h") - player.countCards("h") : 0;
			if (excess > 0) await source.chooseToDiscard("h", excess, true);
		},
	},
	tuoxian: {
		legalTarget(_card, me, target) {
			return ally(me, target) && teammate(get.event().dying, target);
		},
		scoreActivation() {
			return !!shiAI.rescueSwap(get.player(), get.event().scoreDying, get.player());
		},
		scoreTarget(target) {
			return shiAI.rescueSwap(get.player(), get.event().dying, target)?.score ?? 0;
		},
		trigger: { global: "dying" },
		usable: 1,
		filter: (event, player) => !event.gzBqTuoxian && ally(player, event.player)
			&& game.hasPlayer(p => teammate(event.player, p) && ally(player, p)),
		logTarget: "player",
		async cost(event, trigger, player) {
			const dying = trigger.player;
			if (player !== dying && !game.hasPlayer(p => p !== player && teammate(dying, p) && ally(player, p))) {
				event.result = await player.chooseBool("是否发动【脱先】，与濒死的" + get.translation(dying) + "交换武将？")
					.set("scoreDying", dying)
					.set("ai", () => lib.skill.gz_bq_tuoxian.scoreActivation()).forResult();
				if (event.result.bool) event.result.cost_data = player;
				return;
			}
			const result = await player.chooseTarget("脱先：选择一名同势力角色，由其决定是否与" + get.translation(dying) + "交换武将",
				(_card, me, target) => lib.skill.gz_bq_tuoxian.legalTarget(_card, me, target))
				.set("dying", dying).set("ai", target => lib.skill.gz_bq_tuoxian.scoreTarget(target)).forResult();
			if (result.bool) event.result = { bool: true, cost_data: result.targets[0] };
		},
		async content(event, trigger, player) {
			// 新持有者会被引擎加入当前濒死时机的候选队列，不能对同一次濒死再次发动。
			trigger.gzBqTuoxian = true;
			const other = event.cost_data;
			await offerSwap(other, trigger.player, other, "脱先", { forced: other === player, plan: shiAI.rescueSwap(other, trigger.player, other) ?? null });
		},
	},
	pindi: {
		enable: "phaseUse",
		position: "he",
		filter: (_event, player) => canRank(player),
		filterCard: (card, player) => !player.getStorage("gz_bq_pindi_types").includes(get.type2(card, player)) && lib.filter.cardDiscardable(card, player, "gz_bq_pindi"),
		filterTarget: (_card, player, target) => player !== target && !player.getStorage("gz_bq_pindi_targets").includes(target),
		check: card => 7 - get.value(card),
		discard: false,
		lose: false,
		async content(event, trigger, player) {
			await rankCards(player, event.cards[0], event.target);
		},
		group: "gz_bq_pindi_hurt",
		subSkill: {
			hurt: {
				trigger: { player: "damageEnd" },
				filter: (_event, player) => canRank(player),
				async cost(event, trigger, player) {
					event.result = await player.chooseCardTarget({
						prompt: get.prompt2("gz_bq_pindi"), position: "he",
						filterCard: (card, owner) => lib.skill.gz_bq_pindi.filterCard(card, owner),
						filterTarget: lib.skill.gz_bq_pindi.filterTarget,
						ai1: card => 7 - get.value(card),
						ai2: target => get.guozhanAttitudeOf(get.player(), target) < 0 && !target.countCards("he") ? 0 : Math.abs(get.guozhanAttitudeOf(get.player(), target)),
					}).forResult();
				},
				async content(event, trigger, player) {
					await rankCards(player, event.cards[0], event.targets[0]);
				},
			},
			record: {
				charlotte: true,
				onremove(player) {
					delete player.storage.gz_bq_pindi_types;
					delete player.storage.gz_bq_pindi_targets;
				},
			},
		},
		ai: { order: 7, result: { target: shiAI.rankScore } },
	},
	faen: {
		trigger: { global: ["linkAfter", "turnOverAfter"] },
		filter: event => event.name === "link" ? event.player.isLinked() : event.player.isTurnedOver(),
		logTarget: "player",
		check: (event, player) => attitudeOf(player, event.player) > 0,
		async content(event, trigger) {
			await trigger.player.draw();
		},
	},
	duduan: {
		trigger: { player: ["chooseToUseBegin", "chooseToRespondBegin"] },
		filter(event, player) {
			return !event.responded && demand(event, player).length > 0;
		},
		async cost(event, trigger, player) {
			const choices = demand(trigger, player);
			const prefer = choices.findIndex(name => name === "sha" ? !player.hasSha() : !player.hasShan());
			const index = await player.chooseControl(...choices.map(name => get.translation(name)), "cancel2")
				.set("prompt", "度断：本回合禁止使用和打出所选牌名，然后摸两张牌")
				.set("ai", () => get.event().prefer).set("prefer", prefer < 0 ? choices.length : prefer).forResult("index");
			event.result = { bool: !!choices[index], cost_data: choices[index] };
		},
		async content(event, trigger, player) {
			player.addTempSkill("gz_bq_duduan_ban", { global: "phaseAfter" });
			player.markAuto("gz_bq_duduan_ban", [event.cost_data]);
			await player.draw(2);
		},
		subSkill: {
			ban: {
				charlotte: true, onremove: true, mark: true,
				intro: { content: "本回合不能使用或打出$" },
				mod: { cardEnabled: bannedName, cardRespondable: bannedName, cardSavable: bannedName },
			},
		},
	},
	gufen: {
		legalTarget(_card, me, other) {
			return teammate(me, other);
		},
		forced: true,
		trigger: { player: "recoverAfter" },
		filter: (event, player) => event.card?.name !== "tao" && game.hasPlayer(target => teammate(player, target)),
		async content(event, trigger, player) {
			const target = await player.chooseTarget("孤忿：选择一名同势力角色交换武将", true,
				(_card, me, other) => lib.skill.gz_bq_gufen.legalTarget(_card, me, other)).set("ai", other => get.guozhanAttitudeOf(get.player(), other)).forResult("targets");
			if (target?.length) await exchangeThis(player, target[0], "yangyi", "孤忿", true);
		},
		mod: {
			cardname(card, player) {
				if (get.position(card) === "h" && get.suit(card, false) === "diamond" && get.type2(card, false) === "trick") return "jiu";
			},
		},
	},
	bingzheng: {
		trigger: { global: "phaseEnd" },
		async cost(event, trigger, player) {
			event.result = await player.chooseTarget(get.prompt2(event.skill), (_card, _player, target) => target.hp !== target.countCards("h"))
				.set("ai", target => (target.hp - target.countCards("h")) * get.guozhanAttitudeOf(get.player(), target)).forResult();
		},
		async content(event, trigger, player) {
			const target = event.targets[0];
			const discard = target.countCards("h") && await player.chooseBool("秉正：令其弃置一张手牌？取消则令其摸一张牌",
				attitudeOf(player, target) < 0).forResultBool();
			if (discard) await target.chooseToDiscard("h", true);
			else await target.draw();
			if (target.countCards("h") === target.hp) {
				await player.draw();
				if (target !== player && target.isIn()) await player.chooseToGive(target, "he", 1);
			}
		},
	},
	sheyan: {
		trigger: { target: "useCardToTarget" },
		filter(event, player) {
			return get.type(event.card) === "trick" &&
				game.getGlobalHistory("everything", e => e.name === "useCardToTarget" && e.target === player && get.type(e.card) === "trick")[0] === event && banquetTargets(event).length > 0;
		},
		async cost(event, trigger, player) {
			const choices = banquetTargets(trigger);
			event.result = await player.chooseTarget("舍宴：选择已有目标移除之，或选择其他合法目标加入结算",
				(_card, _player, target) => get.event().choices.includes(target))
				.set("choices", choices).set("use", trigger).set("ai", target => {
					const use = get.event().use;
					return (use.targets.includes(target) ? -1 : 1) * get.effect(target, use.card, use.player, get.player());
				}).forResult();
		},
		async content(event, trigger) {
			const target = event.targets[0];
			const use = trigger.getParent();
			if (use.targets.includes(target)) {
				if (use.targets.length > 1) {
					use.targets.remove(target);
					use.triggeredTargets2.remove(target);
					if (target === trigger.target) trigger.untrigger();
				}
			} else use.targets.add(target);
		},
	},
	tieji: {
		legalTarget(_card, me, target) {
			return teammate(me, target);
		},
		enable: "chooseToUse",
		position: "he",
		selectCard: 2,
		filterCard: true,
		viewAs: { name: "sha", nature: "fire", storage: { gzBqTieji: true } },
		viewAsFilter: player => player.countCards("he") >= 2,
		check: card => 6 - get.value(card),
		mod: { selectTarget: extraShaTarget },
		group: "gz_bq_tieji_finish",
		subSkill: {
			finish: {
				trigger: { player: "useCardAfter" }, forced: true, popup: false,
				filter: (event, player) => event.card.storage?.gzBqTieji && game.hasPlayer(p => teammate(player, p)),
				async content(event, trigger, player) {
					const damages = game.filterPlayer2().flatMap(p => p.getHistory("damage", d => d.card === trigger.card && d.getParent("useCard") === trigger));
					const fish = damages.reduce((sum, d) => sum + d.num, 0) > 1;
					const targets = await player.chooseTarget(true, fish ? "铁脊：与队友补充阴阳鱼" : "铁脊：队友可以交换程普",
						(_card, me, target) => lib.skill.gz_bq_tieji.legalTarget(_card, me, target)).set("ai", target => get.guozhanAttitudeOf(get.player(), target)).forResult("targets");
					if (!targets?.length) return;
					if (fish) {
						for (const p of [player, targets[0]]) if (!p.hasMark("yinyang_mark")) p.addMark("yinyang_mark", 1);
					} else await exchangeThis(player, targets[0], "chengpu", "铁脊");
				},
			},
		},
		ai: { order: 3, respondSha: true, skillTagFilter: player => player.countCards("he") >= 2 },
	},
	chunyi: {
		global: "gz_bq_chunyi_use",
		subSkill: {
			use: {
				enable: "chooseToUse",
				filter(event, player) {
					return game.hasPlayer(p => p.hasSkill("gz_bq_chunyi") && ally(p, player)) && tokens(player).length > 0
						&& event.filterCard({ name: "jiu", isCard: true }, player, event);
				},
				chooseButton: {
					dialog(event, player) {
						return ui.create.dialog("醇义：选择一枚国战标记", [tokens(player).map(key => [key, get.translation(key)]), "textbutton"], "hidden");
					},
					backup(links) {
						return {
							audio: "gz_bq_chunyi", selectCard: -1, filterCard: () => false,
							viewAs: { name: "jiu", suit: "none", isCard: true },
							// 同步函数会被分步编译，标记随备份技能保存，避免依赖外层 links。
							chunyiMark: links[0],
							async precontent(event, trigger, player) {
								player.removeMark(lib.skill[event.result.skill].chunyiMark, 1);
							},
						};
					},
				},
				hiddenCard: (player, name) => name === "jiu" && tokens(player).length && game.hasPlayer(p => p.hasSkill("gz_bq_chunyi") && ally(p, player)),
				ai: {
					order: (item, player) => lib.card.jiu.ai.order(item, player),
					result: { player: player => lib.card.jiu.ai.result.target(player, player) },
				},
			},
		},
	},
	mizhong: {
		forced: true,
		trigger: { player: "damageBegin4" },
		filter: (event, player) => event.num > 0 && player.countCards("h") === player.hp,
		async content(event, trigger) {
			trigger.num--;
		},
		ai: { filterDamage: true },
	},
	bingyi: {
		check: (_event, player) => new Set(player.getCards("h").map(card => get.color(card, player))).size === 1,
		trigger: { player: "loseAfter", global: "loseAsyncAfter" },
		filter(event, player) {
			const loss = event.getl(player);
			return loss?.cards2.length && (event.type === "discard" || loss.type === "discard") && player.countCards("h") && !player.hasSkill("gz_bq_bingyi_used");
		},
		async content(event, trigger, player) {
			const phase = trigger.getParent(e => lib.phaseName.includes(e.name), true);
			player.addTempSkill("gz_bq_bingyi_used", phase ? { global: phase.name + "After" } : { global: "phaseAfter" });
			const hand = player.getCards("h");
			await player.showCards(hand, "秉壹");
			if (new Set(hand.map(card => get.color(card, player))).size !== 1) return;
			const targets = await player.chooseTarget([1, hand.length], "秉壹：选择摸牌角色")
				.set("ai", target => get.guozhanAttitudeOf(get.player(), target)).forResult("targets");
			if (targets?.length) await game.asyncDraw(targets.sortBySeat());
		},
		subSkill: { used: { charlotte: true } },
	},
	xizhen: {
		scoreCard: shiAI.assaultCost,
		trigger: { player: "phaseUseBegin" },
		filter: (_event, player) => player.countDiscardableCards(player, "he") && game.hasPlayer(p => different(player, p)),
		async cost(event, trigger, player) {
			event.result = await player.chooseToDiscard("he", get.prompt2(event.skill)).set("ai", card => lib.skill.gz_bq_xizhen.scoreCard(card)).forResult();
		},
		async content(event, trigger, player) {
			for (const target of game.filterPlayer(p => different(player, p)).sortBySeat()) {
				if (!target.isIn() || !player.isIn()) continue;
				const lose = target.countDiscardableCards(player, "he") && await target.chooseBool("袭阵：是否让" + get.translation(player) +
					"弃置你一张牌？取消则本回合不能用牌或打出牌", shiAI.allowDiscard(target, player)).forResultBool();
				if (lose) await player.discardPlayerCard(target, "he", true);
				else target.addTempSkill("gz_bq_xizhen_ban", { global: "phaseAfter" });
			}
		},
		subSkill: { ban: { charlotte: true, mark: true, intro: { content: "本回合不能使用或打出牌" }, mod: cardBan } },
	},
	shandi: {
		legalTarget(_card, me, target) {
			const first = ui.selected.targets[0];
			return hurt(target) && (first ? teammate(first, target) : game.hasPlayer(b => hurt(b) && teammate(target, b)));
		},
		trigger: { player: "phaseJieshuBegin" },
		filter: () => game.hasPlayer(a => hurt(a) && game.hasPlayer(b => hurt(b) && teammate(a, b))),
		async cost(event, trigger, player) {
			event.result = await player.chooseTarget(2, get.prompt2(event.skill), (_card, me, target) => lib.skill.gz_bq_shandi.legalTarget(_card, me, target)).set("ai", target => -get.guozhanAttitudeOf(get.player(), target)).forResult();
		},
		async content(event, trigger, player) {
			await offerSwap(player, ...event.targets, "芟敌", { forced: true });
		},
	},
	qieting: {
		scoreButton(button) {
			return button.link === "摸一张牌" ? 0.1 : shiAI.listenScore(get.player(), get.event().scoreTarget, button.link);
		},
		trigger: { global: "phaseJieshuBegin" },
		filter(event, player) {
			return event.player !== player && !event.player.hasHistory("useCard", use =>
				event.player.hasHistory("lose", loss => loss.getParent() === use && loss.hs.some(card => use.cards?.includes(card)))
				&& use.targets?.some(target => different(event.player, target)));
		},
		async cost(event, trigger, player) {
			const target = trigger.player;
			const candidates = target.getCards("e", card => player.canEquip(card));
			if (!candidates.length) {
				event.result = await player.chooseBool("窃听：是否摸一张牌？").forResult();
				return;
			}
			const result = await player.chooseButton([
				"窃听：选择一张装备移入你的装备区，或摸一张牌",
				candidates, [["摸一张牌"], "textbutton"],
			]).set("manualConfirm", true).set("scoreTarget", target).set("ai", button => lib.skill.gz_bq_qieting.scoreButton(button)).forResult();
			if (result.bool) event.result = { bool: true, cost_data: result.links[0] };
		},
		async content(event, _trigger, player) {
			if (event.cost_data && event.cost_data !== "摸一张牌") await player.equip(event.cost_data);
			else await player.draw();
		},
	},
	xianzhou: {
		enable: "phaseUse",
		limited: true,
		skillAnimation: true,
		filter: (_event, player) => player.countCards("e") > 0,
		filterTarget: (_card, player, target) => player !== target,
		async content(event, trigger, player) {
			player.awakenSkill(event.name);
			const cards = player.getCards("e");
			const target = event.target;
			await player.give(cards, target);
			await player.recover(cards.length);
			if (!target.isIn() || !game.hasPlayer(p => target.inRange(p))) return;
			const targets = await target.chooseTarget([1, cards.length], "献州：选择攻击范围内的角色各造成1点伤害",
				(_card, me, victim) => me.inRange(victim)).set("ai", victim => get.damageEffect(victim, get.player(), get.player())).forResult("targets");
			if (targets?.length) for (const victim of targets.sortBySeat()) if (victim.isIn()) await victim.damage(target);
		},
		ai: { order: 7, result: { target: shiAI.provinceScore } },
	},
	weihui: {
		mainSkill: true,
		mod: { maxHandcard(player, num) { if (player.name1 === "gz_bq_hufen") return num + 1; } },
		trigger: { global: ["showCharacterAfter", "swapGeneralsAfter"] },
		filter: (event, player) => enteredSlot(event, player, 0),
		async content(event, trigger, player) {
			await player.draw();
		},
	},
	lianzhan: {
		viceSkill: true,
		mod: {
			attackRange(player, num) { if (player.name2 === "gz_bq_hufen") return num + 1; },
			selectTarget: extraShaTarget,
		},
		trigger: { global: ["showCharacterAfter", "swapGeneralsAfter"] },
		filter: (event, player) => enteredSlot(event, player, 1) && player.hasUseTarget(extraSha()),
		check: (_event, player) => player.getUseValue(extraSha()) > 0,
		async content(event, trigger, player) {
			await player.chooseUseTarget(extraSha(), true);
		},
	},
	zhuanzheng: {
		legalTarget(_card, me, target) {
			return !!target.name2 && ally(me, target);
		},
		scoreTarget(target) {
			return rotation(get.player(), target);
		},
		trigger: { player: "phaseJieshuBegin" },
		filter: (_event, player) => !!player.name2,
		async cost(event, trigger, player) {
			event.result = await player.chooseTarget("转征：选自己交换主副将，或选择一名队友提议交换副将",
				(_card, me, target) => lib.skill.gz_bq_zhuanzheng.legalTarget(_card, me, target))
				.set("ai", target => lib.skill.gz_bq_zhuanzheng.scoreTarget(target)).forResult();
		},
		async content(event, trigger, player) {
			const target = event.targets[0];
			await offerSwap(target, player, target, "转征", { first: target === player ? 0 : 1, second: 1, forced: target === player });
		},
	},
	...attackSkills,
};

function canLeave(target) {
	return target.isIn() && target !== _status.currentPhase && !target.isDying();
}

function canRank(player) {
	return player.countCards("he", card => lib.skill.gz_bq_pindi.filterCard(card, player))
		&& game.hasPlayer(target => lib.skill.gz_bq_pindi.filterTarget(null, player, target));
}

async function rankCards(player, card, target) {
	const type = get.type2(card, player);
	await player.discard(card);
	player.addTempSkill("gz_bq_pindi_record", { global: "phaseAfter" });
	player.markAuto("gz_bq_pindi_types", [type]);
	player.markAuto("gz_bq_pindi_targets", [target]);
	const n = player.getStorage("gz_bq_pindi_targets").length;
	const discard = target.countCards("he") && await player.chooseBool("品第：令其弃置" + get.cnNumber(n) + "张牌？取消则令其摸牌",
		attitudeOf(player, target) < 0).forResultBool();
	if (discard) await target.chooseToDiscard("he", n, true);
	else await target.draw(n);
	if (target.isDamaged() && !player.isLinked()) await player.link(true);
}

function demand(event, player) {
	if (["phase", "wuxie", "dying"].includes(event.type) || !event.filterCard) return [];
	return ["sha", "shan"].filter(name => !player.getStorage("gz_bq_duduan_ban").includes(name)
		&& event.filterCard({ name, isCard: true }, player, event));
}

function bannedName(card, player) {
	if (player.getStorage("gz_bq_duduan_ban").includes(get.name(card, player))) return false;
}

function banquetTargets(event) {
	const info = get.info(event.card);
	// 多人共同结算、必须指定第二目标的锦囊不能把目标组拆开。
	if (info.multitarget || info.singleCard || info.notarget) return [];
	return game.filterPlayer(target => {
		if (event.targets.includes(target)) return event.targets.length > 1;
		return info.allowMultiple !== false && lib.filter.targetEnabled2(event.card, event.player, target)
			&& lib.filter.targetInRange(event.card, event.player, target);
	});
}

function extraShaTarget(card, player, range) {
	if (card.name === "sha" && (card.storage?.gzBqTieji || card.storage?.gzBqLianzhan) && range[1] >= 0) range[1]++;
}

function extraSha() {
	return { name: "sha", isCard: true, storage: { gzBqLianzhan: true } };
}

function tokens(player) {
	return ["xianqu_mark", "zhulianbihe_mark", "yinyang_mark", "yexinjia_mark"].filter(key => player.hasMark(key));
}

function different(a, b) {
	return a !== b && a.identity !== "unknown" && b.identity !== "unknown" && !ally(a, b);
}

function hurt(player) {
	return player.identity !== "unknown" && player.hasHistory("damage");
}

function enteredSlot(event, player, slot) {
	if (player["name" + (slot + 1)] !== "gz_bq_hufen" || player.isUnseen(slot)) return false;
	if (event.name === "showCharacter") return event.player === player && event.toShow?.includes("gz_bq_hufen");
	return [event.player, event.target].some((p, i) => p === player && event.slots[i] === slot && event.generals[1 - i] === "gz_bq_hufen");
}

export default Object.fromEntries(Object.entries(skills).map(([key, info]) => [
	"gz_bq_" + key, { ...info, audio: voices[key] },
]));
