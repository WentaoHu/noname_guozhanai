import { swapPayoff } from "./jinArsenalAI.js";
import { game, get, lib, ui } from "noname";
import { generalSlots, offerSwap } from "../../generalSwap.js";
import { canshiLoop, recordCanshiTransfer } from "./canshiLoop.js";
import { voices } from "./bingqingVoices.js";
import {
	acceptDraw, comparePartner, compareSwap, drawButton, drawReplacement, inverseAttack, inverseCard,
	inverseChoice, recoveryTarget, neifaDiscard, safeLink, startNeifa,
} from "./faAI.js";

const ally = (a, b) => a === b || a.sameIdentityAs(b);
const damageCard = card => get.tag(card, "damage") > 0;
const basic = card => get.type(card) === "basic";
const inverse = "gz_bq_xiansi";

function participants(e, owner) {
	const others = e.targets?.length ? e.targets : [e.target];
	return [e.player, ...others].filter(p => p && p !== owner && (get.distance(owner, p, "pure") === 1 || ally(owner, p)));
}

// 多人拼点只比较一次发起牌，替换后同步更新已缓存的点数与结果。
async function inspect(owner, who, compare, seen) {
	const first = compare.player === who;
	const multi = !!compare.targets?.length;
	const index = multi && !first ? compare.targets.indexOf(who) : -1;
	const original = first ? compare.card1 : multi ? compare.cardlist[index] : compare.card2;
	if (!original) return;
	const opponents = first ? (multi ? compare.targets : [compare.target]) : [compare.player];
	const points = opponents.filter(t => seen.has(t)).map(t => seen.get(t));
	seen.set(who, get.number(original));
	if (!owner.countCards("h")) {
		await owner.viewCards("近宠：" + get.translation(who) + "的拼点牌", [original]);
		return;
	}
	const { cards } = await owner.chooseCard("h", "近宠：" + get.translation(who) + "的拼点牌是" + get.translation(original) + "，可选择一张手牌替换")
		.set("scoreWho", who).set("scoreSeen", seen.get(who)).set("scorePoints", points)
		.set("ai", c => lib.skill.gz_bq_jinchong.scoreCard(c)).forResult();
	if (!cards?.length) return;
	const card = cards[0];
	seen.set(who, get.number(card, owner));
	await owner.lose(card, ui.ordering).set("relatedEvent", compare);
	if (first) {
		compare.card1 = card;
		if (multi) {
			compare.num1 = compare.getNum(card);
			compare.result.player = card;
		}
	} else if (multi) {
		compare.cardlist[index] = compare.result.targets[index] = card;
	} else compare.card2 = card;
	await owner.gain(original, "gain2");
	game.log(owner, "替换了", who, "的拼点牌");
}

function canTakeTwo(from, to) {
	return from !== to && from.isIn() && from.countGainableCards(to, "hej") >= 2;
}

function pairs(owner) {
	const cards = owner.getExpansions(inverse);
	return cards.filter(c => cards.some(other => other !== c && get.color(c) === get.color(other)));
}

function inverseOwners(player, event) {
	return game.filterPlayer(t => t !== player && t.hasSkill(inverse) && pairs(t).length &&
		event.filterTarget?.({ name: "sha", isCard: true }, player, t));
}

function canHeal(p) {
	return p.isDamaged() && !p.hasHistory("useCard", e => e.card.name === "tao");
}

function damageChoices(player) {
	const list = [];
	for (const name of lib.inpile) {
		if (!["basic", "trick"].includes(get.type(name))) continue;
		const card = { name, isCard: true };
		if (!damageCard(card)) continue;
		if (player.hasUseTarget(card)) list.push([get.type(name), "", name]);
		if (name === "sha") {
			for (const nature of lib.inpile_nature) {
				if (player.hasUseTarget({ ...card, nature })) list.push(["基本", "", name, nature]);
			}
		}
	}
	return list;
}

function partners(player) {
	return game.filterPlayer(t => t !== player && ally(player, t) && t.hasSkill("gz_bq_lingduo") &&
		generalSlots(t).some(i => t["name" + (i + 1)] === "gz_bq_simazhong"));
}

const skills = {
	jinchong: {
		scoreCard(c) {
			return compareSwap(get.player(), get.event().scoreWho, get.event().scoreSeen, get.event().scorePoints, c);
		},
		trigger: { global: "compareCardShowBefore" }, direct: true,
		filter: (e, p) => participants(e, p).length > 0,
		async content(event, trigger, player) {
			const watched = [];
			const seen = new Map();
			for (const current of participants(trigger, player)) {
				const yes = await player.chooseBool("近宠：是否观看" + get.translation(current) + "的拼点牌？")
					.set("ai", () => true).forResultBool();
				if (!yes) continue;
				player.logSkill("gz_bq_jinchong", current);
				watched.push(current);
				await inspect(player, current, trigger, seen);
			}
			if (!watched.length) return;
			const next = game.createEvent("gz_bq_jinchong_reward", false);
			event.next.remove(next);
			trigger.after.push(next);
			next.player = player;
			next.watched = watched;
			next.setContent(async function (event, trigger, player) {
				const compare = event.getParent(), result = compare.result;
				if (!result || !player.isIn()) return;
				if (!Array.isArray(result.num1)) {
					if (event.watched.includes(result.winner)) await player.draw();
					return;
				}
				for (let i = 0; i < result.num1.length; i++) {
					const diff = result.num1[i] - result.num2[i];
					if (diff && event.watched.includes(diff > 0 ? compare.player : compare.targets[i])) await player.draw();
				}
			});
		},
	},
	shanglian: {
		scoreTarget(candidate) {
			const { player, user, incoming } = get.event();
			return comparePartner(player, user, candidate, incoming);
		},
		trigger: { target: "useCardToTargeted" }, direct: true,
		filter: e => damageCard(e.card) && game.hasPlayer(t => t.isDamaged() && t.canCompare(e.player)),
		async content(event, trigger, player) {
			const source = trigger.player;
			const other = await player.chooseTarget(get.prompt2("gz_bq_shanglian"), (_, p, t) => t.isDamaged() && t.canCompare(get.event().user))
				.set("user", source).set("incoming", (trigger.getParent().baseDamage || 1) + (trigger.getParent().customArgs?.[player.playerid]?.extraDamage || 0)).set("ai", candidate => lib.skill.gz_bq_shanglian.scoreTarget(candidate)).forResult("targets");
			if (!other?.length) return;
			const [target] = other;
			player.logSkill("gz_bq_shanglian", [target, source]);
			const result = await target.chooseToCompare(source).forResult();
			if (result?.bool && source.isIn() && target.isIn() && source.countDiscardableCards(target, "he")) await target.discardPlayerCard(source, "he", true);
		},
	},
	xinggong: {
		scoreActivation() {
			return safeLink(get.player(), get.event().scorePlayer);
		},
		enable: "phaseUse", usable: 1,
		filter: (e, p) => p.isLinked() || game.hasPlayer(t => ally(p, t) && !t.isLinked()),
		async content(event, trigger, player) {
			if (player.isLinked()) {
				const others = game.hasPlayer(t => ally(player, t) && !t.isLinked());
				if (!others || await player.chooseBool("兴宫：重置自己？取消则邀请同势力角色横置").set("ai", () => true).forResultBool()) {
					await player.link(false);
					return;
				}
			}
			for (const current of game.filterPlayer(t => ally(player, t)).sortBySeat()) {
				if (!player.isIn() || !current.isIn() || current.isLinked()) continue;
				const yes = await current.chooseBool("兴宫：是否横置并与" + get.translation(player) + "各摸一张牌？")
					.set("scorePlayer", player)
					.set("ai", () => lib.skill.gz_bq_xinggong.scoreActivation()).forResultBool();
				if (!yes) continue;
				await current.link(true);
				await current.draw();
				if (player.isIn()) await player.draw();
			}
		},
		ai: {
			order: 8,
			result: {
				player(p) {
					if (p.isLinked()) return 1;
					return game.hasPlayer(t => !t.isLinked() && ally(p, t) && safeLink(t, p, p)) ? 1 : 0;
				},
			},
		},
	},
	huikuo: {
		scoreTarget(t) {
			return recoveryTarget(get.player(), t);
		},
		trigger: { global: "phaseEnd" }, direct: true,
		filter: (e, p) => game.filterPlayer2(t => ally(p, t))
			.flatMap(t => t.getHistory("damage")).reduce((n, d) => n + d.num, 0) >= 2,
		async content(event, trigger, player) {
			const targets = await player.chooseTarget(get.prompt2("gz_bq_huikuo"), () => true)
				.set("ai", t => lib.skill.gz_bq_huikuo.scoreTarget(t)).forResult("targets");
			if (!targets?.length) return;
			const [who] = targets;
			player.logSkill("gz_bq_huikuo", who);
			const { color } = await who.judge(c => get.color(c) === "red" ? 1 : 0).forResult();
			if (color === "red") await who.recover();
			else if (color === "black" && who.isDamaged()) await who.draw(who.getDamagedHp());
		},
	},
	xiansi: {
		scoreTarget(t) {
			return inverseChoice(get.player(), t, ui.selected.targets);
		},
		scoreButton(b) {
			return inverseCard(get.player(), get.event().scoreCurrent, b.link);
		},
		trigger: { player: "phaseZhunbeiBegin" }, direct: true,
		filter: (e, p) => game.hasPlayer(t => t.countCards("he")),
		async content(event, trigger, player) {
			// 一次选定全部目标。牌进入“逆”后，只调整已选角色的取牌偏好。
			const targets = await player.chooseTarget(get.prompt2(inverse), [1, 2], (_, p, t) => t.countCards("he"))
				.set("ai", t => lib.skill.gz_bq_xiansi.scoreTarget(t)).forResult("targets");
			if (!targets?.length) return;
			player.logSkill(inverse, targets);
			for (const current of targets.sortBySeat()) {
				if (!player.isIn() || !current.isIn() || !current.countCards("he")) continue;
				const { cards } = await player.choosePlayerCard(current, "he", true)
					.set("scoreCurrent", current)
					.set("ai", b => lib.skill.gz_bq_xiansi.scoreButton(b)).forResult();
				if (cards?.length) await player.addToExpansion(cards, "give", current).gaintag.add(inverse);
			}
		},
		intro: { content: "expansion", markcount: "expansion" },
		marktext: "逆", onremove: "discard", global: "gz_bq_xiansi_use",
		subSkill: {
			use: {
				enable: "chooseToUse",
				filter: (e, p) => inverseOwners(p, e).length > 0,
				chooseButton: {
					dialog(e, p) {
						return ui.create.dialog("陷嗣：选择刘封的两张同色逆", inverseOwners(p, e).flatMap(pairs));
					},
					select: 2,
					filter(b) {
						if (!ui.selected.buttons.length) return true;
						const card = ui.selected.buttons[0].link;
						return get.color(card) === get.color(b.link) && get.owner(card) === get.owner(b.link);
					},
					check(b) { return inverseAttack(get.player(), get.owner(b.link)); },
					backup(links) {
						return {
							filterCard: () => false, selectCard: -1,
							viewAs: { name: "sha", isCard: true },
							selectTarget: 1,
							filterTarget(c, p, t) {
								return t === get.owner(links[0]) && t.getExpansions(inverse).includes(links[1]) && lib.filter.filterTarget(c, p, t);
							},
							ai: { result: { target: -1 } },
							async precontent(event) {
								const owner = event.result.targets[0];
								await owner.loseToDiscardpile(links);
								event.result.card.cards = [];
								event.result.cards = [];
							},
						};
					},
				},
				// 入口只选按钮，由按钮评分决定是否用“逆”，备份技能负责目标。
				ai: { order: 6.5, result: { player: 1 } },
			},
		},
	},
	canshi: {
		legalTarget(_, p, t) {
			return canTakeTwo(t, p);
		},
		scoreTarget(t) {
			return canshiLoop(get.player(), get.player(), t)?.streak >= 4 ? 0 : drawReplacement(get.player(), t, get.event().scoreAmount);
		},
		scoreActivation() {
			return !(canshiLoop(get.event().scorePlayer, get.player(), get.event().scorePlayer)?.streak >= 4) && acceptDraw(get.player(), get.event().scorePlayer, get.event().scoreAmount);
		},
		scoreButton(b) {
			return drawButton(get.player(), get.event().scoreTarget, b.link);
		},
		trigger: { global: "drawBefore" }, direct: true,
		filter(e, p) {
			if (e.num <= 0 || !e.player.isIn()) return false;
			if (e.player === p) return !p.hasSkill("gz_bq_canshi_self") && game.hasPlayer(t => canTakeTwo(t, p));
			return !p.hasSkill("gz_bq_canshi_other") && !e.player.countCards("h") && canTakeTwo(p, e.player);
		},
		async content(event, trigger, player) {
			const actor = trigger.player, self = actor === player;
			let target = player;
			if (self) {
				const targets = await actor.chooseTarget("残蚀：放弃本次摸牌，改为获得一名其他角色区域内两张牌", (_, p, t) => lib.skill.gz_bq_canshi.legalTarget(_, p, t))
					.set("scoreAmount", trigger.num)
					.set("ai", t => lib.skill.gz_bq_canshi.scoreTarget(t)).forResult("targets");
				if (!targets?.length) return;
				target = targets[0];
			} else if (!(await actor.chooseBool("残蚀：改为获得" + get.translation(player) + "区域内两张牌？")
				.set("scorePlayer", player).set("scoreAmount", trigger.num)
				.set("ai", () => lib.skill.gz_bq_canshi.scoreActivation()).forResultBool())) return;
			const attempt = canshiLoop(player, actor, target);
			player.addTempSkill(self ? "gz_bq_canshi_self" : "gz_bq_canshi_other", "roundStart");
			player.logSkill("gz_bq_canshi", self ? target : actor);
			trigger.cancel();
			const gain = actor.gainPlayerCard(target, "hej", 2, true).set("scoreTarget", target).set("ai", b => lib.skill.gz_bq_canshi.scoreButton(b));
			await gain;
			recordCanshiTransfer(player, attempt, gain.done?.cards?.filter(card => actor.getCards("he").includes(card)));
		},
		subSkill: { self: { charlotte: true }, other: { charlotte: true } },
	},
	chouhai: {
		forced: true, locked: true,
	},
	neifa: {
		scoreCard(c) {
			return neifaDiscard(get.player(), c);
		},
		trigger: { player: "phaseUseBegin" },
		check: (e, p) => startNeifa(p),
		async content(event, trigger, player) {
			await player.draw();
			if (!player.countCards("he")) return;
			const cards = await player.chooseToDiscard("he", true, "内伐：弃置基本牌走基本牌路线，弃置其他牌走非基本牌路线")
				.set("ai", c => lib.skill.gz_bq_neifa.scoreCard(c)).forResult("cards");
			if (!cards?.length) return;
			const key = basic(cards[0]) ? "gz_bq_neifa_basic" : "gz_bq_neifa_other";
			player.addTempSkill(key);
			player.markSkill(key);
		},
		subSkill: {
			basic: {
				// 桃由牌的定义自动选取自己，不能靠 selectTarget 扩展目标。
				trigger: { player: "useCard2" }, direct: true,
				filter(e, p) {
					return e.card.name === "tao" && e.targets.length === 1 && game.hasPlayer(t =>
						!e.targets.includes(t) && t.isDamaged() && lib.filter.targetEnabled2(e.card, p, t));
				},
				async content(event, trigger, player) {
					const other = await player.chooseTarget("内伐：可额外指定一名桃的目标", (_, p, t) => {
						const use = get.event().use;
						return !use.targets.includes(t) && t.isDamaged() && lib.filter.targetEnabled2(use.card, p, t);
					}).set("use", trigger).set("ai", t => get.recoverEffect(t, get.player(), get.player())).forResult("targets");
					if (other?.length) trigger.targets.add(other[0]);
				},
				charlotte: true, marktext: "基", intro: { content: "只能使用基本牌，基本牌目标上限、次数上限和攻击范围各加一" },
				mod: {
					cardEnabled(card) { if (!basic(card)) return false; },
					cardUsable(card, player, n) { if (basic(card) && typeof n === "number") return n + 1; },
					attackRange: (p, n) => n + 1,
					selectTarget(card, player, range) {
						if (basic(card) && range[1] > 0 && !get.info(card).multitarget) range[1]++;
					},
				},
			},
			other: {
				charlotte: true, marktext: "非", intro: { content: "只能使用非基本牌，前两张锦囊最多两个目标，前两张装备各摸两张" },
				mod: {
					cardEnabled(card) { if (basic(card)) return false; },
					selectTarget(card, player, range) {
						if (get.type(card) !== "trick" || range[1] < 1 || get.info(card).notarget || get.info(card).singleCard) return;
						if (player.getHistory("useCard", u => get.type2(u.card) === "trick").length >= 2) return;
						if (range[0] > 2) range[0] = 2;
						if (range[1] > 1 || get.info(card).allowMultiple !== false) range[1] = 2;
					},
				},
				trigger: { player: "useCard2" }, forced: true,
				filter(e, p) {
					const type = get.type2(e.card);
					if (!["trick", "equip"].includes(type)) return false;
					const index = p.getHistory("useCard", u => get.type2(u.card) === type).indexOf(e);
					return index >= 0 && index < 2 && (type === "equip" || e.targets.length > 2);
				},
				async content(event, trigger, player) {
					if (get.type(trigger.card) === "equip") {
						await player.draw(2);
						return;
					}
					const targets = await player.chooseTarget("内伐：选择保留的两个目标", 2, true, (c, p, t) => get.event().allowed.includes(t))
						.set("allowed", trigger.targets.slice()).set("scoreCard", trigger.card).set("ai", t => get.effect(t, get.event().scoreCard, get.player(), get.player())).forResult("targets");
					trigger.targets = trigger.targets.filter(t => targets.includes(t));
				},
			},
		},
	},
	chunzhi: {
		locked: true, enable: "chooseToUse", position: "hes",
		filterCard: damageCard, viewAs: { name: "tao" },
		viewAsFilter: p => p.hasSkill("gz_bq_chunzhi") && canHeal(p) && p.countCards("hes", damageCard) > 0,
		check: card => 9 - get.value(card),
		mod: {
			cardEnabled(card, player) {
				if (canHeal(player) && get.itemtype(card) === "card" && damageCard(card)) return false;
			},
		},
		ai: { save: true },
	},
	lingduo: {
		global: "gz_bq_lingduo_swap",
		subSkill: {
			swap: {
				enable: "phaseUse",
				filter(e, p) {
					const phase = e.getParent("phaseUse", true);
					return !!phase && phase.player === p && partners(p).length > 0 &&
						p.hasHistory("sourceDamage", d => d.getParent("phaseUse", true) === phase);
				},
				filterTarget: (_, p, t) => partners(p).includes(t),
				async content(event, trigger, player) {
					const target = event.target;
					const slot = [target.name1, target.name2].indexOf("gz_bq_simazhong");
					if (slot < 0 || !await offerSwap(player, player, target, "凌夺", { second: slot, forced: true })) return;
					if (!player.isIn() || !player.countCards("hes", damageCard)) return;
					const cards = damageChoices(player);
					if (!cards.length) return;
					const choice = await player.chooseButton(["凌夺：将一张伤害牌当所选牌使用", [cards, "vcard"]])
						.set("ai", b => get.player().getUseValue({ name: b.link[2], nature: b.link[3] })).forResult("links");
					if (!choice?.length) return;
					const [, , name, nature] = choice[0];
					const card = { name, nature, isCard: true };
					const costs = await player.chooseCard("hes", "凌夺：选择一张伤害牌", damageCard)
						.set("ai", c => 8 - get.value(c)).forResult("cards");
					if (!costs?.length) return;
					await player.chooseUseTarget(card, costs, true);
				},
				ai: { order: 2, result: { player: player => swapPayoff(player, damageChoices(player)) } },
			},
		},
	},
};

export default Object.fromEntries(Object.entries(skills).map(([key, info]) => [
	"gz_bq_" + key, { ...info, audio: voices[key] },
]));
