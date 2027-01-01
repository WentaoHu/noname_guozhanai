import { extraAttack } from "../../ai/planner/skills.js";
import { storeCard, moveChoice, moveScore, distinctZones } from "./jinArsenalAI.js";
import { attitudeOf } from "../../ai/queries.js";
import { game, get, lib, ui, _status } from "noname";
import { voices } from "./bingqingVoices.js";
import { followerSkills } from "./bingqingNuFollowers.js";
import { aidNeed, borrowScore, bowCost, carriageReplacement, carriageScore, discardGain, discardValue, kangruiChoice, reliefScore, strikeCost } from "./nuAI.js";

const ally = (a, b) => a === b || a.sameIdentityAs(b);
const sha = () => ({ name: "sha", isCard: true });
const stage = event => event.getParent(e => lib.phaseName.includes(e.name), true);
const attacks = { player: "useCardToPlayered", target: "useCardToTargeted" };
const responding = e => e.respondTo?.[1] || e.getParent().respondTo?.[1];

function carriage(owner) {
	return owner.getCards("e").find(c => c === owner.storage.gz_bq_bajia);
}

// 舆只共享装备效果；实体仍归杨奉和韩暹，任何人都不能重复移动它。
function sharedCarriages(player) {
	return game.filterPlayer(t => t !== player && t.hasSkill("gz_bq_bajia") && ally(t, player))
		.map(carriage).filter(Boolean);
}

function shareCarriage(owner) {
	const card = carriage(owner);
	const key = "gz_bq_bajia_" + owner.playerid;
	for (const other of game.filterPlayer2()) {
		const skills = card && owner.isIn() && owner.hasSkill("gz_bq_bajia") && other !== owner && ally(owner, other)
			? get.skillsFromEquips([card]) : [];
		const old = other.additionalSkills[key] || [];
		if (skills.length === old.length && skills.every(s => old.includes(s))) continue;
		if (skills.length) other.addAdditionalSkill(key, skills);
		else other.removeAdditionalSkill(key);
	}
}

async function equipFromField(player, forced) {
	const filter = card => player.canEquip(card, true);
	const sources = game.filterPlayer(p => p.countCards("e", filter));
	if (!sources.length) return;
	const result = await player.chooseTarget("选择装备来源", forced, (_, p, t) => get.event().sources.includes(t))
		.set("sources", sources)
		.set("ai", t => lib.skill.gz_bq_bajia.sourceScore(t)).forResult();
	if (!result.bool) return;
	const from = result.targets[0];
	const allowed = from.getCards("e", filter);
	if (!allowed.length) return;
	const card = allowed.length === 1 ? allowed[0] : (await player.chooseButton(["选择装备", allowed], true)
		.set("scoreFrom", from).set("ai", b => lib.skill.gz_bq_bajia.equipScore(b.link)).forResult("links"))[0];
	if (!from.getCards("e").includes(card) || !filter(card)) return;
	await player.equip(card);
	return card;
}

function phaseResponded(player, phase) {
	return ["respond", "useCard"].some(type => player.hasHistory(type, e => responding(e) && stage(e) === phase));
}

function canRaid(target, player, turn) {
	return (target.hasHistory("useCard", e => e.card.name === "jiu") ||
		(target !== turn && game.getGlobalHistory("everything", e => e.name === "showCharacter" && e.player === target && e.toShow?.length).length)) &&
		player.canUse(sha(), target, false);
}

const skills = {
	lizhi: {
		trigger: { global: "phaseJieshuBegin" },
		forced: true,
		filter: (event, player) => ally(player, event.player),
		async content(event, trigger, player) {
			const target = trigger.player;
			const drawn = target.getHistory("gain", e => e.getParent().name === "draw").reduce((n, e) => n + e.cards.length, 0);
			if (drawn < 3) {
				await target.loseHp();
				if (target.isIn()) await target.draw(2);
			} else {
				await player.draw();
				if (player !== target && target.isIn() && player.countCards("he")) await player.chooseToGive(target, "he", true);
			}
		},
	},
	zhouyou: {
		scoreTarget(target) {
			const player = get.player();
			return attitudeOf(player, target) + aidNeed(player, target) * (ui.selected.cards.some(card => ["tao", "wuzhong"].includes(get.name(card))) ? 2 : 1);
		},
		trigger: { player: "dying" },
		forced: true,
		filter: (e, p) => p.countCards("he") && game.hasPlayer(t => t !== p),
		async content(event, trigger, player) {
			const { cards, targets } = await player.chooseCardTarget({
				prompt: "州忧：交给其他角色三张牌（不足则全给）", position: "he", forced: true,
				selectCard: Math.min(3, player.countCards("he")), filterCard: () => true,
				filterTarget: lib.filter.notMe, ai1: c => 7 - get.value(c),
				ai2: target => lib.skill.gz_bq_zhouyou.scoreTarget(target),
			}).forResult();
			if (!targets?.length) return;
			await player.give(cards, targets[0]);
			if (cards.length === 3 && !player.storage.gz_bq_zhouyou_used) {
				player.addTempSkill("gz_bq_zhouyou_used");
				player.storage.gz_bq_zhouyou_used = true;
				await player.recover();
			}
		},
		subSkill: { used: { charlotte: true, onremove: true } },
	},
	bajia: {
		sourceScore(target) {
			const player = get.player();
			return Math.max(...target.getCards("e", card => player.canEquip(card, true)).map(card => carriageScore(player, target, card)));
		},
		equipScore(card) {
			return carriageScore(get.player(), get.event().scoreFrom, card);
		},
		trigger: { player: "showCharacterAfter" },
		forced: true,
		filter: e => e.toShow?.includes("gz_bq_yangfenghanxian") && game.hasPlayer(t => t.countCards("e")),
		async content(event, trigger, player) {
			const card = await equipFromField(player, true);
			if (!card || !player.getCards("e").includes(card)) return;
			player.storage.gz_bq_bajia = card;
			player.markSkill("gz_bq_bajia");
			shareCarriage(player);
		},
		intro: { content: card => get.translation(card) },
		mod: {
			aiOrder(player, card, order) {
				if (order > 0 && carriageReplacement(player, card)) return 0;
			},
		},
		ai: {
			effect: {
				target(card, player, target) {
					if (player === target && carriageReplacement(target, card)) return "zerotarget";
				},
			},
		},
		onremove(player) {
			delete player.storage.gz_bq_bajia;
			shareCarriage(player);
		},
		global: "gz_bq_bajia_shared",
		group: "gz_bq_bajia_update",
		subSkill: {
			shared: {
				mod: {
					attackRange(player, range) {
						const weapons = sharedCarriages(player).filter(c => get.subtype(c) === "equip1");
						if (weapons.length) return Math.max(range, player.getEquipRange(weapons));
					},
					globalFrom(from, to, distance) {
						return distance + sharedCarriages(from).reduce((n, c) => n + (get.info(c).distance?.globalFrom || 0), 0);
					},
					globalTo(from, to, distance) {
						return distance + sharedCarriages(to).reduce((n, c) => n + (get.info(c).distance?.globalTo || 0), 0);
					},
				},
			},
			update: {
				trigger: { global: ["showCharacterAfter", "hideCharacterAfter", "dieAfter", "changeGroupAfter", "loseAfter", "loseAsyncAfter", "equipAfter", "gainAfter", "addToExpansionAfter"] },
				forced: true, silent: true, forceDie: true,
				filter: (e, p) => !!p.storage.gz_bq_bajia,
				async content(event, trigger, player) {
					shareCarriage(player);
					if (carriage(player)) return;
					player.unmarkSkill("gz_bq_bajia");
					delete player.storage.gz_bq_bajia;
					const phase = stage(trigger) || trigger.getParent("phase", true) || trigger;
					const next = game.createEvent("gz_bq_bajia_loss", false);
					event.next.remove(next);
					phase.after.push(next);
					next.player = player;
					next.setContent(async function (event, trigger, player) {
						await player.loseHp();
						const slot = [player.name1, player.name2].indexOf("gz_bq_yangfenghanxian");
						if (slot >= 0 && player.isIn() && !player.isUnseen(slot)) await player.hideCharacter(slot);
					});
				},
			},
		},
	},
	durui: {
		trigger: { global: "phaseEnd" },
		direct: true,
		filter(e, p) {
			return game.filterPlayer2(t => ally(p, t)).flatMap(t => t.getHistory("sourceDamage")).reduce((n, d) => n + d.num, 0) >= 2 && p.hasUseTarget(sha());
		},
		async content(event, trigger, player) {
			const hurt = game.filterPlayer(t => t.hasHistory("damage"));
			const card = sha();
			if (hurt.length === 1) card.storage = { durui: hurt[0] };
			const result = await player.chooseUseTarget(card, get.prompt2("gz_bq_durui")).forResult();
			if (result.bool) player.logSkill("gz_bq_durui");
		},
		group: "gz_bq_durui_damage",
		subSkill: {
			damage: {
				trigger: { source: "damageBegin1" }, forced: true, silent: true,
				filter: e => e.card?.storage?.durui === e.player,
				content(event, trigger) { trigger.num++; },
			},
		},
	},
	sizhen: {
		trigger: { global: lib.phaseName.map(name => name + "End") },
		direct: true,
		filter: (e, p) => phaseResponded(p, e),
		async content(event, trigger, player) {
			const hurt = game.hasPlayer2(t => ally(player, t) && t.hasHistory("damage", d => stage(d) === trigger));
			const args = hurt ? [] : ["nodistance"];
			const result = await player.chooseUseTarget(sha(), get.prompt2("gz_bq_sizhen"), ...args).forResult();
			if (result.bool) player.logSkill("gz_bq_sizhen");
		},
	},
	...followerSkills,
	yuexian: {
		trigger: attacks,
		filter: e => e.card.name === "sha" && e.target.isIn(),
		check(e, p) {
			const target = e.target;
			const use = e.getParent();
			if (p === target && !use.directHit?.includes(p)) {
				const damage = (use.baseDamage || 1) + (use.customArgs?.[p.playerid]?.extraDamage || 0)
					+ (get.natureList(e.card).includes("fire") && p.getEquip(2)?.name === "tengjia" ? 1 : 0);
				if (p.hp <= damage) {
					const required = use.customArgs?.[p.playerid]?.shanRequired || 1;
					const available = p.countCards("hs", c => get.name(c, p) === "shan" &&
						lib.filter.cardRespondable(c, p) && game.checkMod(c, p, "unchanged", "cardEnabled2", p) !== false);
					if (available >= required) return false;
				}
			}
			return ally(p, target) || !target.isDamaged() || target.countCards("h") > 1;
		},
		async cost(event, trigger, player) {
			const target = trigger.target;
			const amounts = [1];
			if (target.countCards("h") < 2) amounts.push(2);
			if (!target.isDamaged()) amounts.push(0);
			const options = amounts.map(n => "摸" + n + "张");
			const best = ally(player, target) ? Math.max(...amounts) : Math.min(...amounts);
			const index = await player.chooseControl([...options, "cancel2"])
				.set("prompt", "越险：令" + get.translation(target) + "摸几张牌？其只能用因此摸到的牌响应此【杀】")
				.set("preferredDraw", lib.skill.gz_bq_yuexian.check(trigger, player) ? amounts.indexOf(best) : amounts.length)
				.set("ai", () => get.event().preferredDraw)
				.forResult("index");
			if (amounts[index] != null) event.result = { bool: true, cost_data: amounts[index] };
		},
		async content(event, trigger, player) {
			const target = trigger.target, use = trigger.getParent();
			const n = event.cost_data;
			const draw = n && target.draw(n);
			if (draw) await draw;
			const cards = draw ? target.getHistory("gain", e => e.getParent() === draw).flatMap(e => e.cards) : [];
			if (!cards?.length) use.directHit.add(target);
			else {
				target.addTempSkill("gz_bq_yuexian_limit");
				target.markAuto("gz_bq_yuexian_limit", [{ card: trigger.card, allowed: cards }]);
			}
		},
		subSkill: {
			limit: {
				charlotte: true, onremove: true,
				mod: {
					cardEnabled2(card, player) {
						const use = _status.event.getParent("useCard", true);
						if (use && player.getStorage("gz_bq_yuexian_limit").some(r => r.card === use.card && !r.allowed.includes(card))) return false;
					},
				},
			},
		},
	},
	dianjun: {
		trigger: { player: "phaseEnd" },
		frequent: true,
		async content(event, trigger, player) {
			await player.phaseUse();
		},
		enable: "chooseToUse",
		position: "h", filterCard: true,
		viewAs: { name: "sha" },
		viewAsFilter: p => !p.hasSkill("gz_bq_dianjun_used") && p.countCards("h") > 0,
		// 回合结束询问传入的是阶段事件，只有转化杀选牌时才需要计算牌值。
		check(item) {
			if (get.itemtype(item) !== "card") return true;
			return _status.event.player.hp > 1 ? 5 - get.value(item) : 0;
		},
		subSkill: { used: { charlotte: true } },
		async precontent(event, trigger, player) {
			player.addTempSkill("gz_bq_dianjun_used");
			await player.loseHp();
		},
	},
	kangrui: {
		scoreControl() {
			const event = get.event();
			return kangruiChoice(get.player(), event.scoreTarget, { name: event.phaseName, num: event.phaseCount });
		},
		trigger: { global: "changeHp" },
		filter: e => e.num < 0 && e.player === _status.currentPhase && game.getGlobalHistory("changeHp", h => h.player === e.player && h.num < 0)[0] === e,
		direct: true,
		async content(event, trigger, player) {
			const target = trigger.player;
			const { index } = await player.chooseControl("回复体力", "增伤并清空手牌上限", "cancel2")
				.set("prompt", get.prompt2("gz_bq_kangrui", target))
				.set("scoreTarget", target)
				.set("phaseName", stage(trigger)?.name)
				.set("phaseCount", stage(trigger)?.num)
				.set("ai", () => lib.skill.gz_bq_kangrui.scoreControl()).forResult();
			if (index !== 0 && index !== 1) return;
			player.logSkill("gz_bq_kangrui", target);
			if (!index) await target.recover();
			else {
				target.addTempSkill("gz_bq_kangrui_boost");
				target.addTempSkill("gz_bq_kangrui_zero");
			}
		},
		subSkill: {
			boost: {
				charlotte: true, forced: true, trigger: { source: "damageBegin1" },
				content(event, trigger, player) {
					trigger.num++;
					player.removeSkill("gz_bq_kangrui_boost");
				},
			},
			zero: { charlotte: true, mod: { maxHandcardFinal: () => 0 } },
		},
	},
	shanji: {
		scoreButton(b) {
			return discardValue(get.event().scoreTarget, b.link);
		},
		enable: "phaseUse", usable: 1, position: "he", filterCard: true,
		discard: false, lose: false, delay: false,
		filterTarget: (_, p, t) => p !== t && t.countDiscardableCards(p, "he"),
		check: strikeCost,
		async content(event, trigger, player) {
			const target = event.target, before = target.inRange(player);
			await player.discard(event.cards);
			const other = await player.discardPlayerCard(target, "he", true)
				.set("scoreTarget", target)
				.set("ai", b => lib.skill.gz_bq_shanji.scoreButton(b)).forResult();
			if (!other.cards?.some(c => c.name === "shan") && !event.cards.some(c => c.name === "shan") && !(before && !target.inRange(player))) return;
			// filterInD 默认查处理区，闪击只能取仍在弃牌堆的牌。
			const cards = [...new Set(target.getHistory("lose").flatMap(e => e.cards2))].filterInD("d");
			if (!cards.length) return;
			const { links } = await player.chooseButton(["获得一张牌", cards], true).set("ai", b => get.value(b.link)).forResult();
			if (links?.length) await player.gain(links, "gain2");
		},
		ai: { order: 8, result: { target: (p, t) => -discardGain(p, t) } },
	},
	huajia: {
		locked: true,
		mod: {
			maxHandcard(player, num) {
				return num + game.filterPlayer(t => t.hasSkill("gz_bq_danyang")).reduce((sum, p) => sum + p.countCards("e"), 0);
			},
		},
	},
	gongqi: {
		legalTarget(_, p, t) {
			return t !== p && t.countDiscardableCards(p, "he") > 0;
		},
		scoreTarget(t) {
			return discardGain(get.player(), t) - get.guozhanAttitudeOf(get.player(), t) * 0.1;
		},
		scoreButton(b) {
			return discardValue(get.event().scoreTarget, b.link);
		},
		enable: "phaseUse", usable: 1, position: "he", filterCard: true, selectTarget: 0,
		check: c => bowCost(get.player(), c),
		async content(event, trigger, player) {
			player.addTempSkill("gz_bq_gongqi_range");
			if (get.type(event.cards[0]) !== "equip") return;
			const canDiscard = lib.skill.gz_bq_gongqi.legalTarget;
			if (!game.hasPlayer(t => canDiscard(null, player, t))) return;
			const { targets } = await player.chooseTarget("弃置其他角色一张牌", true, (_, p, t) => lib.skill.gz_bq_gongqi.legalTarget(_, p, t))
				.set("ai", t => lib.skill.gz_bq_gongqi.scoreTarget(t)).forResult();
			const target = targets?.[0];
			if (target && canDiscard(null, player, target)) {
				await player.discardPlayerCard(target, "he", true).set("scoreTarget", target).set("ai", b => lib.skill.gz_bq_gongqi.scoreButton(b));
			}
		},
		subSkill: { range: { charlotte: true, mod: { attackRange: (p, n) => n + 4 } } },
		ai: { order: 9, result: { player: 1 } },
	},
	chiyuan: {
		enable: "phaseUse", limited: true, skillAnimation: true,
		filterTarget: true,
		async content(event, trigger, player) {
			player.awakenSkill("gz_bq_chiyuan");
			const target = event.target;
			for (const current of game.filterPlayer(t => t.inRange(target)).sortBySeat()) {
				if (!target.isIn()) break;
				const choice = await current.chooseToDiscard("he", "弃置一张武器牌，否则令" + get.translation(target) + "摸一张牌", { subtype: "equip1" })
					.set("scoreTarget", target)
					.set("ai", c => get.guozhanAttitudeOf(get.player(), get.event().scoreTarget) >= 0 ? 0 : 3 + (get.event().scoreTarget.hp <= 1 ? 2 : 0) - get.value(c, get.player())).forResult();
				if (!choice.bool) await target.draw();
			}
		},
		ai: { order: 6, result: { target: reliefScore } },
	},
	xunji: {
		legalTarget(c, p, t) {
			return canRaid(t, p, _status.currentPhase);
		},
		scoreTarget(t) {
			return get.guozhanAttackScore(get.player(), t, sha());
		},
		trigger: { global: "phaseEnd" }, direct: true,
		filter: (e, p) => game.hasPlayer(t => canRaid(t, p, e.player)),
		async content(event, trigger, player) {
			const targets = await player.chooseTarget(get.prompt2("gz_bq_xunji"), [1, Infinity], (c, p, t) => lib.skill.gz_bq_xunji.legalTarget(c, p, t))
				.set("ai", t => lib.skill.gz_bq_xunji.scoreTarget(t)).forResult("targets");
			if (!targets?.length) return;
			player.logSkill("gz_bq_xunji", targets);
			for (const t of targets.sortBySeat()) {
				if (player.canUse(sha(), t, false)) await player.useCard(sha(), t, false);
			}
		},
	},
	huanjia: {
		scoreButton(button) {
			const { player, scoreOther, attack, boosted } = get.event();
			return borrowScore(player, scoreOther, button.link, attack, boosted);
		},
		trigger: attacks, direct: true,
		filter(e, p) {
			const other = e.player === p ? e.target : e.player;
			return e.card.name === "sha" && p !== other && other.countCards("e", c => p.canEquip(c, true));
		},
		async content(event, trigger, player) {
			const other = trigger.player === player ? trigger.target : trigger.player;
			const { links } = await player.choosePlayerCard(other, "e", get.prompt2("gz_bq_huanjia"))
				.set("filterButton", b => get.player().canEquip(b.link, true))
				.set("scoreOther", other)
				.set("attack", { player: trigger.player, card: trigger.card })
				.set("boosted", trigger.getParent().baseDamage > 1)
				.set("ai", button => lib.skill.gz_bq_huanjia.scoreButton(button)).forResult();
			if (!links?.length) return;
			player.logSkill("gz_bq_huanjia", other);
			const subtype = get.subtype(links[0]);
			await player.equip(links[0]);
			const next = game.createEvent("gz_bq_huanjia_return", false);
			event.next.remove(next);
			trigger.getParent().after.push(next);
			next.player = player;
			next.target = other;
			next.subtype = subtype;
			next.setContent(async function (event, trigger, player) {
				const card = player.getEquip(event.subtype);
				if (card && event.target.isIn() && event.target.canEquip(card, true)) await event.target.equip(card);
			});
		},
	},
	xiewei: {
		enable: ["chooseToUse", "chooseToRespond"], hiddenCard: (p, name) => p.countCards("h") && ["sha", "shan"].includes(name) && !p.getStorage("gz_bq_xiewei").includes(name),
		filter(e, p) {
			return typeof e.filterCard === "function" && p.countCards("h") && ["sha", "shan"].some(name => !p.getStorage("gz_bq_xiewei").includes(name) && e.filterCard({ name, isCard: true }, p, e));
		},
		chooseButton: {
			dialog(e, p) {
				const list = ["sha", "shan"].filter(name => !p.getStorage("gz_bq_xiewei").includes(name) && e.filterCard({ name, isCard: true }, p, e));
				return ui.create.dialog("卸尾", [list.map(n => ["基本", "", n]), "vcard"]);
			},
			check: b => b.link[2] === "shan" ? 2 : 1,
			backup(links) {
				return {
					position: "h", filterCard: () => true, selectCard: 1, discard: false, lose: false,
					check: c => 8 - get.value(c) - get.number(c) / 3,
					viewAs: { name: links[0][2], isCard: true },
					async precontent(event, trigger, player) {
						const cards = event.result.cards;
						player.markAuto("gz_bq_xiewei", [event.result.card.name]);
						await player.addToExpansion(cards, "giveAuto", player).gaintag.add("gz_bq_xiewei");
						event.result.cards = [];
						event.result.card.cards = [];
					},
				};
			},
		},
		marktext: "饵", intro: { content: "expansion", markcount: "expansion" },
		onremove: "discard",
		group: "gz_bq_xiewei_clear",
		ai: { respondSha: true, respondShan: true, order: 4, result: { player: 1 } },
	},
	xiewei_clear: {
		charlotte: true, silent: true, forced: true,
		trigger: { global: "roundStart" },
		content(event, trigger, player) { player.unmarkAuto("gz_bq_xiewei", ["sha", "shan"]); },
	},
	youque: {
		enable: "phaseUse",
		filter: (e, p) => p.getExpansions("gz_bq_xiewei").length > 0,
		filterTarget: (c, p, t) => t !== p && t.countCards("h") && !t.hasSkillTag("noCompareTarget"),
		async content(event, trigger, player) {
			const target = event.target;
			const bait = player.getExpansions("gz_bq_xiewei").sort((a, b) => get.number(a) - get.number(b))[0];
			const result = await player.chooseToCompare(target).set("fixedResult", { [player.playerid]: bait }).forResult();
			if (!result || result.cancelled) return;
			const losers = result.tie ? [player, target] : [result.bool ? target : player];
			for (const loser of losers) {
				if (!loser.isIn()) continue;
				if (loser.countCards("h")) await loser.showHandcards();
				const n = loser === player ? result.num1 : result.num2;
				const cards = loser.getCards("h", c => get.number(c, loser) > n && lib.filter.cardDiscardable(c, loser, "gz_bq_youque"));
				if (cards.length) await loser.discard(cards);
				const winner = loser === player ? target : player;
				const card = { name: "sha", nature: "thunder", isCard: true, storage: { youque: player } };
				if (!result.tie && loser.canUse(card, winner, false)) await loser.useCard(card, winner, false);
			}
		},
		group: "gz_bq_youque_draw",
		subSkill: { draw: {
			trigger: { global: "damageEnd" }, forced: true,
			filter: (e, p) => e.card?.storage?.youque === p,
			async content(event, trigger, player) { await player.draw(); },
		} },
		ai: { order: 6, result: { target: -1 } },
	},
	jinu: {
		trigger: { player: "phaseJieshuBegin" }, direct: true,
		filter: (e, p) => p.countCards("s", c => c.hasGaintag("gz_bq_jinu")) < 5 && p.countCards("h", c => ["basic", "trick"].includes(get.type(c))),
		async content(event, trigger, player) {
			const max = 5 - player.countCards("s", c => c.hasGaintag("gz_bq_jinu"));
			const cards = await player.chooseCard("h", [1, max], get.prompt2("gz_bq_jinu"), c => ["basic", "trick"].includes(get.type(c)))
				.set("ai", storeCard).forResult("cards");
			if (!cards?.length) return;
			player.logSkill("gz_bq_jinu");
			await player.loseToSpecial(cards, "gz_bq_jinu");
			player.markSkill("gz_bq_jinu");
		},
		marktext: "弩",
		intro: {
			markcount: (s, p) => p.countCards("s", c => c.hasGaintag("gz_bq_jinu")),
			content(s, p) {
				const cards = p.getCards("s", c => c.hasGaintag("gz_bq_jinu"));
				return p.isUnderControl(true) ? get.translation(cards) : "共" + cards.length + "张";
			},
		},
		group: "gz_bq_jinu_check",
		subSkill: { check: {
			trigger: { player: ["useCard1", "respond"] }, forced: true,
			filter: (e, p) => p.hasHistory("lose", l => l.getParent() === e && Object.values(l.gaintag_map).some(tags => tags.includes("gz_bq_jinu"))),
			async content(event, trigger, player) {
				const { color } = await player.judge(c => get.color(c) === "black" ? 1 : -1).forResult();
				if (color === "black") {
					trigger.directHit = game.filterPlayer();
					trigger.nowuxie = true;
				}
				if (!player.countCards("s", c => c.hasGaintag("gz_bq_jinu"))) player.unmarkSkill("gz_bq_jinu");
			},
		} },
	},
	tianshu: {
		trigger: { global: "judgeFixing" },
		filter(e) {
			const judges = game.getAllGlobalHistory("everything", a => a.name === "judge" && a.result?.color);
			return judges.length > 1 && judges[judges.indexOf(e) - 1]?.result.color === e.result.color;
		},
		check: (e, p) => get.attitude(p, e.player) > 0,
		async content(event, trigger) { await trigger.player.draw(); },
	},
	tijun: {
		scoreButton: moveChoice,
		scoreTarget(t) {
			return moveScore(get.player(), get.event().equipment, t);
		},
		trigger: { player: "phaseJudgeBefore" }, direct: true,
		filter: (e, p) => movable(p).length > 0,
		async content(event, trigger, player) {
			const cards = movable(player);
			const { links } = await player.chooseButton([get.prompt2("gz_bq_tijun"), cards])
				.set("ai", button => lib.skill.gz_bq_tijun.scoreButton(button)).forResult();
			if (!links?.length) return;
			const card = links[0];
			if (get.position(card) === "j") {
				player.logSkill("gz_bq_tijun", get.owner(card));
				await player.addJudge(card.viewAs || card.name, [card]);
			} else {
				const { targets } = await player.chooseTarget("选择装备的去向", true, (_, p, t) => {
					const card = get.event().equipment;
					return get.owner(card) !== t && t.canEquip(card, true);
				}).set("equipment", card).set("ai", t => lib.skill.gz_bq_tijun.scoreTarget(t)).forResult();
				if (!targets) return;
				player.logSkill("gz_bq_tijun", targets);
				await targets[0].equip(card);
			}
			trigger.cancel();
			await player.phaseUse();
		},
	},
	shizhong: {
		scoreTarget(t) {
			return extraAttack(get.player(), get.event().scoreTrigger, t);
		},
		scoreActivation() {
			return distinctZones(get.event().scoreTargets);
		},
		trigger: { player: "useCard2" }, direct: true,
		filter(e, p) {
			const phase = stage(e);
			return e.card.name === "sha" && !p.hasHistory("custom", s => s.shizhong === phase);
		},
		async content(event, trigger, player) {
			const x = player.countCards("ej");
			const available = (c, p, t) => !trigger.targets.includes(t) && p.canUse(trigger.card, t);
			const count = x && game.hasPlayer(t => available(null, player, t));
			const targets = count ? await player.chooseTarget(get.prompt2("gz_bq_shizhong"), [0, x], (_card, actor, t) => {
				const use = get.event().scoreTrigger;
				return !use.targets.includes(t) && actor.canUse(use.card, t);
			})
				.set("scoreTrigger", { card: trigger.card, targets: trigger.targets })
				.set("ai", t => lib.skill.gz_bq_shizhong.scoreTarget(t)).forResult()
				: await player.chooseBool(get.prompt2("gz_bq_shizhong")).set("scoreTargets", trigger.targets).set("ai", () => lib.skill.gz_bq_shizhong.scoreActivation()).forResult();
			if (!targets.bool) return;
			player.logSkill("gz_bq_shizhong", targets.targets || []);
			player.getHistory("custom").push({ shizhong: stage(trigger) });
			trigger.targets.addArray(targets.targets || []);
			if (distinctZones(trigger.targets)) await player.draw(trigger.targets.length);
		},
	},
};

function movable(player) {
	return game.filterPlayer().flatMap(t => t.getCards("ej", c => get.position(c) === "j"
		? t !== player && player.canAddJudge(c.viewAs || c)
		: game.hasPlayer(dest => dest !== t && dest.canEquip(c, true))));
}

export default Object.fromEntries(Object.entries(skills).map(([key, info]) => [
	"gz_bq_" + key, { ...info, audio: voices[key] },
]));
