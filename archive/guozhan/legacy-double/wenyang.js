// 魏吴文鸯是旧双势力包中唯一的武将。保留实现供查阅，网页构建跳过此目录。
// 不臣·下的文钦和晋国包的文鸯另有独立定义。
import { lib, game, ui, get, ai, _status } from "noname";
const Character = lib.element.Character;

export const characterSort = {
	guozhan_double: ["gz_db_wenyang"],
};

export const character = {
	gz_db_wenyang: new Character({
		sex: "male",
		group: "wei",
		hp: 4,
		maxHp: 4,
		skills: ["gz_quedi", "gz_zhuifeng", "gz_chongjian"],
		doubleGroup: ["wei", "wu"],
	}),
};

export const skill = {
	//双势力文鸯
	gz_quedi: {
		audio: ["dbquedi1.mp3", "dbquedi2.mp3", "dbchoujue1.mp3", "dbchoujue2.mp3"],
		logAudio: () => "dbquedi",
		trigger: { player: "useCardToPlayer" },
		filter(event, player) {
			const { card, targets, target } = event;
			return (
				["sha", "juedou"].includes(card.name) &&
				targets.length == 1 &&
				(target.countGainableCards(player, "h") > 0 ||
					player.hasCard(card => {
						return _status.connectMode || (get.type(card, null, player) == "basic" && lib.filter.cardDiscardable(card, player, "gz_quedi"));
					}, "h"))
			);
		},
		async cost(event, trigger, player) {
			const { target } = trigger;
			const list = [];
			if (target.countGainableCards(player, "h") > 0) {
				list.push("选项一");
			}
			if (player.hasCard(card => get.type(card, null, player) == "basic" && lib.filter.cardDiscardable(card, player, "dbquedi"), "h")) {
				list.push("选项二");
			}
			list.push("cancel2");
			const { control } = await player
				.chooseControl(list)
				.set("choiceList", [`获得${get.translation(target)}的一张手牌`, `弃置一张基本牌并令${get.translation(trigger.card)}伤害+1`])
				.set("prompt", get.prompt(event.skill, target))
				.set("ai", () => {
					const evt = _status.event.getTrigger(),
						player = evt.player,
						target = evt.target,
						card = evt.card;
					if (get.attitude(player, target) > 0) {
						return "cancel2";
					}
					const bool1 = target.countGainableCards(player, "h") > 0;
					const bool2 =
						player.hasCard(cardx => {
							return get.type(cardx, null, player) == "basic" && lib.filter.cardDiscardable(cardx, player, "dbquedi") && get.value(card, player) < 5;
						}, "h") &&
						!target.hasSkillTag("filterDamage", null, {
							player: player,
							card: card,
						});
					if (bool1) {
						return "选项一";
					}
					if (bool2) {
						return "选项二";
					}
					return "cancel2";
				})
				.forResult();
			event.result = {
				bool: control != "cancel2",
				cost_data: control,
			};
		},
		logTarget: "target",
		async content(event, trigger, player) {
			const { cost_data: control } = event,
				{ target } = trigger;
			if (["选项一", "背水！"].includes(control) && target.countGainableCards(player, "h") > 0) {
				await player.gainPlayerCard(target, true, "h");
			}
			if (["选项二", "背水！"].includes(control) && player.hasCard(card => get.type(card, null, player) == "basic" && lib.filter.cardDiscardable(card, player, "dbquedi"), "h")) {
				const { bool } = await player.chooseToDiscard("h", "弃置一张基本牌", { type: "basic" }, true).forResult();
				if (bool) {
					trigger.getParent().baseDamage++;
				}
			}
		},
		ai: {
			directHit_ai: true,
			skillTagFilter(player, tag, arg) {
				if (tag !== "directHit_ai" || !arg || !arg.card || !arg.target || (arg.card.name != "sha" && arg.card.name != "juedou")) {
					return false;
				}
				if (
					arg.target.countCards("h") == 1 &&
					(arg.card.name != "sha" ||
						!arg.target.hasSkillTag("freeShan", false, {
							player: player,
							card: arg.card,
							type: "use",
						}) ||
						player.hasSkillTag("unequip", false, {
							name: arg.card ? arg.card.name : null,
							target: arg.target,
							card: arg.card,
						}) ||
						player.hasSkillTag("unequip_ai", false, {
							name: arg.card ? arg.card.name : null,
							target: arg.target,
							card: arg.card,
						}))
				) {
					return true;
				}
				return false;
			},
		},
		group: "gz_quedi_choujue",
		subSkill: {
			choujue: {
				logAudio: () => "dbchoujue",
				trigger: { source: "dieAfter" },
				prompt2: "交换主副将",
				async content(event, trigger, player) {
					await player.showCharacter(2);
					game.broadcastAll(
						(player, name1, name2) => {
							player.name = name2;
							player.sex = get.character(name2).sex;

							player.smoothAvatar(false);
							player.name1 = name2;
							player.skin.name = name2;
							player.node.avatar.setBackground(name2, "character");
							player.node.name.innerHTML = get.slimName(name2);

							player.smoothAvatar(true);
							player.name2 = name1;
							player.skin.name2 = name1;
							player.node.avatar2.setBackground(name1, "character");
							player.node.name2.innerHTML = get.slimName(name1);
						},
						player,
						player.name1,
						player.name2
					);
					player.update();
					player.getSkills(null, false, false).forEach(skill => {
						const info = get.info(skill);
						if (info?.viceSkill && player.checkViceSkill(skill)) {
							player.restoreSkill(skill);
						}
						if (info?.mainSkill && player.checkMainSkill(skill)) {
							player.restoreSkill(skill);
						}
					});
					game.log(player, "交换了主副将");
				},
			},
		},
	},
	gz_zhuifeng: {
		mainSkill: true,
		init(player, skill) {
			player.checkMainSkill(skill);
		},
		audio: "dbzhuifeng",
		enable: "phaseUse",
		usable: 1,
		viewAs: {
			name: "juedou",
			isCard: true,
		},
		selectCard: -1,
		filterCard: () => false,
	},
	gz_chongjian: {
		viceSkill: true,
		init(player, skill) {
			player.checkViceSkill(skill);
		},
		audio: "dbchongjian",
		hiddenCard(player, name) {
			if (
				(name == "sha" || name == "jiu") &&
				player.hasCard(function (card) {
					return get.type(card) == "equip";
				}, "hes")
			) {
				return true;
			}
			return false;
		},
		enable: "chooseToUse",
		filter(event, player) {
			return (
				player.hasCard(function (card) {
					return get.type(card) == "equip";
				}, "hes") &&
				(event.filterCard({ name: "sha", storage: { gzchongjian: true } }, player, event) || event.filterCard({ name: "jiu", storage: { gzchongjian: true } }, player, event))
			);
		},
		locked: false,
		mod: {
			cardUsable(card) {
				if (card?.storage?.gzchongjian) {
					return Infinity;
				}
			},
		},
		chooseButton: {
			dialog() {
				let list = [];
				list.push(["基本", "", "sha"]);
				for (var i of lib.inpile_nature) {
					list.push(["基本", "", "sha", i]);
				}
				list.push(["基本", "", "jiu"]);
				return ui.create.dialog("冲坚", [list, "vcard"]);
			},
			filter(button, player) {
				let evt = _status.event.getParent();
				return evt.filterCard({ name: button.link[2], nature: button.link[3], storage: { gzchongjian: true } }, player, evt);
			},
			check(button) {
				if (_status.event.getParent().type != "phase") {
					return 1;
				}
				let player = _status.event.player;
				if (
					button.link[2] == "jiu" &&
					(player.hasCard(function (card) {
						return get.name(card) == "sha";
					}, "hs") ||
						player.countCards("hes", function (card) {
							if (get.type(card) != "equip") {
								return false;
							}
							if (get.position(card) == "e") {
								if (player.hasSkillTag("noe")) {
									return 10 - get.value(card) > 0;
								}
								var sub = get.subtype(card);
								if (
									player.hasCard(function (card) {
										return get.subtype(card) == sub && player.canUse(card, player) && get.effect(player, card, player, player) > 0;
									}, "hs")
								) {
									return 10 - get.value(card) > 0;
								}
							}
							return 5 - get.value(card) > 0;
						}) > 1)
				) {
					return player.getUseValue({ name: "jiu" }) * 4;
				}
				return player.getUseValue({ name: button.link[2], nature: button.link[3], storage: { gzchongjian: true } }, false);
			},
			backup(links, player) {
				return {
					audio: "gz_chongjian",
					viewAs: {
						name: links[0][2],
						nature: links[0][3],
						storage: { gzchongjian: true },
					},
					filterCard: { type: "equip" },
					position: "hes",
					popname: true,
					async precontent(event, trigger, player) {
						event.getParent().addCount = false;
					},
					check(card) {
						var player = _status.event.player;
						if (get.position(card) == "e") {
							if (player.hasSkillTag("noe")) {
								return 10 - get.value(card);
							}
							var sub = get.subtype(card);
							if (
								player.hasCard(function (card) {
									return get.subtype(card) == sub && player.canUse(card, player) && get.effect(player, card, player, player) > 0;
								}, "hs")
							) {
								return 10 - get.value(card);
							}
						}
						return 5 - get.value(card);
					},
				};
			},
			prompt(links) {
				return "将一张装备牌当做" + (links[0][3] ? get.translation(links[0][3]) : "") + "【" + get.translation(links[0][2]) + "】使用";
			},
		},
		ai: {
			respondSha: true,
			skillTagFilter(player, tag, arg) {
				return player.hasCard({ type: "equip" }, "hes");
			},
			order(item, player) {
				if (_status.event.type != "phase") {
					return 1;
				}
				var player = _status.event.player;
				if (
					player.hasCard(function (card) {
						if (get.value(card, player) < 0) {
							return true;
						}
						var sub = get.subtype(card);
						return (
							player.hasCard(function (card) {
								return get.subtype(card) == sub && player.canUse(card, player) && get.effect(player, card, player, player) > 0;
							}, "hs") > 0
						);
					}, "e")
				) {
					return 10;
				}
				if (
					player.countCards("hs", "sha") ||
					player.countCards("he", function (card) {
						return get.type(card) == "equip" && get.value(card, player) < 5;
					}) > 1
				) {
					return get.order({ name: "jiu" }) - 0.1;
				}
				return get.order({ name: "sha" }) - 0.1;
			},
			result: { player: 1 },
		},
		subSkill: {
			backup: {},
		},
	},
};

export const translate = {
	gz_db_wenyang: "文鸯",
	gz_quedi: "却敌",
	gz_quedi_info: "①你使用【杀】或【决斗】指定唯一目标时，可以选择一项：1.获得其一张手牌；2.弃置一张基本牌并令此牌造成伤害+1。②你杀死一名角色后，可以交换主副将。",
	gz_zhuifeng: "椎锋",
	gz_zhuifeng_info: `${get.poptip("guozhan_mainSkill")}，出牌阶段限一次，你可以视为使用一张【决斗】。`,
	gz_chongjian: "冲坚",
	gz_chongjian_info: `${get.poptip("guozhan_viceSkill")}，你可以将一张装备牌当作无次数限制的【杀】或【酒】使用或打出。`,
	guozhan_double: "双势力武将",
};
