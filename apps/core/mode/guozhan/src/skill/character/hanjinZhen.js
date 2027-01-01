import { restoreCycle, pozhuCost } from "../../ai/planner/skills.js";
import { response } from "../../ai/knowledge/index.js";
import { cycleTarget, equipmentSwap } from "./hanjinFormationAI.js";
import { isEnemy, attitudeOf, isAlly, knownHandOf, viewFor } from "../../ai/queries.js";
import { beiwuCost, liuzhuPlan } from "./fenbiAI.js";
import { lib, game, ui, get, _status } from "noname";

const mountOrTreasure = card => ["equip3", "equip4", "equip5"].includes(get.subtype(card));
function equippedThisTurn(player, card) {
	const equipment = card[card.cardSymbol] ?? card;
	return game.hasGlobalHistory("everything", event =>
		event.name === "equip" && event.player === player &&
		(event.cards?.includes(card) || event.card === equipment || event.vcards?.includes(equipment))
	);
}
const factionCount = target => game.countPlayer(current => current === target || current.isFriendOf(target));
const sameFaction = (first, second) => first === second || first.isFriendOf(second) || (first.identity && first.identity === second.identity && !["unknown", "ye"].includes(first.identity));
const pigongCanReceive = (recipient, giver) => recipient !== giver && recipient.isIn() && !recipient.isUnseen()
	&& !["unknown", "ye"].includes(giver.identity) && recipient.identity === giver.identity;

// 失牌后越缺牌、体力越低，失去这张牌的代价越大。
function transferNeed(target, handCount) {
	return Math.max(0, 3 - handCount) + Math.max(0, 3 - target.hp);
}

function transferScore(player, giver) {
	const count = giver.countCards("h");
	if (!count || !isEnemy(player, giver)) return 0;
	const recipients = game.filterPlayer(target => pigongCanReceive(target, giver));
	if (!recipients.length) return 0;
	const priorities = recipients.map(target => transferNeed(target, target.countCards("h"))).sort((a, b) => a - b);
	const moved = Math.min(count, priorities.length);
	const loss = transferNeed(giver, count - moved);
	// 手牌不足时优先分给需求较低的敌人，按其中需求最高者估计风险。
	const benefit = priorities[moved - 1];
	return Math.max(0, loss - benefit);
}

const canMoveOnto = (owner, player) => owner !== player && owner.isIn() && (owner.getCards("e").some(card => player.canEquip(card, false)) || owner.getCards("j").some(card => player.canAddJudge(card)));
const revealedOwns = skill => game.hasPlayer(current => [0, 1].some(slot => {
	const name = current["name" + (slot + 1)];
	return name && !current.isUnseen(slot) && get.character(name)?.skills?.includes(skill);
}));

/** @type {Record<string, Skill>} */
export default {
	gz_hj_jingce: {
		audio: "jingce",
		trigger: { global: "phaseEnd" },
		filter(_event, player) {
			const count = player.getHistory("useCard").length + player.getHistory("respond").length;
			return count >= player.hp;
		},
		async content(_event, _trigger, player) {
			const count = player.getHistory("useCard").length + player.getHistory("respond").length;
			await player.draw(count === player.hp ? 2 : 1);
		},
	},
	gz_hj_pigong: {
		scoreTarget(target) {
			return transferScore(get.player(), target);
		},
		scoreTarget2(target) {
			return -transferNeed(target, target.countCards("h")) - 1;
		},
		audio: "decadejingce",
		mainSkill: true,
		init(player) {
			if (player.checkMainSkill("gz_hj_pigong")) player.removeMaxHp();
		},
		trigger: { player: ["useCard", "respond"] },
		filter: event => get.type(event.card) === "basic",
		canReceive: pigongCanReceive,
		async cost(event, _trigger, player) {
			event.result = await player.chooseTarget(
				"疲攻：选择一名已明置武将牌的角色，令其交给同势力的其他角色各一张手牌",
				(_card, _player, target) => target.isIn() && !target.isUnseen()
			).set("ai", target => lib.skill.gz_hj_pigong.scoreTarget(target)).forResult();
		},
		async content(event, _trigger, player) {
			const giver = event.targets[0];
			if (!giver?.isIn() || giver.isUnseen()) return;
			const recipients = game.filterPlayer(current => pigongCanReceive(current, giver)).sortBySeat();
			while (recipients.length && giver.isIn()) {
				const count = giver.countCards("h");
				if (!count) break;
				if (count < recipients.length) {
					const { targets } = await player.chooseTarget(
						`疲攻：选择接收${get.translation(giver)}手牌的角色`,
						count,
						true,
						(_card, _player, target) => get.event().recipients.includes(target)
					).set("recipients", recipients.slice())
						.set("ai", target => lib.skill.gz_hj_pigong.scoreTarget2(target))
						.forResult();
					recipients.splice(0, recipients.length, ...(targets || []).sortBySeat());
				}
				const recipient = recipients.shift();
				if (recipient && pigongCanReceive(recipient, giver)) {
					await giver.chooseToGive(recipient, "h", 1, true, `疲攻：交给${get.translation(recipient)}一张手牌`);
				}
			}
		},
	},
	gz_hj_pingyu: {
		audio: "oljingce",
		viceSkill: true,
		init(player) {
			player.checkViceSkill("gz_hj_pingyu");
		},
		global: "gz_hj_pingyu_shan",
	},
	gz_hj_pingyu_shan: {
		trigger: { player: ["chooseToRespondBefore", "chooseToUseBefore"] },
		filter(event, player) {
			if (event.responded || player.storage.gz_hj_pingyu_asking) return false;
			if (!event.filterCard({ name: "shan", isCard: true }, player, event)) return false;
			return game.hasPlayer(current => current !== player && current.hasSkill("gz_hj_pingyu") && current.isFriendOf(player));
		},
		async content(event, trigger, player) {
			// 由被攻击者判断自己能否出闪。保留玩家求援的选择。
			const helper = game.findPlayer(current => current !== player && current.hasSkill("gz_hj_pingyu") && current.isFriendOf(player));
			if (!helper) return;
			if (!trigger.isMine() && !trigger.isOnline()) {
				const available = player.countCards("hs", card =>
					get.name(card, player) === "shan" && trigger.filterCard(card, player, trigger)
				);
				const spare = helper.hp > 1 && knownHandOf(player, helper).filter(card => card.name === "shan").length > 1;
				const preserveLast = player.hp === 1 && available === 1 && spare;
				if (available >= (trigger.shanRequired || 1) && !preserveLast) return;
			}
			player.storage.gz_hj_pingyu_asking = true;
			const result = await helper.chooseToRespond(`屏御：是否替${get.translation(player)}打出一张【闪】？`, { name: "shan" }).forResult();
			player.storage.gz_hj_pingyu_asking = false;
			if (!result?.bool) return;
			trigger.result = { bool: true, card: { name: "shan", isCard: true } };
			trigger.responded = true;
			trigger.animate = false;
		},
	},
	gz_hj_tiaoxin: {
		audio: "tiaoxin",
		enable: "phaseUse",
		usable: 1,
		filterTarget: (_card, player, target) => target !== player && target.inRange(player),
		selectTarget: [1, 2],
		multiline: true,
		async content(event, _trigger, player) {
			const target = event.target;
			await target.chooseToUse(`挑衅：你可以对${get.translation(player)}使用一张【杀】`, { name: "sha" })
				.set("challenger", player)
				.set("filterTarget", (card, source, aim) => aim === get.event().challenger && lib.filter.targetEnabled(card, source, aim));
			const harmed = player.hasHistory("damage", evt => evt.card?.name === "sha" && evt.source === target && evt.getParent("gz_hj_tiaoxin", true));
			if (!harmed && target.countCards("he")) await player.discardPlayerCard(target, "he", true);
		},
		ai: {
			order: 6,
			result: {
				target(player, target) {
					if (player === target || isAlly(player, target) || !target.countCards("he")) return 0;
					const health = player.hp + (player.hujia || 0);
					if (health <= 2) {
						// 每个有手牌的目标都可能出杀。翼从等一次性响应不能重复计算。
						const threats = [...ui.selected.targets, target].filter(current =>
							(response(player, current, "sha")?.pLegal ?? 1) > 0
						).length;
						const dodges = player.countCards("hs", "shan") || Number(player.hasShan());
						if (threats - dodges >= health) return 0;
					}
					return -1;
				},
			},
		},
	},
	gz_hj_tianfu: {
		audio: "tianfu",
		mainSkill: true,
		zhenfa: "inline",
		init(player) {
			player.checkMainSkill("gz_hj_tianfu");
		},
		global: "gz_hj_tianfu_range",
	},
	gz_hj_tianfu_range: {
		mod: {
			attackRange(player, range) {
				if (!_status.currentPhase) return;
				if (game.hasPlayer(current => current.hasSkill("gz_hj_tianfu") && current.inline(_status.currentPhase))) return range + 2;
			},
		},
	},
	gz_hj_chengzhi: {
		audio: "yizhi",
		viceSkill: true,
		init(player) {
			if (!player.checkViceSkill("gz_hj_chengzhi")) return;
			if (!player.storage.gz_hj_chengzhi_hp) {
				player.storage.gz_hj_chengzhi_hp = true;
				player.removeMaxHp();
			}
			const mainSkills = lib.character[player.name1]?.[3] || [];
			if (!mainSkills.some(skill => ["gz_guanxing", "guanxing"].includes(skill)) && !player.hasSkill("gz_guanxing")) player.addSkill("gz_guanxing");
		},
	},
	gz_hj_shoucheng: {
		audio: "shoucheng",
		trigger: { global: "loseAfter" },
		filter(event, player) {
			if (!event.player.isIn() || event.player === _status.currentPhase || !event.player.isFriendOf(player)) return false;
			if (!event.hs?.length || event.player.countCards("h")) return false;
			return !player.getStorage("gz_hj_shoucheng_used").includes(event.player);
		},
		logTarget: "player",
		async content(_event, trigger, player) {
			if (!trigger.player.isIn()) return;
			player.markAuto("gz_hj_shoucheng_used", [trigger.player]);
			player.addTempSkill("gz_hj_shoucheng_clear", { global: "phaseAfter" });
			await trigger.player.draw(2);
			if (trigger.player.isIn() && trigger.player.countCards("he")) await trigger.player.chooseToDiscard("he", true);
		},
		subSkill: {
			clear: {
				charlotte: true,
				onremove(player) {
					player.unmarkSkill("gz_hj_shoucheng_used");
					delete player.storage.gz_hj_shoucheng_used;
				},
			},
		},
	},
	gz_hj_beiwu: {
		hiddenCard(player, name) {
			return ["wuzhong", "juedou"].includes(name) && player.hasCard(card => !equippedThisTurn(player, card), "e");
		},
		group: ["gz_hj_beiwu_wuzhong", "gz_hj_beiwu_juedou"],
		subSkill: {
			wuzhong: { inherit: "gz_hj_beiwu_base", viewAs: { name: "wuzhong" }, prompt: "将装备区里一张非本回合置入的牌当【无中生有】使用" },
			juedou: {
				inherit: "gz_hj_beiwu_base",
				viewAs: { name: "juedou" },
				prompt: "将装备区里一张非本回合置入的牌当【决斗】使用",
				ai2(target) {
					const player = get.player();
					if (!isEnemy(player, target)) return -Infinity;
					return get.cacheEffectUse(target);
				},
			},
		},
	},
	gz_hj_beiwu_base: {
		enable: "chooseToUse",
		filterCard: (card, player) => get.position(card) === "e" && !equippedThisTurn(player, card),
		position: "e",
		check: beiwuCost,
		viewAsFilter: player => player.hasCard(card => !equippedThisTurn(player, card), "e"),
		ai: { order: 7 },
	},
	gz_hj_liuzhu: {
		trigger: { global: "phaseJieshuBegin" },
		filter(event, player) {
			if (event.player.hasHistory("sourceDamage")) return false;
			if (!event.player.hasHistory("useCard", evt => evt.targets?.includes(player))) return false;
			return game.hasPlayer(current => canMoveOnto(current, player));
		},
		direct: true,
		async content(event, trigger, player) {
			const different = !sameFaction(trigger.player, player);
			const onlyTheirs = different && canMoveOnto(trigger.player, player);
			const sources = game.filterPlayer(current => canMoveOnto(current, player) && (!onlyTheirs || current === trigger.player));
			if (!sources.length) return;
			const move = player.moveCard(sources, [player]).set("logSkill", event.name).set("manualConfirm", true);
			// 仅托管时固定正收益方案，手动及远端玩家保留原选择范围和取消按钮。
			if (!move.isMine() && !move.isOnline()) {
				const plan = liuzhuPlan(player, sources);
				if (!plan) {
					move.cancel();
					return;
				}
				move.sourceTargets = [plan.owner];
				move.filter = card => card === plan.card || card.cards?.includes(plan.card);
				move.forced = true;
			}
			const prompt = sources.length === 1 ? "留驻：选择" + get.translation(sources[0]) + "场上的一张牌移给你" : "留驻：选择一名角色，将其场上的一张牌移给你";
			await move.set("fixedDestination", true).set("prompt", prompt);
		},
	},
	gz_hj_shangyi: {
		audio: "shangyi",
		usable: 1,
		enable: "phaseUse",
		filterTarget: (_card, player, target) => target !== player,
		async content(event, _trigger, player) {
			await event.target.viewHandcards(player);
			await inspectAndTrim(player, event.target);
		},
		group: "gz_hj_shangyi_respond",
		ai: { order: 8, result: { target: (player, target) => -shangyiGain(player, target) } },
		subSkill: {
			respond: {
				audio: "gz_hj_shangyi",
				check: (event, player) => shangyiGain(player, event.respondTo[0]) > 0,
				trigger: { player: ["respondAfter", "useCardAfter"] },
				filter(event, player) {
					const source = event.respondTo?.[0];
					return source && source !== player && source.isIn();
				},
				prompt2: false,
				prompt: event => `尚义：是否令${get.translation(event.respondTo[0])}观看你的手牌，然后你观看其暗置武将牌和手牌，并可弃置其黑桃、梅花手牌各至多一张？`,
				async content(_event, trigger, player) {
					const source = trigger.respondTo[0];
					await source.viewHandcards(player);
					await inspectAndTrim(player, source);
				},
			},
		},
	},
	gz_hj_yicheng: {
		audio: "yicheng",
		trigger: { global: "useCardToTargeted" },
		filter: (event, player) => event.card?.name === "sha" && event.target.isFriendOf(player),
		logTarget: "target",
		async content(_event, trigger) {
			const target = trigger.target;
			await target.draw();
			const controls = target.countCards("h", card => get.type(card) === "equip") ? ["使用装备", "回合结束弃牌"] : ["回合结束弃牌"];
			const control = controls.length === 1 ? controls[0] : await target.chooseControl(controls).set("prompt", "疑城：使用一张装备牌，或于此回合结束时弃置一张牌").forResult("control");
			if (control === "使用装备") {
				const used = await target.chooseToUse("疑城：使用一张装备牌", card => get.type(card) === "equip").forResult();
				if (used?.bool) return;
			}
			target.addTempSkill("gz_hj_yicheng_discard", { global: "phaseAfter" });
		},
		subSkill: {
			discard: {
				charlotte: true,
				trigger: { global: "phaseEnd" },
				forced: true,
				filter: (_event, player) => player.countCards("he") > 0,
				async content(_event, _trigger, player) {
					await player.chooseToDiscard("he", true);
				},
			},
		},
	},
	gz_hj_pojun: {
		audio: "pojun",
		trigger: { player: "useCardToPlayered" },
		filter: event => event.card?.name === "sha" && event.target.countCards("hej"),
		logTarget: "target",
		async cost(event, trigger, player) {
			const target = trigger.target;
			const limit = factionCount(target);
			event.result = await player.choosePlayerCard(target, "hej", [1, limit], `破军：扣置其至多${limit}张牌，本回合移出游戏`)
				.set("manualConfirm", true).forResult();
		},
		async content(event, trigger) {
			const target = trigger.target;
			const removal = target.addToExpansion(event.cards, "giveAuto");
			removal.gaintag.add("gz_hj_pojun");
			await removal;
			target.addTempSkill("gz_hj_pojun_back", { global: "phaseAfter" });
		},
		subSkill: {
			back: {
				charlotte: true,
				onremove(player) {
					const cards = player.getExpansions("gz_hj_pojun");
					if (cards.length) player.gain(cards, "gain2");
				},
				intro: { content: "expansion", markcount: "expansion" },
			},
		},
	},
	gz_hj_qianhuan: {
		audio: "qianhuan",
		onremove(player) {
			const cards = player.getExpansions("gz_hj_qianhuan");
			if (cards.length) player.loseToDiscardpile(cards);
		},
		intro: { content: "expansion", markcount: "expansion" },
		group: ["gz_hj_qianhuan_add", "gz_hj_qianhuan_use"],
		subSkill: {
			add: {
				audio: "gz_hj_qianhuan",
				trigger: { global: "damageEnd" },
				filter: (event, player) => event.player.isFriendOf(player) && player.getExpansions("gz_hj_qianhuan").length < player.maxHp && player.countCards("he"),
				async cost(event, _trigger, player) {
					event.result = await player.chooseCard("he", "千幻：选择一张牌置于武将牌上")
						.set("manualConfirm", true).set("ai", card => 6 - get.value(card)).forResult();
				},
				async content(event, _trigger, player) {
					await player.addToExpansion(event.cards, player, "give").gaintag.add("gz_hj_qianhuan");
				},
			},
			use: {
				audio: "gz_hj_qianhuan",
				trigger: { global: "useCardToTarget" },
				filter(event, player) {
					if (get.type(event.card) === "equip" || event.targets?.length !== 1) return false;
					return event.target && player.isFriendOf(event.target) && player.getExpansions("gz_hj_qianhuan").length;
				},
				async cost(event, trigger, player) {
					const result = await player.chooseButton([`千幻：移去一张牌，取消${get.translation(trigger.card)}`, player.getExpansions("gz_hj_qianhuan")])
						.set("manualConfirm", true).set("scoreVictim", trigger.target).set("scoreCard", trigger.card).set("scoreSource", trigger.player).set("ai", () => get.effect(get.event().scoreVictim, get.event().scoreCard, get.event().scoreSource, get.player()) < 0 ? 1 : 0).forResult();
					if (result.bool) event.result = { bool: true, cards: result.links };
				},
				async content(event, trigger, player) {
					await player.loseToDiscardpile(event.cards);
					trigger.getParent().targets.remove(trigger.target);
				},
			},
		},
	},
	gz_hj_piaolu: {
		eligibleCard: mountOrTreasure,
		scoreTarget(target) {
			const benefit = get.damageEffect(target, get.player(), get.player());
			if (target.hasSkillTag("filterDamage", null, { player: get.player(), card: get.event().scoreCard })) return 0;
			if (benefit <= 0) return 0;
			return benefit + Math.max(equipmentScore(target, get.player()), equipmentScore(get.player(), get.player()));
		},
		scoreTarget2(current) {
			return equipmentScore(current, get.player()) + 1;
		},
		audio: "xinfu_xionghuo",
		trigger: { player: "useCardToPlayered" },
		filter: event => get.tag(event.card, "damage") && event.targets?.some(target => target.countCards("e", mountOrTreasure) || event.player.countCards("e", mountOrTreasure)),
		async content(_event, trigger, player) {
			const targets = trigger.targets.filter(target => target.isIn());
			const result = await player.chooseTarget("剽戮：选择一个目标", (_card, _player, target) => get.event().options.includes(target)).set("options", targets).set("scoreCard", trigger.card).set("ai", target => lib.skill.gz_hj_piaolu.scoreTarget(target)).forResult();
			const target = result.targets?.[0];
			if (!target) return;
			const owners = [player, target].filter((owner, index, list) => owner.countCards("e", mountOrTreasure) && list.indexOf(owner) === index);
			if (!owners.length) return;
			let owner = owners[0];
			if (owners.length > 1) {
				const choice = await player
					.chooseTarget("剽戮：弃置你或其的一张坐骑或宝物", (_card, _player, current) => get.event().options.includes(current))
					.set("options", owners)
					.set("ai", current => lib.skill.gz_hj_piaolu.scoreTarget2(current))
					.forResult();
				owner = choice.targets?.[0];
			}
			if (!owner) return;
			const discarded = await player.discardPlayerCard(owner, "e", card => lib.skill.gz_hj_piaolu.eligibleCard(card), true).forResult();
			if (!discarded?.bool) return;
			const use = trigger.getParent("useCard");
			use.customArgs ??= {};
			use.customArgs[target.playerid] ??= {};
			use.customArgs[target.playerid].baseDamage = (use.baseDamage || 1) + 1;
		},
	},
	gz_hj_shajue: {
		audio: "xinfu_shajue",
		trigger: { global: "dying" },
		filter(event) {
			if (event.player.hp >= 0) return false;
			const damage = event.getParent("damage");
			return damage?.cards?.some(card => ["d", "o", "c"].includes(get.position(card, true)));
		},
		async content(_event, trigger, player) {
			const cards = trigger.getParent("damage").cards.filter(card => ["d", "o", "c"].includes(get.position(card, true)));
			if (cards.length) await player.gain(cards, "gain2");
		},
	},
	gz_hj_sanchen: {
		scoreControl() {
			return restoreCycle(get.event().scorePlayer, get.player());
		},
		audio: "sanchen",
		enable: "phaseUse",
		usable: 1,
		filter(event, player) {
			return game.hasPlayer(current => !player.getStorage("gz_hj_sanchen_used").includes(current));
		},
		filterTarget: (_card, player, target) => !player.getStorage("gz_hj_sanchen_used").includes(target),
		async content(event, _trigger, player) {
			const target = event.target;
			player.markAuto("gz_hj_sanchen_used", [target]);
			player.addTempSkill("gz_hj_sanchen_clear", "phaseAfter");
			await target.draw(3);
			if (target.countCards("he") < 3) return;
			const discarded = await target.chooseToDiscard("he", 3, true).forResult();
			const types = [...new Set((discarded.cards || []).map(card => get.type2(card)))];
			if (types.length < 3) return;
			const control = await target.chooseControl("摸一张牌", "复原三陈").set("prompt", "三陈：弃置的牌类别各不相同").set("scorePlayer", player).set("ai", () => lib.skill.gz_hj_sanchen.scoreControl()).forResult("control");
			if (control === "摸一张牌") {
				await target.draw();
				return;
			}
			const stat = player.getStat("skill");
			if (stat) stat.gz_hj_sanchen = 0;
			player.storage.gz_hj_pozhu_x = (player.storage.gz_hj_pozhu_x || 0) + 1;
			player.addTempSkill("gz_hj_pozhu_clear", "phaseUseAfter");
		},
		ai: {
			order(_item, player) {
				const used = player.getStorage("gz_hj_sanchen_used");
				return game.hasPlayer(t => !used.includes(t) && cycleTarget(player, t) > 0) ? 8 : 0;
			},
			result: { target: cycleTarget, player: (p, t) => t && cycleTarget(p, t) < 0 ? -5 : 0 },
		},
		subSkill: { clear: { charlotte: true, onremove(player) { delete player.storage.gz_hj_sanchen_used; } } },
	},
	gz_hj_pozhu: {
		audio: "pozhu",
		mainSkill: true,
		init(player) {
			if (player.checkMainSkill("gz_hj_pozhu")) player.removeMaxHp();
		},
		enable: "phaseUse",
		filter(event, player) {
			const used = player.getStat("skill")?.gz_hj_pozhu || 0;
			return used < (player.storage.gz_hj_pozhu_x || 0) && player.countCards("h") && event.filterCard({ name: "chuqibuyi" }, player, event);
		},
		filterCard: true,
		check: pozhuCost,
		position: "h",
		viewAs: { name: "chuqibuyi" },
		prompt: "将一张手牌当【出其不意】使用",
		ai: { order: 6 },
		subSkill: { clear: { charlotte: true, onremove(player) { player.storage.gz_hj_pozhu_x = 0; } } },
	},
	gz_hj_wuku: {
		audio: "spwuku",
		viceSkill: true,
		init(player) {
			player.checkViceSkill("gz_hj_wuku");
		},
		enable: "chooseToUse",
		filter(event, player) {
			const last = lastCopyable(player);
			return last && player.hasCard(card => get.subtype(card) === "equip5", "he") && event.filterCard({ name: last.name, nature: last.nature }, player, event);
		},
		filterCard: card => get.subtype(card) === "equip5",
		position: "he",
		viewAs(cards, player) {
			const last = lastCopyable(player);
			return last ? { name: last.name, nature: last.nature } : null;
		},
		prompt: "将一张宝物牌当本回合上一张基本牌或普通锦囊牌使用",
		ai: { order: 7 },
	},
	gz_hj_fengxie: {
		audio: "jsrgfennan",
		enable: "phaseUse",
		usable: 1,
		filter(_event, player) {
			return game.countPlayer(current => current.countCards("e")) >= 2;
		},
		filterTarget: (_card, _player, target) => target.countCards("e"),
		selectTarget: 2,
		multitarget: true,
		async content(event, _trigger, player) {
			const [first, second] = event.targets;
			const firstCard = (await player.choosePlayerCard(first, "e", true).set("prompt", "锋械：选择第一名角色交出的装备").set("scoreFirst", first).set("ai", b => -get.equipValue(b.link, get.event().scoreFirst)).forResult()).cards?.[0];
			if (!firstCard) return;
			const blocked = !second.canEquip(firstCard, false);
			const picked = await player.choosePlayerCard(second, "e", true).set("prompt", "锋械：选择第二名角色交出的装备").set("requiredSlot", blocked ? get.subtype(firstCard) : null)
				.set("filterButton", button => !get.event().requiredSlot || get.subtype(button.link) === get.event().requiredSlot).set("ai", b => get.equipValue(b.link, get.player())).forResult();
			const secondCard = picked.cards?.[0];
			if (!secondCard || secondCard === firstCard) return;
			await game.loseAsync({
				lose_list: [
					[first, [firstCard]],
					[second, [secondCard]],
				],
			}).setContent(async event => {
				for (const [owner, cards] of event.lose_list) {
					await owner.lose(cards, ui.special, "visible");
				}
			});
			if (first.isIn() && get.position(secondCard, true) === "s") await first.equip(secondCard);
			if (second.isIn() && get.position(firstCard, true) === "s") await second.equip(firstCard);
			const other = first === player ? second : second === player ? first : null;
			if (!other?.isIn()) return;
			const queue = game.filterPlayer(current => current === other || other.inline(current));
			const control = queue.length > 1 ? await player.chooseControl("该角色", "其队列").set("prompt", "锋械：视为使用【杀】").set("scoreQueue", queue).set("scoreOther", other).set("ai", () => Number(get.event().scoreQueue.some(t => t !== get.event().scoreOther && get.effect(t, { name: "sha" }, get.player(), get.player()) > 0) && get.event().scoreQueue.every(t => t === get.player() || get.effect(t, { name: "sha" }, get.player(), get.player()) >= 0))).forResult("control") : "该角色";
			const shaTargets = (control === "其队列" ? queue : [other]).filter(current => current !== player && player.canUse({ name: "sha" }, current, false));
			if (shaTargets.length) await player.useCard({ name: "sha", isCard: true }, shaTargets, false);
		},
		ai: { order: 7, result: { target: equipmentSwap } },
	},
	gz_hj_zhuixing: {
		audio: "jsrgxunji",
		zhenfa: "siege",
		trigger: { player: "damageBegin1", source: "damageBegin1" },
		forced: true,
		filter(event, player) {
			if (event.card?.name !== "sha") return false;
			if (event.player === player && event.source && player.siege(event.source)) return true;
			return event.source === player && player.sieged() && event.player.siege(player);
		},
		async content(_event, trigger, player) {
			if (trigger.player === player) trigger.num--;
			else trigger.num++;
		},
	},
	gz_hj_zhangwu: {
		lordSkill: true,
		unique: true,
		global: "gz_hj_liushi",
		mark: true,
		intro: { content: "其他蜀势力角色的出牌阶段限一次，可以交给你两张牌，然后于本回合获得一项场上没有的技能：武圣、咆哮、龙胆、铁骑、烈勇、狂骨。" },
	},
	gz_hj_liushi: {
		enable: "phaseUse",
		usable: 1,
		filter(_event, player) {
			const lord = game.findPlayer(current => current.hasSkill("gz_hj_zhangwu") && current !== player);
			return lord && player.identity === "shu" && player.countCards("he") >= 2;
		},
		filterCard: true,
		selectCard: 2,
		position: "he",
		prompt: "交给君刘备两张牌，获得一项场上没有的技能",
		async content(event, _trigger, player) {
			const lord = game.findPlayer(current => current.hasSkill("gz_hj_zhangwu"));
			if (!lord) return;
			await player.give(event.cards, lord);
			const options = [["gz_wusheng", "武圣"], ["gz_paoxiao", "咆哮"], ["gz_longdan", "龙胆"], ["gz_tieji", "铁骑"], ["gz_liegong", "烈勇"], ["gz_kuanggu", "狂骨"]].filter(([skill]) => !revealedOwns(skill));
			if (!options.length) return;
			const control = await player.chooseControl(options.map(item => item[1])).set("prompt", "六师率义旗：选择本回合获得的技能").forResult("control");
			const skill = options.find(item => item[1] === control)?.[0];
			if (skill) player.addTempSkill(skill, { player: "phaseAfter" });
		},
		ai: { order: 5, result: { player: 1 } },
	},
	gz_hj_tianyue: { inherit: "zhangwu" },
	gz_hj_jizhao: {
		limited: true,
		unique: true,
		enable: "chooseToUse",
		mark: true,
		skillAnimation: true,
		animationColor: "fire",
		filter(event, player) {
			return event.type === "dying" && event.dying === player && !player.storage.gz_hj_jizhao;
		},
		async content(_event, _trigger, player) {
			player.awakenSkill("gz_hj_jizhao");
			player.storage.gz_hj_jizhao = true;
			if (player.hp < 2) await player.recover(2 - player.hp);
			player.removeSkill("gz_hj_zhangwu");
			await player.addSkills("gz_rende");
			const draw = await player.chooseBool("激诏：是否摸等同体力上限的牌，然后将手牌弃至体力上限？").forResult("bool");
			if (!draw) return;
			await player.draw(player.maxHp);
			const extra = player.countCards("h") - player.maxHp;
			if (extra > 0) await player.chooseToDiscard("h", extra, true);
		},
		ai: { save: true, order: 1, result: { player: 10 } },
	},
};

function lastCopyable(player) {
	const history = player.getHistory("useCard", event => ["basic", "trick"].includes(get.type(event.card, "trick")));
	return history.length ? history[history.length - 1].card : null;
}

function shangyiGain(player, target) {
	// 尚义本身能取得情报。允许试探未判明的角色，避免必须先知情才能查看。
	if (!isEnemy(player, target) && (get.guozhanPublicGroup(player, target) !== "unknown" || attitudeOf(player, target) >= 0)) return 0;
	const generals = target.isUnseen(2) && !player.storage.zhibi?.includes(target) ? 1 : 0;
	const known = target.getKnownCards(player);
	const unknown = target.countCards("h") - known.length;
	const suits = new Set(known.map(card => get.suit(card, target)).filter(suit => suit === "club" || suit === "spade"));
	const exposed = viewFor(target, player).unknownHandCount(player.playerid);
	return Math.max(0, generals + suits.size + Math.min(3, unknown) - Math.min(2, exposed) * 0.4);
}

function equipmentScore(owner, player) {
	const cards = owner.getDiscardableCards(player, "e", mountOrTreasure);
	if (!cards.length) return -Infinity;
	if (owner === player) return -Math.max(0, Math.min(...cards.map(card => get.value(card, owner))));
	return Math.max(0, ...cards.map(card => get.value(card, owner)));
}

async function inspectAndTrim(player, target) {
	if (target.isUnseen(2)) player.viewCharacter(target, 2);
	if (target.countCards("h")) await player.viewHandcards(target);
	for (const suit of ["spade", "club"]) {
		if (!target.countCards("h", { suit })) continue;
		const result = await player.discardPlayerCard(target, "h", `尚义：可以弃置一张${get.translation(suit)}手牌`).set("requiredSuit", suit)
			.set("filterButton", button => get.suit(button.link) === get.event().requiredSuit).forResult();
		if (!result?.bool) continue;
	}
}
