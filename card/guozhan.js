import { availableTricks, buchenCards, buchenRules, buchenCardText, factionEffect } from "./buchen.js";
import { lib, game, ui, get, ai, _status } from "noname";
game.import("card", function () {
	return {
		name: "guozhan",
		connect: true,
		card: {
			...buchenCards,
			zhaoshu: {
				availableTricks,
				audio: true,
				mode: ["guozhan"],
				bingzhu: ["刘协", "刘宏", "袁术", "司马炎"],
				fullskin: true,
				type: "special",
				enable: true,
				toself: true,
				selectTarget: -1,
				filterTarget: (_card, player, target) => player === target && !player.getExpansions("zhaoshu_skill").length,
				factionTricks: [
					["spade", 12, "gz_haolingtianxia", "wei"],
					["diamond", 1, "gz_kefuzhongyuan", "shu"],
					["heart", 1, "gz_guguoanbang", "wu"],
					["club", 12, "gz_wenheluanwu", "qun"],
					["spade", 13, "gz_dangguzhihuo", "han"],
					["diamond", 13, "gz_sihaiguiping", "jin"],
				],
				async content(event) {
					const cards = event.cards.filter(card => ["o", "d"].includes(get.position(card, true)));
					if (!cards.length || !event.target.isIn()) return;
					const next = event.target.addToExpansion(cards, "gain2");
					next.gaintag.add("zhaoshu_skill");
					await next;
					event.target.addSkill("zhaoshu_skill");
					game.addGlobalSkill("zhaoshu_global");
				},
				ai: { order: 12, value: 9, result: { target: 1 } },
			},
			gz_han_chixiao: {
				audio: false,
				fullskin: true,
				cardimage: "gz_han_chixiao",
				mode: ["guozhan"],
				type: "equip",
				subtype: "equip1",
				distance: { attackFrom: -2 },
				skills: ["gz_han_chixiao_skill"],
				ai: { equipValue: 6 },
			},
			gz_haolingtianxia: {
				destroy: "discardPile",
				audio: true,
				mode: ["guozhan"],
				fullskin: true,
				type: "trick",
				enable: true,
				filterTarget(card, player, target) {
					return !target.isMinHp();
				},
				async content(event, trigger, player) {
					const target = event.target,
						judge = get.mode() == "guozhan" ? "identity" : "group";
					if (!target.isIn()) {
						return;
					}
					const str = get.translation(target);
					const card = new lib.element.VCard({ name: "sha", isCard: true });
					const targets = game
						.filterPlayer(current => {
							return current != target;
						})
						.sortBySeat();
					for (const current of targets) {
						if (!target.isIn()) {
							return;
						}
						if (!current || !current.isIn() || current.hasSkill("diaohulishan")) {
							continue;
						}
						let choiceList = ["弃置一张牌，视为对" + str + "使用一张【杀】", "弃置" + str + "一张牌"],
							choices = ["出杀", "弃牌", "cancel2"];
						if (factionEffect(event, current, "wei")) {
							choiceList[0] = choiceList[0].slice(6);
							choiceList[1] = "获得" + choiceList[1].slice(2);
							choices[1] = "得牌";
						}
						if (!current.canUse(card, target, false) || (!factionEffect(event, current, "wei") && !current.countDiscardableCards(current, "h"))) {
							choiceList[0] = '<span style="opacity:0.5">' + choiceList[0] + "</span>";
							choices.remove("出杀");
						}
						if (!target.countCards("he")) {
							choiceList[1] = '<span style="opacity:0.5">' + choiceList[1] + "</span>";
							choices.remove(factionEffect(event, current, "wei") ? "得牌" : "弃牌");
						}
						if (choices.length > 1) {
							const { control } = await current
								.chooseControl(choices)
								.set("prompt", "号令天下：请选择其中一项")
								.set("target", target)
								.set("ai", () => {
									const player = get.event().player,
										target = get.event().target,
										choices = get.event().controls;
									const guohe = new lib.element.VCard({ name: "guohe_copy2" }),
										shunshou = new lib.element.VCard({ name: "shunshou_copy2" }),
										sha = new lib.element.VCard({ name: "sha" });
									const num = Math.max(0, choices.includes("弃牌") ? get.effect(target, guohe, player) : 0, choices.includes("得牌") ? get.effect(target, shunshou, player) : 0);
									if (choices.includes("出杀") && get.effect(player, guohe, player) + get.effect(target, sha, player) > num) {
										return "出杀";
									}
									if (choices.includes("得牌") && num > 0) {
										return "得牌";
									}
									if (choices.includes("弃牌") && num > 0) {
										return "弃牌";
									}
									return "cancel2";
								})
								.forResult();
							if (control != "cancel2") {
								if (control == "出杀") {
									if (!factionEffect(event, current, "wei")) {
										await current.chooseToDiscard("h", true);
									}
									await current.useCard(card, target, false);
								} else {
									await current[factionEffect(event, current, "wei") ? "gainPlayerCard" : "discardPlayerCard"](target, true, "he").set("boolline", true);
								}
							}
						}
					}
				},
				ai: {
					order: 6,
					value: 9,
					useful: 6,
					tag: {
						damage: 1,
						discard: 1,
						loseCard: 1,
					},
					result: {
						target(player, target) {
							return -1.5 * (game.countPlayer() - 1);
						},
					},
				},
			},
			gz_kefuzhongyuan: {
				destroy: "discardPile",
				audio: true,
				mode: ["guozhan"],
				fullskin: true,
				type: "trick",
				enable: true,
				filterTarget: true,
				selectTarget: [1, Infinity],
				async content(event, trigger, player) {
					const target = event.target,
						judge = get.mode() == "guozhan" ? "identity" : "group";
					let p1 = "请选择【杀】的目标",
						p2 = "或点击「取消」摸一张牌";
					if (factionEffect(event, target, "shu")) {
						p1 += "（伤害+1）";
						p2 = "或点击「取消」摸两张牌";
					}
					const next = target.chooseUseTarget("sha", p1, p2, false);
					if (factionEffect(event, target, "shu")) {
						next.set("oncard", function () {
							_status.event.baseDamage++;
						});
					}
					const result = await next.forResult();
					if (!result.bool) {
						target.draw(factionEffect(event, target, "shu") ? 2 : 1);
					}
				},
				ai: {
					wuxie(target, card, player, viewer) {
						if (get.mode() == "guozhan") {
							if (!_status._aozhan) {
								if (!player.isMajor()) {
									if (!viewer.isMajor()) {
										return 0;
									}
								}
							}
						}
					},
					order: 4,
					value: 9,
					useful: 6,
					tag: {
						gain: 1,
					},
					result: { target: 1.5 },
				},
			},
			gz_guguoanbang: {
				destroy: "discardPile",
				audio: true,
				mode: ["guozhan"],
				fullskin: true,
				type: "trick",
				enable: true,
				selectTarget: -1,
				toself: true,
				filterTarget(card, player, target) {
					return target == player;
				},
				modTarget: true,
				async content(event, trigger, player) {
					const { target } = event,
						judge = get.mode() == "guozhan" ? "identity" : "group";
					await target.draw(8);
					if (!target.countDiscardableCards(target, "h")) {
						return;
					}
					const targets = game.filterPlayer(current => current != target && current[judge] == "wu");
					const result = await target
						.chooseToDiscard("请弃置至少六张手牌", [6, target.countCards("h")], true, "h", "allowChooseAll")
						.set("ai", card => {
							const { player, targetx } = get.event();
							if (2 * ui.selected.targets >= targetx.filter(current => get.attitude(player, current) > 0).length) {
								return 0;
							}
							return 6 - get.value(card);
						})
						.set("targetx", targets)
						.forResult();
					if (!factionEffect(event, target, "wu") || !result.cards?.someInD("d")) {
						return;
					}
					const give_cards = result.cards.filterInD("d");
					while (targets.length && give_cards.length) {
						let result;
						result = await target
							.chooseButton(["是否将弃置的牌交给其他吴势力角色？", give_cards], [1, 2])
							.set("ai", button => {
								const { player, targetx, cards } = get.event();
								const { link } = button;
								if (targetx.some(current => get.attitude(player, current) > 0)) {
									return get.value(link);
								}
								if (!ui.selected.buttons.length && get.name(link) == "du" && targetx.some(current => get.attitude(player, current) < 0 && !current.hasSkillTag("nodu"))) {
									return 1;
								}
								return 0;
							})
							.set("targetx", targets)
							.set("cards", give_cards)
							.forResult();
						if (result?.bool && result?.links?.length) {
							const { links } = result;
							result = await target
								.chooseTarget(true, `选择获得${get.translation(links)}的角色`, (card, player, target) => {
									return get.event().targetx.includes(target);
								})
								.set("targetx", targets)
								.set("ai", target => {
									const { player, toEnemy } = get.event();
									let att = get.attitude(player, target);
									if (toEnemy) {
										if (target.hasSkillTag("nodu")) {
											return 0;
										}
										return 1 - att;
									}
									if (att < 3) {
										return 0;
									}
									if (target.hasSkillTag("nogain")) {
										att /= 10;
									}
									return Math.max(0.1, att / Math.sqrt(1 + target.countCards("h")));
								})
								.set("toEnemy", get.name(links[0]) == "du")
								.forResult();
							if (result?.bool && result?.targets?.length) {
								const [current] = result.targets;
								target.line(current, "green");
								targets.remove(current);
								give_cards.removeArray(links);
								const next = current.gain(links, "gain2");
								next.giver = target;
								await next;
							} else {
								break;
							}
						} else {
							break;
						}
					}
				},
				ai: {
					wuxie(target, card, player, viewer) {
						if (get.mode() == "guozhan") {
							if (!_status._aozhan) {
								if (!player.isMajor()) {
									if (!viewer.isMajor()) {
										return 0;
									}
								}
							}
						}
					},
					order: 8,
					value: 9,
					useful: 6,
					tag: {
						draw: 8,
						loseCard: 6,
						discard: 6,
					},
					result: {
						target(player, target) {
							const judge = get.mode() == "guozhan" ? "identity" : "group";
							if (target[judge] !== "wu") {
								return 3;
							}
							return Math.max(3, Math.min(8, 2 * game.countPlayer(current => current[judge] == "wu")));
						},
					},
				},
			},
			gz_wenheluanwu: {
				destroy: "discardPile",
				audio: true,
				mode: ["guozhan"],
				fullskin: true,
				type: "trick",
				enable: true,
				filterTarget: true,
				selectTarget: -1,
				ignoreTarget(card, player, target) {
					return target.countCards("h") == 0;
				},
				async content(event, trigger, player) {
					const target = event.target,
						judge = get.mode() == "guozhan" ? "identity" : "group";
					if (!target.countCards("h") || !player.isIn()) {
						return;
					} else {
						await target.showHandcards();
					}
					const str = get.translation(target);
					const result = await player
						.chooseControl()
						.set("prompt", "文和乱武：请选择一项")
						.set("qunBonus", factionEffect(event, target, "qun"))
						.set("choiceList", ["令" + str + "弃置两张类型不同的手牌", "弃置" + str + "的一张手牌"])
						.set("ai", () => {
							let target = _status.event.getParent().target,
								hs = target.getCards("h"),
								type = [],
								att = get.attitude(_status.event.player, target);
							if (hs.length < 2) {
								return att > 0 ? 1 : 0;
							}
							hs.forEach(i => {
								type.add(get.type2(i, target));
							});
							if (!get.event().qunBonus) {
								if (Boolean(att > 0) === Boolean(type.length > 1)) {
									return 1;
								}
								return 0;
							}
							if (type.length < 2 || target.hp < 3) {
								return att > 0 ? 1 : 0;
							}
							if (hs.length === 2) {
								return att > 0 ? 0 : 1;
							}
							return att > 0 ? 1 : 0;
						})
						.forResult();
					let result2;
					if (result.index == 0) {
						let list = [],
							hs = target.getCards("h");
						for (let i of hs) {
							if (lib.filter.cardDiscardable(i, target, "gz_wenheluanwu")) {
								list.add(get.type2(i, target));
							}
							if (list.length > 1) {
								break;
							}
						}
						if (list.length > 1) {
							result2 = await target
								.chooseToDiscard("h", true, "请弃置两张类型不同的手牌", 2, function (card, player) {
									if (!ui.selected.cards.length) {
										return true;
									}
									return get.type2(card, target) != get.type2(ui.selected.cards[0], target);
								})
								.set("complexCard", true)
								.forResult();
						} else if (list.length == 1) {
							result2 = await target.chooseToDiscard("h", true).forResult();
						} else {
							return;
						}
					} else {
						result2 = await player.discardPlayerCard(target, "h", true, "visible").forResult();
					}
					if (factionEffect(event, target, "qun") && target.isIn() && !target.countCards("h") && result2.bool) {
						await target.drawTo(target.hp);
					}
				},
				ai: {
					order: 6,
					value: 10,
					useful: 6,
					tag: {
						discard: 1.5,
						loseCard: 1.5,
					},
					result: { target: -1.5 },
				},
			},
			liulongcanjia: {
				audio: false,
				mode: ["guozhan"],
				bingzhu: ["曹操"],
				fullskin: true,
				type: "equip",
				subtype: "equip6",
				subtypes: ["equip3", "equip4"],
				nomod: true,
				nopower: true,
				//unique:true,
				distance: {
					globalFrom: -1,
					globalTo: +1,
				},
				skills: ["liulongcanjia"],
				ai: {
					equipValue(card, player) {
						if (player.countCards("e", { subtype: ["equip3", "equip4"] }) > 1) {
							return 1;
						}
						if (player.hasSkill("gzzongyu")) {
							return 9;
						}
						if (
							game.hasPlayer(function (current) {
								return current.hasSkill("gzzongyu") && get.attitude(player, current) <= 0;
							})
						) {
							return 1;
						}
						return 7.2;
					},
					basic: {
						equipValue: 7.2,
					},
				},
			},
			minguangkai: {
				audio: false,
				mode: ["guozhan"],
				fullskin: true,
				type: "equip",
				subtype: "equip2",
				skills: ["minguangkai_cancel", "minguangkai_link"],
				ai: {
					basic: {
						equipValue: 6,
					},
				},
			},
			dinglanyemingzhu: {
				audio: false,
				mode: ["guozhan"],
				bingzhu: ["孙权"],
				fullskin: true,
				type: "equip",
				subtype: "equip5",
				nomod: true,
				nopower: true,
				loseDelay: false,
				unique: true,
				global: "g_dinglanyemingzhu_ai",
				skills: ["dinglanyemingzhu_skill"],
				ai: {
					equipValue(card, player) {
						if (player.hasSkill("jubao")) {
							return 8;
						}
						if (player.hasSkill("gz_zhiheng")) {
							return 6;
						}
						if (
							game.hasPlayer(function (current) {
								return current.hasSkill("jubao") && get.attitude(player, current) <= 0;
							})
						) {
							return 0;
						}
						return 7;
					},
					basic: {
						equipValue: 6.5,
					},
				},
				onLose() {
					if (player.getStat().skill.dinglanyemingzhu_skill) {
						delete player.getStat().skill.dinglanyemingzhu_skill;
					}
				},
			},
			feilongduofeng: {
				audio: false,
				mode: ["guozhan"],
				bingzhu: ["刘备"],
				fullskin: true,
				type: "equip",
				subtype: "equip1",
				nomod: true,
				nopower: true,
				unique: true,
				global: "g_feilongduofeng_ai",
				distance: { attackFrom: -1 },
				skills: ["feilongduofeng", "feilongduofeng3"],
				ai: {
					equipValue(card, player) {
						if (player.hasSkill("zhangwu")) {
							return 9;
						}
						if (
							game.hasPlayer(function (current) {
								return current.hasSkill("zhangwu") && get.attitude(player, current) <= 0;
							})
						) {
							return 1;
						}
						return 8;
					},
					basic: {
						equipValue: 7,
					},
				},
			},
			taipingyaoshu: {
				audio: false,
				fullskin: true,
				type: "equip",
				subtype: "equip2",
				bingzhu: ["张角", "庄周"],
				cardcolor: "heart",
				nomod: true,
				nopower: true,
				unique: true,
				global: ["g_taipingyaoshu_ai"],
				skills: ["taipingyaoshu"],
				ai: {
					equipValue(card, player) {
						if (player.hasSkill("wendao")) {
							return 9;
						}
						if (
							game.hasPlayer(function (current) {
								return current.hasSkill("wendao") && get.attitude(player, current) <= 0;
							})
						) {
							return 1;
						}
						return 6;
					},
					basic: {
						equipValue: 6,
					},
				},
				filterLose(card, player) {
					if (player.hasSkillTag("unequip2")) {
						return false;
					}
					return true;
				},
				loseDelay: false,
				onLose() {
					player.addTempSkill("taipingyaoshu_lose");
				},
			},
			jilinqianyi: {
				audio: false,
				mode: ["guozhan"],
				bingzhu: ["司马懿"],
				fullskin: true,
				type: "equip",
				subtype: "equip1",
				nomod: true,
				nopower: true,
				unique: true,
				skills: ["jilinqianyi_skill"],
				ai: {
					equipValue(card, player) {
						if (!player.getDamagedHp()) {
							return 0;
						}
						if (player.hasSkill("gz_shujuan")) {
							return 9;
						}
						if (
							game.hasPlayer(function (current) {
								return current.hasSkill("gz_shujuan") && get.attitude(player, current) <= 0 && player.getDamagedHp();
							})
						) {
							return 1;
						}
						return 4;
					},
					basic: {
						equipValue: 7,
					},
				},
			},
			yuxi: {
				audio: false,
				mode: ["guozhan"],
				bingzhu: ["刘宏", "袁术", "司马炎"],
				fullskin: true,
				type: "equip",
				subtype: "equip5",
				skills: ["yuxi_skill"],
				ai: {
					equipValue: 9,
				},
			},
			xietianzi: {
				audio: true,
				fullskin: true,
				type: "trick",
				enable(card, player, event) {
					if (get.mode() == "guozhan" && !player.isMajor()) {
						return false;
					}
					if (player.hasSkill("xietianzi")) {
						return false;
					}
					if (_status.currentPhase != player) {
						return false;
					}
					var evt = event || _status.event;
					if (evt.name != "chooseToUse") {
						evt = evt.getParent("chooseToUse");
					}
					return evt.type == "phase";
				},
				toself: true,
				filterTarget(card, player, target) {
					return player == target;
				},
				selectTarget: -1,
				content() {
					var evt = _status.event.getParent("phaseUse");
					if (evt && evt.name == "phaseUse") {
						evt.skipped = true;
					}
					target.addTempSkill("xietianzi");
				},
				ai: {
					order: 0.5,
					value: 4,
					useful: 2,
					result: {
						target(player, target) {
							if (target.countCards("h") >= 2) {
								return 1;
							}
							return 0;
						},
					},
				},
			},
			shuiyanqijunx: {
				audio: true,
				fullskin: true,
				type: "trick",
				cardnature: "thunder",
				filterTarget(card, player, target) {
					return target != player && (get.mode() != "guozhan" || ["yingbian", "hanjin", "hanjin_shibei", "free"].includes(_status.mode) || target.countCards("e") > 0);
				},
				enable: true,
				defaultYingbianEffect: "add",
				content() {
					"step 0";
					if (event.card.yingbian_all) {
						target.discard(
							target.getCards("e", function (card) {
								return lib.filter.cardDiscardable(card, target, "shuiyanqijunx");
							})
						);
						target.damage("thunder");
						event.finish();
					} else if (
						!target.countCards("e", function (card) {
							return lib.filter.cardDiscardable(card, target, "shuiyanqijunx");
						})
					) {
						var next = target.damage();
						if (!get.is.single()) {
							game.setNature(next, "thunder", true);
						}
						event.finish();
						return;
					} else {
						target
							.chooseControl("discard_card", "take_damage", function (event, player) {
								let eff = get.damageEffect(player, event.player, player, "thunder");
								if (eff > 0) {
									return "take_damage";
								}
								if (player.hasSkillTag("noe")) {
									return "discard_card";
								}
								if (!eff) {
									return "take_damage";
								}
								if (player.isDamaged() && player.hasCard(card => get.name(card) == "baiyin" && get.recoverEffect(player, player, _status.event.player) > 0, "e")) {
									return "discard_card";
								}
								if (player.hasCard(card => get.value(card, player) <= 0, "e") && !player.hasCard(card => get.value(card, player) > Math.max(7, 12 - player.hp), "e")) {
									return "discard_card";
								}
								if (
									lib.skill.huxinjing.filter(
										{
											player: player,
											card: event.card,
											source: event.player,
											num: 1,
										},
										player
									)
								) {
									return "take_damage";
								}
								if ((player.hp > 2 && player.countCards("e") > 2) || (player.hp > 1 && player.countCards("e") > 3)) {
									return "take_damage";
								}
								return "discard_card";
							})
							.set("prompt", "水淹七军")
							.set("prompt2", "请选择一项：⒈弃置装备区里的所有牌；⒉受到" + get.translation(player) + "造成的1点雷电伤害。");
					}
					"step 1";
					if (result.control == "discard_card") {
						target.discard(
							target.getCards("e", function (card) {
								return lib.filter.cardDiscardable(card, target, "shuiyanqijunx");
							})
						);
					} else {
						var next = target.damage();
						if (!get.is.single()) {
							game.setNature(next, "thunder", true);
						}
					}
					event.finish();
				},
				ai: {
					canLink(player, target, card) {
						if (!target.isLinked() || player.hasSkill("jueqing") || target.hasSkill("gangzhi") || player.hasSkill("gangzhi")) {
							return false;
						}
						let es = target.getCards("e"),
							val = 0;
						if (!es.length) {
							return true;
						}
						for (let i of es) {
							if (i.name == "baiyin" && target.isDamaged() && get.recoverEffect(target)) {
								val += get.value({ name: "tao" }, target);
							} else {
								val -= get.value(i, target);
							}
						}
						if (0.15 * val > 2 * get.sgn(get.damageEffect(target, player, target, "thunder"))) {
							return false;
						}
						return true;
					},
					order: 6,
					value: 4,
					useful: 2,
					tag: {
						damage: 1,
						thunderDamage: 1,
						natureDamage: 1,
						loseCard: 1,
					},
					yingbian(card, player, targets, viewer) {
						if (get.attitude(viewer, player) <= 0) {
							return 0;
						}
						var base = 0;
						if (get.cardtag(card, "yingbian_all")) {
							if (
								targets.filter(function (current) {
									return (
										get.damageEffect(current, player, player, "thunder") > 0 &&
										current.countCards("e", function (card) {
											return get.value(card, current) <= 0;
										}) < 2 &&
										current.countCards("e", function (card) {
											return get.value(card, current) > 0;
										}) > 0
									);
								}).length
							) {
								base += 6;
							}
						}
						if (get.cardtag(card, "yingbian_add")) {
							if (
								game.hasPlayer(function (current) {
									return !targets.includes(current) && lib.filter.targetEnabled2(card, player, current) && get.effect(current, card, player, player) > 0;
								})
							) {
								base += 6;
							}
						}
						return 0;
					},
					result: {
						target(player, target, card, isLink) {
							let es = target.getCards("e"),
								eff = 2 * get.sgn(get.damageEffect(target, player, target, "thunder"));
							if (isLink || !es.length) {
								return eff;
							}
							let val = 0;
							for (let i of es) {
								if (i.name == "baiyin" && target.isDamaged() && get.recoverEffect(target)) {
									val += 6;
								} else {
									val -= get.value(i, target);
								}
							}
							return Math.max(eff, 0.15 * val);
						},
					},
				},
			},
			lulitongxin: {
				fullskin: true,
				audio: true,
				type: "trick",
				enable(card, player) {
					if (get.mode() == "versus") {
						return true;
					}
					return game.hasPlayer(function (current) {
						return current.isMajor();
					});
				},
				mode: ["guozhan", "versus"],
				filterTarget: true,
				recastable: true,
				changeTarget(player, targets) {
					var target = targets[0];
					game.filterPlayer(function (current) {
						if (get.mode() == "versus") {
							return current.isFriendOf(target);
						}
						return current.isMajor() == target.isMajor() && current != target && !current.hasSkill("diaohulishan");
					}, targets);
				},
				content() {
					if (get.mode() == "versus") {
						if (target.isEnemyOf(player)) {
							target.link(true);
						} else if (target.isLinked()) {
							target.draw();
						}
					} else if (target.isLinked()) {
						target.draw();
					} else {
						target.link();
					}
				},
				ai: {
					order: 7.5,
					value: 4,
					useful: 2,
					wuxie: (target, card, player, viewer, status) => {
						if (target.hasSkillTag("noLink") || target.hasSkillTag("nodamage") || target.hasSkillTag("nofire") || target.hasSkillTag("nothunder")) {
							return 0;
						}
						if (get.damageEffect(target, player, viewer, "thunder") >= 0 || get.damageEffect(target, player, viewer, "fire") >= 0) {
							return 0;
						}
						if (target.hp + target.hujia > 2 && target.mayHaveShan(viewer, "use")) {
							return 0;
						}
					},
					result: {
						target(player, target) {
							// 横置角色直接摸牌，即使其不能被横置也要计算摸牌收益。
							if (get.mode() === "guozhan" && target.isLinked()) return 1;
							if (target.hasSkillTag("noLink") || target.hasSkillTag("nodamage")) {
								return 0;
							}
							if (get.mode() == "versus") {
								if (target.isFriendOf(player)) {
									return target.isLinked() ? 1 : 0;
								}
								return target.isLinked() ? 0 : -1;
							}
							// 国战会扩展到整个势力档。已有敌人横置时，不为多连一人送牌。
							if (get.mode() === "guozhan" && target.isEnemyOf(player)) {
								const major = target.isMajor();
								if (game.hasPlayer(other => other.isLinked() && other.isEnemyOf(player) && !other.hasSkill("diaohulishan") && other.isMajor() === major)) return 0;
							}
							return target.isLinked() ? 1 : -1;
						},
					},
				},
			},
			lianjunshengyan: {
				fullskin: true,
				audio: true,
				type: "trick",
				enable(card, player) {
					if (get.mode() == "guozhan") {
						return !player.isUnseen();
					}
					return true;
				},
				mode: ["guozhan", "boss"],
				filterTarget(card, player, target) {
					if (get.mode() == "guozhan") {
						return target != player && target.identity != "unknown" && !target.isFriendOf(player);
					}
					return true;
				},
				selectTarget() {
					return get.mode() == "guozhan" ? 1 : -1;
				},
				changeTarget(player, targets) {
					if (get.mode() == "guozhan") {
						var target = targets[0];
						targets.push(player);
						if (target.identity != "ye") {
							game.filterPlayer(function (current) {
								return target != current && target.isFriendOf(current) && !current.hasSkill("diaohulishan");
							}, targets);
						}
					}
				} /*
				contentBefore:function(){
					if(get.mode()=='guozhan'){
						var evt=event.getParent();
						if(evt&&evt.targets&&evt.targets.includes(player)){
							evt.fixedSeat=true;
							evt.targets.sortBySeat();
							evt.targets.remove(player);
							evt.targets.push(player);
						}
					}
				},*/,
				content() {
					"step 0";
					if (get.mode() != "guozhan") {
						if (player == target) {
							target.draw(game.filterPlayer().length);
						} else {
							target.chooseDrawRecover(true);
						}
						event.finish();
					} else {
						if (target == player) {
							var num = targets.length - 1;
							event.num = num;
							var damaged = target.maxHp - target.hp;
							if (damaged == 0) {
								target.draw(num);
								event.finish();
							} else {
								var list = [];
								for (var i = Math.min(num, damaged); i >= 0; i--) {
									list.push("摸" + (num - i) + "回" + i);
								}
								target.chooseControl(list).set("prompt", "请分配自己的摸牌数和回复量").ai = function () {
									return 0;
								};
							}
						} else {
							target.draw();
						}
					}
					"step 1";
					if (target != player) {
						target.link(false);
					} else if (typeof result.control == "string") {
						var index = result.control.indexOf("回");
						var draw = parseInt(result.control.slice(1, index));
						var recover = parseInt(result.control.slice(index + 1));
						if (draw) {
							target.draw(draw);
						}
						if (recover) {
							target.recover(recover);
						}
					}
				},
				ai: {
					wuxie(target, card, player, viewer) {
						if (get.mode() == "guozhan") {
							if (!_status._aozhan) {
								if (!player.isMajor()) {
									if (!viewer.isMajor()) {
										return 0;
									}
								}
							}
						}
					},
					order: 6,
					value: 4,
					useful: 2,
					result: {
						target(player, target) {
							if (player == target) {
								return 2;
							}
							return 1;
						},
					},
				},
			},
			chiling: {
				fullskin: true,
				audio: true,
				type: "trick",
				enable() {
					return game.hasPlayer(function (current) {
						return current.identity === "unknown";
					});
				},
				mode: ["guozhan"],
				filterTarget(card, player, target) {
					return target.identity === "unknown";
				},
				selectTarget: -1,
				chooseai(_event, player) {
					const { controls } = get.event();
					const reveal = "明置一张武将牌，然后摸一张牌";
					const discard = "弃置一张装备牌";
					const equipment = controls.includes(discard) ? player.getCards("he", card =>
						get.type(card) === "equip" && lib.filter.cardDiscardable(card, player, "chiling")) : [];
					// One ordinary card is worth about four keep-value points.
					const equipCost = Math.min(...equipment.map(card => Math.max(0, get.value(card, player)) / 4));
					const peach = player.hp >= 3 && player.hasCard(card =>
						get.name(card, player) === "tao" && player.canSaveCard(card, player), "h");
					const hpCost = player.hp <= 1 ? Infinity : player.hp === 2 ? 4 : peach ? 1.25 : 3;
					const avoid = equipment.length && equipCost <= hpCost ? discard : "失去1点体力";
					if (!controls.includes(reveal)) return avoid;
					const cost = Math.min(equipCost, hpCost);
					const mustReveal = !Number.isFinite(cost);
					const choice = get.guozhanReveal(player, mustReveal ? [0, 1] : [-1, 0, 1], {
						edict: true, benefit: 1.5 + (mustReveal ? 0 : cost),
					});
					get.event().revealSlot = choice.slot;
					return choice.slot >= 0 ? reveal : avoid;
				},
				async content(event) {
					const { target } = event;
					const use = event.getParent("useCard");
					if (use?.name === "useCard") use.gz_bc_edict = true;
					if (!target.isIn()) return;
					const options = [];
					const slots = [];
					if (!target.hasSkillTag("nomingzhi", false, null, true)) {
						for (const slot of [0, 1]) {
							const name = slot === 0 ? target.name1 : target.name2;
							if (name && target.isUnseen(slot) && game.checkMod(target, name, "unchanged", "guozhanRevealEnabled", target) !== false) slots.push(slot);
						}
					}
					if (slots.length) options.push("明置一张武将牌，然后摸一张牌");
					options.push("失去1点体力");
					if (target.countCards("he", { type: "equip" })) options.push("弃置一张装备牌");
					const choice = target.chooseControl(options).set("prompt", "敕令").set("ai", lib.card.chiling.chooseai);
					const control = (await choice.forResult())?.control;
					if (!target.isIn() || !options.includes(control)) return;
					if (control === "失去1点体力") {
						await target.loseHp();
					} else if (control === "弃置一张装备牌") {
						await target.chooseToDiscard("he", { type: "equip" }, true).set("ai", card => -get.value(card, get.player()));
					} else {
						let slot = slots[0];
						if (slots.length > 1) {
							const result = await target.chooseControl("主将", "副将").set("prompt", "选择要明置的武将牌")
								.set("ai", () => Math.max(0, slots.indexOf(choice.revealSlot))).forResult();
							slot = slots[result?.index];
						}
						if (slot == null || !target.isIn()) return;
						await target.showCharacter(slot);
						if (target.isIn()) await target.draw();
					}
				},
				global: "g_chiling3",
				async finishEdict(owner, card) {
					if (game.hasPlayer(t => t.identity === "unknown") || !owner?.isIn() || lib.inpile.includes("zhaoshu")) return false;
					game.broadcastAll(() => lib.inpile.add("zhaoshu"));
					if (card) await game.cardsGotoSpecial([card]);
					await owner.gain(game.createCard2("zhaoshu", "club", 3), "gain2");
					return true;
				},
				ai: {
					order: 6,
					wuxie(target, _card, _source, viewer, state) {
						if (!target?.isIn()) return 0;
						const group = get.guozhanKnownGroup(viewer, target);
						if (viewer !== target && group === "unknown") return 0;
						if (!get.guozhanLikelyAlly(viewer, target)) return;

						// The responder only sees active skills and public reveal restrictions.
						// The target's own reveal planner uses both generals and its hand.
						const skills = game.expandSkills(target.getSkills().concat(lib.skill.global));
						const banned = skills.some(skill => {
							const ai = lib.skill[skill]?.ai;
							return ai?.nomingzhi === true && ai.skillTagFilter?.(target, "nomingzhi", null) !== false;
						});
						// 雍仪 and 御爵 record the previously shown generals they turned face down.
						const locked = new Set([...target.getStorage("gz_bc_yongyi_hide"), ...target.getStorage("gz_han_yujue_hidden")]);
						const darkSlots = Number(target.isUnseen(0)) + Number(target.isUnseen(1));
						const canReveal = !banned && darkSlots > locked.size;

						const knownHand = viewer === target ? target.getCards("h") : target.getKnownCards(viewer);
						const canDiscard = [...target.getCards("e"), ...knownHand].some(card =>
							get.type(card) === "equip" && lib.filter.cardDiscardable(card, target, "chiling"));
						const hpLoss = target.hp <= 1 ? 5 : target.hp === 2 ? 2 : 1.4;
						let edictValue = canDiscard ? -1 : -hpLoss;
						if (canReveal) {
							const pressure = game.countPlayer(enemy => enemy !== target && enemy.identity !== "unknown"
								&& enemy.identity !== group && enemy.countCards("h") > 0 && enemy.inRange(target));
							const drawValue = target.countCards("h") < target.hp ? 1.25 : 1;
							const concealment = (target.identity === "unknown" ? 0.85 : 0.5) + Math.min(2, pressure * 0.5);
							edictValue = Math.max(edictValue, drawValue - concealment);
						}

						const stock = viewer.countCards("hs", card => get.name(card, viewer) === "wuxie"
							&& lib.filter.cardEnabled(card, viewer, "forceEnable"));
						const reserve = stock > 1 ? 0.65 : 1.2;
						// A visible lookup followed by protection can give observers a faction clue.
						const signal = viewer !== target && viewer.identity !== "unknown" && target.identity === "unknown"
							&& viewer.hasAllHistory("useCard", use => use.card.name === "zhibi" && use.targets.includes(target));
						return -state * edictValue - reserve - (signal ? 0.25 : 0);
					},
					result: {
						target: -1,
					},
					tag: {
						multitarget: 1,
						multineg: 1,
					},
				},
			},
			diaohulishan: {
				fullskin: true,
				audio: true,
				type: "trick",
				enable: true,
				global: "g_diaohulishan",
				filterTarget(card, player, target) {
					return target != player;
				},
				selectTarget: [1, 2],
				content() {
					target.addTempSkill("diaohulishan");
				},
				ai: {
					order: 10,
					value: 4,
					useful: [2, 1],
					wuxie() {
						return 0;
					},
					result: {
						player(player, target) {
							if (target.hasSkill("undist") || target.hasSkill("diaohulishan")) {
								return 0;
							}
							return player.countCards("hs", card => {
								if (ui.selected.cards.includes(card)) {
									return false;
								}
								const cardx = get.autoViewAs({ name: get.name(card), nature: get.nature(card), cards: [card] }, [card]);
								// 托管评分时可能尚未选牌，所有同名牌都会经 getUseValue 再次进入本函数。
								if (cardx.name === "diaohulishan" || !player.hasUseTarget(cardx, null, true)) {
									return false;
								}
								const select = get.select(cardx);
								if (select[1] === -1) {
									if (player.canUse(cardx, target, null, true)) {
										return get.effect(target, cardx, player, player) < 0;
									}
									return false;
								}
								const before = player.getUseValue(cardx, null, true);
								target.addSkill("undist");
								try {
									return player.getUseValue(cardx, null, true) > before;
								} finally {
									target.removeSkill("undist");
								}
							});
						},
					},
				},
			},
			huxinjing: {
				audio: false,
				fullskin: true,
				type: "equip",
				subtype: "equip2",
				cardcolor: "club",
				skills: ["huxinjing"],
				filterTarget(card, player, target) {
					if (get.mode() == "guozhan" && player != target) {
						return false;
					}
					return target.canEquip(card, true);
				},
				selectTarget() {
					return get.mode() == "guozhan" ? -1 : 1;
				},
				toself: false,
				ai: {
					basic: {
						equipValue: 6,
					},
				},
			},
			huoshaolianying: {
				fullskin: true,
				audio: true,
				type: "trick",
				cardnature: "fire",
				manualConfirm: true,
				filterTarget(card, player, target) {
					if (get.mode() == "guozhan") {
						var next = player.getNext();
						if (!next) {
							return false;
						}
						return target == next || target.inline(next);
					}
					if (player == target) {
						return false;
					}
					if (
						game.hasPlayer(function (current) {
							return current.isLinked() && current != player;
						})
					) {
						if (!target.isLinked()) {
							return false;
						}
						var distance = get.distance(player, target, "absolute");
						return !game.hasPlayer(function (current) {
							if (target != current && current != player && current.isLinked()) {
								var dist = get.distance(player, current, "absolute");
								if (dist < distance) {
									return true;
								}
								if (dist == distance && parseInt(current.dataset.position) < parseInt(target.dataset.position)) {
									return true;
								}
							}
						});
					} else {
						var dist = get.distance(player, target);
						return !game.hasPlayer(function (current) {
							return current != player && get.distance(player, current) < dist;
						});
					}
				},
				enable: true,
				selectTarget: -1,
				modTarget: true,
				content() {
					target.damage("fire");
				},
				ai: {
					order: 5,
					value: 6,
					tag: {
						damage: 1,
						natureDamage: 1,
						fireDamage: 1,
					},
					result: {
						target(player, target, card) {
							if (
								target.hasSkillTag("nofire") ||
								target.hasSkillTag("nodamage", null, {
									source: player,
									card: card,
									natures: ["fire"],
								})
							) {
								return 0;
							}
							if (target.hasSkill("xuying") && target.countCards("h") == 0) {
								return 0;
							}
							if (!target.isLinked()) {
								return get.damageEffect(target, player, target, "fire");
							}
							return game.countPlayer(function (current) {
								if (current.isLinked()) {
									return get.sgn(get.damageEffect(current, player, target, "fire"));
								}
							});
						},
					},
				},
			},
			yuanjiao: {
				audio: true,
				fullskin: true,
				type: "trick",
				enable(card, player) {
					if (get.mode() == "guozhan" && player.isUnseen()) {
						return false;
					}
					return true;
				},
				filterTarget(card, player, target) {
					if (get.mode() != "guozhan") {
						return target.group != player.group;
					}
					if (target.identity == "unknown" || player.identity == "unknown") {
						return false;
					}
					return player.isEnemyOf(target);
				},
				content() {
					target.draw(1, "nodelay");
					player.draw(3);
				},
				ai: {
					wuxie(target, card, player, viewer) {
						if (get.mode() == "guozhan") {
							if (!_status._aozhan) {
								if (!player.isMajor()) {
									if (!viewer.isMajor()) {
										return 0;
									}
								}
							}
						}
					},
					basic: {
						useful: 4,
						value: 8,
						order: 9,
					},
					result: {
						target: 1,
						player: 3,
					},
				},
			},
			zhibi: {
				audio: true,
				fullskin: true,
				type: "trick",
				enable: true,
				recastable: true,
				filterTarget(card, player, target) {
					if (player == target) {
						return false;
					}
					return target.countCards("h") || target.isUnseen(2);
				},
				content() {
					"step 0";
					if (!player.storage.zhibi) {
						player.storage.zhibi = [];
					}
					player.storage.zhibi.add(target);
					var controls = [];
					if (target.countCards("h")) {
						controls.push("手牌");
					}
					if (target.isUnseen(0)) {
						controls.push("主将");
					}
					if (target.isUnseen(1)) {
						controls.push("副将");
					}
					if (controls.length > 1) {
						player.chooseControl(controls).set("ai", function () {
							return 1;
						});
					}
					if (controls.length == 0) {
						event.finish();
					}
					"step 1";
					var content;
					var str = get.translation(target) + "的";
					if (result.control) {
						if (result.control == "手牌") {
							content = [str + "手牌", target.getCards("h")];
							game.log(player, "观看了", target, "的手牌");
						} else if (result.control == "主将") {
							content = [str + "主将", [[target.name1], "character"]];
							game.log(player, "观看了", target, "的主将");
						} else {
							content = [str + "副将", [[target.name2], "character"]];
							game.log(player, "观看了", target, "的副将");
						}
					} else if (target.countCards("h")) {
						content = [str + "手牌", target.getCards("h")];
						game.log(player, "观看了", target, "的手牌");
					} else if (target.isUnseen(0)) {
						content = [str + "主将", [[target.name1], "character"]];
						game.log(player, "观看了", target, "的主将");
					} else {
						content = [str + "副将", [[target.name2], "character"]];
						game.log(player, "观看了", target, "的副将");
					}
					if (content[1][1] === "character") {
						get.guozhanRecordView(player, target, content[1][0], result.control === "副将");
					}
					player.chooseControl("ok").set("dialog", content);
				},
				mode: ["guozhan"],
				ai: {
					order: 9.5,
					wuxie() {
						return 0;
					},
					result: {
						player(player, target) {
							if (player.countCards("h") <= player.hp) {
								return 0;
							}
							if (player.storage.zhibi && player.storage.zhibi.includes(target)) {
								return 0;
							}
							return target.isUnseen() ? 1 : 0;
						},
					},
				},
			},
			yiyi: {
				audio: true,
				fullskin: true,
				type: "trick",
				enable: true,
				filterTarget(card, player, target) {
					if (get.mode() == "guozhan") {
						return target.isFriendOf(player);
					} else if (get.is.versus()) {
						return player.side == target.side;
					} else {
						return true;
					}
				},
				selectTarget() {
					if (get.mode() == "guozhan") {
						return -1;
					}
					return [1, 3];
				},
				content() {
					target.draw(2);
					target.chooseToDiscard(2, "he", true).ai = get.disvalue;
				},
				ai: {
					wuxie() {
						return 0;
					},
					basic: {
						order: 9,
						useful: 1.5,
						value: 3,
					},
					result: {
						target(player, target) {
							let i,
								add = 0,
								y = 1,
								tars = 0;
							if (!ui.selected.cards) {
								y = 0;
							}
							if (ui.selected.targets) {
								tars = 0.01 * ui.selected.targets.length;
							} else {
								tars = 0;
							}
							if (target == player) {
								i = player.countCards("h", function (card) {
									if (y > 0 && ui.selected.cards.includes(card)) {
										return false;
									}
									if (!y && get.name(card) === "yiyi") {
										y = -1;
										return false;
									}
									return true;
								});
							} else {
								i = target.countCards("he");
							}
							if (target.hasSkillTag("noh")) {
								add++;
							}
							return add + Math.sqrt(i / 3.6 + tars) / 2;
						},
					},
					tag: {
						draw: 2,
						loseCard: 2,
						discard: 2,
						multitarget: true,
						norepeat: 1,
					},
				},
			},
			wuliu: {
				fullskin: true,
				type: "equip",
				subtype: "equip1",
				global: "g_wuliu_skill",
				distance: { attackFrom: -1 },
				ai: {
					equipValue(card, player) {
						if (player.identity == "unknown" || player.identity == "ye") {
							return 2;
						}
						return (
							2 +
							game.countPlayer(function (current) {
								return current.isFriendOf(player);
							}) /
								2
						);
					},
					basic: {
						equipValue: 3,
					},
				},
				skills: ["wuliu_skill"],
				mode: ["guozhan"],
				bingzhu: ["孙权"],
			},
			sanjian: {
				fullskin: true,
				type: "equip",
				subtype: "equip1",
				bingzhu: ["纪灵"],
				distance: { attackFrom: -2 },
				ai: {
					basic: {
						equipValue: 4,
					},
				},
				skills: ["sanjian_skill"],
			},
			jingfanma: {
				audio: false,
				fullskin: true,
				type: "equip",
				subtype: "equip4",
				distance: { globalFrom: -1 },
			},
		},
		skill: {
			...buchenRules,
			gz_han_chixiao_skill: {
				equipSkill: true,
				forced: true,
				logTarget: "target",
				trigger: { player: "useCardToPlayered" },
				filter(event, player) {
					return event.card.name === "sha" && event.target.isIn() && (
						(player.isMajor() && event.target.isMinor()) || (event.target.isMajor() && player.isMinor())
					);
				},
				async content(_event, trigger, player) {
					const target = trigger.target;
					const given = target.countCards("h", { color: "red" }) && await target
						.chooseToGive(player, "h", { color: "red" }, "赤霄剑：交给对方一张红色手牌，否则不能抵消此【杀】").forResultBool();
					if (!given) trigger.getParent().directHit.add(target);
				},
			},
			zhaoshu_skill: {
				charlotte: true,
				enable: "phaseUse",
				usable: 1,
				filter(_event, player) {
					return lib.card.zhaoshu.availableTricks().some(trick => !lib.inpile.includes(trick[2]))
						&& new Set(player.getExpansions("zhaoshu_cards").map(card => get.suit(card, false)).filter(suit => lib.suit.includes(suit))).size >= 4;
				},
				delay: false,
				async content(_event, _trigger, player) {
					const list = lib.card.zhaoshu.availableTricks().filter(trick => !lib.inpile.includes(trick[2]));
					if (!list.length) return;
					let reward;
					if (player.hasSkill("gz_han_chuping")) {
						const { links } = await player.chooseButton(true, ["初平：选择一张势力锦囊", [list, "vcard"]])
							.set("ai", button => get.value({ name: button.link[2] })).forResult();
						reward = list.find(trick => trick[2] === links?.[0]?.[2]);
					} else reward = list.randomGet();
					if (!reward) return;
					const [suit, number, name] = reward;
					game.broadcastAll(name => lib.inpile.add(name), name);
					await player.lose(player.getExpansions("zhaoshu_cards"), ui.special);
					await player.gain(game.createCard2(name, suit, number), "gain2");
				},
				ai: {
					order: 10,
					result: { player: 1 },
				},
				mark: true,
				marktext: "诏",
				intro: {
					name: "诏书",
					mark(dialog, content, player) {
						var content = player.getExpansions("zhaoshu_skill");
						dialog.add(content);
						dialog.addText("<br><li>与你势力相同的角色的出牌阶段限一次，其可以将一张手牌（小势力角色改为至多两张）置于【诏书】上，称为“应”。<br><li>出牌阶段限一次，若你的“应”中包含至少四种花色，则你可以发动“锦囊召唤”，将所有“应”置入弃牌堆，然后随机获得一张未加入游戏的势力锦囊牌。", false);
						var cards = player.getExpansions("zhaoshu_cards");
						if (cards.length) {
							dialog.addAuto(cards);
						}
					},
					content: "expansion",
					markcount(content, player) {
						return player.getExpansions("zhaoshu_cards").length;
					},
				},
				onremove(player, skill) {
					var cards = player.getExpansions(skill).concat(player.getExpansions("zhaoshu_cards"));
					if (cards.length) {
						player.loseToDiscardpile(cards);
					}
				},
			},
			zhaoshu_global: {
				enable: "phaseUse",
				usable: 1,
				filter(event, player) {
					if (!player.countCards("h")) {
						return false;
					}
					return game.hasPlayer(function (current) {
						return current.hasSkill("zhaoshu_skill") && current.isFriendOf(player);
					});
				},
				filterCard: true,
				selectCard() {
					if (_status.event.player.isMinor()) {
						return [1, 2];
					}
					return [1, 1];
				},
				position: "h",
				discard: false,
				lose: false,
				delay: false,
				check(card) {
					var player = _status.event.player,
						cards = ui.selected.cards.concat(
							game
								.findPlayer(function (current) {
									return current.hasSkill("zhaoshu_skill") && current.isFriendOf(player);
								})
								.getExpansions("zhaoshu_cards")
						),
						suit = get.suit(card, false);
					for (var i of cards) {
						if (get.suit(i) == suit) {
							return 0;
						}
					}
					return 5 + player.needsToDiscard() * 1.5 - get.value(card);
				},
				filterTarget(card, player, target) {
					return target.hasSkill("zhaoshu_skill") && target.isFriendOf(player);
				},
				selectTarget() {
					if (
						game.countPlayer(function (current) {
							return current.hasSkill("zhaoshu_skill") && current.isFriendOf(_status.event.player);
						}) == 1
					) {
						return -1;
					}
					return 1;
				},
				prompt() {
					var player = _status.event.player;
					return (
						"将" +
						(player.isMinor() ? "至多两" : "一") +
						"张手牌置于" +
						get.translation(
							game.filterPlayer(function (current) {
								return current.hasSkill("zhaoshu_skill") && current.isFriendOf(player);
							})
						) +
						"的【诏书】上"
					);
				},
				content() {
					"step 0";
					target.addToExpansion(cards, player, "give").gaintag.add("zhaoshu_cards");
					"step 1";
					target.markSkill("zhaoshu_skill");
				},
				ai: {
					order: 1,
					result: {
						player: 1,
					},
				},
			},
			liulongcanjia: {
				equipSkill: true,
				mod: {
					canBeReplaced(card, player) {
						if (player.getVEquips("liulongcanjia").includes(card)) {
							return false;
						}
					},
				},
			},
			minguangkai_cancel: {
				equipSkill: true,
				deferEquipEffect: true,
				trigger: { target: "useCardToTarget" },
				forced: true,
				check(event, player) {
					return get.effect(event.target, event.card, event.player, player) < 0;
				},
				filter(event, player) {
					if (["huoshaolianying", "huogong"].includes(event.card.name)) {
						return true;
					}
					if (event.card.name == "sha") {
						return game.hasNature(event.card, "fire");
					}
					return false;
				},
				content() {
					if (trigger.getParent().targets.includes(player)) {
						trigger.getParent().targets.remove(player);
						player.tryResolvedEquipEffect(event.name);
					}
				},
				ai: {
					effect: {
						target(card, player, target, current) {
							if (["huoshaolianying", "huogong"].includes(card.name) || (card.name == "sha" && game.hasNature(card, "fire"))) {
								return "zeroplayertarget";
							}
						},
					},
				},
			},
			minguangkai_link: {
				equipSkill: true,
				deferEquipEffect: true,
				trigger: { player: "linkBefore" },
				forced: true,
				filter(event, player) {
					return player.isNotMajor() && !player.isLinked();
				},
				content() {
					trigger.cancel();
					player.tryResolvedEquipEffect(event.name);
				},
				ai: {
					noLink: true,
				},
			},
			dinglanyemingzhu_skill: {
				audio: false,
				equipSkill: true,
				inherit: "zhiheng",
				filter(event, player) {
					return !player.hasSkill("gz_zhiheng", true);
				},
				selectCard() {
					var player = _status.event.player;
					return [1, player.maxHp];
				},
				filterCard(card, player) {
					var cards = player.getEquips("dinglanyemingzhu");
					if (cards.length) {
						return cards.some(card2 => card2 != card && !ui.selected.cards.includes(card2));
					}
					return true;
				},
				prompt: "出牌阶段限一次，你可以弃置至多X张牌（X为你的体力上限），然后摸等量的牌",
			},
			g_dinglanyemingzhu_ai: {
				ai: {
					effect: {
						player_use(card, player) {
							if (player.hasSkill("jubao")) {
								return;
							}
							if (
								card.name == "dinglanyemingzhu" &&
								game.hasPlayer(function (current) {
									return current.hasSkill("jubao") && get.attitude(player, current) <= 0;
								})
							) {
								return [0, 0, 0, 0];
							}
						},
					},
				},
			},
			g_feilongduofeng_ai: {
				ai: {
					effect: {
						player_use(card, player) {
							if (player.hasSkill("zhangwu")) {
								return;
							}
							if (
								card.name == "feilongduofeng" &&
								game.hasPlayer(function (current) {
									return current.hasSkill("zhangwu") && get.attitude(player, current) <= 0;
								})
							) {
								return [0, 0, 0, 0];
							}
						},
					},
				},
			},
			g_taipingyaoshu_ai: {
				ai: {
					effect: {
						player_use(card, player) {
							if (player.hasSkill("wendao")) {
								return;
							}
							if (
								card.name == "taipingyaoshu" &&
								game.hasPlayer(function (current) {
									return current.hasSkill("wendao") && get.attitude(player, current) <= 0;
								})
							) {
								return [0, 0, 0, 0];
							}
						},
						target_use(card, player, target) {
							if (target._g_taipingyaoshu_temp) {
								return;
							}
							if (get.subtype(card) === "equip2" && target.getEquip("taipingyaoshu") && !target.countEmptySlot(2)) {
								target._g_taipingyaoshu_temp = true;
								let lose = get.effect(target, { name: "losehp" }, target, target),
									draw = 2 * get.effect(target, { name: "draw" }, target, target);
								delete target._g_taipingyaoshu_temp;
								if (
									lose < 0 &&
									target.hp <= 1 &&
									!target.hasCard(i => {
										return get.name(i) === "tao" && lib.filter.cardEnabled(i, target, "forceEnable");
									})
								) {
									draw = 0;
								}
								return [1, (lose + draw) / get.attitude(target, target)];
							}
						},
					},
				},
			},
			feilongduofeng: {
				equipSkill: true,
				trigger: { player: "useCardToPlayered" },
				logTarget: "target",
				check(event, player) {
					return get.attitude(player, event.target) <= 0;
				},
				filter(event, player) {
					return event.card.name == "sha" && event.target.countCards("he");
				},
				content() {
					trigger.target.chooseToDiscard("he", true);
				},
			},
			feilongduofeng2: {
				equipSkill: true,
				trigger: { source: "dieAfter" },
				filter(event, player) {
					if (event.reason && event.reason.card && event.reason.card.name == "sha") {
						return event.player.isDead() && lib.group.includes(player.identity) && player.isMinor();
					}
					return false;
				},
				logTarget: "player",
				content() {
					"step 0";
					var list = [];
					for (var i = 0; i < _status.characterlist.length; i++) {
						var info = lib.character[_status.characterlist[i]];
						if (info[4] && info[4].includes("jun")) {
							continue;
						}
						if (info[1] == player.identity) {
							list.push(_status.characterlist[i]);
						}
					}
					event.identity = event.player.identity;
					if (trigger.player == game.me && !_status.auto) {
						event.dialog = ui.create.dialog("是否选择一名角色重新加入游戏？", [list, "character"]);
						event.filterButton = function () {
							return true;
						};
						event.player = game.me;
						event.custom.replace.confirm = function () {
							if (!ui.selected.buttons.length) {
								event.directresult = "refuse";
							} else {
								event.directresult = ui.selected.buttons[0].link;
							}
							event.dialog.close();
							if (ui.confirm) {
								ui.confirm.close();
							}
							delete event.player;
							game.resume();
						};
						event.switchToAuto = function () {
							event.directresult = list.randomGet();
							event.dialog.close();
							if (ui.confirm) {
								ui.confirm.close();
							}
							delete event.player;
						};
						game.check();
						game.pause();
					} else if (trigger.player.isOnline()) {
						trigger.player.send(
							function (player, list) {
								if (_status.auto) {
									_status.event._result = list.randomGet();
								} else {
									var next = game.createEvent("replacePlayer");
									next.source = player;
									next.list = list;
									next.setContent(function () {
										event.dialog = ui.create.dialog("是否选择一名角色重新加入游戏？", [event.list, "character"]);
										event.filterButton = function () {
											return true;
										};
										event.player = event.source;
										event.custom.replace.confirm = function () {
											if (!ui.selected.buttons.length) {
												event.result = "refuse";
											} else {
												event.result = ui.selected.buttons[0].link;
											}
											event.dialog.close();
											if (ui.confirm) {
												ui.confirm.close();
											}
											delete event.player;
											game.resume();
											game.uncheck();
										};
										event.switchToAuto = function () {
											event.result = list.randomGet();
											event.dialog.close();
											if (ui.confirm) {
												ui.confirm.close();
											}
											delete event.player;
											game.uncheck();
										};
										game.check();
										game.pause();
									});
								}
								game.resume();
							},
							trigger.player,
							list
						);
						trigger.player.wait();
						game.pause();
					} else {
						event.directresult = list.randomGet();
					}
					event.list = list;
					"step 1";
					game.uncheck();
					if (!event.directresult) {
						if (event.resultOL) {
							event.directresult = event.resultOL[trigger.player.playerid];
						}
						if (!event.directresult || event.directresult == "ai") {
							event.directresult = event.list.randomGet();
						}
					}
					if (event.directresult == "refuse") {
						game.log(trigger.player, "拒绝重新加入游戏");
						return;
					}
					game.log(trigger.player, "重新加入游戏");
					var name = event.directresult;
					game.log(trigger.player, "将主将替换为", "#b" + name);
					_status.characterlist.remove(name);
					game.broadcastAll(
						function (source, name, identity) {
							source.revive(2, false);
							source.identity = identity;
							source._group = identity;
							source.setIdentity();
							if (source == game.me) {
								ui.arena.classList.remove("selecting");
							}
						},
						trigger.player,
						name,
						event.identity
					);
					trigger.player.draw();
					trigger.player.reinit(trigger.player.name1, name, false);
					trigger.player.removeCharacter(1);
					trigger.getParent("damage").untrigger(false, trigger.player);
					game.addVideo("setIdentity", trigger.player, event.identity);
				},
			},
			feilongduofeng3: {
				equipSkill: true,
				trigger: { source: "dying" },
				filter(event, player) {
					var evt = event.getParent("damage");
					return evt && evt.card && evt.card.name == "sha" && event.player.countGainableCards(player, "h") > 0;
				},
				//priority:7,
				logTarget: "player",
				prompt2: "获得该角色的一张手牌",
				check(event, player) {
					return get.attitude(player, event.player) < 0;
				},
				content() {
					player.gainPlayerCard(trigger.player, "h", true);
				},
			},
			taipingyaoshu: {
				equipSkill: true,
				deferEquipEffect: true,
				mod: {
					maxHandcard(player, num) {
						if (get.mode() == "guozhan") {
							// if (player.hasSkill("hongfa")) {
							// 村规
							if (player.hasSkill("hongfa", null, null, false)) {
								num += player.getExpansions("huangjintianbingfu").length;
							}
							return (
								num +
								game.countPlayer(function (current) {
									return current.isFriendOf(player);
								})
							);
						}
						return num + game.countGroup() - 1;
					},
				},
				trigger: { player: "damageBegin4" },
				filter(event, player) {
					if (player.hasSkillTag("unequip2")) {
						return false;
					}
					if (
						event.source &&
						event.source.hasSkillTag("unequip", false, {
							name: event.card ? event.card.name : null,
							target: player,
							card: event.card,
						})
					) {
						return false;
					}
					if (event.nature) {
						return true;
					}
				},
				forced: true,
				content() {
					trigger.cancel();
					player.tryResolvedEquipEffect(event.name);
				},
				ai: {
					nofire: true,
					nothunder: true,
					effect: {
						target(card, player, target, current) {
							if (target.hasSkillTag("unequip2")) {
								return;
							}
							if (
								player.hasSkillTag("unequip", false, {
									name: card ? card.name : null,
									target: target,
									card: card,
								}) ||
								player.hasSkillTag("unequip_ai", false, {
									name: card ? card.name : null,
									target: target,
									card: card,
								})
							) {
								return;
							}
							if (get.tag(card, "natureDamage")) {
								return "zeroplayertarget";
							}
							if (card.name == "tiesuo") {
								return 0.01;
							}
						},
					},
				},
				subSkill: {
					lose: {
						audio: "taipingyaoshu",
						forced: true,
						charlotte: true,
						equipSkill: true,
						trigger: {
							player: "loseAfter",
							global: ["equipAfter", "addJudgeAfter", "gainAfter", "loseAsyncAfter", "addToExpansionAfter"],
						},
						filter: (event, player) => {
							return !player.hasSkillTag("unequip2");
						},
						getIndex(event, player) {
							const evt = event.getl(player);
							const lostCards = [];
							evt.es.forEach(card => {
								const VEquip = evt.vcard_map.get(card);
								if (VEquip.name === "taipingyaoshu") {
									lostCards.add(VEquip);
								}
							});
							return lostCards.length;
						},
						async content(event, trigger, player) {
							await player.draw(2);
							if (player.hp > 1) {
								await player.loseHp();
							}
						},
					},
				},
			},
			g_taipingyaoshu: {},
			yuxi_skill: {
				equipSkill: true,
				trigger: { player: "phaseDrawBegin2" },
				forced: true,
				filter(event, player) {
					return !player.isUnseen() && !event.numFixed;
				},
				content() {
					trigger.num++;
				},
				ai: {
					threaten: 1.3,
					forceMajor: true,
				},
				group: "yuxi_skill2",
			},
			yuxi_skill2: {
				equipSkill: true,
				trigger: { player: "phaseUseBegin" },
				forced: true,
				filter(event, player) {
					if (player.isUnseen()) {
						return false;
					}
					return game.hasPlayer(function (current) {
						return player.canUse("zhibi", current);
					});
				},
				async content(event, trigger, player) {
					await player.chooseUseTarget("玉玺：选择知己知彼的目标", { name: "zhibi", isCard: true });
				},
			},
			xietianzi: {
				forced: true,
				popup: false,
				nopop: true,
				filter(event, player) {
					return player.countCards("h") > 0;
				},
				trigger: {
					player: "phaseDiscardAfter",
				},
				content() {
					"step 0";
					player.removeSkill("xietianzi");
					player.chooseToDiscard("h", "是否弃置一张手牌并获得一个额外回合？").set("ai", function (card) {
						return 10 - get.value(card);
					});
					"step 1";
					if (result.bool) {
						player.insertPhase();
					}
				},
			},
			g_chiling3: {
				trigger: { global: ["cardsDiscardAfter", "loseAfter", "loseAsyncAfter", "phaseEnd"] },
				forced: true, silent: true, firstDo: true,
				filter(event, player) {
					if (player !== _status.currentPhase || event.name === "lose" && event.getlx === false) return false;
					if (event.name === "phase") return !!_status.gzPendingEdict;
					return event.cards?.some(c => c.name === "chiling" && get.position(c, true) === "d");
				},
				async content(event, trigger, player) {
					if (trigger.name !== "phase") {
						const card = trigger.cards.find(c => c.name === "chiling" && get.position(c, true) === "d");
						const used = !!(trigger.getParent().relatedEvent?.gz_bc_edict || trigger.getParent("useCard")?.gz_bc_edict && trigger.getParent().name === "orderingDiscard");
						if (used && await lib.card.chiling.finishEdict(player, card)) return;
						_status.gzPendingEdict = { card, used };
						return;
					}
					const { card, used } = _status.gzPendingEdict;
					delete _status.gzPendingEdict;
					if (!used) {
						for (const t of game.filterPlayer(t => t.identity === "unknown").sortBySeat()) {
							if (t.isIn() && t.identity === "unknown") await lib.card.chiling.content({ target: t, getParent: () => null });
						}
					}
					await lib.card.chiling.finishEdict(player, card);
				},
			},
			g_diaohulishan: {},
			diaohulishan: {
				charlotte: true,
				group: "undist",
				init(player) {
					if (player.isIn()) {
						game.broadcastAll(function (player) {
							player.classList.add("out");
						}, player);
						game.log(player, "移出了游戏");
					}
				},
				onremove(player) {
					if (player.isOut()) {
						game.broadcastAll(function (player) {
							player.classList.remove("out");
						}, player);
						game.log(player, "移回了游戏");
					}
				},
			},
			huxinjing: {
				equipSkill: true,
				deferEquipEffect: true,
				trigger: { player: "damageBegin4" },
				// forced:true,
				filter(event, player) {
					if (event.num < player.hp && (get.mode() == "guozhan" || event.num <= 1)) {
						return false;
					}
					let cards = player.getEquips("huxinjing");
					if (!cards.length) {
						return false;
					}
					if (player.hasSkillTag("unequip2")) {
						return false;
					}
					if (
						event.source &&
						event.source.hasSkillTag("unequip", false, {
							name: event.card ? event.card.name : null,
							target: player,
							card: event.card,
						})
					) {
						return false;
					}
					return true;
				},
				content() {
					trigger.cancel();
					player.tryResolvedEquipEffect(event.name);
					var e2 = player.getEquips("huxinjing");
					if (e2.length) {
						player.discard(e2);
					}
					player.removeSkill("huxinjing");
				},
			},
			wuliu_skill: {
				equipSkill: true,
			},
			g_wuliu_skill: {
				equipSkill: true,
				mod: {
					attackRange(player, distance) {
						return (
							distance +
							game.countPlayer(function (current) {
								if (current == player || !current.isFriendOf(player)) {
									return false;
								}
								if (current.hasSkill("wuliu_skill")) {
									return true;
								}
							})
						);
					},
				},
			},
			sanjian_skill: {
				equipSkill: true,
				audio: true,
				trigger: { source: "damageSource" },
				direct: true,
				filter(event, player) {
					if (event.player.isDead()) {
						return false;
					}
					if (player.countCards("h") == 0) {
						return false;
					}
					if (!event.card) {
						return false;
					}
					if (event.card.name != "sha") {
						return false;
					}
					if (!event.notLink()) {
						return false;
					}
					return game.hasPlayer(function (current) {
						return current != event.player && get.distance(event.player, current) <= 1;
					});
				},
				content() {
					"step 0";
					var damaged = trigger.player;
					player
						.chooseCardTarget({
							filterCard: lib.filter.cardDiscardable,
							filterTarget(card, player, target) {
								var damaged = _status.event.damaged;
								return get.distance(damaged, target) <= 1 && target != damaged;
							},
							ai1(card) {
								return 9 - get.value(card);
							},
							ai2(target) {
								var player = _status.event.player;
								return get.damageEffect(target, player, player);
							},
							prompt: get.prompt("sanjian"),
						})
						.set("damaged", damaged);
					"step 1";
					if (result.bool) {
						player.logSkill("sanjian_skill", result.targets);
						player.discard(result.cards);
						result.targets[0].damage();
					}
				},
			},
			jilinqianyi_skill: {
				equipSkill: true,
				audio: false,
				trigger: {
					player: "useCard1",
				},
				forced: true,
				firstDo: true,
				filter(event, player) {
					if (event.card.name != "sha") {
						return false;
					}
					return game.hasPlayer(current => player.inRange(current) && !event.targets?.includes(current));
				},
				logTarget(event, player) {
					return game.filterPlayer(current => player.inRange(current) && !event.targets?.includes(current));
				},
				async content(event, trigger, player) {},
				global: "jilinqianyi_skill_global",
				mod: {
					attackRange(player, distance) {
						let cards = player.getEquips("jilinqianyi");
						if (player.hasSkill("jilinqianyi_skill", null, false) || cards.some(card => !ui.selected.cards.includes(card))) {
							return distance + player.getDamagedHp() - 1;
						}
					},
				},
				subSkill: {
					global: {
						mod: {
							cardEnabled(card, player) {
								let evt = _status.event?.getParent("useCard", true, true);
								while (evt) {
									if (evt?.card?.name == "sha" && evt.player?.getEquips("jilinqianyi").length) {
										break;
									} else {
										evt = evt.getParent("useCard", true);
									}
								}
								if (evt && !evt.targets?.includes(player) && evt.player.inRange(player)) {
									return false;
								}
							},
							cardSavable(card, player) {
								let evt = _status.event?.getParent("useCard", true, true);
								while (evt) {
									if (evt?.card?.name == "sha" && evt.player?.getEquips("jilinqianyi").length) {
										break;
									} else {
										evt = evt.getParent("useCard", true);
									}
								}
								if (evt && !evt.targets?.includes(player) && evt.player.inRange(player)) {
									return false;
								}
							},
						},
					},
				},
			},
		},
		translate: {
			...buchenCardText,
			liulongcanjia: "六龙骖驾",
			liulongcanjia_info: "锁定技。此牌占用1个进攻坐骑和1个防御坐骑槽位，且不可被替换。你计算与其他角色的距离-1，其他角色计算与你的距离+1。",
			minguangkai: "明光铠",
			minguangkai_cancel: "明光铠",
			minguangkai_link: "明光铠",
			minguangkai_info: "锁定技。①当你成为【火烧连营】、【火攻】或火【杀】的目标时，取消之。②当你即将横置前，若你是小势力角色，取消之。",
			dinglanyemingzhu: "定澜夜明珠",
			dinglanyemingzhu_bg: "珠",
			dinglanyemingzhu_info: "锁定技。若你拥有〖制衡〗，则你取消〖制衡〗的弃置牌数限制，否则你视为拥有〖制衡〗。",
			dinglanyemingzhu_skill: "制衡",
			dinglanyemingzhu_skill_info: "出牌阶段限一次。你可以弃置至多X张牌（X为你的体力上限），然后摸等量的牌。",
			feilongduofeng: "飞龙夺凤",
			feilongduofeng2: "飞龙夺凤",
			feilongduofeng3: "飞龙夺凤",
			feilongduofeng_info: "①当你使用【杀】指定目标后，你可令目标角色弃置一张牌。②当你因使用【杀】而令其他角色进入濒死状态时，你可以获得其一张手牌。",
			taipingyaoshu: "太平要术",
			taipingyaoshu_info: "锁定技。①当你即将受到属性伤害时，取消之。②你的手牌上限+X（X为场上势力数-1）。③当你失去装备区里的【太平要术】时，你摸两张牌，然后若你的体力值大于1，你失去1点体力。",
			taipingyaoshu_info_guozhan: "锁定技。①当你即将受到属性伤害时，取消之。②你的手牌上限+X（X为与你势力相同的角色数）。③当你失去装备区里的【太平要术】时，你摸两张牌，然后若你的体力值大于1，你失去1点体力。",
			jilinqianyi: "戢鳞潜翼",
			jilinqianyi_info: "锁定技。①此武器的攻击范围为你已损失的体力值。②你使用【杀】的结算过程中，你攻击范围内的非目标角色不能使用牌。",
			jilinqianyi_skill: "戢鳞潜翼",
			jilinqianyi_skill_info: "你使用【杀】的结算过程中，你攻击范围内的非目标角色不能使用牌。",
			yuxi_skill: "玉玺",
			yuxi_skill2: "玉玺",
			yuxi: "玉玺",
			yuxi_info: "锁定技，装备者已确定势力时，其势力成为全场唯一大势力，摸牌阶段额外摸一张牌，出牌阶段开始时视为使用一张【知己知彼】。",
			xietianzi: "挟令",
			xietianzi_info: "出牌阶段，对自己使用。你结束出牌阶段。本回合的弃牌阶段结束时，你可以弃置一张手牌，获得一个额外的回合。",
			xietianzi_info_guozhan: "出牌阶段，对身为大势力角色的自己使用。你结束出牌阶段。本回合的弃牌阶段结束时，你可以弃置一张手牌，获得一个额外的回合。",
			shuiyanqijunx: "水淹七军",
			shuiyanqijunx_info: "出牌阶段，对一名其他角色使用。目标角色选择一项：⒈弃置装备区里的所有牌（至少一张）。⒉受到你造成的1点雷电伤害。",
			shuiyanqijunx_info_guozhan: "出牌阶段，对一名装备区里有牌的其他角色使用。目标角色选择一项：⒈弃置装备区里的所有牌。⒉受到你造成的1点雷电伤害。",
			lulitongxin: "勠力同心",
			lulitongxin_info: "出牌阶段，对所有大势力角色或所有小势力角色使用。若目标角色：未横置，则其横置；已横置，则其摸一张牌。",
			lulitongxin_info_versus: "出牌阶段，对所有己方角色或所有敌方角色使用。若目标角色：未横置，则其横置；已横置，则其摸一张牌。",
			lianjunshengyan: "联军盛宴",
			lianjunshengyan_info: "出牌阶段，对你和你选择的除你的势力外的一个势力的所有角色使用。若目标角色：为你，你选择摸Y张牌并回复X-Y点体力（X为该势力的角色数，Y∈[0,X]）；不为你，其摸一张牌，然后重置。",
			lianjunshengyan_info_boss: "出牌阶段，对场上所有角色使用。你摸X张牌（X为存活角色数），其他角色依次选择回复1点体力或摸一张牌。",
			chiling: "敕令",
			chiling_info: "所有未确定势力的角色各选择明置一张武将牌并摸一张牌、弃置一张装备牌或失去1点体力。进入弃牌堆的回合结束时，若未触发效果，未确定势力者依次结算。若均已确定势力，移除此牌，当前回合角色获得诏书。",
			diaohulishan: "调虎离山",
			diaohulishan_info: "出牌阶段，对至多两名其他角色使用。目标角色于此回合视为移出游戏。",
			huoshaolianying: "火烧连营",
			huoshaolianying_bg: "烧",
			huoshaolianying_info_guozhan: "出牌阶段，对你的下家及其队列中的所有角色使用。你对目标角色造成1点火属性伤害。",
			huoshaolianying_info: "出牌阶段，对距离最小的一名横置角色使用（若无横置角色，则改为对距离最小的所有角色使用），你对目标造成1点火属性伤害。",
			yuanjiao: "远交近攻",
			yuanjiao_info: "出牌阶段，对一名与你势力不同的其他角色使用。其摸一张牌，然后你摸三张牌。",
			yuanjiao_info_guozhan: "出牌阶段，对一名与你势力不同且已确定势力的其他角色使用。其摸一张牌，然后你摸三张牌。",
			yuanjiao_bg: "交",
			zhibi: "知己知彼",
			zhibi_info: "出牌阶段，对一名有手牌或有暗置武将牌的其他角色使用。你选择一项：⒈观看其手牌。⒉观看其的一张暗置武将牌。",
			yiyi: "以逸待劳",
			yiyi_info_guozhan: "出牌阶段，对所有己方角色使用。目标角色摸两张牌，然后弃置两张牌。",
			yiyi_info_combat: "出牌阶段，对所有己方角色使用。目标角色摸两张牌，然后弃置两张牌。",
			yiyi_info: "出牌阶段，对至多三名角色使用。目标角色摸两张牌，然后弃置两张牌。",
			yiyi_bg: "逸",
			wuliu: "吴六剑",
			wuliu_info: "锁定技。与你势力相同的所有其他角色的攻击范围+1。",
			sanjian: "三尖两刃刀",
			sanjian_info: "当你因执行【杀】而对A造成伤害后，你可以弃置一张牌并选择一名其他角色B（A至B的距离需为1）。你对B造成1点伤害。",
			wuliu_skill: "吴六剑",
			sanjian_skill: "三尖两刃刀",
			jingfanma_bg: "-马",
			jingfanma: "惊帆",
			jingfanma_info: "锁定技，你计算与其他角色的距离-1。",
			huxinjing_bg: "镜",
			huxinjing: "护心镜",
			huxinjing_info: "此牌可对其他角色使用。当你受到伤害时，若伤害值大于1或大于等于你的体力值，则你可以将所有【护心镜】置入弃牌堆，然后防止此伤害。",
			huxinjing_info_guozhan: "当你受到伤害时，若伤害值大于等于你的体力值，则你可以将所有【护心镜】置入弃牌堆，然后防止此伤害。",
			gz_haolingtianxia: "号令天下",
			gz_haolingtianxia_info: "出牌阶段，对一名体力值不为全场最少的角色使用。所有其他角色依次可以选择一项：①弃置一张手牌（魏势力角色无需弃牌），视为对目标角色使用一张【杀】；②弃置目标角色的一张牌（魏势力角色改为获得其一张牌）。",
			gz_kefuzhongyuan: "克复中原",
			gz_kefuzhongyuan_info: "出牌阶段，对任意名角色使用。目标角色选择一项：①视为使用一张【杀】（蜀势力角色以此法使用【杀】的伤害值基数+1）；②摸一张牌（蜀势力角色改为摸两张牌）。",
			gz_guguoanbang: "固国安邦",
			gz_guguoanbang_info: "出牌阶段，对你自己使用。你摸八张牌，然后弃置至少六张手牌。然后若你的势力为吴，则你可以将你以此法弃置的牌交给其他吴势力角色（每名角色至多获得两张牌）。",
			gz_wenheluanwu: "文和乱武",
			gz_wenheluanwu_info: "出牌阶段，对所有角色使用。目标角色展示所有手牌，然后你选择一项：①令其弃置两张类型不同的手牌；②你弃置其一张手牌。然后若其为群势力角色且其没有手牌，则其将手牌摸至当前体力值。",
			gz_han_chixiao: "赤霄剑",
			gz_han_chixiao_skill: "赤霄剑",
			gz_han_chixiao_info: "锁定技，当你使用【杀】指定目标后，若你与其势力大小不同，其需交给你一张红色手牌，否则其不能抵消此【杀】。",
			zhaoshu: "诏书",
			zhaoshu_skill: "锦囊召唤",
			zhaoshu_global: "诏书",
			zhaoshu_cards: "应",
			zhaoshu_info: "<li>【敕令】移出游戏后，当前回合角色获得【诏书】。</li><li>出牌阶段，持有【诏书】的人可以从手牌将其置于武将牌上。</li><li>每名同势力角色在自己的出牌阶段可供牌一次，将一张手牌放到【诏书】上。该角色属于小势力时，一次可以放至多两张。</li><li>每个出牌阶段可兑换一次。若【诏书】上的牌已经凑齐四种花色，拥有者可移去上面所有牌，获得一张随机的势力锦囊。君刘协受【初平】影响，改为自选。</li>",
			zhaoshu_rule_notes: "此版本的【诏书】放在武将牌上。兑换时，移去的牌进入弃牌堆。持有【玉玺】时通常无法享受小势力一次供两张牌的额度。",
		},
		list: [
			["heart", 9, "yuanjiao"],
			["club", 3, "zhibi"],
			["club", 4, "zhibi"],
			["diamond", 4, "yiyi"],
			["heart", 11, "yiyi"],
			["diamond", 6, "wuliu"],
			["diamond", 12, "sanjian"],
			["heart", 3, "jingfanma"],
			["spade", 4, "shunshou"],
			["spade", 12, "guohe"],
			["spade", 11, "wuxie"],
			["spade", 3, "huoshaolianying", "fire"],
			["club", 11, "huoshaolianying", "fire"],
			["heart", 12, "huoshaolianying", "fire"],
			["club", 2, "huxinjing"],
			["heart", 2, "diaohulishan"],
			["diamond", 10, "diaohulishan"],
			["heart", 1, "lianjunshengyan"],
			["club", 3, "chiling"],
			["spade", 12, "lulitongxin"],
			["club", 10, "lulitongxin"],
			["club", 12, "shuiyanqijunx"],
			["heart", 13, "shuiyanqijunx"],
			["spade", 1, "xietianzi"],
			["diamond", 1, "xietianzi"],
			["diamond", 4, "xietianzi"],
			["club", 1, "yuxi"],
		],
	};
});
