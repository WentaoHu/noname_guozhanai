import { response } from "../../ai/knowledge/index.js";
import { isEnemy, attitudeOf, isAlly, ownCount } from "../../ai/queries.js";
import { game, get, lib, ui } from "noname";
import { shouxiCost, xuanhuTarget, xuanhuDiscard, yujueCost, yujueChoice } from "./quanAI.js";
import { publicRevival, rescueEstimate } from "./shiRescue.js";
import { lethal, shouldReplaceVice } from "./bianAI.js";

const phaseAfter = "phaseAfter";
const imperialEquipment = card => ["yuxi", "gz_han_chixiao"].includes(card?.name);
const sameSide = (first, second) => first === second || first.isFriendOf(second);

function siegeTargets(event, player) {
	return event.targets.filter(target => target.isIn()
		&& player.siege(target) && event.player.siege(target)
		&& player.canUse({ name: "sha" }, target));
}

function revealCount() {
	return game.getGlobalHistory("everything", event => event.name === "showCharacter")
		.reduce((sum, event) => sum + (event.toShow?.length || 0), 0);
}

function jieyuanDiscardable(card, player) {
	return get.color(card, player) === "red" && lib.filter.cardDiscardable(card, player, "gz_han_jieyuan");
}

function protectedEquipment(event, player) {
	const mover = event.name === "lose" ? event.discarder : event.player;
	if (!mover) return [];
	return (event.cards || []).filter(card => {
		const owner = get.owner(card);
		return owner && owner !== mover && sameSide(player, owner) && get.position(card) === "e"
			&& player.hasCard(hand => lib.filter.cardDiscardable(hand, player, "gz_han_shouxi") && get.suit(hand, player) === get.suit(card, owner), "h");
	});
}

// 五谷每人至多取一张。手牌按张计，先选权只补偿选牌质量，不抵消整手牌的损失。
function suifuSide(player, target) {
	if (isAlly(player, target)) return 1;
	return isEnemy(player, target) ? -1 : 0;
}

function suifuOrder(player, origin) {
	const seats = game.filterPlayer().sortBySeat(origin);
	return seats.reduce((sum, target, index) => {
		const priority = 0.5 - index / Math.max(1, seats.length - 1);
		const need = target.hp === 1 || !target.countCards("h") ? 1.3 : 1;
		return sum + suifuSide(player, target) * priority * need;
	}, 0);
}

function suifuBenefit(player, owner) {
	const seats = game.filterPlayer();
	const gains = seats.reduce((sum, target) => sum + suifuSide(player, target), 0);
	const hand = owner.countCards("h");
	const best = Math.max(...seats.map(origin => suifuOrder(player, origin)));
	return gains - hand * suifuSide(player, owner) + best * 0.55;
}

const skills = {
	cuipo: {
		audio: "olcuipo",
		mod: {
			aiOrder(player, card, order) {
				if (order <= 0 || !player.isPhaseUsing() || !get.tag(card, "damage") || get.tag(card, "multitarget")) return;
				if (get.cardNameLength(card, player) !== player.getHistory("useCard").length + 1) return;
				// 只提高可获利伤害牌的优先级，保留先拆防具的机会。
				const profitable = game.hasPlayer(target => {
					if (attitudeOf(player, target) >= 0 || !player.canUse(card, target)) return false;
					if (get.name(card, player) === "sha" && (target.getEquip(2) || response(player, target, "shan")?.pLegal === 1)) return false;
					return get.effect(target, card, player, player) > 0;
				});
				if (!profitable) return;
				// 普通杀顺序约 3，过河拆桥为 9。
				return order + 7;
			},
		},
		trigger: { player: "useCardToPlayered" },
		forced: true,
		filter(event, player) {
			if (!event.isFirstTarget) return false;
			const use = event.getParent("useCard");
			return get.cardNameLength(event.card, player) === player.getHistory("useCard").indexOf(use) + 1;
		},
		async content(_event, trigger, player) {
			if (trigger.targets.includes(player)) {
				await player.draw();
				return;
			}
			const use = trigger.getParent("useCard");
			use.baseDamage = (use.baseDamage || 1) + 1;
		},
	},
	huyi: {
		audio: "gongjian",
		zhenfa: "siege",
		usable: 1,
		trigger: { global: "useCardAfter" },
		filter(event, player) {
			if (event.card?.name !== "sha" || game.countPlayer() < 4) return false;
			return siegeTargets(event, player).length > 0;
		},
		async content(_event, trigger, player) {
			const victims = siegeTargets(trigger, player);
			const actor = trigger.player === player ? game.findPlayer(current => current !== player && victims.every(target => current.siege(target))) : player;
			if (!actor?.isIn()) return;
			await actor.chooseToUse("虎翼：可以对被围攻角色使用一张【杀】", { name: "sha" })
				.set("hanHuyiTargets", victims)
				.set("filterTarget", (card, source, target) => get.event("hanHuyiTargets").includes(target) && lib.filter.filterTarget(card, source, target))
				.set("logSkill", ["gz_han_huyi", victims]);
		},
	},
	yongliang: {
		audio: "nzry_zhenliang",
		enable: "phaseUse",
		usable: 1,
		position: "he",
		filterCard: true,
		filterTarget: (_card, player, target) => target !== player,
		check: card => 6 - get.value(card),
		async content(event, _trigger, player) {
			const card = { name: "chiling", isCard: true, storage: { hanYongliang: true } };
			await player.useCard(card, event.target);
		},
		ai: {
			order: 5,
			result: {
				target(player, target) {
					// 敕令允许暗将明置摸牌，明将有装备时可弃装备抵消失去体力。
					if (isAlly(player, target)) return 0;
					if (target.isUnseen() && !target.hasSkillTag("nomingzhi", false, null, true)) return 0;
					if (target.countCards("e") || target.getKnownCards(player).some(card => get.type(card) === "equip")) return -0.6;
					if (target.hp <= 1) return target.countCards("h") ? -3 : -5;
					return target.hp === 2 ? -1.5 : -1;
				},
			},
		},
	},
	beikou: {
		audio: "nzry_mingren",
		mainSkill: true,
		init(player) {
			if (player.name1 && player.checkMainSkill("gz_han_beikou") && !player.storage.gz_han_beikouApplied) {
				player.storage.gz_han_beikouApplied = true;
				player.removeMaxHp();
			}
		},
		trigger: { global: "showCharacterAfter" },
		filter: (event, player) => event.toShow?.length && !event.player.isUnseen(0) && !event.player.isUnseen(1)
			&& !player.getStorage("gz_han_beikou_used").includes(event.player)
			&& player.checkMainSkill("gz_han_beikou", false),
		async cost(event, trigger, player) {
			const target = trigger.player;
			const control = await player.chooseControl("摸两张牌", "弃两张牌", "cancel2")
				.set("prompt", `备寇：令${get.translation(target)}摸牌或弃牌`)
				.set("choice", attitudeOf(player, target) > 0 ? 0 : 1).forResult("control");
			event.result = { bool: control !== "cancel2", cost_data: control, targets: [target] };
		},
		async content(event, trigger, player) {
			player.markAuto("gz_han_beikou_used", [trigger.player]);
			if (event.cost_data === "摸两张牌") await trigger.player.draw(2);
			else await trigger.player.chooseToDiscard("he", 2, true);
		},
	},
	xiuti: {
		audio: "olsibing",
		viceSkill: true,
		trigger: { player: "phaseJieshuBegin" },
		filter: (_event, player) => player.checkViceSkill("gz_han_xiuti", false) && revealCount() && game.hasPlayer(target => target.countCards("h") < target.maxHp),
		async cost(event, _trigger, player) {
			event.result = await player.chooseTarget([1, revealCount()], "修体：令所选角色将手牌补至体力上限",
				(_card, _player, target) => target.countCards("h") < target.maxHp)
				.set("ai", target => get.guozhanAttitudeOf(get.player(), target)).forResult();
		},
		async content(event) {
			for (const target of event.targets.sortBySeat()) await target.drawTo(target.maxHp);
		},
	},
	lieyi: {
		audio: "lieyi",
		trigger: { source: "damageEnd" },
		filter: event => event.player.isIn() && event.player.isDamaged(),
		check: (event, player) => isAlly(player, event.player),
		logTarget: "player",
		async content(_event, trigger, player) {
			const max = Math.min(2, trigger.player.maxHp - trigger.player.hp);
			let num = max;
			if (max > 1) {
				num = (await player.chooseControl("一点", "两点")
					.set("prompt", "烈医：令其回复体力").set("choice", 1).forResult("index")) + 1;
			}
			player.addTempSkill("gz_han_lieyi_stop", phaseAfter);
			if (num > 0) await trigger.player.recover(num);
		},
		ai: {
			effect: {
				player_use(card, player, target, _current, isLink) {
					if (card.name !== "sha" || !target || isLink) return;
					if (player.hasSkill("gz_han_lieyi_stop")) return "zerotarget";
					if (player === target || !player.isFriendOf(target) || !target.isDamaged()) return;
					// 普通杀造成一点伤害后回复两点。避免让队友濒死或浪费酒杀。
					if (target.hp < 2 || get.nature(card) || player.hasSkill("jiu") || player.hasSkillTag("jueqing", false, target)) return;
					if (response(player, target, "shan")?.pLegal === 1) return;
					return [1, 0, 0, 0.8];
				},
			},
		},
		subSkill: {
			stop: {
				charlotte: true,
				forced: true,
				trigger: { source: "damageBefore" },
				content(_event, trigger) { trigger.cancel(); },
			},
		},
	},
	gudu: {
		audio: "xunli",
		trigger: { global: "recoverBegin" },
		usable: 1,
		filter: (event, player) => event.player !== player && event.num > 0,
		check(event, player) {
			const target = event.player;
			if (!isEnemy(player, target)) return false;
			if (publicRevival(player, target)) return false;
			const dying = target.hp <= 0;
			if (!dying && (target.hp !== 1 || event.card?.name !== "tao")) return false;
			// 当场失救不会移除吉平。若只能等到回合末，敌方还有时间过牌、再救。
			const save = dying && event.getParent("_save", true);
			// 从零血救回需要一张桃，每多欠一点体力再加一张。已轮过的救援者只参与下一次估计。
			// 被救后有移将风险，最后一张所需的桃达到三分之一张期望即保留。
			if (dying && rescueEstimate(player, target, save) < 1 / 3 - target.hp) return true;
			return target.hp >= 0 && rescueEstimate(player, target) < 0.2;
		},
		logTarget: "player",
		async content(_event, trigger, player) {
			trigger.cancel();
			trigger.player.addTempSkill("gz_han_gudu_due", phaseAfter);
			trigger.player.markAuto("gz_han_gudu_due", [player]);
		},
		subSkill: {
			due: {
				charlotte: true,
				onremove: true,
				forced: true,
				trigger: { global: "phaseEnd" },
				async content(_event, _trigger, player) {
					const owners = player.getStorage("gz_han_gudu_due").slice();
					player.removeSkill("gz_han_gudu_due");
					for (const owner of owners) {
						if (!player.isIn()) break;
						await player.loseHp();
						if (!player.isIn() || !owner.isIn()) continue;
						const slot = owner.name1 === "gz_han_jiping" ? 0 : owner.name2 === "gz_han_jiping" ? 1 : -1;
						if (slot >= 0) await owner.removeCharacter(slot);
					}
				},
			},
		},
	},
	suifu: {
		scoreTarget(target) {
			return suifuOrder(get.player(), target);
		},
		audio: "dcsuifu",
		trigger: { global: "phaseEnd" },
		filter: (event, player) => game.countPlayer(target => target.isMinor() && target.getHistory("damage").length > 0) >= 2,
		check: (event, player) => suifuBenefit(player, event.player) > 0.25,
		logTarget: "player",
		async content(_event, trigger, player) {
			const target = trigger.player;
			const cards = target.getCards("h");
			if (cards.length) await target.lose(cards, ui.cardPile, "insert");
			if (!player.isIn()) return;
			const chosen = await player.chooseTarget("绥抚：选择【五谷丰登】的结算起点", true)
				.set("ai", target => lib.skill.gz_han_suifu.scoreTarget(target)).forResult();
			const origin = chosen.targets?.[0];
			if (!origin) return;
			const targets = game.filterPlayer(current => current.isIn()).sortBySeat(origin);
			const use = player.useCard({ name: "wugu", isCard: true }, targets);
			use.fixedSeat = true;
			await use;
		},
	},
	anjing: {
		audio: "dcpijing",
		trigger: { global: "damageEnd" },
		usable: 1,
		filter: (event, player) => event.player.isIn() && sameSide(player, event.player),
		async content(_event, _trigger, player) {
			await game.asyncDraw(game.filterPlayer(target => sameSide(player, target)).sortBySeat());
		},
	},
	jieyuan: {
		audio: "jieyuan",
		trigger: { player: "damageBegin3", source: "damageBegin3" },
		filter(event, player) {
			const other = event.source === player ? event.player : event.source;
			return other && other !== player && other.hp >= player.hp && player.hasCard(card => jieyuanDiscardable(card, player), "he");
		},
		async cost(event, trigger, player) {
			const target = trigger.player;
			const reduce = target === player || isAlly(player, target);
			const urgent = reduce ? lethal(player, target, trigger.num) :
				!lethal(player, target, trigger.num) && lethal(player, target, trigger.num + 1);
			const worthwhile = reduce || (attitudeOf(player, target) < 0 && !lethal(player, target, trigger.num)
				&& !(target.getEquip("baiyin") && trigger.num >= 1));
			event.result = await player.chooseToDiscard("he", jieyuanDiscardable, "竭缘：弃置一张红色牌，增加或减少1点伤害")
				.set("scoreWorthwhile", worthwhile).set("scoreUrgent", urgent).set("scoreReduce", reduce)
				.set("ai", card => {
					if (!get.event().scoreWorthwhile) return 0;
					const value = get.value(card, get.player());
					if (get.event().scoreUrgent && get.event().scoreReduce) return 30 - value;
					if (get.name(card, get.player()) === "tao") return 0;
					return (get.event().scoreUrgent ? 15 : get.event().scoreReduce ? 8 : 6) - value;
				})
				.set("chooseonly", true).forResult();
		},
		async content(event, trigger, player) {
			await player.discard(event.cards);
			const control = await player.chooseControl("增加", "减少").set("prompt", "竭缘：增加或减少1点伤害")
				.set("choice", sameSide(player, trigger.player) ? 1 : 0).forResult("control");
			trigger.num += control === "增加" ? 1 : -1;
		},
	},
	fenxin: {
		audio: "fenxin",
		limited: true,
		trigger: { source: "dieAfter" },
		filter: event => !!lib.character[event.player.name2],
		check: (_event, player) => shouldReplaceVice(player),
		async content(_event, trigger, player) {
			player.awakenSkill("gz_han_fenxin");
			const original = lib.characterPack.mode_guozhan[trigger.player.name2] || get.character(trigger.player.name2);
			const next = player.changeVice().set("num", 3).set("extraFactions", original.doubleGroup?.length ? original.doubleGroup.slice() : [original.group]);
			await next;
		},
	},
	chujian: {
		audio: ["dczhonge", 2],
		trigger: { global: "phaseUseBegin" },
		filter: (event, player) => event.player !== player && (event.player.isMaxHp() || event.player.isMaxHandcard()),
		check(event, player) {
			const target = event.player;
			if (!isEnemy(player, target)) return false;
			// 对方本阶段可对自己无限出杀，需要明确敌对并评估反击风险。
			const hand = target.countCards("h");
			const guards = ownCount(player, "shan") + (player.hujia || 0);
			// 对方手牌多时，只追击无公开复活的一血敌人，按每张手牌都是杀估算，不依赖濒死自救。
			if (hand > 2) return target.hp === 1 && !publicRevival(player, target) && player.hp + guards > hand;
			const defense = guards + ownCount(player, "tao") + Number(lib.skill._gz_commander.hiddenCard(player, "shan"));
			return player.hp > 1 || publicRevival(player, player) || defense >= hand;
		},
		logTarget: "player",
		async content(_event, trigger, player) {
			trigger.player.addTempSkill("gz_han_chujian_due", phaseAfter);
			trigger.player.markAuto("gz_han_chujian_due", [player]);
		},
		subSkill: {
			due: {
				charlotte: true,
				onremove: true,
				forced: true,
				trigger: { player: "phaseUseEnd" },
				async content(_event, _trigger, player) {
					for (const source of player.getStorage("gz_han_chujian_due")) {
						if (source.isIn() && player.isIn()) await player.damage(source);
					}
				},
				mod: {
					targetInRange(card, player, target) {
						if (card.name === "sha" && player.getStorage("gz_han_chujian_due").includes(target) && player.isPhaseUsing()) return true;
					},
					cardUsableTarget(card, player, target) {
						if (card.name === "sha" && player.getStorage("gz_han_chujian_due").includes(target) && player.isPhaseUsing()) return true;
					},
				},
			},
		},
	},
	xinji: {
		audio: ["dcjuekai", 2],
		noHidden: true,
		forced: true,
		trigger: { player: "dieBefore" },
		filter: (_event, player) => player.hp <= 0 && player.maxHp > 1,
		async content(_event, trigger, player) {
			trigger.cancel();
			await player.loseMaxHp();
			await player.recover(1 - player.hp);
		},
		group: "gz_han_xinji_aozhan",
		subSkill: {
			aozhan: {
				inherit: "aozhan",
				charlotte: true,
				ruleSkill: false,
				noHidden: true,
				filter(event, player) { return !lib.skill.global.includes("aozhan") && lib.skill.aozhan.filter(event, player); },
			},
		},
	},
	yujue: {
		scoreCard: yujueCost,
		scoreOrder: yujueChoice,
		audio: "yujue",
		trigger: { global: "phaseUseBegin" },
		filter: (_event, player) => player.countCards("he"),
		async cost(event, trigger, player) {
			event.result = await player.chooseToDiscard("he", "鬻爵：弃置一张牌，向当前角色发起军令")
				.set("chooseonly", true).set("yujueTarget", trigger.player).set("ai", card => lib.skill.gz_han_yujue.scoreCard(card)).forResult();
		},
		async content(event, trigger, player) {
			await player.discard(event.cards);
			const target = trigger.player;
			const { junling, targets } = await player.chooseJunlingFor(target).forResult();
			const { index } = await target.chooseJunlingControl(player, junling, targets)
				.set("choiceList", ["执行军令，本回合首次造成伤害后摸两张牌", "拒绝军令"]).set("ai", () => lib.skill.gz_han_yujue.scoreOrder()).forResult();
			if (index === 0) {
				target.addTempSkill("gz_han_yujue_reward", phaseAfter);
				await target.carryOutJunling(player, junling, targets);
			} else if (target.isUnseen(0) || target.isUnseen(1)) {
				await target.link(true);
			} else {
				const slot = await player.chooseControl(["主将", "副将"]).set("prompt", "鬻爵：选择暗置哪张武将牌")
					.set("scoreTarget", target)
					.set("ai", () => get.guozhanRemovalCost(get.event().scoreTarget, 1, get.player()) > get.guozhanRemovalCost(get.event().scoreTarget, 0, get.player()) ? 1 : 0).forResult("index");
				await target.hideCharacter(slot);
				target.addTempSkill("gz_han_yujue_hidden", phaseAfter);
				target.markAuto("gz_han_yujue_hidden", [slot === 0 ? target.name1 : target.name2]);
			}
		},
		subSkill: {
			reward: {
				charlotte: true,
				forced: true,
				trigger: { source: "damageEnd" },
				async content(_event, _trigger, player) {
					player.removeSkill("gz_han_yujue_reward");
					await player.draw(2);
				},
			},
			hidden: {
				charlotte: true,
				onremove: true,
				mod: {
					guozhanRevealEnabled(player, name) {
						if (player.getStorage("gz_han_yujue_hidden").includes(name)) return false;
					},
				},
			},
		},
	},
	xuanhu: {
		scoreTarget(target) {
			return xuanhuTarget(get.player(), target);
		},
		scoreControl() {
			return xuanhuDiscard(get.player()) ? 1 : 0;
		},
		audio: "huimin",
		trigger: { global: "phaseEnd" },
		filter(_event, player) {
			const moves = game.getGlobalHistory("cardMove");
			return moves.some(event => {
				if (event.name === "lose" && event.player === player && event.position === ui.discardPile) {
					return event.cards.some(card => get.color(card, false) === "red");
				}
				if (event.name !== "cardsDiscard") return false;
				return event.getd(player, "cards2").some(card => get.color(card, false) === "red");
			});
		},
		async cost(event, _trigger, player) {
			event.result = await player.chooseTarget("悬壶：令一名角色摸或弃置一张牌").set("ai", target => lib.skill.gz_han_xuanhu.scoreTarget(target)).forResult();
		},
		async content(event) {
			const target = event.targets[0];
			const control = await target.chooseControl("摸一张", "弃一张").set("prompt", "悬壶")
				.set("ai", () => lib.skill.gz_han_xuanhu.scoreControl()).forResult("control");
			if (control === "弃一张" && target.countCards("he")) {
				await target.chooseToDiscard("he", true).set("ai", card => {
					const owner = get.player();
					const heal = owner.isDamaged() && owner.countCards("h") === owner.hp + 1 && get.position(card) === "h";
					return (heal ? 15 : 6) - get.value(card, owner);
				});
			} else await target.draw();
			if (target.countCards("h") === target.hp) await target.recover();
		},
	},
	shouxi: {
		scoreButtonCost: shouxiCost,
		audio: "shouxi",
		trigger: { global: ["gainBefore", "loseBefore"] },
		filter: (event, player) => event.type !== "discard" && protectedEquipment(event, player).length,
		direct: true,
		async content(_event, trigger, player) {
			for (const card of protectedEquipment(trigger, player)) {
				const suit = get.suit(card, get.owner(card));
				const paid = await player.chooseToDiscard("h", `守玺：可弃置一张同花色的手牌来保护${get.translation(card)}`,
					hand => get.suit(hand, get.player()) === get.event("hanSuit")).set("hanSuit", suit).set("logSkill", "gz_han_shouxi")
					.set("hanOwner", get.owner(card)).set("hanEquipment", card)
					.set("hanMover", trigger.name === "lose" ? trigger.discarder : trigger.player)
					.set("ai", item => lib.skill.gz_han_shouxi.scoreButtonCost(item)).forResultBool();
				if (!paid) continue;
				trigger.cards.remove(card);
				trigger.result?.cards?.remove(card);
				trigger.result?.links?.remove(card);
			}
			if (!trigger.cards.length) trigger.cancel();
		},
	},
	chuping: {
		trigger: { player: "showCharacterAfter" },
		forced: true,
		filter: (event, player) => player.name1 === "gz_jun_han_liuxie" && !player.isUnseen(0) && !lib.inpile.includes("zhaoshu"),
		async content(_event, _trigger, player) {
			game.broadcastAll(() => lib.inpile.add("zhaoshu"));
			await player.gain(game.createCard2("zhaoshu", "club", 3), "gain2");
		},
	},
	zhuanpeng: {
		trigger: { target: "useCardToTargeted" },
		filter(event, player) {
			return event.player !== player && event.targets.length === 1 && get.tag(event.card, "damage")
				&& (player.countCards("he") || lib.skill.gz_han_zhuanpeng.hasImperialTrick(player, event.player));
		},
		hasImperialTrick(player, target) {
			const group = lib.card.zhaoshu.availableTricks().find(trick => trick[3] === target.identity);
			return group && player.hasAllHistory("useCard", event => event.card.name === group[2]);
		},
		async content(_event, trigger, player) {
			const other = trigger.player;
			const reversed = lib.skill.gz_han_zhuanpeng.hasImperialTrick(player, other);
			const from = reversed ? other : player;
			const to = reversed ? player : other;
			const given = from.countCards("he") && await from.chooseToGive(to, 1, "he", reversed ? "转蓬：交给君刘协一张牌，否则此牌对其无效" : true).forResultBool();
			if (reversed ? !given : given) trigger.getParent().excluded.add(player);
		},
	},
	tianshou: {
		trigger: { global: ["equipAfter", "addJudgeAfter", "judgeAfter", "cardsDiscardAfter", "loseAfter", "loseAsyncAfter"] },
		forced: true,
		filter(event, player) {
			const skill = lib.skill.gz_han_tianshou;
			return skill.lost(event, player).length || skill.available(event, player).length;
		},
		lost(event, player) {
			if (!player.getExpansions("zhaoshu_skill").length) return [];
			return (event.getl?.(player)?.es || []).filter(card => imperialEquipment(card) && !player.getCards("e").includes(card));
		},
		available(event, player) {
			const own = event.getl?.(player)?.es || [];
			const otherDiscards = new Set();
			for (const other of game.filterPlayer2(current => current !== player)) {
				for (const card of event.getd?.(other, "cards2") || []) otherDiscards.add(card);
			}
			const cards = [...(event.cards || []), event.result?.card, ...otherDiscards];
			return [...new Set(cards)].filter(card => {
				if (!imperialEquipment(card) || own.includes(card)) return false;
				const position = get.position(card, true);
				if (position === "d") return otherDiscards.has(card) || (event.name === "lose" && event.player !== player);
				if (position === "e" || position === "j") return get.owner(card) !== player;
				return position === "o" && event.name === "judge" && event.player !== player;
			});
		},
		async content(_event, trigger, player) {
			const skill = lib.skill.gz_han_tianshou;
			for (const card of skill.lost(trigger, player)) {
				await player.addToExpansion(card, "gain2").gaintag.add("zhaoshu_cards");
				player.markSkill("zhaoshu_skill");
				await player.draw(2);
			}
			for (const card of skill.available(trigger, player)) {
				if (player.canEquip(card, true)) await player.equip(card);
			}
		},
	},
};

export default Object.fromEntries(Object.entries(skills).map(([name, skill]) => [`gz_han_${name}`, skill]));
