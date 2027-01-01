import * as jinAI from "./jinDefianceAI.js";
import { keepBasic } from "../../ai/tactical.js";
import { attitudeOf, viewFor } from "../../ai/queries.js";
import { game, get, lib, ui, _status } from "noname";
import * as shangAI from "./buchenShangAI.js";
import { keepCost } from "./quanAI.js";

const ally = (p, t) => p === t || p.isFriendOf(t);
const enemy = (p, t) => p !== t && t.identity !== "unknown" && !ally(p, t);
const distinctSuits = (card, player) => !ui.selected.cards.some(c => get.suit(c, player) === get.suit(card, player));
const limited = { limited: true, skillAnimation: true, enable: "phaseUse" };
const pile = p => p.getExpansions("gz_bc_zilei");
const hasThree = p => new Set(pile(p).map(c => get.type2(c))).size >= 3;
function phaseGained(player) {
	const phase = _status.event.name === "phaseUse" ? _status.event : _status.event.getParent("phaseUse");
	return player.hasHistory("gain", e => e.getParent("phaseUse") === phase);
}
const major = () => [...new Set(game.filterPlayer(p => p.isMajor()).map(p => p.identity))].sort().join(",");
const size = p => p.identity === "ye" ? 1 : get.population(p.identity);
const sha = { name: "sha", isCard: true };

function discarded(e, p) {
	return e.type === "discard" && e.getlx !== false ? e.getl(p)?.cards2?.filterInD("d") || [] : [];
}

function moveOptions(source) {
	return {
		sourceTargets: [source],
		aimTargets: [source.getPrevious(), source.getNext()].filter(target => target && target !== source),
	};
}

// inRange 独立计算座次，未经过 globalDistance。只在本技能指定的角色对上
// 使用已经修正的攻击距离，其他角色仍走引擎原有判定。
function fixedDistance(matches) {
	return {
		globalDistance(from, to) {
			if (matches(from, to)) return 1;
		},
		inRange(from, to) {
			if (!matches(from, to)) return;
			const range = from.getAttackRange();
			return range >= 1 && get.distance(from, to, "attack") <= range;
		},
	};
}

const skills = {
	xingwu: {
		limited: true, skillAnimation: true, trigger: { global: "phaseZhunbeiBegin" },
		filter: (e, p) => e.player !== p && p.countCards("h") > 0,
		check: shangAI.xingwu,
		async content(event, trigger, player) {
			player.awakenSkill(event.name);
			player.storage.gz_bc_xingwu_source = trigger.player;
			player.addTempSkill("gz_bc_xingwu_draw");
			await player.give(player.getCards("h"), trigger.player);
		},
		subSkill: {
			draw: {
				charlotte: true, forced: true, onremove(p) { delete p.storage.gz_bc_xingwu_source; },
				trigger: { global: "damageSource" },
				filter: (e, p) => e.source === p.storage.gz_bc_xingwu_source && p.countCards("h") < game.countGroup(),
				async content(event, trigger, player) { await player.draw(2); },
			},
		},
	},
	liejie: {
		scoreCard(card) {
			// 优先以红牌施压，濒危时保留救命牌和最后一张闪。
			const name = get.name(card, get.player());
			if (keepBasic(viewFor(get.player()), name, { atMostOneDodge: true })) return -1;
			const bonus = get.event().scoreCanPressure && get.color(card, get.player()) === "red" ? 3 : 0;
			return 5 + bonus - get.value(card, get.player());
		},
		trigger: { player: "damageEnd" },
		async cost(event, trigger, player) {
			const source = trigger.source;
			const canPressure = source?.isIn() && source !== player;
			event.result = await player.chooseToDiscard("he", [1, 2], get.prompt2(event.skill))
				.set("scoreCanPressure", canPressure)
				.set("ai", card => lib.skill.gz_bc_liejie.scoreCard(card)).forResult();
		},
		async content(event, trigger, player) {
			const n = event.cards.filter(c => get.color(c, player) === "red").length;
			await player.draw(event.cards.length);
			const source = trigger.source;
			if (!n || !source?.isIn()) return;
			const discarded = source.countDiscardableCards(source, "he") >= n &&
				await source.chooseToDiscard("he", n, "烈节：弃置" + n + "张牌，或取消令" + get.translation(player) + "摸" + n + "张牌")
					.set("manualConfirm", true)
					.set("scorePlayer", player)
					.set("ai", card => get.guozhanAttitudeOf(get.player(), get.event().scorePlayer) < 0 ? 5 - get.value(card, get.player()) : -1)
					.forResultBool();
			if (!discarded) await player.draw(n);
		},
	},
	zilei: {
		trigger: { global: ["phaseZhunbeiBegin", "phaseJieshuBegin"] },
		direct: true, mark: true, intro: { content: "expansion", markcount: "expansion" },
		filter: (e, p) => ally(p, e.player) && e.player.countCards("he") > 0,
		async content(event, trigger, player) {
			const t = trigger.player;
			const { cards } = await t.chooseCard("he", [1, 2], "赀累：将牌置于" + get.translation(player) + "的武将牌上，可取回另一张赀")
				.set("ai", c => 5 - get.value(c)).forResult();
			if (!cards?.length) return;
			player.logSkill(event.name, t);
			await player.addToExpansion(cards, t, "give").gaintag.add(event.name);
			const other = pile(player).filter(c => !cards.includes(c));
			if (other.length) {
				const { links } = await t.chooseButton(["赀累：可获得一张其他的赀", other]).forResult();
				if (links?.length) await t.gain(links, "gain2");
			}
		},
		global: "gz_bc_zilei_guard",
		subSkill: {
			guard: {
				mod: {
					globalTo(from, to, distance) {
						if (!to.hasSkill("feiying") && game.hasPlayer(p => p.hasSkill("gz_bc_zilei") && ally(p, to) && hasThree(p))) return distance + 1;
					},
				},
			},
		},
		onremove(player) {
			const cards = pile(player);
			if (cards.length) player.loseToDiscardpile(cards);
		},
	},
	yixie: {
		enable: "phaseUse", usable: 1,
		filter: (e, p) => pile(p).length && game.hasPlayer(t => t !== p && t.countGainableCards(p, "e")),
		filterTarget: (c, p, t) => t !== p && t.countGainableCards(p, "e") > 0,
		async content(event, trigger, player) {
			const { links } = await player.chooseButton(["易械：交出一张赀", pile(player)], true).set("ai", shangAI.yixieCard).forResult();
			await event.target.gain(links, player, "give");
			await player.gainPlayerCard(event.target, "e", true);
		},
		ai: { order: 6, result: { target: -1 } },
	},
	zongxuan: {
		trigger: { player: "loseAfter", global: "loseAsyncAfter" },
		filter: (e, p) => discarded(e, p).length && p.countMark("gz_bc_zongxuan_used") < 3,
		async cost(event, trigger, player) {
			const { bool, links } = await player.chooseButton(["纵玄：按从上至下的顺序选择牌", discarded(trigger, player)], [1, 3 - player.countMark("gz_bc_zongxuan_used")]).forResult();
			event.result = bool && links?.length ? { bool: true, cost_data: links } : { bool: false };
		},
		async content(event, trigger, player) {
			const cards = event.cost_data.filterInD("d");
			if (!cards.length) return;
			player.addTempSkill("gz_bc_zongxuan_used");
			player.addMark("gz_bc_zongxuan_used", cards.length, false);
			player.storage.gz_bc_zongxuan_top = cards[0];
			await game.cardsGotoPile(cards.reverse(), () => ui.cardPile.firstChild);
			game.updateRoundNumber();
		},
		subSkill: {
			used: {
				charlotte: true,
				onremove(player) {
					delete player.storage.gz_bc_zongxuan_top;
					delete player.storage.gz_bc_zongxuan_used;
				},
			},
		},
	},
	xiaoshi: {
		forced: true, trigger: { player: "useCardToPlayered" },
		filter: e => e.target.hp === 1,
		mod: { targetInRange(card, player, target) { if (target.hp === 1) return true; } },
		async content(event, trigger) { trigger.getParent().directHit.add(trigger.target); },
	},
	lidong: {
		forced: true,
		mod: {
			cardname(card, player) {
				if (card.name === "sha" && _status.currentPhase === player && player.isPhaseUsing() && !phaseGained(player)) return "shunshou";
			},
		},
	},
	yueyuan: {
		scoreTarget(target) {
			return jinAI.hostile(get.player(), target);
		},
		trigger: { player: "useCard1" },
		filter: e => get.is.yingbian(e.card) && !e.card.yingbian,
		async content(event, trigger, player) {
			trigger.forceYingbian = true;
			player.when("useCardAfter").filter(e => e === trigger).then(async (event, trigger, player) => {
				const num = trigger.targets?.length;
				const card = { name: "diaohulishan", isCard: true };
				if (!num || game.countPlayer(t => t !== player && player.canUse(card, t)) < num) return;
				const { targets } = await player.chooseTarget(num, true, "跃渊：选择调虎离山的目标", (c, p, t) => t !== p && p.canUse({ name: "diaohulishan", isCard: true }, t)).set("ai", target => lib.skill.gz_bc_yueyuan.scoreTarget(target)).forResult();
				if (targets?.length) await player.useCard(card, targets);
			});
		},
	},
	liangfan: {
		forced: true, trigger: { player: "phaseZhunbeiBegin" },
		filter: (e, p) => p.getExpansions("qiuan").length > 0,
		async content(event, trigger, player) {
			const cards = player.getExpansions("qiuan");
			player.addTempSkill("gz_bc_liangfan_gain");
			player.storage.gz_bc_liangfan_gain = cards;
			await player.gain(cards, "gain2");
			await player.loseHp();
		},
		subSkill: {
			gain: {
				charlotte: true, onremove: true, forced: true, trigger: { source: "damageSource" },
				filter: (e, p) => e.card && e.cards?.some(c => p.storage.gz_bc_liangfan_gain.includes(c)) && e.getParent("useCard").player === p && e.player.countGainableCards(p, "he"),
				async content(event, trigger, player) { await player.gainPlayerCard(trigger.player, "he", true); },
			},
		},
	},
	fuhai: {
		trigger: { player: ["damageEnd", "useCardAfter"] },
		canShift(player, source, withAttitude = null) {
			const { sourceTargets, aimTargets } = moveOptions(source);
			return aimTargets.length > 0 && player.canMoveCard(withAttitude, false, sourceTargets, aimTargets);
		},
		filter: (e, p) => (e.name === "damage" || get.type(e.card) === "equip") && game.hasPlayer(t => lib.skill.gz_bc_fuhai.canShift(p, t)),
		async cost(event, trigger, player) {
			event.result = await player.chooseTarget("浮海：将该角色场上的一张牌移给相邻角色", (c, p, t) => lib.skill.gz_bc_fuhai.canShift(p, t))
				.set("ai", source => lib.skill.gz_bc_fuhai.canShift(get.event().player, source, true) ? 1 : 0).forResult();
		},
		async content(event, trigger, player) {
			await player.moveCard({ ...moveOptions(event.targets[0]), forced: true });
		},
	},
	mijiao: {
		enable: "phaseUse", usable: 1,
		filterTarget: (c, p, t) => p !== t && Math.abs(p.countCards("h") - t.countCards("h")) <= 2,
		async content(event, trigger, player) {
			const t = event.target, diff = player.countCards("h") - t.countCards("h");
			if (diff > 0) {
				const { cards } = await t.draw(diff).forResult();
				if (cards?.length && t.isIn() && await player.chooseBool("米教：是否对其造成1点雷电伤害？").set("choice", get.damageEffect(t, player, player, "thunder") > 0).set("ai", () => get.event().choice).forResultBool()) await t.damage("thunder", player);
			} else if (diff < 0) {
				const { bool } = await t.chooseToDiscard("h", -diff, true).forResult();
				if (bool && t.isDamaged() && await player.chooseBool("米教：是否令其回复1点体力？").set("choice", attitudeOf(player, t) > 0).set("ai", () => get.event().choice).forResultBool()) await t.recover();
			}
		},
		ai: { order: 5, result: { target: shangAI.mijiaoTarget } },
	},
	guian: {
		legalTarget(c, p, t) {
			return t.identity !== "unknown" && size(t) === size(p);
		},
		trigger: { global: ["showCharacterAfter", "hideCharacterAfter", "dieAfter", "equipAfter", "loseAfter", "changeIdentityAfter", "removeCharacterAfter"] },
		direct: true, lastDo: true,
		init(p) { p.storage.gz_bc_guian = major(); },
		async content(event, trigger, player) {
			const value = major(), previous = player.storage.gz_bc_guian;
			player.storage.gz_bc_guian = value;
			if (!value || value === previous || !player.isIn()) return;
			const { targets } = await player.chooseTarget("归安：令一至两名势力大小与你相同的角色各摸一张牌", [1, 2],
				(c, p, t) => lib.skill.gz_bc_guian.legalTarget(c, p, t)).set("ai", t => get.guozhanAttitudeOf(get.player(), t)).forResult();
			if (targets?.length) {
				player.logSkill(event.name, targets);
				await game.asyncDraw(targets);
			}
		},
	},
	qizhi: {
		scoreTarget(t) {
			return t === get.player() ? 1 : jinAI.hostile(get.player(), t) * (t.countCards("e") ? 2 : 0.2);
		},
		trigger: { player: "useCardToPlayered" },
		filter(e, p) {
			return e.isFirstTarget && ["basic", "trick"].includes(get.type2(e.card)) &&
				p.getHistory("useSkill", h => h.skill === "gz_bc_qizhi").length <= p.countMark("gz_bc_jinqu_bonus") &&
				game.hasPlayer(t => !e.targets.includes(t) && t.countDiscardableCards(p, "he"));
		},
		async cost(event, trigger, player) {
			event.result = await player.chooseTarget("奇制：弃置非目标角色的一张牌，然后其摸一张牌",
				(c, p, t) => !get.event().excluded.includes(t) && t.countDiscardableCards(p, "he"))
				.set("excluded", trigger.targets).set("ai", t => lib.skill.gz_bc_qizhi.scoreTarget(t)).forResult();
		},
		async content(event, trigger, player) {
			const t = event.targets[0];
			if (await player.discardPlayerCard(t, "he", true).forResultBool()) await t.draw();
		},
	},
	jinqu: {
		check: (_event, player) => player.countCards("h") <= player.maxHp + 2 || player.countCards("h", c => get.value(c, player) < 5) >= player.countCards("h") - player.maxHp,
		trigger: { player: "phaseZhunbeiBegin" }, frequent: true,
		async content(event, trigger, player) {
			await player.draw(2);
			const n = player.countCards("h") - player.maxHp;
			if (!player.countCards("h")) return;
			const { cards } = await player.chooseToDiscard("h", [Math.max(1, n), player.countCards("h")], n > 0, "进趋：弃置手牌至体力上限或更少").forResult();
			if (cards?.length) {
				player.addTempSkill("gz_bc_jinqu_bonus");
				player.addMark("gz_bc_jinqu_bonus", cards.length);
			}
		},
		subSkill: {
			bonus: {
				charlotte: true, onremove: true, intro: { content: "本回合奇制次数与手牌上限+#" },
				mod: { maxHandcard: (p, n) => n + p.countMark("gz_bc_jinqu_bonus") },
			},
		},
	},
	wenji: {
		scoreTarget: shangAI.wenjiTarget,
		scoreCard(card) {
			return 10 - keepCost(card, get.player());
		},
		trigger: { player: "phaseUseBegin" },
		async cost(event, trigger, player) {
			event.result = await player.chooseTarget(get.prompt2(event.skill), (c, p, t) => p !== t && t.countCards("he") > 0)
				.set("ai", target => lib.skill.gz_bc_wenji.scoreTarget(target)).forResult();
		},
		async content(event, trigger, player) {
			const t = event.targets[0];
			const { cards } = await t.chooseCard("he", true, "问计：展示并交出一张牌").forResult();
			if (!cards?.length) return;
			await t.showCards(cards);
			player.addTempSkill("gz_bc_wenji_hit");
			player.markAuto("gz_bc_wenji_hit", cards);
			await t.give(cards, player);
			if (enemy(player, t) && player.countCards("he", c => !cards.includes(c))) {
				const result = await player.chooseCard("he", true, "问计：交还另一张牌", c => !get.event().blocked.includes(c)).set("blocked", cards)
					.set("ai", card => lib.skill.gz_bc_wenji.scoreCard(card)).forResult();
				if (result.cards) await player.give(result.cards, t);
			}
		},
		subSkill: {
			hit: {
				charlotte: true, onremove: true, forced: true, trigger: { player: "useCard" },
				filter: (e, p) => e.cards.some(c => p.getStorage("gz_bc_wenji_hit").includes(c)),
				async content(event, trigger) { trigger.directHit.addArray(game.players); },
			},
		},
	},
	tunjiang: {
		trigger: { player: "phaseJieshuBegin" }, frequent: true,
		filter(e, p) {
			const history = p.getHistory("useCard");
			return history.length && !history.some(use => use.targets?.some(t => enemy(p, t)));
		},
		async content(event, trigger, player) { await player.draw(game.countGroup()); },
	},
	huiming: {
		round: 1, trigger: { global: "phaseZhunbeiBegin" },
		filter: e => e.player.identity !== "unknown",
		async content(event, trigger, player) {
			const { moved } = await player.chooseToGuanxing(4).forResult();
			const bottom = moved?.[1], t = trigger.player;
			if (!bottom?.length || !t.isIn()) return;
			await player.showCards(bottom, "汇命");
			const cards = bottom.filter(c => get.tag(c, "damage"));
			if (await t.chooseBool("汇命：是否受到1点无来源伤害并获得其中的伤害牌？").set("choice", cards.length >= 2 && t.hp > 1).set("ai", () => get.event().choice).forResultBool()) {
				await t.damage(1, "nosource");
				if (t.isIn() && cards.length) await t.gain(cards.filterInD("c"), "gain2");
			}
		},
	},
	jiguo: {
		check: (event, player) => jinAI.saveFaction(player, event.source),
		limited: true, skillAnimation: true, trigger: { global: "dieAfter" },
		async content(event, trigger, player) {
			player.awakenSkill(event.name);
			const allies = game.filterPlayer(t => ally(player, t)).sortBySeat();
			for (const t of allies) if (t.isIn()) await t.recover();
			for (const t of allies) {
				if (trigger.source?.isIn() && trigger.source !== t && t.isIn() && t.countCards("he")) await t.chooseToGive(trigger.source, "he", 1, true);
			}
		},
	},
	lixia: {
		trigger: { global: "phaseZhunbeiBegin" }, direct: true,
		filter: (e, p) => enemy(p, e.player) && !e.player.inRange(p),
		async content(event, trigger, player) {
			const t = trigger.player;
			// 同一准备阶段的量反等技能可能在礼下结算前令回合角色阵亡。
			if (!t.isIn() || !player.isIn()) return;
			if (player.countDiscardableCards(t, "e")) {
				const result = await t.discardPlayerCard(player, "e", "礼下：可弃置一张装备并失去1点体力，否则回合结束时士燮可与你各摸一张牌")
					.set("ai", shangAI.lixiaCard).forResult();
				// 选择被中断时没有结果。只有明确放弃弃牌才进入共同摸牌分支。
				if (result?.bool == null || !t.isIn() || !player.isIn()) return;
				if (result.bool) {
					player.logSkill(event.name, t);
					await t.loseHp();
					return;
				}
			}
			// 回合中途阵亡或跳过回合结束时，销毁本次预约，避免顺延给其他角色。
			player.when({ global: ["phaseEnd", "phaseAfter", "dieAfter"] })
				.filter(e => e.player === t)
				.then(async (event, trigger, player) => {
					const current = trigger.player;
					if (event.triggername !== "phaseEnd" || !current.isIn() || !player.isIn()) return;
					const result = await player.chooseBool("礼下：是否与" + get.translation(current) + "各摸一张牌？").forResult();
					if (result?.bool && current.isIn() && player.isIn()) {
						player.logSkill("gz_bc_lixia", current);
						await game.asyncDraw([player, current]);
					}
				});
		},
	},
	pingjiang: {
		trigger: { global: "damageBegin4" },
		filter: (e, p) => ally(p, e.player) && p.countDiscardableCards(p, "he") > 0,
		cardScore: jinAI.screenCost,
		async cost(event, trigger, player) {
			// 联机客机从本地注册技能取评分，询问只携带可序列化的输入。
			event.result = await player.chooseToDiscard("he", "屏江：弃置一张牌，令" + get.translation(trigger.player) + "横置并防止此伤害")
				.set("patient", trigger.player).set("amount", trigger.num)
				.set("ai", card => lib.skill.gz_bc_pingjiang.cardScore(card)).forResult();
		},
		async content(event, trigger) {
			await trigger.player.link(true);
			trigger.cancel();
		},
	},
	huilan: {
		ai: { order: 6, result: { target: (p, t) => jinAI.volley(p, t) } },
		...limited,
		volleyScore: jinAI.volley,
		filterTarget: (c, p, t) => ally(p, t) && t.isLinked(),
		async content(event, trigger, player) {
			player.awakenSkill(event.name);
			let t = event.target;
			const used = [];
			while (t) {
				used.push(t);
				await t.link(false);
				if (!t.isIn() || !t.hasUseTarget(sha, true, false)) break;
				const use = t.chooseUseTarget(sha, true, false)
					.set("ai", target => get.guozhanAttackScore(get.player(), target, { name: "sha", isCard: true }));
				if (used.length > 1) use.set("oncard", () => { get.event().baseDamage++; });
				await use;
				if (!t.hasHistory("sourceDamage", e => e.getParent("chooseUseTarget") === use) || !player.isIn()) break;
				const result = await player.chooseTarget("回澜：继续重置一名同势力角色，令其使用伤害+1的杀", (c, p, target) => target.isLinked() && p.isFriendOf(target) && !get.event().used.includes(target))
					.set("used", used).set("ai", target => lib.skill.gz_bc_huilan.volleyScore(get.player(), target, 2)).forResult();
				t = result.targets?.[0];
			}
		},
	},
	kongyin: {
		forced: true, trigger: { global: ["loseAfter", "loseAsyncAfter", "cardsDiscardAfter"], player: "phaseDiscardBegin" },
		filter(e, p) {
			if (e.name === "phaseDiscard") return p.countCards("e") > 0;
			return otherEquipment(e, p).length > 0;
		},
		async content(event, trigger, player) {
			if (trigger.name === "phaseDiscard") {
				const { cards } = await player.chooseToDiscard("e", player.countCards("e"), true).forResult();
				for (const c of cards || []) {
					const choice = await player.chooseControl("摸一张牌", "手牌上限+1").set("prompt", "空吟：" + get.translation(c))
						.set("ai", () => get.player().needsToDiscard() > 0 ? 1 : 0).forResult();
					if (!choice.index) await player.draw();
					else {
						player.addTempSkill("gz_bc_kongyin_limit");
						player.addMark("gz_bc_kongyin_limit", 1, false);
					}
				}
				return;
			}
			for (const card of otherEquipment(trigger, player)) {
				if (get.position(card, true) === "d" && player.canEquip(card, true)) await player.equip(card);
			}
			const extra = player.countCards("e") - 2;
			if (extra > 0) await player.chooseToDiscard("e", extra, true);
		},
		subSkill: {
			limit: { charlotte: true, onremove: true, mod: { maxHandcard: (p, n) => n + p.countMark("gz_bc_kongyin_limit") } },
		},
	},
	youhua: {
		check: jinAI.pickMaterial,
		...limited, position: "he", selectCard: 4, filterCard: distinctSuits, complexCard: true,
		filterTarget: (c, p, t) => t.isDamaged(),
		async content(event, trigger, player) {
			player.awakenSkill(event.name);
			await event.target.recover(event.target.maxHp - event.target.hp);
		},
		ai: { order: 8, result: { target: (p, t) => t.maxHp - t.hp } },
	},
	rangjie: {
		trigger: { player: "damageEnd" },
		filter: (e, p) => e.card?.name === "sha" && e.source?.isIn() && p.countCards("h") > 0,
		async content(event, trigger, player) {
			const { cards } = await trigger.source.choosePlayerCard(player, "h", true).forResult();
			if (!cards?.length) return;
			await player.showCards(cards);
			if (get.suit(cards[0], player) === "heart") await player.changeVice();
			else {
				const result = await player.chooseCard("h", true, "让节：将一张手牌置于牌堆顶").forResult();
				if (result.cards?.length) {
					await player.lose(result.cards, ui.cardPile, "insert");
					game.updateRoundNumber();
					await player.recover();
				}
			}
		},
	},
	yichi: {
		enable: "phaseUse", usable: 1,
		filterTarget: (c, p, t) => t.hp > p.hp && p.canCompare(t),
		async content(event, trigger, player) {
			const t = event.target;
			const result = await player.chooseToCompare(t).forResult();
			if (!result.player || !result.target) return;
			const winner = result.bool ? player : t, loser = winner === player ? t : player;
			if (!result.tie && loser.countGainableCards(winner, "he")) await winner.gainPlayerCard(loser, "he", true);
			if (get.color(result.player) !== get.color(result.target)) await player.draw();
		},
		ai: { order: 6, result: { target: shangAI.yichiTarget } },
	},
	fuxiao: {
		scoreOrder: shangAI.fuxiaoChoice,
		enable: "phaseUse", usable: 1,
		filterTarget: (c, p, t) => t.hasHistory("damage", e => e.getParent("phaseUse") === get.event().getParent("phaseUse")),
		async content(event, trigger, player) {
			const t = event.target;
			const { junling, targets } = await player.chooseJunlingFor(t).forResult();
			const { index } = await t.chooseJunlingControl(player, junling, targets)
				.set("ai", () => lib.skill.gz_bc_fuxiao.scoreOrder()).set("choiceList", ["执行军令", "不执行，董昭令一名角色摸牌至全场最多（至多五张）"]).forResult();
			if (index === 0) {
				await t.carryOutJunling(player, junling, targets);
				return;
			}
			const n = Math.min(5, Math.max(...game.players.map(t => t.countCards("h"))));
			if (!game.hasPlayer(t => t.countCards("h") < n)) return;
			const result = await player.chooseTarget(true, "扶霄：令一名角色摸至" + n + "张", (c, p, t) => t.countCards("h") < get.event().limit)
				.set("limit", n).set("ai", t => get.guozhanAttitudeOf(get.player(), t) * (get.event().limit - t.countCards("h"))).forResult();
			if (result.targets?.length) await result.targets[0].drawTo(n);
		},
		ai: { order: 6, result: { player: 1 } },
	},
	daoyun: {
		scoreCard(card) {
			return 10 - keepCost(card, get.player());
		},
		enable: "phaseUse", usable: 1,
		filterTarget: (c, p, t) => enemy(p, t) && get.distance(p, t) - 1 <= p.countDiscardableCards(p, "he"),
		async content(event, trigger, player) {
			const t = event.target, n = Math.max(0, get.distance(player, t) - 1);
			if (n && !await player.chooseToDiscard("he", n, true).set("ai", card => lib.skill.gz_bc_daoyun.scoreCard(card)).forResultBool()) return;
			await t.damage(player);
			player.addTempSkill("gz_bc_daoyun_distance");
			player.markAuto("gz_bc_daoyun_distance", [t]);
		},
		subSkill: {
			distance: { charlotte: true, onremove: true, mod: fixedDistance((p, t) => p.getStorage("gz_bc_daoyun_distance").includes(t)) },
		},
		ai: { order: 7, result: { target: shangAI.daoyunTarget } },
	},
	zhuhai: {
		scoreCard: shangAI.zhuhaiCost,
		trigger: { global: "phaseJieshuBegin" }, direct: true,
		filter: (e, p) => p !== e.player && e.player.hasHistory("sourceDamage") && p.canUse(sha, e.player, false),
		async content(event, trigger, player) {
			await player.chooseToUse({
				prompt: get.prompt2(event.name, trigger.player),
				filterCard: (card, p, e) => get.name(card) === "sha" && lib.filter.cardEnabled(card, p, e),
				filterTarget: (card, p, t) => t === get.event().victim && lib.filter.targetEnabled(card, p, t),
				victim: trigger.player, selectTarget: 1, addCount: false, logSkill: event.name,
				oncard(card, player) {
					get.event().gz_bc_zhuhai = true;
					for (const t of get.event().targets) {
						t.addTempSkill("qinggang2");
						t.storage.qinggang2.add(card);
						t.markSkill("qinggang2");
					}
				},
			});
		},
		group: "gz_bc_zhuhai_cost",
		subSkill: {
			cost: {
				trigger: { player: "shaBegin" }, forced: true, silent: true,
				filter: e => e.getParent("useCard").gz_bc_zhuhai,
				async content(event, trigger) {
					if (!await trigger.target.chooseToDiscard("he", { type: "basic" }, "诛害：先弃置一张基本牌，否则此杀不能被抵消")
						.set("ai", card => lib.skill.gz_bc_zhuhai.scoreCard(card)).forResultBool()) trigger.directHit = true;
				},
			},
		},
	},
	xibie: {
		viceSkill: true, preHidden: true,
		init(p, skill) { if (p.checkViceSkill(skill) && !p.viceChanged) p.removeMaxHp(); },
		trigger: { global: "damageBegin4" },
		filter: (e, p) => e.player !== p && ally(p, e.player) && e.num >= e.player.hp && p.checkViceSkill("gz_bc_xibie", false),
		check: (e, p) => attitudeOf(p, e.player) > 0,
		async content(event, trigger, player) {
			trigger.cancel();
			await player.changeVice();
		},
	},
	heji: {
		trigger: { global: "useCardAfter" }, direct: true,
		filter(e, p) {
			return e.targets?.length === 1 && e.targets[0] !== p && e.targets[0].isIn() &&
				(e.card.name === "juedou" || e.card.name === "sha" && get.color(e.card) === "red") && !get.is.convertedCard(e.card);
		},
		async content(event, trigger, player) {
			const use = await player.chooseToUse({
				prompt: get.prompt2(event.name, trigger.targets[0]), victim: trigger.targets[0],
				filterCard: (card, p, e) => ["sha", "juedou"].includes(get.name(card)) && lib.filter.cardEnabled(card, p, e),
				filterTarget: (card, p, t) => t === get.event().victim && lib.filter.targetEnabled(card, p, t),
				selectTarget: 1, addCount: false, logSkill: event.name,
			}).forResult();
			if (use.bool) await player.draw();
		},
	},
	fengyang: {
		zhenfa: "inline", trigger: { global: ["loseBefore", "gainBefore"] }, forced: true,
		filter(e, p) {
			const actor = e.name === "gain" ? e.player : e.discarder || e.getParent().player;
			return game.countPlayer() >= 4 && actor && enemy(p, actor) && !p.getStorage("gz_bc_fengyang_used").includes(actor) &&
				(e.name === "gain" || e.type === "discard") && e.cards?.some(c => guardedEquip(p, c));
		},
		async content(event, trigger, player) {
			const actor = trigger.name === "gain" ? trigger.player : trigger.discarder || trigger.getParent().player;
			player.addTempSkill("gz_bc_fengyang_used");
			player.markAuto("gz_bc_fengyang_used", [actor]);
			trigger.cards.removeArray(trigger.cards.filter(c => guardedEquip(player, c)));
			if (!trigger.cards.length) trigger.cancel();
		},
		subSkill: { used: { charlotte: true, onremove: true } },
	},
	zhidao: {
		scoreTarget(t) {
			return shangAI.focusTarget(get.player(), t);
		},
		trigger: { player: "phaseUseBegin" }, forced: true,
		filter: () => game.countPlayer() > 1,
		async content(event, trigger, player) {
			const { targets } = await player.chooseTarget("雉盗：选择本回合的目标", true, lib.filter.notMe).set("ai", t => lib.skill.gz_bc_zhidao.scoreTarget(t)).forResult();
			if (!targets?.length) return;
			player.addTempSkill("gz_bc_zhidao_focus");
			player.storage.gz_bc_zhidao_focus = targets[0];
			targets[0].addTempSkill("gz_bc_zhidao_reverse");
			targets[0].markAuto("gz_bc_zhidao_reverse", [player]);
		},
		subSkill: {
			reverse: {
				charlotte: true, onremove: true,
				mod: fixedDistance((p, t) => p.getStorage("gz_bc_zhidao_reverse").includes(t)),
			},
			focus: {
				charlotte: true, onremove: true, forced: true, trigger: { source: "damageSource" },
				filter: (e, p) => e.player === p.storage.gz_bc_zhidao_focus && e.player.countGainableCards(p, "he") > 0,
				async content(event, trigger, player) { await player.gainPlayerCard(trigger.player, "he", true); },
				mod: {
					...fixedDistance((p, t) => p.storage.gz_bc_zhidao_focus === t),

					playerEnabled(c, p, t) { if (t !== p && t !== p.storage.gz_bc_zhidao_focus) return false; },
				},
			},
		},
	},
	yijili: {
		trigger: { target: "useCardToTargeted", player: "damageBegin4" }, forced: true,
		filter(e, p) {
			if (e.name === "damage") return p.getHistory("damage").length === 1;
			return e.targets.length === 1 && get.color(e.card) === "red" && ["basic", "trick"].includes(get.type(e.card));
		},
		async content(event, trigger, player) {
			if (trigger.name !== "damage") {
				trigger.getParent().effectCount++;
				return;
			}
			trigger.cancel();
			const slot = [player.name1, player.name2].indexOf("gz_yanbaihu");
			if (slot >= 0) await player.removeCharacter(slot);
		},
	},
	huanchao: {
		trigger: { global: "dieAfter" }, mark: true, intro: { content: "已发动过的势力：$" },
		filter: (e, p) => lib.card.zhaoshu.availableTricks().some(row => row[3] === e.player.identity) && !p.getStorage("gz_bc_huanchao").includes(e.player.identity),
		async content(event, trigger, player) {
			const faction = trigger.player.identity;
			player.markAuto(event.name, [faction]);
			const [suit, number, name] = lib.card.zhaoshu.availableTricks().find(row => row[3] === faction);
			if (!lib.inpile.includes(name)) {
				game.broadcastAll(name => lib.inpile.add(name), name);
				await player.gain(game.createCard2(name, suit, number), "gain2");
			} else {
				const card = get.cardPile(c => c.name === name, "field");
				if (card) await player.gain(card, "gain2");
			}
			if (player.identity === faction && _status.currentPhase) {
				player.when({ global: "phaseEnd" }).then(async (event, trigger, player) => {
					const { targets } = await player.chooseTarget("还朝：令一名角色获得额外回合", true).set("ai", t => get.guozhanAttitudeOf(get.player(), t) + Math.min(4, t.countCards("h")) / 4).forResult();
					if (targets?.length) targets[0].insertPhase();
				});
			}
		},
	},
	daxian: {
		trigger: { target: "useCardToTargeted" }, forced: true,
		filter(e, p) {
			return get.type2(e.card) === "trick" && p.getHistory("useSkill", h => h.skill === "gz_bc_daxian").length === 0;
		},
		async content(event, trigger, player) {
			if (lib.card.zhaoshu.availableTricks().some(row => row[2] === trigger.card.name)) trigger.getParent().gz_bc_daxian = player;
			await player.draw();
		},
	},
};

function guardedEquip(p, card) {
	const owner = get.owner(card);
	return get.position(card) === "e" && owner && (owner === p || p.inline(owner));
}

function otherEquipment(e, p) {
	const cards = e.name === "cardsDiscard" ? e.cards : game.filterPlayer(t => t !== p).flatMap(t => (e.getl(t)?.cards2 || []));
	if (e.name === "cardsDiscard" && e.getParent().relatedEvent?.player === p) return [];
	return cards.filter(c => get.position(c, true) === "d" && get.type(c, false) === "equip");
}

const voices = {
	xingwu: ["skill/yuanzi1.mp3", "skill/yuanzi2.mp3"],
	liejie: ["skill/liejie1.mp3", "skill/liejie2.mp3"],
	zilei: ["skill/olhongji1.mp3", "skill/olhongji2.mp3"],
	yixie: ["skill/olxinggu1.mp3", "skill/olxinggu2.mp3"],
	zongxuan: ["skill/zongxuan1.mp3", "skill/zongxuan2.mp3"],
	xiaoshi: ["skill/twjiekuang1.mp3", "skill/twjiekuang2.mp3"],
	lidong: ["skill/twneirao1.mp3", "skill/twneirao2.mp3"],
	yueyuan: false,
	liangfan: ["skill/liangfan1.mp3", "skill/liangfan2.mp3"],
	fuhai: ["skill/xinfu_xingzhao1.mp3", "skill/xinfu_xingzhao2.mp3"],
	mijiao: ["skill/midao1.mp3", "skill/midao2.mp3"],
	guian: ["skill/bushi1.mp3", "skill/bushi2.mp3"],
	qizhi: ["skill/qizhi1.mp3", "skill/qizhi2.mp3"],
	jinqu: ["skill/jinqu1.mp3", "skill/jinqu2.mp3"],
	wenji: ["skill/gzwenji1.mp3", "skill/gzwenji2.mp3"],
	tunjiang: ["skill/gztunjiang1.mp3", "skill/gztunjiang2.mp3"],
	huiming: ["skill/zhiming1.mp3", "skill/zhiming2.mp3"],
	jiguo: ["skill/xingbu1.mp3", "skill/xingbu2.mp3"],
	lixia: ["skill/lixia1.mp3", "skill/lixia2.mp3"],
	pingjiang: ["skill/lanjiang1.mp3", "skill/lanjiang2.mp3"],
	huilan: ["skill/lanjiang1.mp3", "skill/lanjiang2.mp3"],
	kongyin: ["skill/mpmiaoxi1.mp3", "skill/mpmiaoxi2.mp3"],
	youhua: ["skill/mpsijiu1.mp3", "skill/mpsijiu2.mp3"],
	rangjie: ["skill/rangjie1.mp3", "skill/rangjie2.mp3"],
	yichi: ["skill/yizheng1.mp3", "skill/yizheng2.mp3"],
	fuxiao: ["skill/quanjin1.mp3", "skill/quanjin2.mp3"],
	daoyun: ["skill/zaoyun1.mp3", "skill/zaoyun2.mp3"],
	zhuhai: ["skill/zhuhai1.mp3", "skill/zhuhai2.mp3"],
	xibie: ["skill/gzjiancai1.mp3", "skill/gzjiancai2.mp3"],
	heji: ["skill/heji1.mp3", "skill/heji2.mp3"],
	fengyang: ["skill/fengyang1.mp3", "skill/fengyang2.mp3"],
	zhidao: ["skill/gzzhidao1.mp3", "skill/gzzhidao2.mp3"],
	yijili: ["skill/gzyjili1.mp3", "skill/gzyjili2.mp3"],
	huanchao: false,
	daxian: false,
};

export default Object.fromEntries(Object.entries(skills).map(([key, info]) => [
	"gz_bc_" + key, { ...info, audio: voices[key] },
]));
