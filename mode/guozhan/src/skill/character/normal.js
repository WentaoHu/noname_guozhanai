import { relay } from "../../ai/strategy/team.js";
import { plannedDiscard, discardPlan, safeFlip } from "./discardPlan.js";
import { cardSupport, supportEnabled } from "../../ai/support.js";
import { attitudeOf, hasActionWindow, isAlly, knownHandOf, ownCount, ownOverflow } from "../../ai/queries.js";
import { compareCard, shuishanTarget } from "./fenbiAI.js";
import { lib, game, ui, get, ai, _status } from "noname";
import { visibleSkill } from "./shiRescue.js";
import { PlayerGuozhan } from "../../patch/player.js";
import { broadcastAll } from "../../patch/game.js";

function mountFree(cards) {
	return (cards || []).filter(card => get.position(card) === "e" && !["equip3", "equip4"].includes(get.subtype(card)));
}

function cangjiKeepValue(card, player) {
	if (card.name === "baiyin" && player.isDamaged() && get.recoverEffect(player, player, player) > 0) return -1;
	return get.equipValue(card, player);
}

function mouduanConditions(player) {
	const suits = new Set();
	const types = new Set();
	for (const { card } of player.getHistory("useCard")) {
		const suit = get.suit(card);
		if (lib.suit.includes(suit)) suits.add(suit);
		const type = get.type2(card);
		if (["basic", "trick", "equip"].includes(type)) types.add(type);
	}
	const allSuits = suits.size === 4;
	const allTypes = types.size === 3;
	return {
		canMove: (allSuits || allTypes) && player.canMoveCard(),
		gainShelie: allSuits && allTypes && !player.hasSkill("gz_shelie"),
	};
}

export default {
	// gz_caocao
	gz_jianxiong: {
		audio: "jianxiong",
		trigger: {
			player: "damageEnd",
		},
		/**
		 * @param {GameEvent} _event
		 * @param {GameEvent} trigger
		 * @param {PlayerGuozhan} player
		 */
		async content(_event, trigger, player) {
			await player.draw();
			const cards = trigger.cards?.filterInD() || [];
			if (!cards.length || !player.countDiscardableCards(player, "he")) return;
			const use = trigger.getParent("useCard");
			const publicGroup = cards.length > 1 && use?.card === trigger.card && cards.every(card => use.cards?.includes(card));
			const discarded = await player.chooseToDiscard("he", "奸雄：你可以弃置一张牌，获得造成此伤害的牌")
				.set("gainedValue", publicGroup ? get.value(cards.filterInD(), player) : get.value(cards[0], player))
				.set("ai", card => {
					const cost = get.value(card, get.player());
					return (get.event().gainedValue > cost ? 6 : 0) - cost;
				}).forResult();
			if (discarded.bool) await player.gain(cards, "gain2");
		},
		ai: {
			maixie: true,
			maixie_hp: true,
			effect: {
				target(card, player, target) {
					if (player.hasSkillTag("jueqing", false, target)) {
						return [1, -1];
					}
					if (get.tag(card, "damage") && player != target) {
						return [1, 0.6];
					}
				},
			},
		},
	},

	// gz_xiahoudun
	gz_ganglie: {
		audio: "ganglie", // TODO: 改成独立的配音
		trigger: {
			player: "damageEnd",
		},
		/**
		 * @param {GameEvent} event
		 * @param {PlayerGuozhan} _player
		 * @returns {boolean}
		 */
		filter(event, _player) {
			return event.source != undefined && event.num > 0;
		},
		/**
		 * @param {GameEvent} event
		 * @param {PlayerGuozhan} player
		 * @returns {boolean}
		 */
		check(event, player) {
			return attitudeOf(player, event.source) <= 0;
		},
		logTarget: "source",
		preHidden: true,
		/**
		 * @param {GameEvent} event
		 * @param {GameEvent} trigger
		 * @param {PlayerGuozhan} player
		 */
		async content(event, trigger, player) {
			const result = await player.judge(card => (get.color(card) == "red" ? 1 : 0)).forResult();

			switch (result.color) {
				case "black":
					if (trigger.source.countCards("he")) {
						player.discardPlayerCard(trigger.source, "he", true);
					}
					break;

				case "red":
					if (trigger.source.isIn()) {
						trigger.source.damage();
					}
					break;
				default:
					break;
			}
		},
		ai: {
			maixie_defend: true,
			expose: 0.4,
		},
	},

	gz_chizhong: {
		audio: "qingjian",
		trigger: { player: "gainAfter", global: "loseAsyncAfter" },
		usable: 1,
		preHidden: true,
		filter(event, player) {
			return event.getParent("phaseDraw")?.player !== player
				&& event.getg?.(player)?.length > 0
				&& player.countCards("h") > Math.max(0, player.hp)
				&& game.hasPlayer(target => target !== player);
		},
		async cost(event, _trigger, player) {
			const excess = player.countCards("h") - Math.max(0, player.hp);
			event.result = await player.chooseCardTarget({
				position: "h",
				filterCard: true,
				selectCard: excess,
				filterTarget: lib.filter.notMe,
				prompt: `持重：你可以将${excess}张手牌交给一名其他角色`,
				ai1: card => 8 - get.value(card),
				ai2: target => get.guozhanAttitudeOf(get.player(), target),
			}).setHiddenSkill("gz_chizhong").forResult();
		},
		async content(event, _trigger, player) {
			await player.give(event.cards, event.targets[0]);
		},
	},

	// gz_zhangliao
	gz_tuxi: {
		audio: "tuxi", // TODO: 改成独立的配音
		audioname2: {
			gz_jun_caocao: "jianan_tuxi",
		},
		trigger: {
			player: "phaseDrawBegin2",
		},
		preHidden: true,
		/**
		 * @param {GameEvent} event
		 * @param {PlayerGuozhan} player
		 * @returns {boolean}
		 */
		filter(event, player) {
			// @ts-expect-error 类型就是这么写的
			return event.num > 0 && !event.numFixed && game.hasPlayer(target => target.countCards("h") > 0 && player != target);
		},
		/**
		 * @param {GameEvent} event
		 * @param {GameEvent} trigger
		 * @param {PlayerGuozhan} player
		 */
		async cost(event, trigger, player) {
			const num = trigger.num;

			const next = player.chooseTarget(
				get.prompt("gz_tuxi"),
				`少摸任意张牌，获得等量其他角色各一张手牌`,
				[1, num],
				(_card, player, target) => target.countCards("h") > 0 && player != target,
				target => {
					const att = get.guozhanAttitudeOf(_status.event?.player, target);
					if (target.hasSkill("tuntian")) {
						return att / 10;
					}
					return 1 - att;
				}
			);
			next.setHiddenSkill("gz_tuxi");

			event.result = await next.forResult();
		},
		logTarget: "targets",
		/**
		 * @param {GameEvent} event
		 * @param {GameEvent} trigger
		 * @param {PlayerGuozhan} player
		 */
		async content(event, trigger, player) {
			const { targets } = event;
			targets.sortBySeat();
			const before = player.getCards("h").slice();
			await player.gainMultiple(targets);
			trigger.num -= targets.length;
			const gained = player.getCards("h").filter(card => !before.includes(card));
			if (gained.length) {
				const show = await player.chooseBool("突袭：是否展示获得的牌？展示后，这些牌本回合只能当【杀】使用或打出")
					.set("showGained", !gained.some(card => ["tao", "wuzhong"].includes(get.name(card, player))))
					.set("ai", () => get.event().showGained).forResult();
				if (show.bool) {
					await player.showCards(gained, `${get.translation(player)}发动了【突袭】`);
					player.addGaintag(gained, "gz_tuxi_sha");
					player.addTempSkill("gz_tuxi_sha");
				}
			}
			if (trigger.num <= 0) await game.delay();
		},
		subSkill: {
			sha: {
				charlotte: true,
				onremove(player) {
					player.removeGaintag("gz_tuxi_sha");
				},
				mod: {
					cardname(card) {
						if (get.itemtype(card) === "card" && card.hasGaintag("gz_tuxi_sha")) return "sha";
					},
				},
			},
		},
		ai: {
			threaten: 1.6,
			expose: 0.2,
		},
	},

	// gz_xuzhu
	gz_luoyi: {
		audio: "luoyi",
		trigger: {
			player: "phaseDrawEnd",
		},
		preHidden: true,
		/**
		 * @param {GameEvent} _event
		 * @param {PlayerGuozhan} player
		 * @returns {boolean}
		 */
		filter(_event, player) {
			return player.countCards("he") > 0;
		},
		/**
		 * @param {GameEvent} event
		 * @param {GameEvent} _trigger
		 * @param {PlayerGuozhan} player
		 */
		async cost(event, _trigger, player) {
			const next = player.chooseToDiscard("he", get.prompt2("gz_luoyi"));

			next.setHiddenSkill("gz_luoyi");
			next.set("ai", check);

			event.result = await next.forResult();

			return;

			/**
			 * @param {Card} card
			 * @returns {number}
			 */
			function check(card) {
				const player = get.player();

				if (player.hasCard(cardx => cardx != card && (cardx.name == "sha" || cardx.name == "juedou") && player.hasValueTarget(cardx, undefined, true), "hs")) {
					return 5 - get.value(card);
				}

				return -get.value(card);
			}
		},
		/**
		 * @param {GameEvent} _event
		 * @param {GameEvent} _trigger
		 * @param {PlayerGuozhan} player
		 */
		async content(_event, _trigger, player) {
			player.addTempSkill("gz_luoyi_buff");
		},
		subSkill: {
			buff: {
				audio: "luoyi",
				charlotte: true,
				forced: true,
				trigger: {
					source: "damageBegin1",
				},
				/**
				 * @param {GameEvent} event
				 * @param {PlayerGuozhan} _player
				 * @returns {boolean}
				 */
				filter(event, _player) {
					const parent = event.getParent();
					if (parent == null || !("type" in parent)) {
						return false;
					}
					return event.card && (event.card.name == "sha" || event.card.name == "juedou") && parent.type == "card";
				},
				/**
				 * @param {GameEvent} _event
				 * @param {GameEvent} trigger
				 * @param {PlayerGuozhan} _player
				 */
				async content(_event, trigger, _player) {
					trigger.num++;
				},
			},
		},
	},

	// gz_guojia
	gz_yiji: {
		audio: "yiji",
		trigger: {
			player: "damageEnd",
		},
		frequent: true,
		preHidden: true,

		/**
		 * @param {GameEvent} event
		 * @param {GameEvent} trigger
		 * @param {PlayerGuozhan} player
		 */
		async content(event, trigger, player) {
			const cards = game.cardsGotoOrdering(get.cards(2)).cards;
			/** @type {Map<string, Card[]>} */
			const givenMap = new Map();

			if (_status.connectMode) {
				broadcastAll(() => {
					Reflect.set(_status, "noclearcountdown", true);
				});
			}

			while (cards.length > 0) {
				/** @type {Partial<Result>} */
				let result;

				if (cards.length > 1) {
					result = await player
						.chooseCardButton("遗计：请选择要分配的牌", true, cards, [1, cards.length])
						.set("ai", () => {
							if (ui.selected.buttons.length == 0) {
								return 1;
							}
							return 0;
						})
						.forResult();
				} else {
					result = { bool: true, links: cards.slice(0) };
				}

				if (!result.bool) {
					break;
				}

				cards.removeArray(result.links);
				const toGive = result.links.slice(0);

				result = await player
					.chooseTarget("选择一名角色获得" + get.translation(result.links), true)
					.set("ai", (/** @type {PlayerGuozhan} */ target) => {
						const event = get.event();
						const att = get.guozhanAttitudeOf(event.player, target);
						if (event.enemy) {
							return -att;
						} else if (att > 0) {
							return att / (1 + target.countCards("h"));
						} else {
							return att / 100;
						}
					})
					.set("enemy", get.value(toGive[0], player, "raw") < 0)
					.forResult();

				if (!result.bool) {
					break;
				}

				const targets = result.targets;
				if (targets.length) {
					const id = targets[0].playerid ?? "";

					if (!givenMap.has(id)) {
						givenMap.set(id, []);
					}
					const current = givenMap.get(id);
					current?.addArray(toGive);
				}
			}

			if (_status.connectMode) {
				broadcastAll(() => {
					Reflect.deleteProperty(_status, "noclearcountdown");
					game.stopCountChoose();
				});
			}

			const list = [];
			for (const [id, cards] of givenMap) {
				const source = (_status.connectMode ? lib.playerOL : game.playerMap)[id];
				player.line(source, "green");
				list.push([source, cards]);
			}
			await game
				.loseAsync({
					gain_list: list,
					giver: player,
					animate: "draw",
				})
				.setContent("gaincardMultiple");
		},
		ai: {
			maixie: true,
			maixie_hp: true,
			effect: {
				target(card, player, target) {
					if (get.tag(card, "damage")) {
						if (player.hasSkillTag("jueqing", false, target)) {
							return [1, -2];
						}
						if (!target.hasFriend()) {
							return;
						}

						let num = 1;
						if (attitudeOf(player, target) > 0) {
							if (player.needsToDiscard()) {
								num = 0.7;
							} else {
								num = 0.5;
							}
						}

						if (target.hp >= 4) {
							return [1, num * 2];
						}
						if (target.hp == 3) {
							return [1, num * 1.5];
						}
						if (target.hp == 2) {
							return [1, num * 0.5];
						}
					}
				},
			},
		},
	},

	// gz_xiahouyuan
	gz_shensu: {
		audio: "shensu1", // TODO: 独立素材，留给后来人
		audioname: ["xiahouba", "re_xiahouyuan", "ol_xiahouyuan"],
		group: ["gz_shensu_1", "gz_shensu_2"],
		preHidden: ["gz_hensu_1", "gz_shensu_2", "gz_shensu"],
		trigger: {
			player: "phaseDiscardBegin",
		},
		/**
		 * @param {GameEvent} _event
		 * @param {PlayerGuozhan} player
		 * @returns {boolean}
		 */
		filter(_event, player) {
			return player.hp > 0;
		},
		/**
		 * @param {GameEvent} event
		 * @param {GameEvent} _trigger
		 * @param {PlayerGuozhan} player
		 */
		async cost(event, _trigger, player) {
			event.result = await player
				.chooseTarget(get.prompt("gz_shensu"), "失去1点体力并跳过弃牌阶段，视为对一名其他角色使用一张无距离限制的【杀】", (card, player, target) => player.canUse("sha", target, false))
				.setHiddenSkill("gz_shensu")
				.set("goon", player.needsToDiscard())
				.set("ai", target => {
					const event = get.event();
					const player = get.player();
					if (!event.goon || player.hp <= target.hp) {
						return false;
					}
					return get.guozhanAttackScore(player, target);
				})
				.forResult();
		},
		logTarget: "targets",
		/**
		 * @param {GameEvent} event
		 * @param {GameEvent} trigger
		 * @param {PlayerGuozhan} player
		 */
		async content(event, trigger, player) {
			const { targets } = event;
			const target = targets[0];
			await player.loseHp();
			trigger.cancel();
			await player.useCard({ name: "sha", isCard: true }, target, false);
		},
		subSkill: {
			// TODO: 后面或许将不存在shensu1，所以后来人需要重新填写技能信息
			1: {
				audio: "shensu1",
				inherit: "shensu1",
				sourceSkill: "gz_shensu",
			},
			2: {
				inherit: "shensu2",
				sourceSkill: "gz_shensu",
			},
		},
	},

	// gz_zhanghe
	gz_qiaobian: {
		audio: "qiaobian", // TODO: 你说得对，未来得拆，未来可期
		audioname2: { gz_jun_caocao: "jianan_qiaobian" },
		trigger: {
			player: ["phaseJudgeBefore", "phaseDrawBefore", "phaseUseBefore", "phaseDiscardBefore"],
		},
		/**
		 * @param {GameEvent} _event
		 * @param {PlayerGuozhan} player
		 * @returns {boolean}
		 */
		filter(_event, player) {
			return player.countCards("he") > 0;
		},
		preHidden: true,
		/**
		 * @param {GameEvent} event
		 * @param {GameEvent} trigger
		 * @param {PlayerGuozhan} player
		 */
		async cost(event, trigger, player) {
			let check;
			let str = "弃置一张牌并跳过";
			str += ["判定", "摸牌", "出牌", "弃牌"][lib.skill.qiaobian?.trigger?.player?.indexOf(event.triggername) ?? 0];
			str += "阶段";
			if (trigger.name == "phaseDraw") {
				str += "，然后可以获得至多两名角色各一张手牌";
			}
			if (trigger.name == "phaseUse") {
				str += "，然后可以移动场上的一张牌";
			}
			switch (trigger.name) {
				case "phaseJudge":
					check = player.countCards("j");
					break;
				case "phaseDraw": {
					let i;
					let num = 0;
					let num2 = 0;
					const players = game.filterPlayer(lib.filter.all);
					for (i = 0; i < players.length; i++) {
						// @ts-expect-error type be right
						if (player != players[i] && players[i].countCards("h")) {
							const att = attitudeOf(player, players[i]);
							if (att <= 0) {
								num++;
							}
							if (att < 0) {
								num2++;
							}
						}
					}
					check = num >= 2 && num2 > 0;
					break;
				}
				case "phaseUse":
					if (!player.canMoveCard(true)) {
						check = false;
					} else {
						check = game.hasPlayer(current => {
							return attitudeOf(player, current) > 0 && current.countCards("j") > 0;
						});
						if (!check) {
							if (player.countCards("h") > player.hp + 1) {
								check = false;
							} else if (player.countCards("h", { name: "wuzhong" })) {
								check = false;
							} else {
								check = true;
							}
						}
					}
					break;
				case "phaseDiscard":
					check = player.needsToDiscard();
					break;
			}
			event.result = await player
				.chooseToDiscard("he", get.prompt("qiaobian"), str, lib.filter.cardDiscardable)
				.set("ai", card => {
					const event = get.event();
					if (!event.check) {
						return -1;
					}
					return 7 - get.value(card);
				})
				.set("check", check)
				.setHiddenSkill("qiaobian")
				.forResult();
		},
		/**
		 * @param {GameEvent} event
		 * @param {GameEvent} trigger
		 * @param {PlayerGuozhan} player
		 */
		async content(event, trigger, player) {
			trigger.cancel();
			game.log(player, "跳过了", "#y" + ["判定", "摸牌", "出牌", "弃牌"][lib.skill.qiaobian?.trigger?.player?.indexOf(event.triggername) ?? 0] + "阶段");
			if (trigger.name == "phaseUse") {
				if (player.canMoveCard()) {
					await player.moveCard();
				}
			} else if (trigger.name == "phaseDraw") {
				const result = await player
					.chooseTarget([1, 2], "获得至多两名角色各一张手牌", function (card, player, target) {
						return target != player && target.countCards("h");
					})
					.set("ai", target => {
						return 1 - get.guozhanAttitudeOf(get.player(), target);
					})
					.forResult();
				if (!result.bool) {
					return;
				}
				result.targets?.sortBySeat();
				player.line(result.targets, "green");
				if (!result.targets?.length) {
					return;
				}
				await player.gainMultiple(result.targets);
				await game.delay();
			}
		},
		ai: {
			threaten: 3,
		},
	},

	// gz_xuhuang
	gz_duanliang: {
		locked: false,
		audio: "duanliang1", // 未来可期未来改
		audioname2: {
			gz_jun_caocao: "jianan_duanliang",
		},
		enable: "chooseToUse",
		/**
		 * @param {Card} card
		 * @returns {boolean}
		 */
		filterCard(card) {
			if (get.type(card) != "basic" && get.type(card) != "equip") {
				return false;
			}
			return get.color(card) == "black";
		},
		/**
		 * @param {GameEvent} _event
		 * @param {PlayerGuozhan} player
		 * @returns {boolean}
		 */
		filter(_event, player) {
			return player.countCards("hes", { type: ["basic", "equip"], color: "black" }) > 0;
		},
		position: "hes",
		viewAs: {
			name: "bingliang",
		},
		prompt: "将一张黑色非锦囊牌当【兵粮寸断】使用",
		group: "gz_duanliang_draw",
		check(card) {
			return 6 - get.value(card);
		},
		mod: {},
		ai: {
			order: 9,
			basic: {
				order: 1,
				useful: 1,
				value: 4,
			},
			result: {
				target(player, target) {
					if (target.hasJudge("caomu")) {
						return 0;
					}
					return -1.5 / Math.sqrt(target.countCards("h") + 1);
				},
			},
			tag: {
				skip: "phaseDraw",
			},
		},
		subSkill: {
			draw: {
				trigger: { global: ["phaseDrawSkipped", "phaseDrawCancelled"] },
				filter(event, player) {
					return event.player !== player && event.player.isIn();
				},
				async cost(event, _trigger, player) {
					event.result = await player.chooseTarget("断粮：是否选择一名角色摸一张牌？").set("manualConfirm", true).set("ai", target => get.guozhanAttitudeOf(get.player(), target)).forResult();
				},
				async content(event) {
					await event.targets[0].draw();
				},
			},
		},
	},
	gz_changqu: {
		audio: "duanliang1",
		locked: true,
		mod: {
			targetInRange(_card, player, target) {
				if (!target.getHistory("damage").some(evt => evt.source === player)) return true;
			},
		},
	},

	// gz_caoren
	gz_jushou: {
		audio: "xinjushou", // 你懂我要说什么.png
		trigger: {
			player: "phaseJieshuBegin",
		},
		preHidden: true,
		/**
		 * @param {GameEvent} event
		 * @param {GameEvent} trigger
		 * @param {PlayerGuozhan} player
		 */
		async content(event, trigger, player) {
			"step 0";
			const groups = [];
			const players = game.filterPlayer(lib.filter.all);

			for (const target of players) {
				if (target.isUnseen(-1)) {
					continue;
				}
				let add = true;
				for (const group of groups) {
					if (group.isFriendOf(target)) {
						add = false;
						break;
					}
				}
				if (add) {
					groups.add(target);
				}
			}
			const num = groups.length;
			await player.draw(num);
			if (num > 2) {
				await player.turnOver();
			}

			const result = await player
				.chooseCard("h", true, "弃置一张手牌，若以此法弃置的是装备牌，则你改为使用之")
				.set("ai", (/** @type {Card} */ card) => {
					if (get.type(card) == "equip") {
						return 5 - get.value(card);
					}
					return -get.value(card);
				})
				.set("filterCard", lib.filter.cardDiscardable)
				.forResult();

			if (result.bool && result.cards?.length) {
				if (get.type(result.cards[0]) == "equip" && player.hasUseTarget(result.cards[0])) {
					player.chooseUseTarget(result.cards[0], true, "nopopup");
				} else {
					player.discard(result.cards[0]);
				}
			}
		},
	},

	// gz_dianwei
	/** @type {Skill} */
	gz_qiangxi: {
		audio: "qiangxi", // 已经，没有什么好怕的了（
		enable: "phaseUse",
		filterCard(card) {
			return get.subtype(card) == "equip1";
		},
		selectCard() {
			return [0, 1];
		},
		filterTarget(_card, player, target) {
			if (player == target) {
				return false;
			}
			if (target.hasSkill("gz_qiangxi_off")) {
				return false;
			}
			return player.inRange(target);
		},
		async content(event, _trigger, player) {
			const { cards, target } = event;

			if (cards.length == 0) {
				await player.loseHp();
			}

			target.addTempSkill("gz_qiangxi_off", "phaseUseAfter");
			await target.damage("nocard");
		},
		/**
		 * @param {Card} card
		 * @returns {number}
		 */
		check(card) {
			return 10 - get.value(card);
		},
		position: "he",
		ai: {
			order: 8.5,
			threaten: 1.5,
			result: {
				target(player, target) {
					if (!ui.selected.cards.length) {
						if (player.hp < 2) {
							return 0;
						}
						if (target.hp >= player.hp) {
							return 0;
						}
					}
					return get.damageEffect(target, player);
				},
			},
		},
		subSkill: {
			off: {
				sub: true,
			},
		},
	},

	// gz_xunyu
	/** @type {Skill} */
	gz_quhu: {
		audio: "quhu",
		audioname: ["re_xunyu", "ol_xunyu"],
		enable: "phaseUse",
		usable: 1,
		filter(_event, player) {
			if (player.countCards("h") == 0) {
				return false;
			}
			return game.hasPlayer(current => current.hp > player.hp && player.canCompare(current));
		},
		filterTarget(_card, player, target) {
			return target.hp > player.hp && player.canCompare(target);
		},
		async content(event, _trigger, player) {
			const target = event.target;
			const { bool } = await player.chooseToCompare(target, void 0).forResult();
			if (!bool) {
				const sha = { name: "sha", isCard: true };
				if (target.canUse(sha, player, false)) await target.useCard(sha, player, false);
				return;
			}
			if (!game.hasPlayer(player => player != target && target.inRange(player))) {
				return;
			}
			const result = await player
				.chooseTarget((card, player, target) => {
					const source = _status.event?.source;
					return target != source && source?.inRange(target);
				}, true)
				.set("ai", target => target === get.player() && (get.player().hp <= 1 || get.player().countCards("h") >= get.player().maxHp - 1) ? -100 : get.damageEffect(target, _status.event?.source, get.player()))
				.set("source", target)
				.forResult();
			if (!result.bool || !result.targets || !result.targets.length) {
				return;
			}
			target.line(result.targets[0], "green");
			await result.targets[0].damage(target);
		},
		ai: {
			order: 0.5,
			result: {
				target(player, target) {
					const att = attitudeOf(player, target);
					const oc = target.countCards("h") == 1;
					if (att > 0 && oc) {
						return 0;
					}
					const players = game.filterPlayer(lib.filter.all);
					for (let i = 0; i < players.length; i++) {
						if (players[i] != target && players[i] != player && target.inRange(players[i])) {
							if (get.damageEffect(players[i], target, player) > 0) {
								return att > 0 ? att / 2 : att - (oc ? 5 : 0);
							}
						}
					}
					return 0;
				},
				player(player, target) {
					if (target.hasSkillTag("jueqing", false, target)) {
						return -10;
					}
					const hs = player.getCards("h");
					let mn = 1;
					for (let i = 0; i < hs.length; i++) {
						const num = get.number(hs[i]);
						if (typeof num == "number") {
							mn = Math.max(mn, num);
						}
					}
					if (mn <= 11 && player.hp < 2) {
						return -20;
					}
					let max = player.maxHp - hs.length;
					const players = game.filterPlayer(lib.filter.all);
					for (let i = 0; i < players.length; i++) {
						if (attitudeOf(player, players[i]) > 2) {
							max = Math.max(Math.min(5, players[i].hp) - players[i].countCards("h"), max);
						}
					}
					switch (max) {
						case 0:
							return mn == 13 ? 0 : -20;
						case 1:
							return mn >= 12 ? 0 : -15;
						case 2:
							return 0;
						case 3:
							return 1;
						default:
							return max;
					}
				},
			},
			expose: 0.2,
		},
	},
	/** @type {Skill} */
	gz_jieming: {
		audio: "jieming",
		trigger: {
			player: "damageEnd",
		},
		getIndex(event) {
			return event.num;
		},
		preHidden: true,
		async cost(event, _trigger, player) {
			const next = player.chooseTarget(get.prompt("gz_jieming"), "令一名角色将手牌补至X张（X为其体力上限且至多为5）");

			next.set("ai", check);
			next.setHiddenSkill("gz_jieming");

			event.result = await next.forResult();

			/**
			 * @param {PlayerGuozhan} target
			 */
			function check(target) {
				const player = get.player();
				const att = get.guozhanAttitudeOf(player, target);
				if (att > 2) {
					return Math.max(0, Math.min(5, target.maxHp) - target.countCards("h"));
				}
				return att / 3;
			}
		},
		logTarget: "targets",
		async content(event, _trigger, _player) {
			for (const target of event.targets) {
				const num = Math.min(5, target.maxHp) - target.countCards("h");
				if (num > 0) {
					await target.draw(num);
				}
			}
		},
		ai: {
			maixie: true,
			maixie_hp: true,
			effect: {
				target(card, player, target, current) {
					if (get.tag(card, "damage") && target.hp > 1) {
						if (player.hasSkillTag("jueqing", false, target)) {
							return [1, -2];
						}
						let max = 0;
						const players = game.filterPlayer(lib.filter.all);
						for (let i = 0; i < players.length; i++) {
							if (attitudeOf(target, players[i]) > 0) {
								max = Math.max(Math.min(5, players[i].hp) - players[i].countCards("h"), max);
							}
						}
						switch (max) {
							case 0:
								return 2;
							case 1:
								return 1.5;
							case 2:
								return [1, 2];
							default:
								return [0, max];
						}
					}
					if ((card.name == "tao" || card.name == "caoyao") && target.hp > 1 && target.countCards("h") <= target.hp) {
						return [0, 0];
					}
				},
			},
		},
	},

	// gz_caopi
	/** @type {Skill} */
	gz_xingshang: {
		audio: "xingshang",
		trigger: {
			global: "die",
		},
		preHidden: true,
		target: "player",
		filter(event, player) {
			return event.player !== player;
		},
		async content(_event, trigger, player) {
			const toGain = trigger.player.getCards("he");
			if (toGain.length) await player.gain(toGain, trigger.player, "giveAuto", "bySelf");
			else if (player.isDamaged()) await player.recover();
		},
	},
	/** @type {Skill} */
	gz_fangzhu: {
		discardScore(card) {
			return plannedDiscard(card, () => {
				const target = get.player();
				return target.hp <= 1 && target.isTurnedOver()
					? discardPlan(target, safeFlip)
					: card => (get.player().isTurnedOver() ? 6 : 0) - get.value(card);
			});
		},
		audio: "fangzhu",
		audioname2: {
			new_simayi: "refangzhu_new_simayi",
		},
		trigger: {
			player: "damageEnd",
		},
		preHidden: true,
		async cost(event, _trigger, player) {
			const next = player.chooseTarget(get.prompt2("gz_fangzhu"), (_card, player, target) => player != target && !target.isTurnedOver());

			next.setHiddenSkill("gz_fangzhu");
			next.set("ai", check);

			event.result = await next.forResult();

			return;

			function check(target) {
				if (target.hasSkillTag("noturn")) {
					return 0;
				}

				const player = get.player();
				const att = get.guozhanAttitudeOf(player, target);

				if (att == 0) {
					return 0;
				}
				if (att > 0) {
					if (target.isTurnedOver()) {
						return 1000 - target.countCards("h");
					}
					return -1;
				} else {
					if (target.isTurnedOver()) {
						return -1;
					}
					if (player.getDamagedHp() >= 3) {
						return -1;
					}
					return get.guozhanThreat(player, target);
				}
			}
		},
		logTarget: "targets",
		async content(event, _trigger, player) {
			const target = event.targets[0];
			if (target.isTurnedOver()) return;
			await target.turnOver();
			await target.draw(2);
			if (target.countDiscardableCards(target, "he") < 4) return;
			const result = await target.chooseToDiscard("he", 4, "放逐：弃置四张牌并平置。若这些牌的牌名字数之和大于7，你失去1点体力").set("ai", card => lib.skill.gz_fangzhu.discardScore(card)).forResult();
			if (!result.bool) return;
			if (target.isTurnedOver()) await target.turnOver();
			const letters = result.cards.reduce((sum, card) => sum + get.translation(card.name).length, 0);
			if (letters > 7) await target.loseHp();
		},
		ai: {
			maixie: true,
			maixie_hp: true,
			effect: {
				target(card, player, target) {
					if (get.tag(card, "damage")) {
						if (player.hasSkillTag("jueqing", false, target)) {
							return [1, -2];
						}
						if (target.hp <= 1) {
							return;
						}
						if (!target.hasFriend()) {
							return;
						}
						let hastarget = false;
						let turnfriend = false;
						const players = game.filterPlayer(lib.filter.all);
						for (let i = 0; i < players.length; i++) {
							if (attitudeOf(target, players[i]) < 0 && !players[i].isTurnedOver()) {
								hastarget = true;
							}
							if (attitudeOf(target, players[i]) > 0 && players[i].isTurnedOver()) {
								hastarget = true;
								turnfriend = true;
							}
						}
						if (attitudeOf(player, target) > 0 && !hastarget) {
							return;
						}
						if (turnfriend || target.hp == target.maxHp) {
							return [0.5, 1];
						}
						if (target.hp > 1) {
							return [1, 0.5];
						}
					}
				},
			},
		},
	},

	// gz_yuejin
	/** @type {Skill} */
	gz_xiaoguo: {
		scoreCard(card) {
			const player = get.event().player,
				target = get.event().getTrigger().player;
			const effect = get.damageEffect(target, player, player);
			if (get.name(card, player) === "tao" && ownCount(player, "tao") <= 1 &&
				(target.hp + target.hujia > 1 || player.countCards("h", { type: "basic" }) <= target.countCards("e"))) return 0;
			const cards = target.getCards("e", card => get.guozhanAttitudeOf(player, target) * get.value(card, target) < 0);
			if (effect <= 0 && !cards.length) {
				return 0;
			}
			if (ui.selected.cards.length > cards.length - (effect <= 0 ? 1 : 0)) {
				return 0;
			}
			return 1 / (get.value(card) || 0.5);
		},
		audio: "xiaoguo",
		audioname2: {
			gz_jun_caocao: "jianan_xiaoguo",
		},
		trigger: {
			global: "phaseZhunbeiBegin",
		},
		filter(event, player) {
			return (
				event.player != player &&
				player.countCards("h", card => {
					if (_status.connectMode) {
						return true;
					}
					// @ts-expect-error 类型系统未来可期
					return get.type(card) == "basic" && lib.filter.cardDiscardable(card, player);
				}) > 0
			);
		},
		async cost(event, trigger, player) {
			event.result = await player
				.chooseToDiscard(
					get.prompt2("gz_xiaoguo", trigger.player),
					(card, player) => {
						return get.type(card) == "basic";
					},
					[1, Infinity]
				)
				.set("complexSelect", true)
				.set("ai", card => lib.skill.gz_xiaoguo.scoreCard(card))
				.set("logSkill", ["gz_xiaoguo", trigger.player])
				.setHiddenSkill("gz_xiaoguo")
				.forResult();
		},
		popup: false,
		preHidden: true,
		async content(event, trigger, player) {
			const basics = event.cards.length;
			const equips = Math.min(basics, trigger.player.countCards("e"));
			let discarded = 0;
			if (equips > 0) {
				const result = await trigger.player.chooseToDiscard("e", equips, true, "骁果：弃置装备区的牌").forResult();
				discarded = result.cards?.length || 0;
			}
			if (basics > discarded) await trigger.player.damage();
			else await player.draw();
		},
	},

	gz_langgu: {
		audio: "fankui",
		trigger: { player: "damageEnd" },
		filter(event, player) {
			return event.source?.isIn() && event.source !== player && event.source.countGainableCards(player, "he") > 0;
		},
		check(event, player) {
			return attitudeOf(player, event.source) < 0 || event.source.hasCard(card => get.value(card, event.source) < 0, "e");
		},
		logTarget: "source",
		async content(_event, trigger, player) {
			await player.gainPlayerCard(trigger.source, "he", true);
		},
		ai: { maixie_defend: true },
	},
	gz_guicai: {
		audio: "guicai",
		inherit: "guicai",
	},
	gz_yingqi: {
		audio: "refankui",
		locked: true,
	},
	gz_qingzi: {
		scoreTarget(target) {
			if (target.hasCard(card => get.value(card, target) < 0 || card.name === "baiyin" && target.isDamaged(), "e")) return 3;
			if (visibleSkill(get.player(), target, "gz_shensu") || target.hp <= 1 && target.getEquip(2)) return 0;
			return target.countCards("h") >= 2 ? 1 : 0;
		},
		audio: "tiandu",
		trigger: { player: "phaseZhunbeiBegin" },
		filter(_event, player) {
			return game.hasPlayer(current => current !== player && current.isFriendOf(player) && current.countCards("e") > 0);
		},
		async cost(event, _trigger, player) {
			event.result = await player.chooseTarget(get.prompt("gz_qingzi"), "弃置一名同势力其他角色装备区的一张牌，令其获得【神速】直到其回合结束", (_card, player, target) => target !== player && target.isFriendOf(player) && target.countCards("e") > 0).set("ai", target => lib.skill.gz_qingzi.scoreTarget(target)).forResult();
		},
		async content(_event, _trigger, player) {
			const target = _event.targets[0];
			await player.discardPlayerCard(target, "e", true).set("scoreTarget", target).set("ai", button => button.link.name === "baiyin" && get.event().scoreTarget.isDamaged() ? 20 : 8 - get.value(button.link, get.event().scoreTarget));
			if (!target.isIn()) return;
			target.addAdditionalSkill("gz_qingzi", "gz_shensu");
			target.addTempSkill("gz_qingzi_timer", { player: "phaseAfter" });
		},
		subSkill: {
			timer: {
				charlotte: true,
				onremove(player) {
					player.removeAdditionalSkill("gz_qingzi");
				},
			},
		},
	},
	gz_shebian: {
		audio: "shebian",
		trigger: { player: "loseHpEnd" },
		filter(_event, player) {
			return player.isIn() && player.canMoveCard();
		},
		direct: true,
		async content(event, _trigger, player) {
			await player.moveCard("设变：选择移出和移入牌的角色").set("manualConfirm", true).set("logSkill", event.name);
		},
	},
	gz_weikui: {
		audio: "weikui",
		enable: "phaseUse",
		usable: 1,
		filter(_event, player) {
			return player.hp > 0 && game.hasPlayer(current => current !== player && current.countCards("h") > 0);
		},
		filterTarget(_card, player, target) {
			return target !== player && target.countCards("h") > 0;
		},
		async content(event, _trigger, player) {
			const target = event.target;
			await player.loseHp();
			if (!player.isIn() || !target.isIn()) return;
			const cards = target.getCards("h");
			if (!cards.length) return;
			await player.viewHandcards(target);
			if (cards.some(card => get.name(card) === "shan")) {
				player.storage.gz_weikui_dist = target;
				player.addTempSkill("gz_weikui_dist");
				const sha = { name: "sha", isCard: true };
				if (player.canUse(sha, target, false)) await player.useCard(sha, target, false);
				return;
			}

			// 只有完成观看才进入此分支。保留友方的高价值牌。
			const picked = await player.chooseButton(["伪溃：弃置其中一张牌", cards], true)
				.set("scoreTarget", target)
				.set("ai", button => (get.guozhanAttitudeOf(get.player(), get.event().scoreTarget) < 0 ? 1 : -1) * get.value(button.link, get.event().scoreTarget))
				.forResult();
			if (picked.bool) await target.discard(picked.links);
		},
		ai: {
			order: 7,
			result: {
				player(player, target) {
					if (player.hp <= 1) return 0;
					const damage = get.damageEffect(target, player, player);
					if (attitudeOf(player, target) >= 0) {
						// 只有已知能走杀分支且队友确实能从受伤获益时才配合。
						const knownDodge = knownHandOf(player, target).some(card => card.name === "shan");
						return knownDodge && target.hp > 1 && player.hp > 2 && damage > 0 ? 0.5 : 0;
					}
					return damage > 0 && (player.hp > 2 || target.hp <= 1) ? 1 + 1 / Math.max(1, target.countCards("h")) : 0;
				},
			},
		},
		subSkill: {
			dist: {
				charlotte: true,
				onremove: true,
				mod: {
					globalFrom(from, to) {
						if (to === from.storage.gz_weikui_dist) return -Infinity;
					},
				},
			},
		},
	},
	gz_lizhan: {
		audio: "lizhan",
		trigger: { player: "phaseJieshuBegin" },
		filter(_event, player) {
			return game.hasPlayer(current => current.isDamaged());
		},
		async cost(event, _trigger, player) {
			event.result = await player.chooseTarget([1, Infinity], get.prompt("gz_lizhan"), "令任意名已受伤的角色各摸一张牌", (_card, _player, target) => target.isDamaged()).set("ai", target => (get.guozhanAttitudeOf(get.player(), target) > 0 ? 1 : 0)).forResult();
		},
		async content(event, _trigger, _player) {
			for (const target of event.targets.sortBySeat()) await target.draw();
		},
	},

	// gz_liubei
	/** @type {Skill} */
	gz_rende: {
		audio: "rerende",
		audioname: ["gz_jun_liubei"],
		enable: "phaseUse",
		filter(_event, player) {
			// @ts-expect-error 类型系统未来可期
			return player.countCards("h") > 0 && game.hasPlayer(current => get.info("gz_rende").filterTarget?.(null, player, current));
		},
		filterTarget(_card, player, target) {
			if (player == target) {
				return false;
			}
			return !player.getStorage("gz_rende_targeted").includes(target);
		},
		filterCard: true,
		selectCard: [1, Infinity],
		allowChooseAll: true,
		discard: false,
		lose: false,
		delay: false,
		check(card) {
			if (ui.selected.cards.length && ui.selected.cards[0].name == "du") {
				return 0;
			}
			if (!ui.selected.cards.length && card.name == "du") {
				return 20;
			}
			const player = get.owner(card);
			if (player == null) return 0;
			if (relay(player, player.getNext(), card) || relayLastSha(player, card)) return 8;

			const overflow = supportEnabled(player) ? ownOverflow(player) : player.countCards("h") - player.hp;
			if (ui.selected.cards.length >= Math.max(2, overflow)) {
				return 0;
			}
			if (player.hp == player.maxHp || player.storage.rerende < 0 || player.countCards("h") <= 1) {
				const players = game.filterPlayer(lib.filter.all);
				for (let i = 0; i < players.length; i++) {
					if (players[i].hasSkill("haoshi") && !players[i].isTurnedOver() && !players[i].hasJudge("lebu") && attitudeOf(player, players[i]) >= 3 && attitudeOf(players[i], player) >= 3) {
						return 11 - get.value(card);
					}
				}
				if (overflow > 0) {
					return 10 - get.value(card);
				}
				if (player.countCards("h") > 2) {
					return 6 - get.value(card);
				}
				return -1;
			}
			return 10 - get.value(card);
		},
		async content(event, _trigger, player) {
			const { target, cards, name } = event;
			player.addTempSkill(name + "_targeted", "phaseUseAfter");
			player.markAuto(name + "_targeted", [target]);
			let num = 0;
			player.getHistory("lose", evt => {
				// @ts-expect-error 类型系统未来可期
				if (evt.getParent(2)?.name == name) {
					num += evt.cards.length;
				}
				return true;
			});
			await player.give(cards, target);
			const list = get.inpileVCardList(info => {
				return get.type(info[2]) == "basic" && player.hasUseTarget(new lib.element.VCard({ name: info[2], nature: info[3], isCard: true }), void 0, true);
			});
			if (num < 2 && num + cards.length > 1 && list.length) {
				const { links } = await player
					.chooseButton(["是否视为使用一张基本牌？", [list, "vcard"]])
					.set("ai", button => {
						return get.player().getUseValue({ name: button.link[2], nature: button.link[3], isCard: true });
					})
					.forResult();
				if (!links?.length) {
					return;
				}
				await player.chooseUseTarget(get.autoViewAs({ name: links[0][2], nature: links[0][3], isCard: true }), true);
			}
		},
		ai: {
			fireAttack: true,
			order(skill, player) {
				if (player.hp < player.maxHp && player.storage.rerende < 2 && player.countCards("h") > 1) {
					return 10;
				}
				return 4;
			},
			result: {
				target(player, target) {
					if (target.hasSkillTag("nogain")) {
						return 0;
					}
					if (ui.selected.cards.length && ui.selected.cards[0].name == "du") {
						if (target.hasSkillTag("nodu")) {
							return 0;
						}
						return -10;
					}
					if (target.hasJudge("lebu")) return 0;
					if (relay(player, target, ui.selected.cards[0])) return 7;
					if (relayLastSha(player, player.getCards("h")[0], target)) return 5;

					const nh = target.countCards("h");
					const np = player.countCards("h");
					if (player.hp == player.maxHp || player.storage.rerende < 0 || player.countCards("h") <= 1) {
						const spare = supportEnabled(player) ? ownOverflow(player) > 0 : np > player.hp;
						if (nh >= np - 1 && !spare && !target.hasSkill("haoshi")) {
							return 0;
						}
					}
					if (supportEnabled(player) && isAlly(player, target)) {
						// Rank recipients per card. Keep the explicit two-attack relay above a generic gift.
						return Math.min(5, cardSupport(player, target, 1));
					}
					return Math.max(1, 5 - nh);
				},
			},
			effect: {
				// @ts-expect-error 类型系统未来可期
				target_use(card, player, target) {
					if (player == target && get.type(card) == "equip") {
						if (player.countCards("e", { subtype: get.subtype(card) })) {
							if (
								game.hasPlayer(function (current) {
									return current != player && attitudeOf(player, current) > 0;
								})
							) {
								return 0;
							}
						}
					}
				},
			},
			threaten: 0.8,
		},
		subSkill: {
			targeted: {
				onremove: true,
				charlotte: true,
			},
		},
	},

	// gz_guanyu
	/** @type {Skill} */
	gz_wusheng: {
		audio: "wusheng",
		group: "gz_wusheng_heart",
		audioname: ["re_guanyu", "jsp_guanyu", "re_guanzhang", "dc_jsp_guanyu"],
		audioname2: {
			gz_guansuo: "wusheng_guansuo",
			dc_guansuo: "wusheng_guansuo",
			guanzhang: "wusheng_guanzhang",
			guansuo: "wusheng_guansuo",
			gz_jun_liubei: "shouyue_wusheng",
			std_guanxing: "wusheng_guanzhang",
			ty_guanxing: "wusheng_guanzhang",
		},
		enable: ["chooseToRespond", "chooseToUse"],
		filterCard(card, player) {
			if (get.zhu(player, "shouyue")) {
				return true;
			}
			return get.color(card) == "red";
		},
		locked: false,
		position: "hes",
		viewAs: {
			name: "sha",
		},
		viewAsFilter(player) {
			if (get.zhu(player, "shouyue")) {
				if (!player.countCards("hes")) {
					return false;
				}
			} else {
				if (!player.countCards("hes", { color: "red" })) {
					return false;
				}
			}
		},
		prompt: "将一张红色牌当杀使用或打出",
		check(card) {
			const val = get.value(card);
			const event = get.event();
			if (event.name == "chooseToRespond") {
				return 1 / Math.max(0.1, val);
			}
			return canFinishWithDodge(event.player, card) ? 6 : 5 - val;
		},
		mod: {
			targetInRange(card) {
				if (get.suit(card) == "diamond") return true;
			},
		},
		ai: {
			respondSha: true,
			skillTagFilter(player) {
				if (get.zhu(player, "shouyue")) {
					if (!player.countCards("hes")) {
						return false;
					}
				} else {
					if (!player.countCards("hes", { color: "red" })) {
						return false;
					}
				}
			},
		},
	},
	gz_wusheng_heart: {
		audio: "wusheng",
		trigger: { source: "damageSource" },
		filter(event, player) {
			if (event.card?.name !== "sha" || get.suit(event.card) !== "heart") return false;
			const use = event.getParent("useCard");
			return use?.targets?.length === 1 && event.player.countCards("e") > 0 && event.player.isIn();
		},
		logTarget: "player",
		async content(_event, trigger, player) {
			const card = { name: "shuiyanqijunx", isCard: true };
			if (player.canUse(card, trigger.player, false)) await player.useCard(card, trigger.player);
		},
	},

	// gz_zhangfei
	/** @type {Skill} */
	gz_paoxiao: {
		audio: "paoxiao",
		audioname2: {
			gz_jun_liubei: "shouyue_paoxiao",
		},
		trigger: {
			player: "useCard",
		},
		filter(event, player) {
			// @ts-expect-error 类型系统未来可期
			if (_status.currentPhase != player) {
				return false;
			}
			if (event.card.name != "sha") {
				return false;
			}
			const history = player.getHistory("useCard", evt => {
				return evt.card.name == "sha";
			});
			return history && history.indexOf(event) == 1;
		},
		forced: true,
		preHidden: true,
		async content(_event, _trigger, player) {
			await player.draw();
		},
		mod: {
			cardUsable(card, player, num) {
				if (card.name == "sha") {
					return Infinity;
				}
			},
		},
		ai: {
			unequip: true,
			skillTagFilter(player, tag, arg) {
				if (!get.zhu(player, "shouyue")) {
					return false;
				}
				if (arg && arg.name == "sha") {
					return true;
				}
				return false;
			},
		},
	},

	// gz_zhugeliang
	/** @type {Skill} */
	gz_kongcheng: {
		audio: "kongcheng",
		mainSkill: true,
		init(player) {
			if (player.checkMainSkill("gz_kongcheng") && !player.storage.gz_kongcheng_hp) {
				player.storage.gz_kongcheng_hp = true;
				player.removeMaxHp();
			}
		},
		trigger: {
			player: "loseAfter",
			// 移牌事件的失牌方可能不是事件的发起者，由外层事件汇总失牌记录。
			global: ["equipAfter", "addJudgeAfter", "gainAfter", "loseAsyncAfter", "addToExpansionAfter"],
		},
		filter(event, player) {
			if (player.countCards("h") || player.hasSkill("gz_kongcheng_active")) return false;
			return event.getl?.(player)?.hs?.length > 0;
		},
		forced: true,
		async content(_event, _trigger, player) {
			player.addSkill("gz_kongcheng_active");
		},
		subSkill: {
			active: {
				charlotte: true,
				mark: true,
				intro: { content: "【杀】和【决斗】对你无效，直到你下次摸牌。" },
				trigger: { target: "useCardToTarget", player: "drawAfter" },
				forced: true,
				filter(event) {
					if (event.name === "draw") return true;
					return event.card?.name === "sha" || event.card?.name === "juedou";
				},
				async content(_event, trigger, player) {
					if (trigger.name === "draw") {
						player.removeSkill("gz_kongcheng_active");
						return;
					}
					trigger.getParent().excluded.add(player);
				},
				ai: {
					effect: {
						target(card, _player, target) {
							if (target.hasSkill("gz_kongcheng_active") && (card.name === "sha" || card.name === "juedou")) return "zeroplayertarget";
						},
					},
				},
			},
		},
	},

	// gz_zhaoyun
	/** @type {Skill} */
	gz_longdan: {
		audio: "longdan_sha",
		audioname2: { gz_jun_liubei: "shouyue_longdan" },
		group: ["gz_longdan_sha", "gz_longdan_shan", "gz_longdan_tao", "gz_longdan_jiu", "gz_longdan_draw"],
		subSkill: {
			draw: {
				trigger: {
					player: ["useCard", "respond"],
				},
				audio: "longdan_sha",
				audioname2: { gz_jun_liubei: "shouyue_longdan" },
				forced: true,
				locked: false,
				filter(event, player) {
					if (!get.zhu(player, "shouyue")) {
						return false;
					}
					return ["gz_longdan_sha", "gz_longdan_shan", "gz_longdan_tao", "gz_longdan_jiu"].includes(event.skill);
				},
				async content(_event, _trigger, player) {
					player.draw();
					//player.storage.fanghun2++;
				},
				sub: true,
			},
			sha: {
				audio: "longdan_sha",
				audioname2: { gz_jun_liubei: "shouyue_longdan" },
				enable: ["chooseToUse", "chooseToRespond"],
				filterCard: {
					name: "shan",
				},
				viewAs: {
					name: "sha",
				},
				position: "hs",
				viewAsFilter(player) {
					if (!player.countCards("hs", "shan")) {
						return false;
					}
				},
				prompt: "将一张闪当杀使用或打出",
				check() {
					return 1;
				},
				ai: {
					effect: {
						target(card, player, target, current) {
							if (get.tag(card, "respondSha") && current < 0) {
								return 0.6;
							}
						},
					},
					respondSha: true,
					skillTagFilter(player) {
						if (!player.countCards("hs", "shan")) {
							return false;
						}
					},
					order() {
						return get.order({ name: "sha" }) + 0.1;
					},
				},
				sub: true,
			},
			shan: {
				audio: "longdan_sha",
				audioname2: { gz_jun_liubei: "shouyue_longdan" },
				enable: ["chooseToRespond", "chooseToUse"],
				filterCard: {
					name: "sha",
				},
				viewAs: {
					name: "shan",
				},
				position: "hs",
				prompt: "将一张杀当闪使用或打出",
				check() {
					return 1;
				},
				viewAsFilter(player) {
					if (!player.countCards("hs", "sha")) {
						return false;
					}
				},
				ai: {
					respondShan: true,
					skillTagFilter(player) {
						if (!player.countCards("hs", "sha")) {
							return false;
						}
					},
					effect: {
						target(card, player, target, current) {
							if (get.tag(card, "respondShan") && current < 0) {
								return 0.6;
							}
						},
					},
				},
				sub: true,
			},
			tao: {
				audio: "longdan_sha",
				audioname2: { gz_jun_liubei: "shouyue_longdan" },
				enable: ["chooseToUse", "chooseToRespond"],
				filterCard: { name: "jiu" },
				viewAs: { name: "tao" },
				position: "hs",
				prompt: "将一张酒当桃使用或打出",
				viewAsFilter(player) {
					if (!player.countCards("hs", "jiu")) return false;
				},
				check: () => 1,
				ai: { save: true, skillTagFilter: player => player.countCards("hs", "jiu") > 0 },
			},
			jiu: {
				audio: "longdan_sha",
				audioname2: { gz_jun_liubei: "shouyue_longdan" },
				enable: ["chooseToUse", "chooseToRespond"],
				filterCard: { name: "tao" },
				viewAs: { name: "jiu" },
				position: "hs",
				prompt: "将一张桃当酒使用或打出",
				viewAsFilter(player) {
					if (!player.countCards("hs", "tao")) return false;
				},
				check: () => 1,
			},
		},
	},
	gz_tuzhen: {
		audio: "longdan_sha",
		trigger: { player: ["shaMiss", "eventNeutralized"] },
		filter(event, player, triggername) {
			if (!event.card || get.color(event.card) !== "red") return false;
			if (triggername === "eventNeutralized" && event.card.name === "sha") return false;
			const offsetter = triggername === "shaMiss" ? event.target : event._neutralize_event?.player;
			if (!offsetter || offsetter === player) return false;
			if (triggername !== "shaMiss" && !(event.targets || []).includes(offsetter)) return false;
			return game.hasPlayer(current => current !== player && current !== offsetter);
		},
		async cost(event, trigger, player) {
			const offsetter = event.triggername === "shaMiss" ? trigger.target : trigger._neutralize_event.player;
			event.result = await player
				.chooseTarget(get.prompt("gz_tuzhen"), "对另一名其他角色造成1点伤害", (_card, actor, target) => target !== actor && target !== _status.event.offsetter)
				.set("offsetter", offsetter)
				.set("ai", target => -get.guozhanAttitudeOf(get.player(), target))
				.forResult();
		},
		async content(event, _trigger, _player) {
			await event.targets[0].damage();
		},
	},

	// gz_machao
	/** @type {Skill} */
	gz_tieji: {
		audio: "retieji",
		audioname2: {
			gz_jun_liubei: "shouyue_tieji",
		},
		trigger: {
			player: "useCardToPlayered",
		},
		check(event, player) {
			return attitudeOf(player, event.target) < 0;
		},
		filter(event) {
			return event.card.name == "sha";
		},
		logTarget: "target",
		async content(_event, trigger, player) {
			const { target } = trigger;

			/** @type {string[]} */
			const addingSkills = [];
			const targetMainShowing = !target.isUnseen(0);
			const targetViceShowing = !target.isUnseen(1);
			if (get.zhu(player, "shouyue")) {
				if (targetMainShowing) {
					addingSkills.push("fengyin_main");
				}
				if (targetViceShowing) {
					addingSkills.push("fengyin_vice");
				}
			} else {
				const controls = [];
				if (targetMainShowing && !target.hasSkill("fengyin_main")) {
					controls.push("主将");
				}
				if (targetViceShowing && !target.hasSkill("fengyin_vice")) {
					controls.push("副将");
				}

				/** @type {?Partial<Result>} */
				let result = null;

				if (controls.length == 1) {
					result = { control: controls[0] };
				} else if (controls.length > 1) {
					result = await player
						.chooseControl(controls)
						.set("scoreTarget", target)
						.set("ai", () => {
							let choice = "主将";
							const skills = lib.character[get.event().scoreTarget.name2][3];
							for (const skill of skills) {
								const info = get.info(skill);
								if (info?.ai?.maixie) {
									choice = "副将";
									break;
								}
							}
							return choice;
						})
						.set("prompt", `请选择一个武将牌，令${get.translation(target)}该武将牌上的非锁定技全部失效。`)
						.forResult();
				}

				if (result?.control) {
					const map = {
						主将: "fengyin_main",
						副将: "fengyin_vice",
					};

					addingSkills.push(map[result.control]);
				}
			}

			addingSkills.forEach(skill => {
				target.addTempSkill(skill);
			});

			const result = await player.judge(() => 0).forResult();
			const suit = get.suit(result.card);
			const suited = target.getCards("he", card => get.suit(card, target) === suit);
			const show = (!target.countCards("h") && !suited.length) || await target.chooseBool(`铁骑：是否展示手牌并弃置所有${get.translation(suit)}牌？否则不能响应此【杀】`).set("judgeSuit", suit).set("ai", () => {
				const matching = get.player().getCards("he", card => get.suit(card, get.player()) === get.event().judgeSuit);
				if (!matching.length) return true;
				const canDodge = get.player().hasCard(card => !matching.includes(card) && get.name(card, get.player()) === "shan" && game.checkMod(card, get.player(), "unchanged", "cardEnabled2", get.player()) !== false, "hs");
				if (!canDodge) return false;
				return get.player().hp <= 1 || matching.length === 1 && get.position(matching[0]) === "h" || !matching.some(card => get.name(card, get.player()) === "tao" || get.position(card) === "e" && get.value(card, get.player()) > 4);
			}).forResultBool();
			if (show) {
				if (target.countCards("h")) await target.showHandcards();
				const cards = target.getCards("he", card => get.suit(card, target) === suit);
				if (cards.length) await target.discard(cards);
			} else {
				trigger.getParent().directHit.add(trigger.target);
			}
		},
	},

	/** @type {Skill} */
	gz_mashu: {
		audio: "tieji",
		audioname2: { gz_hansui: "niluan" },
		mod: {
			globalFrom(from, to, distance) {
				return distance - 1;
			},
		},
	},
	/** @type {Skill} */
	gz_md_mashu: {
		audio: "reqianxi",
		inherit: "gz_mashu",
	},
	/** @type {Skill} */
	gz_mt_mashu: {
		audio: "twxiongzheng",
		inherit: "gz_mashu",
	},
	/** @type {Skill} */
	gz_pd_mashu: {
		audio: "rejianchu",
		inherit: "gz_mashu",
	},

	// gz_huangyueying
	gz_jizhi: {
		audio: "jizhi",
		trigger: { player: "useCard" },
		frequent: true,
		preHidden: true,
		filter(event) {
			return get.type2(event.card) === "trick" && event.card.isCard && event.cards?.length > 0;
		},
		async content(event, trigger, player) {
			await player.draw("nodelay");
		},
		ai: {
			threaten: 1.4,
			noautowuxie: true,
		},
	},

	// gz_huangzhong
	/** @type {Skill} */
	gz_liegong: {
		audio: "liegong",
		audioname2: {
			gz_jun_liubei: "shouyue_liegong",
		},
		trigger: { player: "useCardToPlayered" },
		locked: true,
		filter(event, player) {
			if (event.card.name !== "sha") return false;
			const target = event.target;
			return target.countCards("h") <= player.countCards("h") || target.hp >= player.hp;
		},
		async cost(event, trigger, player) {
			const target = get.translation(trigger.target);
			const result = await player
				.chooseControl()
				.set("prompt", "烈勇：选择一项")
				.set("choiceList", [`令此【杀】不能被${target}响应`, `令此【杀】对${target}的伤害+1`])
				.set("scoreVictim", trigger.target)
				.set("ai", () => (get.event().scoreVictim.mayHaveShan(get.player(), "use") ? 0 : 1))
				.forResult();
			event.result = { bool: true, targets: [trigger.target], cost_data: result.index };
		},
		logTarget: "targets",
		async content(event, trigger) {
			const [target] = event.targets;
			if (event.cost_data === 0) {
				game.log(trigger.card, "不可被", target, "响应");
				trigger.directHit.add(target);
				return;
			}
			game.log(trigger.card, "对", target, "的伤害+1");
			const map = trigger.getParent()?.customArgs;
			const id = target.playerid;
			map[id] ??= {};
			map[id].extraDamage ??= 0;
			map[id].extraDamage++;
		},
		mod: {
			attackRange(player, distance) {
				let extra = Math.max(1, player.getDamagedHp());
				if (get.zhu(player, "shouyue")) extra++;
				return distance + extra;
			},
		},
	},

	// gz_weiyan
	/** @type {Skill} */
	gz_kuanggu: {
		audio: "kuanggu",
		audioname: ["re_weiyan", "ol_weiyan"],
		trigger: {
			source: "damageSource",
		},
		filter(event) {
			return event.checkKuanggu && event.num > 0;
		},
		preHidden: true,
		async cost(event, _trigger, player) {
			let choice;
			if (
				player.isDamaged() &&
				get.recoverEffect(player) > 0 &&
				player.countCards("hs", function (card) {
					return card.name == "sha" && player.hasValueTarget(card);
				}) >= player.getCardUsable("sha", void 0)
			) {
				choice = "recover_hp";
			} else {
				choice = "draw_card";
			}
			const next = player.chooseDrawRecover("###" + get.prompt(event.skill) + "###摸一张牌或回复1点体力");
			next.set("choice", choice);
			next.set("ai", function () {
				// @ts-expect-error 类型系统未来可期
				return _status.event.getParent().choice;
			});
			next.set("logSkill", event.skill);
			next.setHiddenSkill(event.skill);
			const { control } = await next.forResult();
			if (control == "cancel2") {
				return;
			}
			event.result = { bool: true, skill_popup: false, cost_data: control };
		},
		async content(event, _trigger, player) {
			const choice = event.cost_data;
			player.addTempSkill("gz_kuanggu_mark", "phaseAfter");
			const previous = player.storage.gz_kuanggu_last;
			player.storage.gz_kuanggu_last = choice;
			if (previous && previous !== choice) {
				player.addTempSkill("gz_kuanggu_sha", "phaseAfter");
				player.addMark("gz_kuanggu_sha", 1, false);
			}
		},
		subSkill: {
			mark: {
				charlotte: true,
				onremove(player) {
					delete player.storage.gz_kuanggu_last;
				},
			},
			sha: {
				charlotte: true,
				onremove: true,
				marktext: "狂",
				intro: { content: "本回合使用【杀】的次数上限+#。" },
				mod: {
					cardUsable(card, player, num) {
						if (card.name === "sha") return num + player.countMark("gz_kuanggu_sha");
					},
				},
			},
		},
	},

	// gz_pangtong
	/** @type {Skill} */
	gz_lianhuan: {
		audio: "lianhuan",
		hiddenCard(player, name) {
			return name == "tiesuo" && player.hasCard(card => get.suit(card) == "club", "sh");
		},
		enable: "chooseToUse",
		filter(event, player) {
			if (!player.hasCard(card => get.suit(card) == "club", "sh")) {
				return false;
			}
			return event.type == "phase" || event.filterCard(get.autoViewAs({ name: "tiesuo" }, "unsure"), player, event);
		},
		position: "hs",
		filterCard(card, player, event) {
			if (!event) {
				event = _status.event;
			}
			if (get.suit(card) != "club") {
				return false;
			}
			if (event.type == "phase" && get.position(card) != "s" && player.canRecast(card)) {
				return true;
			} else {
				if (game.checkMod(card, player, "unchanged", "cardEnabled2", player) === false) {
					return false;
				}
				const cardx = get.autoViewAs({ name: "tiesuo" }, [card]);
				return event._backup.filterCard(cardx, player, event);
			}
		},
		filterTarget(fuck, player, target) {
					const card = ui.selected.cards[0],
						event = _status.event,
						backup = event._backup;
					if (!card || game.checkMod(card, player, "unchanged", "cardEnabled2", player) === false) {
						return false;
					}
					const cardx = get.autoViewAs({ name: "tiesuo" }, [card]);
					return backup.filterCard(cardx, player, event) && backup.filterTarget(cardx, player, target);
		},
		selectTarget() {
					const card = ui.selected.cards[0],
						event = _status.event,
						player = event.player,
						backup = event._backup;
					let recast = false,
						use = false;
					const cardx = get.autoViewAs({ name: "tiesuo" }, [card]);
					if (event.type == "phase" && player.canRecast(card)) {
						recast = true;
					}
					if (card && game.checkMod(card, player, "unchanged", "cardEnabled2", player) !== false) {
						if (backup.filterCard(cardx, player, event)) {
							use = true;
						}
					}
					if (!use) {
						return [0, 0];
					} else {
						const select = backup.selectTarget(cardx, player);
						if (recast && select[0] > 0) {
							select[0] = 0;
						}
						return select;
					}
		},
		filterOk() {
					const card = ui.selected.cards[0],
						event = _status.event,
						player = event.player,
						backup = event._backup;
					const selected = ui.selected.targets.length;
					let recast = false,
						use = false;
					const cardx = get.autoViewAs({ name: "tiesuo" }, [card]);
					if (event.type == "phase" && player.canRecast(card)) {
						recast = true;
					}
					if (card && game.checkMod(card, player, "unchanged", "cardEnabled2", player) !== false) {
						if (backup.filterCard(cardx, player, event)) {
							use = true;
						}
					}
					if (recast && selected == 0) {
						return true;
					} else if (use) {
						const select = backup.selectTarget(cardx, player);
						if (select[0] <= -1) {
							return true;
						}
						return selected >= select[0] && selected <= select[1];
					}
		},
		ai1(card) {
			return 6 - get.value(card);
		},
		ai2(target) {
			const player = get.player();
			return get.effect(target, { name: "tiesuo" }, player, player);
		},
		discard: false,
		lose: false,
		delay: false,
		viewAs(cards, player) {
			return {
				name: "tiesuo",
			};
		},
		prepare: () => true,
		async precontent(event, trigger, player) {
			const result = event.result;
			if (!result?.targets?.length) {
				delete result.card;
			}
		},
		async content(event, trigger, player) {
			await player.recast(event.cards);
		},
		ai: {
			order(item, player) {
				if (game.hasPlayer(current => get.effect(current, { name: "tiesuo" }, player, player) > 0) || player.hasCard(card => get.suit(card) == "club" && player.canRecast(card), "h")) {
					return 8;
				}
				return 1;
			},
			result: { player: 1 },
		},
	},
	/** @type {Skill} */
	gz_niepan: {
		audio: "niepan",
		audioname2: {
			sb_pangtong: "sbniepan",
		},
		unique: true,
		enable: "chooseToUse",
		mark: true,
		skillAnimation: true,
		limited: true,
		animationColor: "orange",
		init(player) {
			player.storage.gz_niepan = false;
		},
		filter(event, player) {
			if (player.storage.gz_niepan) {
				return false;
			}
			if (event.type == "dying") {
				// @ts-expect-error 类型系统未来可期
				if (player != event.dying) {
					return false;
				}
				return true;
			}
			return false;
		},
		async content(event, trigger, player) {
			player.awakenSkill("gz_niepan", void 0);
			player.storage.gz_niepan = true;
			await player.discard(player.getCards("hej"));
			await player.link(false);
			await player.turnOver(false);
			await player.draw(3);
			if (player.hp < 3) {
				await player.recover(3 - player.hp);
			}
		},
		ai: {
			order: 1,
			skillTagFilter(player, arg, target) {
				if (player != target || player.storage.oldniepan) {
					return false;
				}
			},
			save: true,
			result: {
				player(player) {
					if (player.hp <= 0) {
						return 10;
					}
					if (player.hp <= 2 && player.countCards("he") <= 1) {
						return 10;
					}
					return 0;
				},
			},
			threaten(player, target) {
				if (!target.storage.oldniepan) {
					return 0.6;
				}
			},
		},
		intro: {
			content: "limited",
		},
	},

	// gz_ganfuren
	/** @type {Skill} */
	gz_shushen: {
		audio: "shushen",
		trigger: {
			player: "recoverEnd",
		},
		getIndex: event => event.num || 1,
		preHidden: true,
		async cost(event, trigger, player) {
			event.result = await player
				.chooseTarget(get.prompt2(event.skill), lib.filter.notMe)
				.set("ai", target => {
					const player = get.player();
					return get.effect(target, { name: "draw" }, player, player) * (1 + (target.countCards("h") == 0 ? 1 : 0));
				})
				.setHiddenSkill(event.skill)
				.forResult();
		},
		async content(event, _trigger, player) {
			const target = event.targets[0];
			const result = await player
				.chooseControl("回复体力", "各摸一张")
				.set("prompt", `淑慎：令${get.translation(target)}回复1点体力，或与其各摸一张牌`)
				.set("scorePlayer", player)
				.set("ai", () => (get.player().isDamaged() && get.recoverEffect(get.player(), get.event().scorePlayer, get.event().scorePlayer) > 1 ? "回复体力" : "各摸一张"))
				.forResult();
			if (result.control === "回复体力") await target.recover();
			else {
				await player.draw();
				await target.draw();
			}
		},
		ai: {
			threaten: 0.8,
			expose: 0.1,
		},
	},
	gz_guanxing: {
		audio: "guanxing",
		trigger: { player: ["phaseZhunbeiBegin", "phaseJieshuBegin"] },
		frequent: true,
		filter(event, player, name) {
			if (name === "phaseJieshuBegin") return player.hasSkill("gz_guanxing_on");
			return true;
		},
		arrange(list) {
			const player = _status.event.player;
			const cards = list[0][1].slice();
			const top = [];
			// 按判定区实际顺序占位。前一个判定无解时，也要给后面的兵、乐留好花色。
			function arrangeJudges(target, friendly) {
				if (target.skipList.includes("phaseJudge")) return false;
				let skipDraw = false;
				const delays = target.getCards("j");
				const direction = friendly ? 1 : -1;
				for (const delay of delays) {
					if (!cards.length) break;
					const judge = get.judge(delay);
					const later = delays.slice(delays.indexOf(delay) + 1).map(card => get.judge(card));
					const needed = card => later.filter(test => test(card) * direction > 0).length;
					cards.sort((a, b) => direction * (judge(b) - judge(a)) || needed(a) - needed(b) || direction * (get.value(a, target) - get.value(b, target)));
					const card = cards.shift();
					top.push(card);
					if ((delay.viewAs || delay.name) === "bingliang" && judge(card) < 0) skipDraw = true;
				}
				return skipDraw;
			}
			function arrangeDraw(target, friendly) {
				const value = card => card.name === "tao" ? Math.max(7, get.value(card, target)) : get.value(card, target);
				cards.sort((a, b) => (value(b) - value(a)) * (friendly ? 1 : -1));
				for (let i = 0; i < 2 && cards.length; i++) {
					if (friendly ? value(cards[0]) <= 6 : value(cards[0]) > 6) break;
					top.push(cards.shift());
				}
			}
			// chooseToGuanxing 内部另建 chooseToMove，阶段标记保存在父事件上。
			if (!_status.event.getParent().endPhase) {
				const skip = arrangeJudges(player, true) || player.skipList.includes("phaseDraw");
				if (!skip) {
					const drawStart = top.length;
					arrangeDraw(player, true);
					// 全放底可在结束阶段再观星。排满自己的摸牌位后才轮到下家。
					if (!top.length) return [top, cards];
					while (top.length < drawStart + 2 && cards.length) top.push(cards.shift());
				}
			}
			const next = player.getNext();
			if (next && next !== player && cards.length && get.guozhanPublicGroup(player, next) !== "unknown") {
				const friendly = get.guozhanLikelyAlly(player, next);
				if (!arrangeJudges(next, friendly) && !next.skipList.includes("phaseDraw")) arrangeDraw(next, friendly);
			}
			return [top, cards];
		},
		async content(event, _trigger, player) {
			const mainSkills = lib.character[player.name1]?.[3] || [];
			const bonus = player.hasSkill("gz_hj_chengzhi") && mainSkills.some(skill => ["gz_guanxing", "guanxing"].includes(skill)) ? 2 : 0;
			const result = await player
				.chooseToGuanxing((game.countPlayer() < 4 ? 3 : 5) + bonus)
				.set("prompt", "观星：点击或拖动将牌移动到牌堆顶或牌堆底")
				.set("endPhase", event.triggername === "phaseJieshuBegin")
				.set("processAI", lib.skill.gz_guanxing.arrange)
				.forResult();
			if ((!result.bool || !result.moved[0].length) && event.triggername === "phaseZhunbeiBegin") player.addTempSkill("gz_guanxing_on");
		},
		subSkill: { on: { charlotte: true } },
		ai: { guanxing: true },
	},
	gz_cangji: {
		scoreButton(button) {
			return cangjiKeepValue(button.link, get.player());
		},
		audio: "reqicai",
		usable: 1,
		trigger: { player: "loseBefore" },
		filter(event) {
			return event.type === "discard" && mountFree(event.cards).length > 0;
		},
		check(event, player) {
			return mountFree(event.cards).some(card => cangjiKeepValue(card, player) >= 0);
		},
		async content(_event, trigger, player) {
			const cards = mountFree(trigger.cards);
			let card = cards[0];
			if (cards.length > 1) {
				const picked = await player.chooseButton(true, ["藏机：防止一张非坐骑装备移动", cards])
					.set("ai", button => lib.skill.gz_cangji.scoreButton(button))
					.forResult();
				card = picked.links?.[0];
			}
			if (!card) return;
			trigger.cards.remove(card);
			if (!trigger.cards.length) trigger.cancel();
		},
	},
	gz_kanpo: {
		audio: "kanpo",
		inherit: "kanpo",
		group: "gz_kanpo_watch",
	},
	gz_kanpo_watch: {
		trigger: { global: "eventNeutralized" },
		forced: true,
		popup: false,
		silent: true,
		filter: (event, player) => event._neutralize_event?.player === player,
		async content(event, trigger, player) {
			if (trigger._neutralize_event?.player !== player) return;
			player.addTempSkill("gz_kanpo_view", { global: "phaseAfter" });
		},
	},
	gz_kanpo_view: {
		charlotte: true,
		trigger: { global: "phaseEnd" },
		filter: event => event.player?.countCards("h") > 0,
		async cost(event, trigger, player) {
			event.result = await player.chooseBool(`看破：是否观看${get.translation(trigger.player)}的手牌？`).set("scoreSource", trigger.player).set("ai", () => get.event().scoreSource !== get.player()).forResult();
		},
		async content(_event, trigger, player) {
			await player.viewHandcards(trigger.player);
		},
	},
	gz_fangquan: {
		inherit: "fangquan",
		round: 1,
		audio: "fangquan",
	},
	gz_huoshou: {
		inherit: "huoshou",
		group: ["huoshou1", "gz_huoshou_source"],
		preHidden: ["huoshou1", "gz_huoshou_source"],
		subSkill: {
			source: {
				audio: "huoshou1",
				trigger: { global: "useCardToPlayered" },
				forced: true,
				filter(event, player) {
					return event.isFirstTarget && event.card.name === "nanman" && event.player !== player;
				},
				async content(_event, trigger, player) {
					trigger.getParent().customArgs.default.customSource = player;
				},
			},
		},
	},

	gz_zaiqi: {
		audio: "zaiqi",
		line: "fire",
		trigger: { player: "phaseDiscardEnd" },
		filter: () => get.discarded().filter(card => get.color(card) === "red").length > 0,
		async cost(event, _trigger, player) {
			const limit = get.discarded().filter(card => get.color(card) === "red").length;
			event.result = await player.chooseTarget([1, limit], "再起：选择至多" + get.cnNumber(limit) + "名角色，各自选择摸一张牌或令你回复1点体力")
				.set("manualConfirm", true)
				.set("zaiqiLimit", limit)
				.set("ai", target => lib.skill.gz_zaiqi.scoreTarget(get.player(), target, get.event().zaiqiLimit)).forResult();
		},
		scoreTarget(player, target, limit) {
			const attitude = attitudeOf(player, target);
			if (attitude <= 0 || !target.hasSkill("gz_kongcheng_active")) return attitude;
			// Earlier targets can heal first. Count the full selection limit when checking whether healing stays available.
			if (player.maxHp - player.hp >= limit && attitudeOf(target, player) > 0) return attitude;
			const canAct = hasActionWindow(target);
			for (let current = player.getNext(); current && current !== player; current = current.getNext()) {
				if (current === target) {
					if (canAct) break;
					continue;
				}
				if (isAlly(player, current) || current.isTurnedOver() || current.skipList?.includes("phaseUse")) continue;
				if (current.canUse("sha", target) ||
					(current.canUse("juedou", target) && knownHandOf(player, current).some(card => card.name === "juedou"))) return 0;
			}
			return attitude;
		},
		async content(event, _trigger, player) {
			const targets = event.targets.slice().sortBySeat();
			for (const current of targets) {
				if (!current.isIn()) continue;
				const result = player.isHealthy()
					? { index: 0 }
					: await current.chooseControl().set("choiceList", ["摸一张牌", `令${get.translation(player)}回复1点体力`]).set("scorePlayer", player).set("ai", () => (get.guozhanAttitudeOf(get.player(), get.event().scorePlayer) > 0 ? 1 : 0)).forResult();
				if (result.index === 1) await player.recover(current);
				else await current.draw();
			}
		},
	},

	// gz_sunquan
	gz_zhiheng: {
		inherit: "zhiheng",
		audio: "zhiheng",
		audioname2: {
			new_simayi: "rezhiheng_new_simayi",
		},
		discard: false,
		lose: false,
		delay: false,
		selectCard() {
			const player = get.player();
			const range1 = [1, player.maxHp];
			if (player.hasSkill("dinglanyemingzhu_skill")) {
				for (let i = 0; i < ui.selected.cards.length; i++) {
					if (ui.selected.cards[i] == player.getEquip("dinglanyemingzhu")) {
						return range1;
					}
				}
				return [1, Infinity];
			}
			return range1;
		},
		filterCard(card, player) {
			if (!lib.filter.cardDiscardable(card, player, "gz_zhiheng")) return false;
			if (ui.selected.cards.length < player.maxHp || !player.hasSkill("dinglanyemingzhu_skill")) {
				return true;
			}
			return card != player.getEquip("dinglanyemingzhu");
		},
		complexCard: true,
		complexSelect: true,
		prompt() {
			const player = get.player();
			if (player.hasSkill("dinglanyemingzhu_skill")) {
				return lib.translate.gz_zhiheng_info + " 定澜夜明珠可取消弃置牌数限制。";
			}
			return lib.translate.gz_zhiheng_info;
		},
		async content(event, _trigger, player) {
			const hand = player.getCards("h");
			const discard = player.discard(event.cards);
			await discard;
			const lost = discard.done;
			const count = event.cards.filter(card => lost?.cards2?.includes(card) || lost?.vcards?.es.includes(card)).length;
			const emptiedHand = hand.length > 0 && hand.every(card => lost?.hs?.includes(card));
			if (count) await player.draw(count + Number(emptiedHand));
		},
	},

	// gz_lvmeng
	/** @type {Skill} */
	gz_keji: {
		audio: "keji",
		forced: true,
		trigger: {
			player: "phaseDiscardBegin",
		},
		filter(event, player) {
			const list = [];
			player.getHistory("useCard", function (evt) {
				if (evt.isPhaseUsing(player)) {
					const color = get.color(evt.card);
					if (color != "nocolor") {
						list.add(color);
					}
				}
				return true;
			});
			return list.length <= 1;
		},
		check(event, player) {
			return player.needsToDiscard();
		},
		async content(event, trigger, player) {
			player.addTempSkill("keji_add", "phaseAfter");
		},
	},
	/** @type {Skill} */
	gz_mouduan: {
		trigger: {
			player: "phaseJieshuBegin",
		},
		audio: "botu",
		forced: true,
		locked: false,
		filter(event, player) {
			const { canMove, gainShelie } = mouduanConditions(player);
			return canMove || gainShelie;
		},
		async content(event, trigger, player) {
			const { canMove, gainShelie } = mouduanConditions(player);
			if (canMove) await player.moveCard({ prompt: "谋断：你可以移动场上一张牌" });
			if (gainShelie && !player.hasSkill("gz_shelie")) await player.addSkills("gz_shelie");
		},
	},

	// gz_huanggai
	/** @type {Skill} */
	gz_kurou: {
		audio: "rekurou",
		enable: "phaseUse",
		usable: 1,
		filterCard: () => false,
		selectCard: -1,
		async content(_event, _trigger, player) {
			await player.loseHp();
			if (!player.isIn() || !player.countCards("he")) return;
			const result = await player.chooseCardTarget({
				position: "he",
				filterCard: lib.filter.cardDiscardable,
				filterTarget: (card, player, target) => target !== player,
				prompt: "苦肉：你可以将一张牌交给一名其他角色",
				ai1: card => 4 - get.value(card),
				ai2: target => get.guozhanAttitudeOf(get.player(), target),
			}).forResult();
			if (result.bool) await player.give(result.cards, result.targets[0]);
		},
		ai: {
			order: 8,
			result: {
				player(player) {
					if (player.needsToDiscard(3) && !player.hasValueTarget({ name: "sha" })) {
						return -1;
					}
					if (player.hp <= 2) {
						return player.countCards("h") == 0 ? 1 : 0;
					}
					if (player.countCards("h", { name: "sha", color: "red" })) {
						return 1;
					}
					return player.countCards("h") <= player.hp ? 1 : 0;
				},
			},
		},
	},

	// gz_luxun
	/** @type {Skill} */
	gz_qianxun: {
		audio: "qianxun",
		locked: true,
		trigger: { target: "useCardToTarget" },
		forced: true,
		canCancel(card, source, player, targets) {
			if (get.type2(card) !== "trick") return false;
			const info = get.info(card);
			const select = typeof info?.selectTarget === "function" ? info.selectTarget(card, source) : info?.selectTarget;
			if (select != null && get.select(select)[0] < 0) return false;
			return game.hasPlayer(other => other !== player && !targets.includes(other) && lib.filter.filterTarget(card, source, other));
		},
		firstTrick(player) {
			return game.getGlobalHistory("everything").find(current =>
				current.name === "useCardToTarget" && current.target === player && get.type2(current.card) === "trick"
			);
		},
		filter(event, player) {
			const skill = lib.skill.gz_qianxun;
			return skill.canCancel(event.card, event.player, player, event.targets || []) && skill.firstTrick(player) === event;
		},
		async content(_event, trigger, player) {
			trigger.getParent().excluded.add(player);
		},
		ai: {
			effect: {
				target(card, source, target) {
					if (!source || !lib.skill.gz_qianxun.canCancel(card, source, target, [])) return;
					// 首次被指定即消耗机会，即使那张锦囊没有被取消。
					if (lib.skill.gz_qianxun.firstTrick(target)) return;
					// 首次目睹抵消前仍可能试探。公开发动后，所有出牌者都能记住。
					return target.hasAllHistory("useSkill", event => event.skill === "gz_qianxun") ? "zeroplayertarget" : 0.4;
				},
			},
		},
	},
	gz_duoshi: {
		audio: "duoshi",
		enable: "chooseToUse",
		filterCard(card, player) {
			const suit = get.suit(card, player);
			if (!["spade", "heart", "club", "diamond"].includes(suit)) return false;
			return !lib.skill.gz_duoshi.discardedSuits().has(suit);
		},
		discardedSuits() {
			return new Set(get.discarded().map(card => get.suit(card, false)));
		},
		fireTargets(actor) {
			const next = actor.getNext();
			return next ? game.filterPlayer(current => current === next || current.inline(next)) : [];
		},
		redCard(card, player) {
			return get.color(card, player) === "red" && game.checkMod(card, player, "unchanged", "cardEnabled2", player) !== false;
		},
		fireScore(actor, player) {
			const targets = lib.skill.gz_duoshi.fireTargets(actor);
			const count = targets.length;
			const available = actor === player
				? actor.countCards("hes", card => lib.skill.gz_duoshi.redCard(card, actor))
				: actor.countCards("h") + actor.countCards("e", card => get.color(card, actor) === "red");
			if (!count || available < count) return 0;
			const fire = { name: "huoshaolianying", isCard: true };
			if (!actor.hasUseTarget(fire)) return 0;
			const value = targets.reduce((sum, target) => sum + get.effect(target, fire, actor, player), 0);
			if (value <= 0) return 0;
			return value + count; // 各目标的势力压力已计入 effect。
		},
		viewAs: { name: "yiyi" },
		position: "hes",
		check: card => 6 - get.value(card),
		group: "gz_duoshi_burn",
		subSkill: {
			burn: {
				trigger: { player: "useCardAfter" },
				forced: true,
				popup: false,
				filter(event) {
					if (event.skill !== "gz_duoshi" || event.card?.name !== "yiyi") return false;
					const suits = lib.skill.gz_duoshi.discardedSuits();
					return ["spade", "heart", "club", "diamond"].every(suit => suits.has(suit)) && game.hasPlayer(target => target.isMinor());
				},
				async content(_event, _trigger, player) {
					const picked = await player.chooseTarget("度势：本回合已有四种花色的牌进入弃牌堆。是否指定一名小势力角色发动【火烧连营】？", (_card, _player, target) => target.isMinor())
						.set("ai", target => lib.skill.gz_duoshi.fireScore(target, get.player())).forResult();
					if (!picked.bool) return;
					const actor = picked.targets[0];
					const count = lib.skill.gz_duoshi.fireTargets(actor).length;
					if (!count || !actor.hasUseTarget({ name: "huoshaolianying", isCard: true })) {
						actor.popup("拒绝火烧");
						return;
					}
					// 能否凑齐红牌由受令者选牌时判断，外界只看到是否出牌。
					const result = await actor.chooseCard("hes", count, `是否将${count}张红色牌当【火烧连营】使用？`, lib.skill.gz_duoshi.redCard)
						.set("ai", card => {
							const current = get.player();
							return lib.skill.gz_duoshi.fireScore(current, current) > 0 ? 9 - get.value(card) : 0;
						}).forResult();
					if (result.bool) await actor.chooseUseTarget({ name: "huoshaolianying" }, result.cards, true);
					else actor.popup("拒绝火烧");
				},
			},
		},
	},

	// gz_sunshangxiang
	gz_xiaoji: {
		inherit: "xiaoji",
		audio: "xiaoji",
		preHidden: true,
		getIndex(event, player) {
			const evt = event.getl(player);
			if (evt && evt.player === player && evt.es && evt.es.length) {
				return 1;
			}
			return false;
		},
		async content(event, trigger, player) {
			await player.draw(player === _status.currentPhase ? 1 : 2);
		},
	},

	// gz_xiaoqiao
	gz_tianxiang: {
		audio: "tianxiang",
		audioname: ["daxiaoqiao", "re_xiaoqiao", "ol_xiaoqiao"],
		trigger: { player: "damageBegin4" },
		preHidden: true,
		filter(event, player) {
			const used = player.storage.gz_tianxiang_used || [];
			return used.length < 2 && player.countCards("he", card => get.suit(card, player) == "heart" && lib.filter.cardDiscardable(card, player)) > 0 && event.num > 0;
		},
		targetScore(target) {
			const att = attitudeOf(get.player(), target);
			const trigger = get.event().getTrigger();
			let da = 0;
			if (get.player().hp == 1) {
				da = 10;
			}
			const eff = get.damageEffect(target, trigger.source, target);
			if (att == 0) {
				return 0.1 + da;
			}
			if (eff >= 0 && att > 0) {
				return att + da;
			}
			if (att > 0 && target.hp > 1) {
				if (target.maxHp - target.hp >= 3) {
					return att * 1.1 + da;
				}
				if (target.maxHp - target.hp >= 2) {
					return att * 0.9 + da;
				}
			}
			return -att + da;
		},
		async cost(event, trigger, player) {
			event.result = await player
				.chooseCardTarget({
					position: "he",
					filterCard(card, player) {
						return get.suit(card, player) == "heart" && lib.filter.cardDiscardable(card, player);
					},
					filterTarget: lib.filter.notMe,
					ai1(card) {
						return 10 - get.value(card);
					},
					ai2(target) {
						// 联机只传回调源码，客机从本地技能读取依赖模块的评分函数。
						return lib.skill.gz_tianxiang.targetScore(target);
					},
					prompt: get.prompt(event.skill),
					prompt2: lib.translate[`${event.skill}_info`],
				})
				.setHiddenSkill(event.skill)
				.forResult();
		},
		async content(event, trigger, player) {
			const {
				cards,
				targets: [target],
			} = event;
			trigger.cancel();
			await player.discard(cards);
			const used = player.storage.gz_tianxiang_used || [];
			const options = [
				{ id: 0, text: `令${get.translation(target)}受到伤害来源对其造成的1点伤害，然后摸X张牌（X为其已损失体力值且至多为5）` },
				{ id: 1, text: `令${get.translation(target)}失去1点体力，然后获得${get.translation(cards)}` },
			].filter(option => !used.includes(option.id));
			if (!options.length) return;
			const result = await player.chooseControlList(true, () => 0, options.map(option => option.text)).forResult();
			if (typeof result.index != "number") return;
			const picked = options[result.index].id;
			player.addTempSkill("gz_tianxiang_mark");
			player.storage.gz_tianxiang_used ??= [];
			player.storage.gz_tianxiang_used.push(picked);
			if (picked == 0) {
				await target.damage(trigger.source || "nosource", "nocard");
				if (target.getDamagedHp()) {
					await target.draw(Math.min(5, target.getDamagedHp()));
				}
			} else {
				await target.loseHp();
				if (cards[0].isInPile()) {
					await target.gain(cards, "gain2");
				}
			}
		},
		ai: {
			maixie_defend: true,
			effect: {
				target(card, player, target) {
					if (player.hasSkillTag("jueqing", false, target)) {
						return;
					}
					if (get.tag(card, "damage") && target.countCards("he") > 1) {
						return 0.7;
					}
				},
			},
		},
		subSkill: {
			mark: {
				charlotte: true,
				onremove(player) {
					delete player.storage.gz_tianxiang_used;
				},
			},
		},
	},
	gz_hongyan: {
		audio: "hongyan",
		locked: true,
		mod: {
			suit(card, suit) {
				if (suit == "spade") return "heart";
			},
		},
	},

	// gz_re_taishici
	gz_hanzhan: {
		audio: "hanzhan",
		trigger: {
			player: ["chooseToCompareAfter", "compareMultipleAfter"],
			target: ["chooseToCompareAfter", "compareMultipleAfter"],
		},
		filter(event) {
			const cards = [event.card1, event.card2].filter(card => card && get.name(card) === "sha");
			if (!cards.length) return false;
			const max = Math.max(...cards.map(card => get.number(card)));
			return cards.some(card => get.number(card) === max && ["o", "d"].includes(get.position(card, true)));
		},
		async content(_event, trigger, player) {
			const cards = [trigger.card1, trigger.card2].filter(card => card && get.name(card) === "sha");
			const max = Math.max(...cards.map(card => get.number(card)));
			const gained = cards.filter(card => get.number(card) === max && ["o", "d"].includes(get.position(card, true)));
			if (gained.length) await player.gain(gained, "gain2");
		},
	},

	// gz_dingfeng
	gz_duanbing: {
		audio: "duanbing",
		inherit: "reduanbing",
		preHidden: ["gz_duanbing_sha"],
		group: ["gz_duanbing", "gz_duanbing_sha"],
		subSkill: {
			sha: {
				audio: "duanbing",
				trigger: { player: "useCardToPlayered" },
				filter(event, player) {
					return event.card.name == "sha" && !event.getParent().directHit.includes(event.target) && get.distance(player, event.target) <= 1;
				},
				forced: true,
				logTarget: "target",
				async content(event, trigger, player) {
					const id = trigger.target.playerid;
					const map = trigger.getParent().customArgs;
					if (!map[id]) {
						map[id] = {};
					}
					if (typeof map[id].shanRequired == "number") {
						map[id].shanRequired++;
					} else {
						map[id].shanRequired = 2;
					}
				},
				ai: {
					directHit_ai: true,
					skillTagFilter(player, tag, arg) {
						if (!arg || !arg.card || !arg.target || arg.card.name != "sha" || knownHandOf(player, arg.target).filter(card => card.name === "shan").length > 1 || get.distance(player, arg.target) > 1) {
							return false;
						}
					},
				},
			},
		},
	},

	gz_zhaxiang: {
		audio: "zhaxiang",
		locked: true,
		forced: true,
		trigger: { player: "loseHpEnd" },
		async content(_event, trigger, player) {
			await player.draw(3 * trigger.num);
			player.storage.gz_zhaxiang = (player.storage.gz_zhaxiang || 0) + trigger.num;
			player.addTempSkill("gz_zhaxiang_buff");
		},
		subSkill: {
			buff: {
				charlotte: true,
				onremove(player) {
					delete player.storage.gz_zhaxiang;
				},
				mod: {
					cardUsable(card, player, num) {
						if (card.name === "sha") return num + (player.storage.gz_zhaxiang || 0);
					},
					targetInRange(card) {
						if (card.name === "sha" && get.color(card) === "red") return true;
					},
				},
			},
		},
	},
	gz_yingzi: {
		audio: "reyingzi",
		locked: true,
		forced: true,
		trigger: { player: "phaseDrawBegin2" },
		filter: event => !event.numFixed,
		async content(_event, trigger) {
			trigger.num++;
		},
		mod: {
			maxHandcardBase(player) {
				return player.maxHp;
			},
		},
	},
	gz_fanjian: {
		audio: "refanjian",
		mainSkill: true,
		enable: "phaseUse",
		usable: 1,
		filter: (_event, player) => player.countCards("h") > 0 && player.checkMainSkill("gz_fanjian"),
		filterTarget: lib.filter.notMe,
		filterCard: true,
		position: "h",
		discard: false,
		lose: false,
		delay: false,
		init(player) {
			if (player.checkMainSkill("gz_fanjian") && !player.storage.gz_fanjian_hp) {
				player.storage.gz_fanjian_hp = true;
				player.removeMaxHp();
			}
		},
		async content(event, _trigger, player) {
			const target = event.target;
			const suit = get.suit(event.cards[0], player);
			await player.showCards(event.cards, `${get.translation(player)}发动了【反间】`);
			await player.give(event.cards, target);
			await target.showHandcards();
			const same = target.getCards("he", card => get.suit(card, target) === suit);
			if (same.length >= 2) await target.discard(same);
			else await target.loseHp();
		},
		check: card => get.name(card) === "tao" ? 0 : 9 - get.value(card),
		ai: { order: 4, result: { target: () => ui.selected.cards[0] && get.name(ui.selected.cards[0]) === "tao" ? 0 : -1 } },
	},
	gz_guose: {
		audio: "guose",
		enable: "phaseUse",
		filter: (_event, player) => player.countCards("hes", { suit: "diamond" }) > 0 && (!player.getStat("skill").gz_guose_le && !player.getStat("skill").gz_guose_delay || true),
		async content() {},
		group: ["gz_guose_le", "gz_guose_delay"],
		subSkill: {
			le: {
				audio: "gz_guose",
				enable: "phaseUse",
				usable: 1,
				filterCard: card => get.suit(card) === "diamond",
				position: "hes",
				viewAs: { name: "lebu" },
				prompt: "将一张方片牌当【乐不思蜀】使用，然后摸一张牌",
				async precontent(_event, _trigger, player) {
					player.when({ player: "useCardAfter" }).filter(evt => evt.skill === "gz_guose_le").then(() => player.draw());
				},
				ai: { order: 8, result: { target: -1 } },
			},
			delay: {
				audio: "gz_guose",
				enable: "phaseUse",
				usable: 1,
				filter: (_event, player) => player.countCards("hes", { suit: "diamond" }) > 0 && game.hasPlayer(current => current.countCards("j") > 0),
				filterCard: card => get.suit(card) === "diamond",
				position: "hes",
				filterTarget: (_card, _player, target) => target.countCards("j") > 0,
				async content(event, _trigger, player) {
					await player.discardPlayerCard(event.target, "j", true);
					await player.draw();
				},
				ai: {
					order: () => game.hasPlayer(target => isAlly(target, get.player()) && target.hasJudge("lebu") && (target.countCards("h") >= 2 || target === get.player().getNext() || target.hp <= 2)) ? 10 : 7,
					result: { target: (_player, target) => target.hasJudge("lebu") ? 2 : 1 },
				},
			},
		},
	},
	gz_jieyin: {
		audio: "jieyin",
		enable: "phaseUse",
		usable: 1,
		filter: (_event, player) => game.hasPlayer(target => lib.skill.gz_jieyin.filterTarget(null, player, target)),
		filterTarget(_card, player, target) {
			return target !== player && target.hasSex("male") && player.hasCard(card => lib.skill.gz_jieyin.canPay(card, player, target), "he");
		},
		canPay(card, player, target) {
			if (get.type(card) === "equip" && target.canEquip(card)) return true;
			return player.hp !== target.hp && get.position(card) === "h" && lib.filter.cardDiscardable(card, player, "gz_jieyin");
		},
		async content(event, _trigger, player) {
			const target = event.target;
			const prompt = player.hp === target.hp ? "结姻：将一张装备牌置于其装备区" : "结姻：弃置一张手牌，或将一张装备牌置于其装备区";
			const result = await player.chooseCard("he", prompt, true,
				card => lib.skill.gz_jieyin.canPay(card, get.player(), get.event("jieyinTarget")))
				.set("jieyinTarget", target).set("ai", card => lib.skill.gz_jieyin.payment(card, get.player(), get.event().jieyinTarget)).forResult();
			if (!result.bool) return;
			const card = result.cards[0];
			const equal = player.hp === target.hp;
			if (get.type(card) === "equip" && target.canEquip(card)) await target.equip(card);
			else await player.discard(card);
			if (equal || player.hp === target.hp) return;
			const bigger = player.hp > target.hp ? player : target;
			const smaller = bigger === player ? target : player;
			await bigger.draw();
			if (smaller.isDamaged()) await smaller.recover();
		},
		payment(card, player, target) {
			const equip = get.type(card) === "equip" && target.canEquip(card);
			return (equip ? get.value(card, target) : 0) - get.value(card, player) - (get.name(card, player) === "tao" ? 3 : 0);
		},
		ai: {
			order: 6,
			result: {
				player(player, target) {
					if (attitudeOf(player, target) <= 0) return 0;
					const cards = player.getCards("he", card => lib.skill.gz_jieyin.canPay(card, player, target));
					if (!cards.length) return 0;
					const cost = Math.max(...cards.map(card => lib.skill.gz_jieyin.payment(card, player, target)));
					const smaller = player.hp < target.hp ? player : target;
					return cost + (player.hp === target.hp ? 1 : 4 + (smaller.isDamaged() ? 8 : 0));
				},
			},
		},
	},
	gz_buqu: {
		audio: "buqu",
		locked: true,
		forced: true,
		trigger: { player: "dying" },
		async content(_event, _trigger, player) {
			const times = game.getGlobalHistory("everything", evt => evt.name === "dying" && evt.player === player).length;
			await player.draw(Math.max(1, times));
			if (!player.countCards("he")) {
				if (player.hp < 1) await player.recover(1 - player.hp);
				return;
			}
			const picked = await player.chooseCard("he", true, "不屈：将一张牌置于武将牌上，称为“创”")
				.set("ai", card => {
					const duplicate = get.player().getExpansions("gz_buqu").some(wound => get.suit(wound) === get.suit(card));
					return (duplicate ? 0 : 20) - get.value(card, get.player());
				}).forResult();
			if (!picked.bool) return;
			const wound = picked.cards[0];
			const duplicate = player.getExpansions("gz_buqu").some(card => get.suit(card) === get.suit(wound));
			const expansion = player.addToExpansion(wound, player, "give");
			expansion.gaintag.add("gz_buqu");
			await expansion;
			if (!player.getExpansions("gz_buqu").includes(wound)) return;
			if (duplicate) {
				await player.loseToDiscardpile([wound]);
				return;
			}
			if (player.hp < 1) await player.recover(1 - player.hp);
		},
		intro: { content: "expansion", markcount: "expansion" },
		onremove: (player, skill) => {
			const cards = player.getExpansions(skill);
			if (cards.length) player.loseToDiscardpile(cards);
		},
	},
	gz_fenji: {
		audio: "fenji",
		trigger: { global: "phaseEnd" },
		filter(_event, player) {
			return game.hasPlayer(current => current.storage.gz_fenji_empty);
		},
		async cost(event, _trigger, player) {
			event.result = await player.chooseTarget(get.prompt("gz_fenji"), "令一名本回合曾失去全部手牌的角色摸两张牌，然后你失去1点体力", (_card, _player, target) => target.storage.gz_fenji_empty).set("ai", target => get.guozhanAttitudeOf(get.player(), target) > 1 && get.player().hp > 1 ? 1 : 0).forResult();
		},
		async content(event, _trigger, player) {
			await event.targets[0].draw(2);
			await player.loseHp();
		},
		group: "gz_fenji_watch",
		subSkill: {
			watch: {
				charlotte: true,
				direct: true,
				trigger: { global: ["loseAfter", "loseAsyncAfter"] },
				filter(event) {
					return game.hasPlayer(current => {
						const lost = event.name === "lose" && event.player === current ? event.hs : event.getl?.(current)?.hs;
						return lost?.length > 0 && current.countCards("h") === 0;
					});
				},
				async content(_event, trigger) {
					for (const current of game.players) {
						const lost = trigger.name === "lose" && trigger.player === current ? trigger.hs : trigger.getl?.(current)?.hs;
						if (!lost?.length || current.countCards("h") !== 0) continue;
						current.addTempSkill("gz_fenji_empty", { global: "phaseAfter" });
						current.storage.gz_fenji_empty = true;
					}
				},
			},
			empty: {
				charlotte: true,
				onremove: true,
			},
		},
	},
	gz_haoshi: {
		audio: "haoshi",
		inherit: "haoshi",
	},
	gz_dimeng: {
		audio: "dimeng",
		inherit: "dimeng",
		async content(event, _trigger, player) {
			const [first, second] = event.targets;
			const before = event.targets.map(target => target.countCards("h"));
			await first.swapHandcards(second);
			const eligible = event.targets.filter((target, index) => target.isIn() && target.countCards("h") <= before[index]);
			if (!eligible.length) return;
			const go = await player.chooseBool("缔盟：是否发动纵横？", `令${get.translation(eligible)}获得纵横“好施”，直到各自下个回合结束`)
				.set("scoreEligible", eligible)
				.set("ai", () => get.event().scoreEligible.reduce((sum, target) => sum + get.guozhanAttitudeOf(get.player(), target), 0) > 0).forResultBool();
			if (!go) return;
			player.logSkill("gz_dimeng", eligible);
			for (const target of eligible) {
				target.addAdditionalSkill("gz_dimeng", "gz_haoshi");
				target.addTempSkill("gz_dimeng_clear", { player: "phaseAfter" });
			}
		},
		subSkill: {
			clear: {
				charlotte: true,
				onremove(player) {
					player.removeAdditionalSkill("gz_dimeng");
				},
			},
		},
	},
	gz_zhijian: {
		audio: "zhijian",
		enable: "phaseUse",
		filter: (_event, player) => player.countCards("he", { type: "equip" }) > 0,
		filterTarget: (card, player, target) => target !== player && (!card || !target.getEquip(get.subtype(card))),
		filterCard: card => get.type(card) === "equip",
		position: "he",
		discard: false,
		lose: false,
		async content(event, _trigger, player) {
			const card = event.cards[0];
			const fromHand = get.position(card) === "h";
			if (event.target.getEquip(get.subtype(card))) return;
			await event.target.equip(card);
			await (fromHand ? player : event.target).draw();
		},
		check(card) {
			const player = get.player();
			if (get.subtype(card) === "equip2" && player.hp <= 1 && get.value(card, player) > 0) return 0;
			return get.position(card) === "h" ? 9 : 6 - get.value(card, player);
		},
		ai: { order: 9, result: { target: 1 } },
	},
	gz_guzheng: {
		audio: "guzheng",
		usable: 1,
		trigger: { global: "loseAfter" },
		filter(event, player) {
			if (event.player === player || event.type !== "discard") return false;
			const cards = event.cards?.filter(card => get.position(card, true) === "d") || [];
			return cards.length >= 2;
		},
		async cost(event, trigger, player) {
			const cards = trigger.cards.filter(card => get.position(card, true) === "d");
			const result = await player.chooseButton(["固政：选择一张牌交给" + get.translation(trigger.player) + "，然后可获得其余至多三张牌", cards])
				.set("manualConfirm", true).set("ai", button => 10 - get.value(button.link, get.player())).forResult();
			if (result.bool) event.result = { bool: true, cost_data: result.links[0] };
		},
		async content(event, trigger, player) {
			const given = event.cost_data;
			await trigger.player.gain(given, "gain2");
			const rest = trigger.cards.filter(card => card !== given && get.position(card, true) === "d");
			if (!rest.length) return;
			const picked = await player.chooseButton(["固政：获得其余至多三张牌", rest], [1, Math.min(3, rest.length)])
				.set("ai", button => get.value(button.link, get.player())).forResult();
			if (picked.bool) await player.gain(picked.links, "gain2");
		},
	},
	gz_shuishan: {
		audio: "shuishan",
		enable: "phaseUse",
		usable: 1,
		filter: (_event, player) => game.hasPlayer(target => player.canCompare(target)),
		filterTarget: (_card, player, target) => player.canCompare(target),
		async content(event, _trigger, player) {
			const target = event.target;
			const won = await player.chooseToCompare(target, compareCard).forResult();
			if (!won || won.cancelled || (!won.tie && !won.winner)) return;
			// 平点时按发起者没赢结算。
			const winner = won.tie ? target : won.winner;
			const loser = winner === player ? target : player;
			const need = Math.min(5, winner.countCards("h")) - loser.countCards("h");
			if (need > 0) await loser.draw(need);
			else if (loser.isDamaged()) await loser.recover();
		},
		ai: { order: 5, result: { target: shuishanTarget } },
	},
	gz_roufu: {
		trigger: { target: "useCardToTargeted" },
		filter(event, player) {
			return event.player !== player && !event.player.isFriendOf(player) && event.targets?.length === 1 && get.tag(event.card, "damage");
		},
		async content(_event, trigger, player) {
			player.addTempSkill("gz_roufu_count");
			player.storage.gz_roufu_count = (player.storage.gz_roufu_count || 0) + 1;
			const source = trigger.player;
			await source.draw();
			if (source.countCards("he") < player.storage.gz_roufu_count) return;
			await source.chooseToGive(player, "he", player.storage.gz_roufu_count, true, `柔服：交给${get.translation(player)}${player.storage.gz_roufu_count}张牌`);
		},
		subSkill: {
			count: {
				charlotte: true,
				onremove: true,
			},
		},
	},

	// gz_lvbu
	gz_wushuang: {
		audio: "wushuang",
		audioname2: {
			gz_lvlingqi: "wushuang_lvlingqi",
		},
		locked: true,
		group: ["wushuang1", "wushuang2"],
		preHidden: ["wushuang1", "wushuang2", "gz_wushuang"],
		trigger: { player: "useCard1" },
		filter(event, player) {
			if (event.card.name != "juedou" || !event.card.isCard) {
				return false;
			}
			if (event.targets) {
				if (
					game.hasPlayer(function (current) {
						return !event.targets.includes(current) && lib.filter.targetEnabled2(event.card, player, current);
					})
				) {
					return true;
				}
			}
			return false;
		},
		async cost(event, trigger, player) {
			const num = game.countPlayer(current => !trigger.targets.includes(current) && lib.filter.targetEnabled2(trigger.card, player, current));

			event.result = await player
				.chooseTarget("无双：是否为" + get.translation(trigger.card) + "增加" + (num > 1 ? "至多两个" : "一个") + "目标？", [1, Math.min(2, num)], (card, player, target) => {
					const trigger = get.event().getTrigger();
					const cardx = trigger.card;
					return !trigger.targets.includes(target) && lib.filter.targetEnabled2(cardx, player, target);
				})
				.set("ai", target => {
					const player = get.event().player;
					const card = get.event().getTrigger().card;
					return get.effect(target, card, player, player);
				})
				.setHiddenSkill("gzwushuang")
				.forResult();

			if (event.result.bool && player != game.me && !player.isOnline()) {
				await game.delayx();
			}
		},
		logTarget: "targets",
		async content(event, trigger, player) {
			const targets = event.targets.sortBySeat();
			trigger.targets.addArray(targets);
		},
	},

	// gz_yuanshao
	gz_luanji: {
		audio: "luanji",
		enable: "phaseUse",
		viewAs: {
			name: "wanjian",
		},
		filterCard(card, player) {
			if (!player.storage.gz_luanji) {
				return true;
			}
			return !player.storage.gz_luanji.includes(get.suit(card));
		},
		selectCard: 2,
		position: "hs",
		filter(event, player) {
			return (
				player.countCards("hs", function (card) {
					return !player.storage.gz_luanji || !player.storage.gz_luanji.includes(get.suit(card));
				}) > 1
			);
		},
		check(card) {
			const player = get.player();
			const targets = game.filterPlayer(current => player.canUse("wanjian", current) ?? false);
			let num = 0;
			for (let i = 0; i < targets.length; i++) {
				let eff = get.sgn(get.effect(targets[i], { name: "wanjian" }, player, player));
				if (targets[i].hp == 1) {
					eff *= 1.5;
				}
				num += eff;
			}
			if (!player.needsToDiscard(-1)) {
				if (targets.length >= 7) {
					if (num < 2) {
						return 0;
					}
				} else if (targets.length >= 5) {
					if (num < 1.5) {
						return 0;
					}
				}
			}
			return 6 - get.value(card);
		},
		group: ["gz_luanji_count", "gz_luanji_reset", "gz_luanji_respond"],
		subSkill: {
			reset: {
				trigger: {
					player: "phaseAfter",
				},
				silent: true,
				filter(event, player) {
					return player.storage.gz_luanji ? true : false;
				},
				async content(event, trigger, player) {
					delete player.storage.gz_luanji;
				},
				sub: true,
				forced: true,
				popup: false,
			},
			count: {
				trigger: {
					player: "useCard",
				},
				silent: true,
				filter(event) {
					return event.skill == "gz_luanji";
				},
				async content(event, trigger, player) {
					if (!player.storage.gz_luanji) {
						player.storage.gz_luanji = [];
					}
					for (let i = 0; i < trigger.cards.length; i++) {
						player.storage.gz_luanji.add(get.suit(trigger.cards[i]));
					}
				},
				sub: true,
				forced: true,
				popup: false,
			},
			respond: {
				trigger: {
					global: "respond",
				},
				silent: true,
				filter(event) {
					if (event.player.isUnseen()) {
						return false;
					}
					// @ts-expect-error 类型系统未来可期
					return event.getParent(2).skill == "gz_luanji" && event.player.isFriendOf(_status.currentPhase);
				},
				async content(event, trigger, player) {
					await trigger.player.draw();
				},
				sub: true,
				forced: true,
				popup: false,
			},
		},
	},

	// gz_yanwen
	gz_shuangxiong: {
		audio: "shuangxiong",
		subfrequent: ["tiandu"],
		group: ["gz_shuangxiong_effect", "gz_shuangxiong_tiandu"],
		subSkill: {
			effect: {
				audio: "shuangxiong1",
				inherit: "shuangxiong1",
				async content(event, trigger, player) {
					player.judge().set("callback", get.info("gz_shuangxiong").subSkill?.effect.callback);
					trigger.changeToZero();
				},
				async callback(event, trigger, player) {
					player.addTempSkill("shuangxiong2");
					player.markAuto("shuangxiong2", [event.judgeResult.color]);
				},
			},
			tiandu: {
				audio: "shuangxiong",
				inherit: "tiandu",
				filter(event, player) {
					// @ts-expect-error 类型系统未来可期
					return _status.currentPhase == player && get.info("tiandu").filter(event, player);
				},
			},
		},
	},

	// gz_jiaxu
	/** @type {Skill} */
	gz_weimu: {
		audio: "weimu",
		trigger: {
			target: "useCardToTarget",
			player: "addJudgeBefore",
		},
		forced: true,
		priority: 15,
		preHidden: true,
		check(event, player) {
			return event.name == "addJudge" || (event.card.name != "chiling" && get.effect(event.target, event.card, event.player, player) < 0);
		},
		filter(event, player) {
			if (event.name == "addJudge") {
				return get.color(event.card) == "black";
			}
			return get.type(event.card, null, false) == "trick" && get.color(event.card) == "black";
		},
		async content(event, trigger, player) {
			if (trigger.name == "addJudge") {
				trigger.cancel(undefined, undefined, undefined);
				const owner = get.owner(trigger.card);
				if (owner?.getCards("hej").includes(trigger.card)) {
					await owner.lose(trigger.card, ui.discardPile);
				} else {
					await game.cardsDiscard(trigger.card);
				}
				game.log(trigger.card, "进入了弃牌堆");
			} else {
				// @ts-expect-error 类型系统未来可期
				trigger.getParent()?.targets.remove(player);
			}
		},
		ai: {
			effect: {
				target(card, player, target, current) {
					if (get.type(card, "trick") == "trick" && get.color(card) == "black") {
						return "zeroplayertarget";
					}
				},
			},
		},
	},

	// gz_caiwenji
	/** @type {Skill} */
	gz_duanchang: {
		audio: "duanchang",
		trigger: {
			player: "die",
		},
		forced: true,
		forceDie: true,
		filter(event, player) {
			return event.source && event.source.isIn() && event.source != player && (event.source.hasMainCharacter() || event.source.hasViceCharacter());
		},
		logTarget: "source",
		async content(event, trigger, player) {
			const main = trigger.source.hasMainCharacter();
			const vice = trigger.source.hasViceCharacter();

			/** @type {Partial<Result>} */
			let result;
			if (!vice) {
				result = { control: "主将" };
			} else if (!main) {
				result = { control: "副将" };
			} else {
				result = await player
					// @ts-expect-error 类型系统未来可期
					.chooseControl("主将", "副将", () => get.event().choice)
					.set("prompt", "令" + get.translation(trigger.source) + "失去一张武将牌的所有技能")
					.set("forceDie", true)
					.set(
						"choice",
						(() => {
							let rank = get.guozhanRemovalCost(trigger.source, 0, player) - get.guozhanRemovalCost(trigger.source, 1, player);
							if (rank == 0) {
								rank = Math.random() > 0.5 ? 1 : -1;
							}
							return rank * attitudeOf(player, trigger.source) > 0 ? "副将" : "主将";
						})()
					)
					.forResult();
			}

			let skills;
			if (result.control == "主将") {
				trigger.source.showCharacter(0);
				broadcastAll(player => {
					player.node.avatar.classList.add("disabled");
				}, trigger.source);
				skills = lib.character[trigger.source.name][3];
				game.log(trigger.source, "失去了主将技能");
			} else {
				trigger.source.showCharacter(1);
				broadcastAll(player => {
					player.node.avatar2.classList.add("disabled");
				}, trigger.source);
				skills = lib.character[trigger.source.name2][3];
				game.log(trigger.source, "失去了副将技能");
			}
			const list = [];
			for (let i = 0; i < skills.length; i++) {
				list.add(skills[i]);
				const info = lib.skill[skills[i]];
				if (info.charlotte) {
					list.splice(i--);
					continue;
				}
				if (typeof info.derivation == "string") {
					list.add(info.derivation);
				} else if (Array.isArray(info.derivation)) {
					list.addArray(info.derivation);
				}
			}
			trigger.source.removeSkill(list);
			trigger.source.syncSkills();
			player.line(trigger.source, "green");
		},
		ai: {
			threaten(player, target) {
				if (target.hp == 1) {
					return 0.2;
				}
				return 1.5;
			},
			effect: {
				target(card, player, target, current) {
					if (!target.hasFriend()) {
						return;
					}
					if (target.hp <= 1 && get.tag(card, "damage")) {
						return [1, 0, 0, -2];
					}
				},
			},
		},
	},

	// gz_kongrong
	/** @type {Skill} */
	gz_mingshi: {
		audio: "mingshi",
		trigger: { player: "damageBegin3" },
		forced: true,
		preHidden: true,
		filter(event, player) {
			return event.num > 0 && event.source && event.source.isUnseen(2);
		},
		async content(event, trigger, player) {
			trigger.num--;
		},
		ai: {
			effect: {
				target(card, player, target) {
					if (player.hasSkillTag("jueqing", false, target)) {
						return;
					}
					if (!player.isUnseen(2)) {
						return;
					}
					var num = get.tag(card, "damage");
					if (num) {
						if (num > 1) {
							return 0.5;
						}
						return 0;
					}
				},
			},
		},
	},

	// gz_tianfeng
	gz_suishi: {
		audio: "suishi",
		locked: true,
		forced: true,
		preHidden: ["gz_suishi_draw", "gz_suishi_lose"],
		group: ["gz_suishi_draw", "gz_suishi_lose"],
		/** @type {Record<string, Skill>} */
		subSkill: {
			draw: {
				audio: "suishi1.mp3",
				trigger: {
					global: "dying",
				},
				forced: true,
				filter(event, player) {
					return event.player != player && event.parent?.name == "damage" && event.parent.source && event.parent.source.isFriendOf(player);
				},
				async content(_event, _trigger, player) {
					await player.draw();
				},
			},
			lose: {
				audio: "suishi2.mp3",
				trigger: {
					global: "dieAfter",
				},
				check() {
					return false;
				},
				forced: true,
				filter(event, player) {
					return event.player.isFriendOf(player);
				},
				async content(_event, _trigger, player) {
					const result = player.countDiscardableCards(player, "h") ? await player.chooseBool("随势：弃置所有手牌，或点取消失去1点体力").forResult() : { bool: false };
					if (result.bool) {
						await player.modedDiscard(player.getCards("h"));
					} else {
						await player.loseHp();
					}
				},
			},
		},
	},

	// gz_panfeng
	/** @type {Skill} */
	gz_kuangfu: {
		audio: "kuangfu",
		trigger: {
			player: "useCardToPlayered",
		},
		preHidden: true,
		logTarget: "target",
		filter(event, player) {
			return event.card.name == "sha" && player.isPhaseUsing() && !player.hasSkill("gz_kuangfu_extra") && event.target.countGainableCards(player, "e") > 0;
		},
		check(event, player) {
			if (
				get.attitude(player, event.target) > 0 ||
				!event.target.hasCard(function (card) {
					return lib.filter.canBeGained(card, player, event.target) && get.value(card, event.target) > 0;
				}, "e")
			) {
				return false;
			}
			return true;
		},
		async content(event, trigger, player) {
			// @ts-expect-error 类型系统未来可期
			trigger.getParent()._gz_kuangfued = true;
			await player.gainPlayerCard(trigger.target, "e", true);
			player.addTempSkill("gz_kuangfu_extra", "phaseUseAfter");
		},
		subSkill: {
			extra: {
				trigger: { player: "useCardAfter" },
				charlotte: true,
				forced: true,
				filter(event, player) {
					return (
						// @ts-expect-error 类型系统未来可期
						event._gz_kuangfued && !player.hasHistory("sourceDamage", evt => evt.card && event.card) && player.countCards("h") > 0
					);
				},
				async content(event, trigger, player) {
					await player.chooseToDiscard("h", 2, true);
				},
			},
		},
	},

	// gz_zoushi
	/** @type {Skill} */
	gz_huoshui: {
		audio: 2,
		forced: true,
		global: "gz_huoshui_mingzhi",
		trigger: { player: "useCardToTargeted" },
		preHidden: true,
		filter(event, player) {
			return (event.card.name == "sha" || event.card.name == "wanjian") && event.target.isUnseen(2) && event.target.isEnemyOf(player);
		},
		logTarget: "target",
		async content(event, trigger, player) {
			const target = trigger.target;
			target.addTempSkill("gz_huoshui_norespond");
			target.markAuto("gz_huoshui_norespond", [trigger.card]);
		},

		subSkill: {
			norespond: {
				charlotte: true,
				trigger: { global: "useCardEnd" },
				onremove: true,
				forced: true,
				popup: false,
				silent: true,
				firstDo: true,
				filter(event, player) {
					return player.getStorage("gz_huoshui_norespond").includes(event.card);
				},
				async content(event, trigger, player) {
					player.unmarkAuto("gz_huoshui_norespond", [trigger.card]);
					if (!player.storage.gz_huoshui_norespond.length) {
						player.removeSkill("gz_huoshui_norespond");
					}
				},
				mod: {
					cardEnabled(card) {
						if (card.name == "shan") {
							return false;
						}
					},
					cardRespondable(card) {
						if (card.name == "shan") {
							return false;
						}
					},
				},
			},
			mingzhi: {
				ai: {
					nomingzhi: true,
					skillTagFilter(player) {
						// @ts-expect-error 类型系统未来可期
						if (_status.currentPhase && _status.currentPhase != player && _status.currentPhase.hasSkill("gz_huoshui")) {
							return true;
						}
						return false;
					},
				},
			},
		},
	},
	/** @type {Skill} */
	qingcheng: {
		audio: 2,

		subSkill: {
			ai: {
				ai: {
					effect: {
						target(card) {
							if (get.tag(card, "damage")) {
								return 2;
							}
						},
					},
				},
			},
		},
	},
	/** @type {Skill} */
	gz_qingcheng: {
		audio: "qingcheng",
		enable: "phaseUse",
		filter(event, player) {
			return (
				player.countCards("he", { color: "black" }) > 0 &&
				game.hasPlayer(function (current) {
					return current != player && !current.isUnseen(2);
				})
			);
		},
		filterCard: {
			color: "black",
		},
		position: "he",
		filterTarget(card, player, target) {
			if (target == player) {
				return false;
			}
			return !target.isUnseen(2);
		},
		check(card) {
			return 6 - get.value(card, get.event().player);
		},
		async content(event, trigger, player) {
			await chooseToHide(event.target);

			if (get.type(event.cards[0]) != "equip") {
				return;
			}

			const result = await player
				.chooseTarget("是否暗置一名武将牌均为明置的角色的一张武将牌？", (card, player, target) => {
					return target != player && !target.isUnseen(2);
				})
				.set("ai", target => {
					return -get.attitude(_status.event.player, target);
				})
				.forResult();

			if (result.bool && result.targets && result.targets.length) {
				player.line(result.targets[0], "green");
				await chooseToHide(result.targets[0]);
			}

			return;

			/**
			 * @param {PlayerGuozhan} target
			 */
			async function chooseToHide(target) {
				/** @type {Partial<Result>} */
				let result;

				if (get.is.jun(target)) {
					result = { control: "副将" };
				} else {
					let choice = "主将";
					const skills = lib.character[target.name2][3];
					for (var i = 0; i < skills.length; i++) {
						var info = get.info(skills[i]);
						if (info && info.ai && info.ai.maixie) {
							choice = "副将";
							break;
						}
					}
					if (get.character(target.name, 3).includes("buqu")) {
						choice = "主将";
					} else if (get.character(target.name2, 3).includes("buqu")) {
						choice = "副将";
					}
					result = await player
						.chooseControl("主将", "副将", () => {
							// @ts-expect-error 类型系统未来可期
							return _status.event.choice;
						})
						.set("prompt", "暗置" + get.translation(event.target) + "的一张武将牌")
						.set("choice", choice)
						.forResult();
				}

				if (result.control == "主将") {
					target.hideCharacter(0);
				} else {
					target.hideCharacter(1);
				}
				target.addTempSkill("qingcheng_ai");
			}
		},
		ai: {
			order: 8,
			result: {
				target(player, target) {
					if (target.hp <= 0) {
						return -5;
					}
					if (player.getStat().skill.gz_qingcheng) {
						return 0;
					}
					if (!target.hasSkillTag("maixie")) {
						return 0;
					}
					if (get.attitude(player, target) >= 0) {
						return 0;
					}
					if (
						player.hasCard(function (card) {
							// ?????
							return get.tag(card, "damage") && player.canUse(card, target, true, true);
						}, undefined)
					) {
						if (target.maxHp > 3) {
							return -0.5;
						}
						return -1;
					}
					return 0;
				},
			},
		},
	},
};

// A stranded last Sha can be played immediately by the next public ally.
// Use only the visible candidates, never assume that an ally holds another Sha.
function relayLastSha(player, card, ally) {
	if (!player || player.countCards("h") !== 1 || !card || get.name(card, player) !== "sha") return false;
	const next = player.getNext();
	if (!next || (ally && next !== ally) || next.isUnseen() || !player.isFriendOf(next) ||
		!hasActionWindow(next) ||
		next.hasSkillTag("nogain") || player.getStorage("gz_rende_targeted").includes(next)) return false;
	const foes = game.players.filter(p => p !== player && p !== next && !p.isUnseen() && !player.isFriendOf(p));
	if (foes.some(p => player.canUse(card, p) && get.effect(p, card, player, player) > 0)) return false;
	const attack = { name: "sha", isCard: true, nature: get.nature(card, player) };
	return foes.some(p => next.canUse(attack, p) && get.effect(p, attack, next, player) > 0);
}

// Consider converting a red dodge only for a legal follow-up. Preserve it at
// one HP and defer to the same public defense and retaliation checks as Sha.
function canFinishWithDodge(player, card) {
	if (!player || player.hp <= 1 || _status.currentPhase !== player || get.name(card, player) !== "shan" ||
		!player.getHistory("useCard", e => e.card.name === "sha").length) return false;
	const attack = { name: "sha", isCard: true, cards: [card] };
	return game.players.some(p => {
		if (p === player || p.hp !== 1 || p.isUnseen() || player.isFriendOf(p) || !player.canUse(attack, p, true, true)) return false;
		const engine = get.effect(p, attack, player, player);
		const plan = engine > 0 && get.guozhanFocus(player, p, { card: attack, engine });
		return plan && plan.parts.elimination > 0 && plan.score > 0 && !plan.goal.preserve;
	});
}
