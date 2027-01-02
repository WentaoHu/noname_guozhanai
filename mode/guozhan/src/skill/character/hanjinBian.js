import { showOrHurt, keepDefense } from "./hanjinFormationAI.js";
import { attitudeOf, isAlly, ownCount } from "../../ai/queries.js";
import { sidaoScore } from "./fenbiAI.js";
import { equipmentPlan, firstEquip, lethal, reservePeach, shouldReplaceVice, copyTrick } from "./bianAI.js";
import { game, get, lib, _status } from "noname";

function wanweiMove(event) {
	const discard = event.name === "discard" || event.name === "discardPlayerCard";
	const mover = event.name === "discard" ? event.discarder : event.player;
	const target = event.name === "discard" ? event.player : event.name === "gain" ? get.owner(event.cards[0], "judge") : event.target;
	return { discard, mover, target };
}

function wanweiCard(card, player, mover, discard, original) {
	if (original.includes(card)) return false;
	return discard ? lib.filter.canBeDiscarded(card, mover, player) : lib.filter.canBeGained(card, mover, player);
}

function canDrawSoul() {
	// 评分只看剩余公池，不遍历其他角色的暗将和魂。
	const enabled = new Set(get.guozhanEnabledCharacters());
	return _status.characterlist?.some(name => enabled.has(name) && !_status.gzHjHuaxingSeen?.has(name));
}

function soulPool() {
	const enabled = new Set(get.guozhanEnabledCharacters());
	const excluded = new Set([...game.players, ...game.dead].flatMap(current =>
		get.nameList(current).concat(current.getStorage("gz_hj_huaxing"))));
	return [...new Set(_status.characterlist || [])].filter(name =>
		enabled.has(name) && !_status.gzHjHuaxingSeen?.has(name) && !excluded.has(name));
}

function resetOptions(target) {
	// 已觉醒的限定技会被默认的技能过滤器排除。
	return target.getSkills(false, true, false).filter(skill => get.info(skill)?.limited && target.awakenedSkills.includes(skill));
}

const sameFaction = (first, second) => first === second || first.isFriendOf(second);

/** @type {Record<string, Skill>} */
export default {
	gz_hj_wanwei: {
		scoreCard(card) {
			if (get.name(card, get.player()) === "tao" && ownCount(get.player(), "tao") === 1) return 0;
			return get.event().scoreSaved + (get.event().scoreTarget !== get.player() && get.event().scoreTarget.hp === 1 ? 2 : 0) - get.value(card, get.player());
		},
		audio: "wanwei",
		usable: 1,
		trigger: { global: ["rewriteGainResult", "rewriteDiscardResult", "gainBefore", "discardBefore"] },
		filter(event, player) {
			const { cards } = event;
			if (event.chooseonly || event.gzWanwei || !cards?.length || event.giver) return false;
			// 选牌移动已在 rewrite 时询问过，直接获得或弃置才走 Before。
			if (["gain", "discard"].includes(event.name) && ["gainPlayerCard", "discardPlayerCard"].includes(event.getParent().name)) return false;
			const { target, mover, discard } = wanweiMove(event);
			if (!target || !mover || !cards.every(card => get.owner(card, "judge") === target)) return false;
			if ([player, target, mover].some(current => current.identity === "unknown" || current.isUnseen())) return false;
			return sameFaction(player, target) && !sameFaction(player, mover)
				&& player.hasCard(card => wanweiCard(card, player, mover, discard, cards), "he");
		},
		async cost(event, trigger, player) {
			const { cards } = trigger;
			const { target, mover, discard } = wanweiMove(trigger);
			const known = target === player ? cards : target.getKnownCards(player);
			const saved = cards.reduce((total, card) => total + (get.position(card) === "h" && !known.includes(card)
				? 5 : get.value(card, target)), 0);
			const choice = player.chooseCard("he", "挽危：是否替" + get.translation(target) + "失去一张牌？",
				(card, owner) => {
					const evt = get.event();
					return lib.skill.gz_hj_wanwei.legal(card, owner, evt.mover, evt.discardMove, evt.original);
				})
				.set("mover", mover).set("discardMove", discard).set("original", player === target ? cards : [])
				.set("scoreTarget", target).set("scoreSaved", saved)
				.set("ai", card => lib.skill.gz_hj_wanwei.scoreCard(card));
			event.result = await choice.forResult();
		},
		legal: wanweiCard,
		async content(event, trigger, player) {
			// 两种移动均由原事件结算，弃置者或获得者不变，出牌区域改为卞夫人。
			trigger.gzWanwei = true;
			trigger.cards = event.cards.slice();
			if (trigger.name === "gain") {
				trigger.source = player;
				return;
			}
			if (trigger.name === "discard") {
				trigger.player = player;
				return;
			}
			trigger.target = player;
			trigger.result.cards = trigger.cards.slice();
			trigger.result.links = trigger.cards.slice();
		},
	},
	gz_hj_yuejian: {
		audio: "yuejian",
		round: 1,
		trigger: { global: "phaseZhunbeiBegin" },
		filter: (event, player) => sameFaction(event.player, player),
		logTarget: "player",
		async content(_event, trigger) {
			const target = trigger.player;
			target.storage.gz_hj_yuejian_base = target.maxHp;
			target.addTempSkill("gz_hj_yuejian_limit");
		},
		subSkill: {
			limit: {
				charlotte: true,
				onremove: true,
				mod: { maxHandcardBase: player => player.storage.gz_hj_yuejian_base },
				trigger: { player: "phaseDiscardEnd" },
				forced: true,
				filter: event => !event.cards?.length,
				async content(_event, _trigger, player) {
					await player.draw();
				},
			},
		},
	},
	gz_hj_zhiyu: {
		audio: "zhiyu",
		trigger: { player: "damageEnd" },
		filter: event => event.source?.isIn(),
		check(event, player) {
			const source = event.source;
			return source === player || !sameFaction(source, player) || source.countCards("h") !== 1
				|| player.countCards("h") > 0 || player.hp === 1;
		},
		async content(_event, trigger, player) {
			await player.draw();
			if (player.countCards("h")) await player.showHandcards();
			const colors = player.getCards("h").map(card => get.color(card)).filter(color => color && color !== "none");
			if (colors.length && colors.every(color => color === colors[0]) && trigger.source.countCards("h")) await trigger.source.chooseToDiscard("h", true);
		},
	},
	gz_hj_sanyao: {
		audio: "sanyao",
		enable: "phaseUse",
		usable: 1,
		filterCard: true,
		selectCard: 1,
		check(card) {
			const player = get.player();
			if (get.name(card, player) === "tao" && ownCount(player, "tao") === 1) {
				const enemies = game.filterPlayer(target => attitudeOf(player, target) < 0
					&& lib.skill.gz_hj_sanyao.filterTarget(card, player, target));
				if (enemies.some(target => lethal(player, target, 1))) return 1;
				if (reservePeach(player) || !enemies.some(target => target.getCards("e").some(item => get.value(item, target) >= 6))) return 0;
			}
			return 10 - get.value(card, player);
		},
		filterTarget(_card, _player, target) {
			const maxHp = Math.max(...game.filterPlayer().map(current => current.hp));
			const maxHand = Math.max(...game.filterPlayer().map(current => current.countCards("h")));
			return target.hp === maxHp || target.countCards("h") === maxHand;
		},
		async content(event) {
			await event.target.damage();
		},
		ai: {
			order: 6,
			result: { target: (player, target) => lethal(player, target, 1) ? -4 : -1 },
		},
	},
	gz_hj_zhiman: {
		scoreActivation() {
			return shouldReplaceVice(get.player());
		},
		audio: "zhiman",
		trigger: { source: "damageBegin2" },
		filter: event => event.player !== event.source && event.player.countCards("hej"),
		check(event, player) {
			const target = event.player;
			if (sameFaction(player, target)) return true;
			if (lethal(player, target, event.num) || event.num > 1) return false;
			return target.getCards("e").some(card => get.value(card, target) >= 6)
				|| get.damageEffect(target, player, player, event.nature) <= 0;
		},
		logTarget: "player",
		async content(_event, trigger, player) {
			trigger.cancel();
			await player.gainPlayerCard(trigger.player, "hej", true);
			if (sameFaction(trigger.player, player) && !trigger.player.storage.gz_hj_zhiman_changed && trigger.player.name2) {
				const change = await trigger.player.chooseBool("制蛮：是否变更副将？").set("ai", () => lib.skill.gz_hj_zhiman.scoreActivation()).forResult("bool");
				if (change) {
					trigger.player.storage.gz_hj_zhiman_changed = true;
					await trigger.player.changeVice();
				}
			}
		},
	},
	gz_hj_diaodu: {
		scoreMove(target) {
			const event = get.event();
			return equipmentPlan(event.player, event.transferOwner, event.transferCard).move(target);
		},
		scoreTarget(owner) {
			return Math.max(...owner.getCards("e").map(card => equipmentPlan(get.player(), owner, card).score));
		},
		scoreButton(button) {
			return equipmentPlan(get.player(), get.event().scoreOwner, button.link).score;
		},
		audio: "diaodu",
		trigger: { player: "phaseZhunbeiBegin" },
		filter: (_event, player) => game.hasPlayer(owner => sameFaction(owner, player) && owner.countCards("e")),
		check: (_event, player) => game.hasPlayer(owner => isAlly(owner, player)
			&& owner.getCards("e").some(card => equipmentPlan(player, owner, card).score > 0)),
		group: "gz_hj_diaodu_draw",
		subSkill: {
			draw: {
				audio: "diaodu",
				trigger: { global: "equipAfter" },
				forced: true,
				logTarget: "player",
				filter: (event, player) => sameFaction(event.player, player) && firstEquip(event.player, event),
				async content(_event, trigger) {
					await trigger.player.draw();
				},
			},
		},
		async cost(event, _trigger, player) {
			const owners = game.filterPlayer(target => sameFaction(target, player) && target.countCards("e"));
			if (!owners.length) return;
			event.result = await player
				.chooseTarget("调度：选择一名同势力角色，获得或移动其一张装备", (_card, _player, target) => get.event().diaoduOwners.includes(target))
				.set("manualConfirm", true).set("diaoduOwners", owners)
				.set("ai", owner => lib.skill.gz_hj_diaodu.scoreTarget(owner))
				.forResult();
		},
		async content(event, _trigger, player) {
			const owner = event.targets[0];
			const picked = await player.choosePlayerCard(owner, "e", true)
				.set("scoreOwner", owner)
				.set("ai", button => lib.skill.gz_hj_diaodu.scoreButton(button)).forResult();
			const card = picked.cards?.[0];
			if (!card) return;
			const recipients = game.filterPlayer(target => target.canEquip(card, true));
			if (recipients.length) {
				const { targets } = await player
					.chooseTarget("调度：移动给一名角色，或取消以获得", (_card, _player, target) => get.event().diaoduRecipients.includes(target))
					.set("diaoduRecipients", recipients)
					.set("transferCard", card).set("transferOwner", owner)
					.set("ai", target => lib.skill.gz_hj_diaodu.scoreMove(target))
					.forResult();
				if (targets?.[0]) {
					await targets[0].equip(card);
					return;
				}
			}
			await player.gain(card, owner, "give");
		},
	},
	gz_hj_huaxing: {
		audio: "huashen",
		enable: "phaseUse",
		trigger: { player: "damageEnd", global: "dyingAfter" },
		filter(event, player) {
			if (event.name === "damage") return event.num > 0;
			if (event.name === "dying") return event.player !== player && event.player.isIn() && event.player.hp > 0;
			return !event.getParent("phaseUse", true)?.gzHjHuaxingUsed;
		},
		async content(event, _trigger, player) {
			// 主动次数仅属于本出牌阶段，不占用受伤或脱离濒死的触发机会。
			if (event.getParent().name === "useSkill") event.getParent("phaseUse").gzHjHuaxingUsed = true;
			const remaining = (_status.characterlist ??= []);
			const enabled = new Set(get.guozhanEnabledCharacters());
			// 魂被移去、换下或技能被移除时仍可回到公共将池，但本局化形不再抽取。
			const seen = (_status.gzHjHuaxingSeen ??= new Set());
			const pool = soulPool();
			const drawn = pool.randomGets(seen.size ? 1 : 3);
			if (drawn.length) {
				for (const name of drawn) seen.add(name);
				remaining.removeArray(drawn);
				player.markAuto("gz_hj_huaxing", drawn);
			}
			const souls = player.getStorage("gz_hj_huaxing");
			if (!souls.length) return;
			const choices = player.hasViceCharacter() ? ["移去一张", "变更副将"] : ["移去一张"];
			const control = choices.length === 1 ? choices[0] : await player.chooseControl(choices)
				.set("prompt", "化形")
				.set("choice", shouldReplaceVice(player) && souls.some(name => get.guozhanReplacementValue(player, 1, name, player) > get.guozhanRemovalCost(player, 1, player)) ? 1 : 0)
				.forResult("control");
			let name = souls[0];
			if (souls.length > 1) {
				const { links } = await player.chooseButton(true, [`化形：${control}，请选择一张“魂”`, [souls, "character"]])
					.set("scoreControl", control)
					.set("ai", button => get.event().scoreControl === "变更副将" ? get.guozhanReplacementValue(get.player(), 1, button.link, get.player()) : 10 - get.guozhanBaseRank(button.link)).forResult();
				name = links?.[0];
			}
			if (!name) return;
			player.unmarkAuto("gz_hj_huaxing", [name]);
			if (control === "变更副将") {
				const vice = player.name2;
				event.toRemove = vice;
				event.toChange = name;
				await event.trigger("removeCharacterBefore");
				player.viceChanged = true;
				await player.reinitCharacter(vice, name);
				if (enabled.has(vice)) remaining.add(vice);
			} else {
				remaining.add(name);
			}
		},
		marktext: "魂",
		intro: {
			mark(dialog, storage, player) {
				if (player.isUnderControl(true) && storage?.length) dialog.addSmall([storage, "character"]);
				else return `共有${get.cnNumber(storage?.length || 0)}张“魂”`;
			},
			content: "共有#张“魂”",
		},
		onremove(player, skill) {
			Reflect.get(_status, "characterlist")?.addArray(player.getStorage(skill));
			delete player.storage[skill];
		},
		check: canDrawSoul,
		ai: { order: 5, result: { player: () => canDrawSoul() ? 1 : 0 } },
	},
	gz_hj_xiongsuan: {
		audio: "xiongsuan",
		limited: true,
		unique: true,
		enable: "phaseUse",
		filter: (_event, player) => player.countCards("h") && game.hasPlayer(current => sameFaction(current, player)),
		filterCard: true,
		filterTarget: (_card, player, target) => sameFaction(target, player),
		async content(event, _trigger, player) {
			player.awakenSkill("gz_hj_xiongsuan");
			await event.target.damage(player);
			await player.draw(3);
			event.target.addTempSkill("gz_hj_xiongsuan_reset", "phaseAfter");
			event.target.markAuto("gz_hj_xiongsuan_reset", [player]);
		},
		subSkill: {
			reset: {
				charlotte: true,
				onremove: true,
				trigger: { global: "phaseEnd" },
				forced: true,
				async content(_event, _trigger, player) {
					const limited = resetOptions(player);
					if (!limited.length) return;
					const control = await player.chooseControl(limited.map(skill => get.translation(skill)).concat("cancel2")).set("prompt", "凶算：重置一个限定技").forResult("control");
					const skill = limited.find(name => get.translation(name) === control);
					if (skill) player.restoreSkill(skill);
				},
			},
		},
		check: card => get.name(card) === "tao" ? 0 : 8 - get.value(card),
		ai: {
			order: 1,
			result: {
				target(player, target) {
					if (target.hp <= 1 && !target.hujia) return 0;
					const reset = target === player || [0, 1].some(slot => !target.isUnseen(slot)
						&& get.character(target["name" + (slot + 1)])?.skills.some(key =>
							lib.skill[key]?.limited && target.awakenedSkills.includes(key)));
					const cost = target.hujia ? 0 : target.hp === 2 ? 4 : 1.5;
					const draw = player.countCards("h") <= 2 ? 3 : player.needsToDiscard() ? 0 : 2;
					return reset ? Math.max(0, draw + 1 - cost) : 0;
				},
			},
		},
	},
	gz_hj_naoxi: {
		audio: "xinfu_yisuan",
		usable: 1,
		trigger: { player: "useCardAfter" },
		filter: event => get.type(event.card) === "trick",
		check: copyTrick,
		async content(_event, trigger, player) {
			await player.loseMaxHp();
			if (!player.isIn()) return;
			await player.chooseUseTarget({
				card: { name: trigger.card.name, isCard: true },
				targets: game.filterPlayer(target => !trigger.targets?.includes(target)),
				prompt: `挠袭：视为再使用【${get.translation(trigger.card.name)}】，不能包含原目标`,
			});
		},
	},
	gz_hj_sidao: {
		scoreCard(card) {
			return Math.max(0, ...get.event().sidaoTargets.map(target => sidaoScore(get.player(), target, card)));
		},
		scoreTarget(target) {
			return sidaoScore(get.player(), target, get.event().scoreGivenCard);
		},
		usable: 1,
		trigger: { player: "useCardAfter" },
		filter(event, player) {
			return get.info("gz_hj_sidao").getTargets(event, player).length > 0;
		},
		getTargets(event, player) {
			const history = player.getHistory("useCard");
			const previous = history[history.indexOf(event) - 1];
			const color = get.color(event.card);
			if (!previous || !["red", "black"].includes(color) || get.color(previous.card) !== color) return [];
			return (event.targets || []).filter(target => target !== player && target.isIn() && previous.targets?.includes(target) &&
				player.hasCard(card => player.canUse(get.autoViewAs({ name: "shunshou" }, [card]), target, false), "h"));
		},
		async cost(event, trigger, player) {
			const targets = get.info("gz_hj_sidao").getTargets(trigger, player);
			const result = await player.chooseCard("h", 1, "伺盗：是否将一张手牌当【顺手牵羊】对" + get.translation(targets) + "使用？")
				.set("sidaoTargets", targets)
				.set("filterCard", (card, player) => get.event().sidaoTargets.some(target =>
					player.canUse(get.autoViewAs({ name: "shunshou" }, [card]), target, false)))
				.set("ai", card => lib.skill.gz_hj_sidao.scoreCard(card)).forResult();
			if (!result.bool) return;
			const trick = get.autoViewAs({ name: "shunshou" }, result.cards);
			const legal = targets.filter(target => player.canUse(trick, target, false));
			if (!legal.length) return;
			// 两张多目标牌可能有不止一个共同目标，只有这时才需要区分。
			if (legal.length > 1) {
				const choice = await player.chooseTarget("伺盗：选择【顺手牵羊】的目标", (_card, _player, target) => get.event().sidaoTargets.includes(target))
					.set("sidaoTargets", legal)
					.set("scoreGivenCard", result.cards[0])
					.set("ai", target => lib.skill.gz_hj_sidao.scoreTarget(target)).forResult();
				if (!choice.bool) return;
				event.result = { bool: true, cards: result.cards, targets: choice.targets };
			} else {
				event.result = { bool: true, cards: result.cards, targets: legal };
			}
		},
		async content(event, _trigger, player) {
			await player.useCard({ name: "shunshou" }, event.cards, event.targets);
		},
	},
	gz_hj_yingzheng: {
		trigger: { global: "useCardAfter" },
		filter(event, player) {
			if (!sameFaction(event.player, player) || _status.currentPhase !== event.player) return false;
			if (!event.card?.yingbian) return false;
			return !event.player.getStorage("gz_hj_yingzheng_used").includes(player);
		},
		async content(_event, trigger, player) {
			trigger.player.markAuto("gz_hj_yingzheng_used", [player]);
			trigger.player.addTempSkill("gz_hj_yingzheng_clear");
			const give = await trigger.player.chooseBool(`应政：是否令${get.translation(player)}获得此牌？`).set("scorePlayer", player).set("ai", () => get.guozhanAttitudeOf(get.player(), get.event().scorePlayer) > 0).forResult("bool");
			if (!give) return;
			const cards = (trigger.cards || []).filter(card => get.position(card, true) === "d");
			if (cards.length) await player.gain(cards, "gain2");
		},
		subSkill: { clear: { charlotte: true, onremove(player) { delete player.storage.gz_hj_yingzheng_used; } } },
	},
	gz_hj_bolv: {
		enable: "phaseUse",
		filter: (_event, player) => player.countCards("h") > 0,
		usable: 1,
		filterTarget: true,
		async content(event, _trigger, player) {
			const recast = await player.chooseCard("h", true, "拨律：重铸一张手牌").set("ai", c => -get.value(c, get.player())).forResult();
			const card = recast.cards?.[0];
			if (!card) return;
			const suit = get.suit(card, player);
			await player.recast(card);
			const map = { spade: "富甲", heart: "残躯", club: "助战", diamond: "空巢" };
			event.target.storage.gz_hj_bolv_suit = map[suit] || suit;
			event.target.addTempSkill("gz_hj_bolv_mark", { player: "useCardAfter" });
		},
		subSkill: { mark: { charlotte: true, onremove: true, intro: { content: storage => `下一张应变牌条件改为${storage}` } } },
		ai: { order: 6, result: { target: (player, target) => target === player ? 1 : 0 } },
	},
	gz_hj_huru: {
		usable: 1,
		trigger: { player: "damageBegin2", source: "damageBegin2" },
		filter: event => event.source?.countCards("h") && event.player.countCards("h"),
		check: (event, player) => attitudeOf(player, event.player) > 0 && attitudeOf(player, event.source) <= 0,
		async content(_event, trigger, player) {
			const sourceCard = (await trigger.source.chooseCard("h", true, "忽辱：展示一张手牌").forResult()).cards?.[0];
			const hurtCard = (await trigger.player.chooseCard("h", true, "忽辱：展示一张手牌").forResult()).cards?.[0];
			if (!sourceCard || !hurtCard) return;
			await trigger.source.showCards([sourceCard]);
			await trigger.player.showCards([hurtCard]);
			if (get.suit(sourceCard) === get.suit(hurtCard)) await player.gain([sourceCard, hurtCard], "gain2");
			if (get.type2(sourceCard) === get.type2(hurtCard)) trigger.num--;
		},
	},
	gz_hj_wudu: {
		scoreControl() {
			return showOrHurt(get.player());
		},
		enable: "phaseUse",
		usable: 1,
		filterCard: true,
		check: keepDefense,
		filterTarget: (_card, _player, target) => target.countCards("h"),
		async content(event, _trigger, player) {
			const control = await event.target.chooseControl("展示手牌", "受到伤害").set("prompt", "武督").set("ai", () => lib.skill.gz_hj_wudu.scoreControl()).forResult("control");
			if (control === "展示手牌") {
				event.target.addTempSkill("gz_hj_wudu_show", { player: "phaseAfter" });
				event.target.markSkill("gz_hj_wudu_show");
			} else await event.target.damage(player);
		},
		subSkill: { show: { charlotte: true, mark: true, intro: { content: "手牌对所有角色可见" } } },
		ai: { order: 6, result: { target: (_p, t) => t.hasSkill("gz_hj_wudu_show") ? 0 : -Math.min(t.countCards("h"), 4) } },
	},
	gz_hj_lianzi: {
		enable: "phaseUse",
		usable: 1,
		filterCard: true,
		async content(event, _trigger, player) {
			const wuPlayers = game.filterPlayer(current => current.identity === "wu");
			const count = game.countPlayer(target => wuPlayers.some(source => source !== target && source.inRange(target)));
			const cards = count ? get.cards(count) : [];
			if (cards.length) {
				await game.cardsGotoOrdering(cards);
				await player.showCards(cards, "敛资");
			}
			const type = get.type2(event.cards[0]);
			const matched = cards.filter(card => get.type2(card) === type);
			if (matched.length) await player.gain(matched, "gain2");
			const rest = cards.filter(card => !matched.includes(card));
			if (rest.length) await game.cardsDiscard(rest);
			const gained = player.getHistory("gain").reduce((sum, evt) => sum + (evt.cards?.length || 0), 0);
			if (gained >= game.countPlayer()) {
				player.removeSkill("gz_hj_lianzi");
				await player.addSkills("gz_zhiheng");
			}
		},
		ai: { order: 7, result: { player: 1 } },
	},
	gz_feixiong: {
		limited: true,
		enable: "phaseUse",
		filterTarget: (_card, player, target) => target !== player && target.hp === player.hp,
		async content(event, _trigger, player) {
			player.awakenSkill("gz_feixiong");
			const target = event.target;
			if (player.canUse({ name: "shunshou" }, target, false)) await player.useCard({ name: "shunshou", isCard: true }, target, false);
			if (target.isIn() && player.canUse({ name: "sha" }, target, false)) await player.useCard({ name: "sha", isCard: true }, target, false);
		},
		ai: { order: 8, result: { target: -2 } },
	},
};
