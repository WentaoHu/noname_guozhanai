import { allocation } from "../../ai/planner/skills.js";
import { rescueSlot } from "./hanjinFormationAI.js";
import { attitudeOf } from "../../ai/queries.js";
import { yajunCard, yajunTarget } from "./fenbiAI.js";
import { game, get, lib, ui, _status } from "noname";
import {
	dingjunButton, dingjunRecipient, dingjunVictim, jueyanCard, jueyanSource, keshouCard,
	keepCost, yongsiChoice, zhengbiGift, zhengbiReturn, zhengbiTarget,
} from "./quanAI.js";

const sameFaction = (first, second) => first === second || first.isFriendOf(second);

// 交牌会触发其他技能，AI 预估与实际结算分别取一次当时的体力。
function fudiTargets(player, source) {
	const list = game.filterPlayer(target => sameFaction(target, source) && target.hp >= player.hp);
	if (!list.length) return [];
	const highest = Math.max(...list.map(target => target.hp));
	return list.filter(target => target.hp === highest);
}

function fudiScore(target, player) {
	const effect = get.damageEffect(target, player, player);
	if (attitudeOf(player, target) >= 0 || effect <= 0) return Math.min(0, effect);
	// 只在合法、伤害有利的敌人之间比较威胁度。
	return get.guozhanFocusScore(player, target, { engine: effect, direct: true });
}

/** @type {Record<string, Skill>} */
export default {
	gz_hj_zhengbi: {
		scoreCard: zhengbiGift,
		scoreCard2: zhengbiReturn,
		audio: "zhengbi",
		enable: "phaseUse",
		filter(_event, player) {
			return (player.storage.gz_hj_zhengbi_remaining ?? 1) > 0 && player.countCards("he") > 0;
		},
		filterTarget: true,
		async content(event, _trigger, player) {
			const given = await player.chooseCard("he", true, "征辟：交给其一张牌").set("ai", card => lib.skill.gz_hj_zhengbi.scoreCard(card)).forResult();
			if (!given.bool) return;
			const remaining = player.storage.gz_hj_zhengbi_remaining
				?? (event.target.isUnseen(0) || event.target.isUnseen(1) ? 2 : 1);
			player.storage.gz_hj_zhengbi_remaining = remaining - 1;
			player.addTempSkill("gz_hj_zhengbi_clear", { global: "phaseAfter" });
			await player.give(given.cards, event.target);
			// 交牌触发的得失牌技能可能改变可选牌组，按实际收到牌后的区域判断。
			const target = event.target;
			const basics = target.countCards("he", card => get.type(card) === "basic");
			if (basics < 2 && target.countCards("he") === basics) return;
			const back = await target.chooseCard("he", true, "征辟：交给其一张非基本牌，或两张基本牌", card => {
				if (get.type(card) !== "basic") return !ui.selected.cards.length;
				return get.event().basicPair && ui.selected.cards.every(chosen => get.type(chosen) === "basic");
			}).set("basicPair", basics >= 2).set("complexCard", true)
				.set("selectCard", () => {
					const first = ui.selected.cards[0];
					if (!first) return [1, 2];
					const count = get.type(first) === "basic" ? 2 : 1;
					return [count, count];
				})
				.set("ai", card => lib.skill.gz_hj_zhengbi.scoreCard2(card)).forResult();
			const cards = back.cards || [];
			const ok = cards.length === 1 && get.type(cards[0]) !== "basic"
				|| cards.length === 2 && cards.every(card => get.type(card) === "basic");
			if (ok) await target.give(cards, player);
		},
		ai: { order: 6, result: { target: zhengbiTarget } },
		subSkill: {
			clear: {
				charlotte: true,
				onremove(player) {
					delete player.storage.gz_hj_zhengbi_remaining;
				},
			},
		},
	},
	gz_hj_yajun: {
		scoreTarget: yajunTarget,
		trigger: { player: "phaseDrawBegin2" },
		filter: event => !event.numFixed,
		async content(_event, trigger, player) {
			// 裁定允许保留额外摸牌并放弃拼点。手牌上限只在实际拼点后改变。
			trigger.num++;
			const { targets } = await player.chooseTarget("雅俊：与一名角色拼点", (_card, source, target) => source.canCompare(target))
				.set("ai", target => lib.skill.gz_hj_yajun.scoreTarget(target)).forResult();
			const target = targets?.[0];
			if (!target) return;
			const compared = await player.chooseToCompare(target, yajunCard).forResult();
			if (compared?.cancelled) return;
			const hidden = game.filterPlayer().reduce((sum, current) =>
				sum + [0, 1].filter(slot => current["name" + (slot + 1)] && current.isUnseen(slot)).length, 0);
			player.storage.gz_hj_yajun_mod = compared?.bool ? Math.max(1, hidden) : -1;
			player.addTempSkill("gz_hj_yajun_mod", { global: "phaseAfter" });
			player.markSkill("gz_hj_yajun_mod");
		},
		subSkill: {
			mod: {
				charlotte: true,
				onremove: true,
				mark: true,
				marktext: "雅",
				intro: {
					name: "雅俊",
					content(amount) {
						return `本回合手牌上限${amount > 0 ? "+" : ""}${amount}。`;
					},
				},
				mod: { maxHandcard: (player, num) => num + (player.storage.gz_hj_yajun_mod || 0) },
			},
		},
	},
	gz_hj_daixing: {
		locked: true,
		global: "gz_hj_daixing_sync",
	},
	gz_hj_daixing_sync: {
		charlotte: true,
		trigger: { global: ["gameDrawAfter", "enterGame", "showCharacterAfter", "hideCharacterAfter", "changeCharacterAfter", "removeCharacterAfter", "dieAfter"] },
		forced: true,
		silent: true,
		filter: (_event, player) => player === game.findPlayer(() => true),
		async content() {
			const cuiyan = game.findPlayer(current => (current.name1 === "gz_cuiyan" && !current.isUnseen(0))
				|| (current.name2 === "gz_cuiyan" && !current.isUnseen(1)));
			const lord = cuiyan && game.findPlayer(current => !current.isUnseen(0) && get.is.jun(current.name1) && sameFaction(current, cuiyan));
			const holder = lord || cuiyan;
			for (const current of game.filterPlayer2()) {
				if (current !== holder && current.additionalSkills?.gz_hj_daixing) current.removeAdditionalSkill("gz_hj_daixing");
			}
			if (holder && !holder.hasSkill("gz_jianxiong")) holder.addAdditionalSkill("gz_hj_daixing", "gz_jianxiong");
		},
	},
	gz_hj_dingjun: {
		scoreButtonCost: dingjunButton,
		scoreCard(card) {
			return -keepCost(card, get.player());
		},
		cardScore(card) {
			return 9 - keepCost(card, get.player());
		},
		targetScore(target) {
			const [recipient] = ui.selected.targets;
			return recipient ? dingjunVictim(get.player(), recipient, target) : dingjunRecipient(get.player(), target);
		},
		audio: "xinxuanhuo",
		trigger: { player: "phaseDrawEnd" },
		filter: (_event, player) => player.countCards("h") >= 2 && game.hasPlayer(recipient => recipient !== player
			&& game.hasPlayer(target => get.guozhanDingjunCanTarget(player, recipient, target))),
		async cost(event, _trigger, player) {
			const given = await player.chooseCardTarget({
				filterCard: true,
				selectCard: 2,
				selectTarget: 2,
				complexTarget: true,
				complexSelect: true,
				manualConfirm: true,
				ai1: card => lib.skill.gz_hj_dingjun.cardScore(card),
				ai2: target => lib.skill.gz_hj_dingjun.targetScore(target),
				position: "h",
				filterTarget: (_card, source, target) => {
					const [recipient] = ui.selected.targets;
					if (recipient) return get.guozhanDingjunCanTarget(source, recipient, target);
					return target !== source && game.hasPlayer(victim => get.guozhanDingjunCanTarget(source, target, victim));
				},
				targetprompt: ["收牌", "出杀目标"],
				prompt: "定军：选两张手牌，再依次选收牌角色和其攻击范围内的【杀】目标",
			}).forResult();
			if (given.bool) event.result = { bool: true, cards: given.cards, targets: given.targets };
		},
		async content(event, _trigger, player) {
			const [recipient, target] = event.targets;
			await player.give(event.cards, recipient);
			const options = get.inpileVCardList(link => link[2] === "sha");
			const used = await recipient.chooseButton(
				[`定军：选择一种【杀】对${get.translation(target)}使用，或取消并交还至少两张牌`, [options, "vcard"]]
			).set("filterButton", button => {
				const event = get.event();
				return event.player.canUse({ name: "sha", nature: button.link[3], isCard: true }, event.dingjunTarget);
			}).set("dingjunTarget", target)
				.set("ai", item => lib.skill.gz_hj_dingjun.scoreButtonCost(item)).forResult();
			if (used.bool) await recipient.useCard({ name: "sha", nature: used.links[0][3], isCard: true }, target, false);
			else if (recipient.countCards("he") >= 2) {
				await recipient.chooseToGive(player, "he", [2, Infinity], true, "定军：交给至少两张牌")
					.set("ai", card => lib.skill.gz_hj_dingjun.scoreCard(card));
			}
		},
	},
	gz_hj_enyuan: {
		audio: "xinenyuan",
		forced: true,
		trigger: { player: ["gainAfter", "damageEnd"] },
		filter(event, player) {
			if (event.name === "damage") return event.source && event.source !== player;
			return event.player === player && event.cards?.length >= 2 && event.giver?.isIn() && event.giver !== player;
		},
		async content(_event, trigger, player) {
			if (trigger.name === "damage") {
				const heart = await trigger.source.chooseCard("he", card => get.suit(card) === "heart", "恩怨：展示并交给一张红桃牌，否则失去1点体力").forResult();
				if (heart?.bool) {
					await trigger.source.showCards(heart.cards);
					await trigger.source.give(heart.cards, player);
				} else await trigger.source.loseHp();
				return;
			}
			if (trigger.giver?.isIn()) await trigger.giver.draw();
		},
	},
	gz_hj_jianglue: {
		audio: "jianglue",
		limited: true,
		enable: "phaseUse",
		async content(_event, _trigger, player) {
			player.awakenSkill("gz_hj_jianglue");
			const friends = [];
			for (const target of game.filterPlayer().sortBySeat()) {
				if (!sameFaction(target, player) && player.identity !== "ye" && target.identity === "unknown") {
					if (!target.wontYe(player.identity)) continue;
					const slots = [0, 1].filter(slot => {
						const name = target["name" + (slot + 1)];
						return name && target.isUnseen(slot) && get.character(name)?.group === player.identity && !get.is.double(name)
							&& game.checkMod(target, name, "unchanged", "guozhanRevealEnabled", target) !== false;
					});
					const choices = slots.map(slot => slot === 0 ? "明置主将" : "明置副将");
					if (slots.length === 2) choices.push("明置双将");
					if (!choices.length) continue;
					const { control } = await target.chooseControl([...choices, "cancel2"])
						.set("prompt", "将略：是否明置武将牌，增加1点体力上限并回复1点体力？")
						.set("scoreTarget", target)
						.set("ai", () => get.guozhanRevealControl(get.event().scoreTarget, { benefit: 4 })).forResult();
					const index = choices.indexOf(control);
					if (index < 0) continue;
					await target.showCharacter(slots[index] ?? 2, undefined, true);
				}
				if (target.isIn() && sameFaction(target, player)) friends.push(target);
			}
			for (const target of friends) {
				await target.gainMaxHp(true);
				await target.recover();
			}
			await player.draw(friends.length);
			const recipients = friends.filter(target => target !== player && target.isIn());
			if (!recipients.length) return;
			const gift = await player.chooseCardTarget({
				filterCard: true,
				selectCard: [1, recipients.length],
				position: "he",
				filterTarget: (_card, source, target) => target !== source && get.event().jianglueFriends.includes(target),
				selectTarget: () => ui.selected.cards.length,
				prompt: "将略：可以交给同势力其他角色各一张牌",
			}).set("jianglueFriends", recipients).forResult();
			if (!gift.bool) return;
			for (let index = 0; index < gift.targets.length; index++) {
				const card = gift.cards[index];
				const target = gift.targets[index];
				if (!card || !target) continue;
				await player.give(card, target);
				await target.chooseToUse("将略：是否使用一张牌？");
			}
		},
		ai: { order: 1, result: { player: 1 } },
	},
	gz_hj_jueyan: {
		scoreButton(button) {
			return jueyanCard(button.link);
		},
		scoreTarget: jueyanSource,
		scoreControl() {
			const { draw } = allocation(get.player(), get.event().scoreOptionCount);
			return draw ? draw - 1 : get.event().scoreOptionCount;
		},
		scoreControl2() {
			const { range } = allocation(get.player(), get.event().scoreOptionCount);
			return range ? range - 1 : get.event().scoreOptionCount;
		},
		audio: "drlt_jueyan",
		mainSkill: true,
		init(player) {
			if (player.checkMainSkill("gz_hj_jueyan")) player.removeMaxHp();
		},
		trigger: { player: "phaseZhunbeiBegin" },
		filter: (_event, player) => player.countCards("hej"),
		async cost(event, _trigger, player) {
			const dialog = ["决堰：选择一张牌和一名其他角色，令其将此牌当冰杀对你使用"];
			for (const [position, label] of [["h", "手牌"], ["e", "装备区"], ["j", "判定区"]]) {
				const cards = player.getCards(position);
				if (cards.length) dialog.push(label, cards);
			}
			const result = await player.chooseButtonTarget({
				createDialog: dialog,
				filterTarget: (_card, source, target) => target !== source,
				manualConfirm: true,
				ai1: button => lib.skill.gz_hj_jueyan.scoreButton(button),
				ai2: target => lib.skill.gz_hj_jueyan.scoreTarget(target),
			}).forResult();
			if (result.bool) event.result = { bool: true, cards: result.links, targets: result.targets };
		},
		async content(event, _trigger, player) {
			const card = event.cards[0];
			const target = event.targets[0];
			await target.useCard({ name: "sha", nature: "ice", isCard: true, cards: [card] }, [card], player, false);
			player.storage.gz_hj_jueyan_bonus = 3;
			player.storage.gz_hj_jueyan_range = 0;
			player.addTempSkill("gz_hj_jueyan_bonus", { global: "phaseAfter" });
			player.markSkill("gz_hj_jueyan_bonus");
		},
		subSkill: {
			bonus: {
				charlotte: true,
				mark: true,
				marktext: "堰",
				intro: { name: "决堰", content: "剩余#点，本回合未分配的点数计入额外【杀】次数。" },
				onremove(player) {
					delete player.storage.gz_hj_jueyan_bonus;
					delete player.storage.gz_hj_jueyan_range;
				},
				group: "gz_hj_jueyan_range",
				mod: {
					cardUsable: (card, player, num) => card.name === "sha" ? num + (player.storage.gz_hj_jueyan_bonus || 0) : undefined,
					attackRange: (player, range) => range + (player.storage.gz_hj_jueyan_range || 0),
				},
				trigger: { player: "phaseDrawBegin2" },
				direct: true,
				filter: (event, player) => !event.numFixed && player.storage.gz_hj_jueyan_bonus > 0,
				async content(_event, trigger, player) {
					const options = Array.from({ length: player.storage.gz_hj_jueyan_bonus }, (_, index) => `多摸${index + 1}张`);
					const { control } = await player.chooseControl([...options, "cancel2"]).set("prompt", "决堰：分配点数来增加本次摸牌数")
						.set("scoreOptionCount", options.length)
						.set("ai", () => lib.skill.gz_hj_jueyan.scoreControl()).forResult();
					const count = options.indexOf(control) + 1;
					if (!count) return;
					trigger.num += count;
					player.storage.gz_hj_jueyan_bonus -= count;
					player.markSkill("gz_hj_jueyan_bonus");
				},
			},
			range: {
				charlotte: true,
				enable: "phaseUse",
				remainingRangePoints(player) {
					const spentSha = Math.max(0, (player.getStat("card")?.sha || 0) - 1);
					return Math.max(0, player.storage.gz_hj_jueyan_bonus - spentSha);
				},
				filter: (_event, player) => lib.skill.gz_hj_jueyan_range.remainingRangePoints(player) > 0,
				ai: {
					order: 5,
					result: { player: p => allocation(p, lib.skill.gz_hj_jueyan_range.remainingRangePoints(p)).range ? 1 : 0 },
				},
				async content(_event, _trigger, player) {
					const options = Array.from({ length: lib.skill.gz_hj_jueyan_range.remainingRangePoints(player) }, (_, index) => `攻击范围+${index + 1}`);
					const { control } = await player.chooseControl([...options, "cancel2"]).set("prompt", "决堰：分配剩余点数来增加本回合攻击范围")
						.set("scoreOptionCount", options.length)
						.set("ai", () => lib.skill.gz_hj_jueyan.scoreControl2()).forResult();
					const count = options.indexOf(control) + 1;
					if (!count) return;
					player.storage.gz_hj_jueyan_bonus -= count;
					player.storage.gz_hj_jueyan_range += count;
					player.syncStorage("gz_hj_jueyan_range");
					player.markSkill("gz_hj_jueyan_bonus");
				},
			},
		},
	},
	gz_hj_keshou: {
		audio: "keshou",
		enable: ["chooseToUse", "chooseToRespond"],
		filterCard: true,
		check: keshouCard,
		selectCard: 2,
		position: "hes",
		viewAs: { name: "shan" },
		prompt: "将两张牌当【闪】使用",
		group: ["gz_hj_keshou_wuxie", "gz_hj_keshou_fish"],
		subSkill: {
			wuxie: {
				audio: "gz_hj_keshou",
				enable: ["chooseToUse", "chooseToRespond"],
				filterCard: true,
				selectCard: 2,
				position: "hes",
				viewAs: { name: "wuxie" },
				prompt: "将两张牌当【无懈可击】使用",
			},
			fish: {
				trigger: { player: ["useCard1", "respond"] },
				direct: true,
				filter(event, player) {
					return ["gz_hj_keshou", "gz_hj_keshou_wuxie"].includes(event.skill)
						&& player.identity === "wu" && !game.hasPlayer(target => target !== player && target.identity === "wu");
				},
				async content(_event, _trigger, player) {
					const choices = ["获得阴阳鱼"];
					if (player.hasMark("yinyang_mark")) choices.push("消耗阴阳鱼并摸牌");
					const { control } = await player.chooseControl([...choices, "cancel2"]).set("prompt", "恪守：你是场上唯一的吴势力角色").forResult();
					if (control === choices[0]) player.addMark("yinyang_mark", 1);
					else if (control === "消耗阴阳鱼并摸牌") {
						player.removeMark("yinyang_mark", 1);
						await player.draw();
					}
				},
			},
		},
	},
	gz_hj_congjian: {
		audio: "drlt_congjian",
		forced: true,
		trigger: { global: "damageBegin1" },
		filter(event, player) {
			if (_status.currentPhase === player) return event.source && event.source !== player;
			return event.source === player && _status.currentPhase !== player;
		},
		async content(_event, trigger) { trigger.num++; },
	},
	gz_hj_fudi: {
		scoreTarget(target) {
			return fudiScore(target, get.player());
		},
		audio: "gzfudi",
		trigger: { player: "damageEnd" },
		filter: (event, player) => event.source?.isIn() && player.countCards("h"),
		async cost(event, trigger, player) {
			const attack = fudiTargets(player, trigger.source).some(target => fudiScore(target, player) > 0);
			event.result = await player.chooseCard("h", get.prompt2(event.skill, trigger.source))
				.set("ai", card => get.event().attack ? 8 - get.value(card) : 0)
				.set("attack", attack).forResult();
		},
		async content(event, trigger, player) {
			await player.give(event.cards, trigger.source);
			const tied = fudiTargets(player, trigger.source);
			if (!tied.length) return;
			let victim = tied[0];
			if (tied.length > 1) {
				const targets = await player.chooseTarget("附敌：选择一名体力最高的角色受到伤害", true,
					(_card, _player, target) => get.event().fudiTargets.includes(target))
					.set("fudiTargets", tied)
					.set("ai", target => lib.skill.gz_hj_fudi.scoreTarget(target))
					.forResult("targets");
				victim = targets[0];
			}
			// 交牌后必须结算，由从谏在 damageBegin1 统一加伤。
			await victim.damage(player);
		},
	},
	gz_hj_yongsi: {
		scoreOrder: yongsiChoice,
		audio: "yongsi2.mp3",
		enable: "phaseUse",
		usable: 1,
		filterTarget: (_card, player, target) => target !== player && target.hasHistory("gain", gain => gain.getParent()?.name === "draw"),
		async content(event, _trigger, player) {
			const target = event.target;
			const { junling, targets } = await player.chooseJunlingFor(target).forResult();
			const { index } = await target.chooseJunlingControl(player, junling, targets)
				.set("choiceList", ["执行军令", "不执行，袁术获得你的手牌后再交给你等量的牌"])
				.set("ai", () => lib.skill.gz_hj_yongsi.scoreOrder()).forResult();
			if (index === 0) {
				await target.carryOutJunling(player, junling, targets);
				return;
			}
			const hands = target.getCards("h");
			if (hands.length) await player.gain(hands, target, "giveAuto");
			if (player.countCards("he") >= hands.length && hands.length) await player.chooseToGive(target, "he", hands.length, true, "庸肆：交还等量的牌");
		},
		ai: { order: 6, result: { target: -1 } },
	},
	gz_hj_weidi: { inherit: "gzyongsi" },
	gz_hj_chengxi: {
		trigger: { player: "phaseZhunbeiBegin" },
		async content(_event, _trigger, player) {
			const result = await player.chooseTarget("乘隙：令一名角色视为使用【以逸待劳】").set("ai", target => get.guozhanAttitudeOf(get.player(), target)).forResult();
			const target = result.targets?.[0];
			if (!target) return;
			await target.chooseUseTarget({ name: "yiyi", isCard: true }, true);
		},
	},
	gz_hj_zhuizhu: {
		round: 1,
		trigger: { global: "damageBegin4" },
		filter: event => event.player.hp <= event.num,
		check: (event, player) => attitudeOf(player, event.player) !== 0,
		async content(_event, trigger, player) {
			const { junling, targets } = await player.chooseJunlingFor(trigger.player).forResult();
			const { index } = await trigger.player.chooseJunlingControl(player, junling, targets).set("choiceList", ["执行军令，卫瓘可以防止此伤害", "拒绝军令，此伤害翻倍"]).forResult();
			if (index === 0) {
				await trigger.player.carryOutJunling(player, junling, targets);
				const prevent = await player.chooseBool("追诛：是否防止此伤害？").set("scoreTarget", trigger.player).set("ai", () => get.guozhanAttitudeOf(get.player(), get.event().scoreTarget) > 0).forResult("bool");
				if (prevent) trigger.cancel();
			} else trigger.num *= 2;
		},
	},
	gz_hj_shangbai: {
		trigger: { source: "damageEnd" },
		filter: event => event.player !== event.source,
		check: (event, player) => attitudeOf(player, event.player) < 0,
		async content(_event, trigger, player) {
			for (const position of ["h", "e", "j"]) {
				if (trigger.player.countCards(position)) await player.discardPlayerCard(trigger.player, position, true);
			}
		},
	},
	gz_hj_feilu: {
		scoreControl() {
			return rescueSlot(get.player(), get.event().scoreSource);
		},
		trigger: { global: "dying" },
		filter: (event, player) => !player.getStorage("gz_hj_feilu_used").includes(event.player),
		check: (event, player) => event.player.hp === 0 && attitudeOf(player, event.player) > 0 && event.player.canRemoveCharacter(),
		async content(_event, trigger, player) {
			player.markAuto("gz_hj_feilu_used", [trigger.player]);
			const control = trigger.player.canRemoveCharacter() && await trigger.player.chooseControl("移除武将", "失去废戮").set("prompt", "废戮：移除一个武将并回复1点体力，或令贾南风失去此技能并且你死亡").set("ai", () => 0).forResult("control");
			if (control === "移除武将" && trigger.player.canRemoveCharacter()) {
				const slot = trigger.player.name2 ? await player.chooseControl("主将", "副将").set("scoreSource", trigger.player).set("ai", () => lib.skill.gz_hj_feilu.scoreControl()).forResult("index") : 0;
				await trigger.player.removeCharacter(slot);
				await trigger.player.recover();
			} else {
				player.removeSkill("gz_hj_feilu");
				trigger.player.die();
			}
		},
	},
	gz_hj_huibian: {
		enable: "phaseUse",
		usable: 1,
		filterTarget: (_card, player, target) => target.identity === "wei" || (target.isFriendOf(player) && player.identity === "wei"),
		selectTarget: 2,
		multitarget: true,
		complexTarget: true,
		async content(event, _trigger, player) {
			const [hurt, heal] = event.targets;
			await hurt.damage(player);
			if (hurt.isIn()) await hurt.draw(2);
			if (heal.isIn() && heal !== hurt) await heal.recover();
		},
		ai: { order: 5, result: { target: 1 } },
	},
	gz_hj_zongyu: {
		trigger: { player: "damageEnd" },
		async content(_event, _trigger, player) {
			const field = game.filterPlayer().reduce((list, current) => list.concat(current.getCards("e", card => card.name === "liulongcanjia")), []);
			const discard = Array.from(ui.discardPile.childNodes).filter(card => card.name === "liulongcanjia");
			const cards = field.concat(discard);
			if (!cards.length) return;
			const card = cards[0];
			if (player.canEquip(card, true)) await player.equip(card);
		},
	},
	gz_wudang: {
		// 实际伤害已结算，濒死求桃尚未开始。被防止的伤害不会触发。
		trigger: { source: "damage" },
		filter: event => event.card?.name === "sha" && event.num > 0 && event.player.isIn() && _status.currentPhase,
		check: (event, player) => attitudeOf(player, event.player) < 0,
		logTarget: "player",
		async content(_event, trigger) {
			const target = trigger.player;
			target.addTempSkill("gz_wudang_block", { global: "phaseAfter" });
			target.addMark("gz_wudang_block", 1, false);
		},
		subSkill: {
			block: {
				charlotte: true,
				mark: true,
				marktext: "无当",
				intro: { name: "无当", content: "还有#层无当。" },
				onremove: true,
				trigger: { player: "recoverBefore", global: "phaseEnd" },
				forced: true,
				silent: true,
				filter: (_event, player) => player.hasMark("gz_wudang_block"),
				async content(_event, trigger, player) {
					const count = player.countMark("gz_wudang_block");
					if (trigger.name === "recover") {
						trigger.cancel();
						player.removeMark("gz_wudang_block", 1, false);
						if (count === 1) player.removeSkill("gz_wudang_block");
					} else {
						player.removeSkill("gz_wudang_block");
						for (let index = 0; index < count && player.isIn(); index++) {
							for (const position of ["h", "e", "j"]) {
								if (player.countCards(position)) await player.chooseToDiscard(position, 1, true);
							}
						}
					}
				},
			},
		},
	},
	gz_huche: {
		round: 1,
		trigger: { global: "phaseUseBegin" },
		filter(event, player) {
			return event.player !== player && event.player.inRange(player) && player.inRange(event.player) && event.player.countCards("e");
		},
		async content(_event, trigger, player) {
			const wasInRange = trigger.player.inRange(player);
			const picked = await player.choosePlayerCard(trigger.player, "e", "胡车儿：获得一张装备并可使用").forResult();
			const card = picked.cards?.[0];
			if (!card) return;
			await player.gain(card, trigger.player, "giveAuto");
			if (player.getCards("h").includes(card) && player.hasUseTarget(card)) {
				const use = await player.chooseBool("胡车儿：是否使用这张装备？").forResult("bool");
				if (use && player.getCards("h").includes(card)) await player.chooseUseTarget(card, true);
			}
			if (wasInRange && !trigger.player.inRange(player)) await player.draw();
		},
	},
};
