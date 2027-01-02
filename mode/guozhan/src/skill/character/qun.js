import { attitudeOf, isAlly } from "../../ai/queries.js";
import { game, get, lib, _status } from "noname";
import { discardGain } from "./nuAI.js";

const sha = { name: "sha", isCard: true };

function damagedBy(target, use) {
	return target.hasHistory("damage", event => event.getParent("useCard") === use);
}

function xiaoniCanTarget(player, target) {
	return !!target && target !== player && target.identity !== "unknown" && !target.isFriendOf(player) && player.canUse(sha, target, false);
}

function xiaoniOrder(_skill, player) {
	const attacks = game.filterPlayer(target => xiaoniCanTarget(player, target) && get.guozhanAttackScore(player, target, sha) > 0);
	if (attacks.length > 1) return 5;
	const [target] = attacks;
	// 只有一刀时把限定技留给可确认的击杀。拆牌是发动后的单次收益，不计成额外的一刀。
	return target && get.guozhanFocus(player, target, { card: sha })?.certain ? 5 : 0;
}

function xiaoniTargetScore(player, target) {
	if (!xiaoniCanTarget(player, target)) return 0;
	const attack = get.guozhanAttackScore(player, target, sha);
	// 藤甲等会抵消杀，仍可将该角色捎上，争取之后拆牌。
	return attack || (discardGain(player, target) > 0 ? 0.25 : 0);
}

function repurposedSha(card, player) {
	return get.name(card, player) !== "jiedao" && card.cards?.some(material => material.name === "sha" && get.owner(material) === player && get.position(material) === "h");
}

function lostLastHand(event, player) {
	return !player.countCards("h") && event.getl?.(player)?.hs?.length > 0;
}

export default {
	gz_qun_jishi: {
		audio: "jijiu",
		enable: "chooseToUse",
		filter: event => event.type === "dying" && event.dying?.hp <= 0,
		filterCard: { color: "red" },
		position: "hes",
		viewAs: { name: "tao" },
		viewAsFilter: player => player.countCards("hes", { color: "red" }) > 0,
		check: card => 15 - get.value(card),
		ai: { save: true, skillTagFilter: player => player.countCards("hes", { color: "red" }) > 0 },
	},
	gz_qun_xiaomeng: {
		audio: "new_liyu",
		trigger: { player: "useCard2" },
		usable: 1,
		filter(event, player) {
			return event.card.name === "juedou" && _status.currentPhase?.isIn() && game.hasPlayer(target => lib.skill.gz_qun_xiaomeng.canAdd(event, player, target));
		},
		canAdd(use, owner, target) {
			return target !== owner && target.identity !== "unknown" && !target.isFriendOf(owner) && !use.targets.includes(target) && lib.filter.targetEnabled2(use.card, owner, target);
		},
		async cost(event, trigger) {
			const chooser = _status.currentPhase;
			event.result = await chooser
				.chooseTarget("虓猛：为此【决斗】增加至多两个目标", [1, 2], (_card, _chooser, target) => {
					const use = get.event("qunDuel");
					return lib.skill.gz_qun_xiaomeng.canAdd(use, use.player, target);
				})
				.set("qunDuel", trigger)
				.set("ai", target => {
					const use = get.event("qunDuel");
					return get.effect(target, use.card, use.player, get.player());
				})
				.forResult();
		},
		async content(event, trigger) {
			trigger.targets.addArray(event.targets);
		},
	},
	gz_qun_shuangxiong: {
		audio: "shuangxiong",
		trigger: { player: "phaseDrawEnd" },
		filter: (_event, player) => player.countDiscardableCards(player, "he") > 0,
		async cost(event, _trigger, player) {
			event.result = await player
				.chooseToDiscard("he", get.prompt2(event.skill))
				.set("ai", card => {
					const color = get.color(card, get.player());
					const other = color === "red" ? "black" : "red";
					if (!get.player().hasCard(c => get.color(c, get.player()) === other && get.name(c, get.player()) !== "tao", "hes")) return 0;
					return get.player().hasUseTarget({ name: "juedou" }) ? 4 - get.value(card) : 0;
				})
				.forResult();
		},
		async content(event, _trigger, player) {
			const color = get.color(event.cards[0], player);
			if (color !== "red" && color !== "black") return;
			player.addTempSkill("gz_qun_shuangxiong_convert");
			player.storage.gz_qun_shuangxiong_convert = color === "red" ? "black" : "red";
		},
		group: "gz_qun_shuangxiong_recover",
		subSkill: {
			convert: {
				charlotte: true,
				onremove: true,
				enable: "chooseToUse",
				filterCard(card, player) {
					return get.color(card, player) === player.storage.gz_qun_shuangxiong_convert;
				},
				position: "hes",
				viewAs: { name: "juedou" },
				check: card => 6 - get.value(card),
			},
			recover: {
				trigger: { player: "phaseJieshuBegin" },
				frequent: true,
				filter: (_event, player) => lib.skill.gz_qun_shuangxiong_recover.damageCards(player).length > 0,
				damageCards(player) {
					const materials = player.getHistory("damage").flatMap(event => (event.cards?.length ? event.cards : (event.card?.cards ?? [event.card])));
					return [...new Set(materials)].filter(card => get.itemtype(card) === "card" && get.position(card, true) === "d");
				},
				async content(_event, _trigger, player) {
					const cards = lib.skill.gz_qun_shuangxiong_recover.damageCards(player);
					if (cards.length) await player.gain(cards, "gain2");
				},
			},
		},
	},
	gz_qun_wansha: {
		audio: "wansha",
		locked: true,
		forced: true,
		preHidden: true,
		trigger: { global: "dying" },
		priority: 15,
		filter: (event, player) => _status.currentPhase === player && event.player !== player,
		async content() {},
		global: "gz_qun_wansha_rule",
		subSkill: {
			rule: {
				charlotte: true,
				mod: {
					cardSavable(card, player, target) {
						const owner = _status.currentPhase;
						if (get.name(card, player) === "tao" && target && owner?.hasSkill("gz_qun_wansha") && target !== owner && player !== target) return false;
					},
				},
			},
		},
	},
	gz_qun_menghan: {
		audio: "jianchu",
		trigger: { player: "useCardToPlayered" },
		filter: (event, player) => event.card.name === "sha" && event.target.countDiscardableCards(player, "he") > 0,
		check: (event, player) => attitudeOf(player, event.target) < 0,
		logTarget: "target",
		async content(_event, trigger, player) {
			const { cards } = await player.discardPlayerCard(trigger.target, "he", true).forResult();
			if (!cards?.length) return;
			if (get.type(cards[0]) !== "basic") {
				trigger.getParent().directHit.add(trigger.target);
				return;
			}
			const materials = trigger.cards?.filter(card => ["o", "d"].includes(get.position(card, true)));
			if (materials?.length) await trigger.target.gain(materials, "gain2");
		},
	},
	gz_qun_beige: {
		audio: "beige",
		inherit: "beige",
		async content(_event, trigger) {
			const { suit } = await trigger.player.judge().forResult();
			if (suit === "heart") await trigger.player.recover();
			if (suit === "diamond") await trigger.player.draw(2);
			if (suit === "club" && trigger.source.isIn()) await trigger.source.chooseToDiscard("he", true, 2);
			if (suit === "spade" && trigger.source.isIn()) await trigger.source.turnOver(true);
		},
	},
	gz_qun_shuangren: {
		audio: "shuangren",
		trigger: { player: "phaseUseBegin" },
		filter: (_event, player) => game.hasPlayer(target => player.canCompare(target)),
		async cost(event, _trigger, player) {
			event.result = await player
				.chooseTarget(get.prompt2(event.skill), (_card, player, target) => player.canCompare(target))
				.set("ai", target => get.player().hasCard(card => get.number(card, get.player()) > 1 && get.name(card, get.player()) !== "tao", "h") ? -get.guozhanAttitudeOf(get.player(), target) : 0)
				.forResult();
		},
		async content(event, _trigger, player) {
			const [opponent] = event.targets;
			const { bool } = await player.chooseToCompare(opponent).forResult();
			if (!bool) {
				player.addTempSkill("gz_qun_shuangren_convert");
				return;
			}
			if (!player.canUse(sha, opponent, false)) return;
			const { targets } = await player
				.chooseTarget("双刃：可为此【杀】选择另一个目标", (_card, player, target) => target !== get.event("qunOpponent") && player.canUse({ name: "sha", isCard: true }, target, false))
				.set("qunOpponent", opponent)
				.set("ai", target => get.guozhanAttackScore(get.player(), target))
				.forResult();
			await player.useCard({ ...sha }, [opponent, ...(targets || [])], false);
		},
		subSkill: {
			convert: {
				charlotte: true,
				mod: {
					cardname(card, player, name) {
						if (name === "sha" && get.owner(card) === player && get.position(card) === "h") return "jiedao";
					},
					cardEnabled(card, player) {
						if (repurposedSha(card, player)) return false;
					},
					cardRespondable(card, player) {
						if (repurposedSha(card, player)) return false;
					},
				},
			},
		},
	},
	gz_qun_sijian: {
		audio: "sijian",
		trigger: { global: ["loseAfter", "loseAsyncAfter", "gainAfter", "equipAfter", "addJudgeAfter", "addToExpansionAfter"], player: "changeHp" },
		filter(event, player) {
			const qualifies = event.name === "changeHp" ? !!event.num && player.hp === 1 : lostLastHand(event, player);
			return qualifies && game.hasPlayer(target => target !== player && target.countDiscardableCards(player, "he"));
		},
		async cost(event, _trigger, player) {
			event.result = await player
				.chooseTarget(get.prompt2(event.skill), (_card, player, target) => target !== player && target.countDiscardableCards(player, "he") > 0)
				.set("ai", target => -get.guozhanAttitudeOf(get.player(), target))
				.forResult();
		},
		async content(event, _trigger, player) {
			await player.discardPlayerCard(event.targets[0], "he", true);
		},
	},
	gz_qun_kuangfu: {
		inherit: "xinkuangfu",
		audio: "xinkuangfu",
		ai: {
			order: 4,
			result: {
				player(player, target) {
					const attack = lib.skill.xinkuangfu.useShaValue(player);
					if (!attack.tar || attack.eff <= 0) return 0;
					if (player !== target && isAlly(player, target) && target.hp <= 1 && target.getEquip(2) && !target.hasSkillTag("noe") && attack.tar.hp > 1) return -10;
					return lib.skill.xinkuangfu.ai.result.player(player, target);
				},
				target: (player, target) => lib.skill.xinkuangfu.ai.result.target(player, target),
			},
		},
		filter(_event, player) {
			return game.hasPlayer(target => target.countDiscardableCards(player, "e")) && game.hasPlayer(target => player.canUse(sha, target, false));
		},
		async content(event, _trigger, player) {
			const owner = event.target;
			const discard = owner === player ? player.chooseToDiscard("e", true) : player.discardPlayerCard(owner, "e", true);
			const { cards } = await discard.forResult();
			if (!cards?.length) return;
			const card = get.autoViewAs({ ...sha });
			await player.chooseUseTarget(card, true, false, "nodistance");
			const use = player.getHistory("useCard", evt => evt.getParent(event.name) === event && evt.card.name === "sha")[0];
			const hit = use && game.hasPlayer2(target => damagedBy(target, use));
			if (owner === player && hit) await player.draw(2);
			if (owner !== player && !hit) await player.chooseToDiscard("h", true, 2);
		},
	},
	gz_qun_huoshui: {
		audio: "huoshui",
		global: "gz_qun_huoshui_reveal",
		enable: "phaseUse",
		filter: (_event, player) => player.countCards("he", card => get.color(card, player) === "black" && lib.filter.cardDiscardable(card, player, "gz_qun_huoshui")) > 0 && game.hasPlayer(target => target !== player && !target.isUnseen(0) && !target.isUnseen(1)),
		filterCard: { color: "black" },
		position: "he",
		filterTarget: (_card, player, target) => target !== player && !target.isUnseen(0) && !target.isUnseen(1),
		check: card => 6 - get.value(card),
		async content(event, _trigger, player) {
			const target = event.target;
			const slots = get.is.jun(target.name1) ? ["副将"] : ["主将", "副将"];
			const slot = await player.chooseControl(slots).set("prompt", "祸水：暗置其哪张武将牌？").forResult("control");
			await target.hideCharacter(slot === "主将" ? 0 : 1);
			if (target.countCards("he")) await target.chooseToGive(player, "he", true, "祸水：交给其一张牌");
		},
		ai: { order: 6, result: { target: -1 } },
		subSkill: {
			reveal: {
				charlotte: true,
				mod: {
					guozhanRevealEnabled(player) {
						const owner = _status.currentPhase;
						if (owner && owner !== player && owner.hasSkill("gz_qun_huoshui")) return false;
					},
				},
				ai: {
					nomingzhi: true,
					skillTagFilter: player => Boolean(_status.currentPhase && _status.currentPhase !== player && _status.currentPhase.hasSkill("gz_qun_huoshui")),
				},
			},
		},
	},
	gz_qun_qingcheng: {
		audio: "qingcheng",
		enable: "phaseUse",
		usable: 1,
		filterTarget: (_card, player, target) => target !== player && target.hasSex("male") && target.countCards("h") <= player.countCards("h"),
		async content(event, _trigger, player) {
			await player.swapHandcards(event.target);
		},
		ai: {
			order: 2,
			result: {
				target(player, target) {
					if (!target.countCards("h") || target.countCards("h") !== player.countCards("h")) return 0;
					return player.hasCard(card => get.name(card, player) === "tao" || get.value(card, player) >= 7, "h") ? 0 : -0.5;
				},
			},
		},
	},
	gz_qun_xiaoni: {
		audio: "xiaoxi_hansui",
		enable: "phaseUse",
		limited: true,
		filter: (_event, player) => !player.awakenedSkills.includes("gz_qun_xiaoni"),
		selectTarget: [1, Infinity],
		filterTarget: (_card, player, target) => xiaoniCanTarget(player, target),
		async content(event, _trigger, player) {
			if (player.awakenedSkills.includes("gz_qun_xiaoni")) return;
			player.awakenSkill("gz_qun_xiaoni");
			const targets = event.targets.slice();
			const use = player.useCard({ ...sha }, targets, false);
			await use;
			const missed = targets.filter(target => target.isIn() && !damagedBy(target, use) && target.countDiscardableCards(player, "he"));
			if (!missed.length) return;
			const { targets: chosen } = await player
				.chooseTarget("骁逆：弃置一名未受伤害的目标两张牌", (_card, _player, target) => get.event("qunMissed").includes(target))
				.set("qunMissed", missed)
				.set("ai", target => -get.guozhanAttitudeOf(get.player(), target))
				.forResult();
			if (chosen?.length) await player.discardPlayerCard(chosen[0], "he", 2, true);
		},
		multitarget: true,
		ai: { order: xiaoniOrder, result: { player: xiaoniTargetScore } },
	},
};
