import { response, responseView } from "../../ai/knowledge/index.js";
import { knownCards } from "../../ai/tactical.js";
import { isEnemy, attitudeOf, isAlly, ownCount, viewFor } from "../../ai/queries.js";
import { canUseJiebing, jiebingButton, minzeCard, minzeTarget } from "./fenbiAI.js";
import { game, get, lib, ui, _status } from "noname";

const phaseEnd = "phaseAfter";

function canRiskCompare(player) {
	return player.hasCard(card => get.number(card, player) >= 7 && get.name(card, player) !== "tao", "h");
}

// 博通先规划一整组，避免选择过程中同时堵死花色和类别两条路径。
function botongSet(player, cards = player.getCards("he"), selected = []) {
	const sorted = cards.slice().sort((a, b) => get.value(a, player) - get.value(b, player));
	for (const [size, key] of [[3, get.type2], [4, get.suit]]) {
		if (selected.length >= size) continue;
		const group = new Map(selected.map(card => [key.call(get, card, player), card]));
		if (group.size !== selected.length) continue;
		for (const card of sorted) {
			const kind = key.call(get, card, player);
			if (!group.has(kind)) group.set(kind, card);
			if (group.size === size) return [...group.values()];
		}
	}
	return [];
}

function factionCount(except, revealing) {
	const factions = new Set();
	if (revealing?.identity === "unknown") factions.add(revealing.getGuozhanGroup());
	for (const player of game.filterPlayer()) {
		if (player.identity === "unknown" || (except && (player === except || player.isFriendOf(except)))) continue;
		factions.add(player.identity === "ye" ? player : player.identity);
	}
	return factions.size;
}

function cardChoices(event, player, types) {
	return get
		.inpileVCardList(info => types.includes(info[0]))
		.filter(link => {
			const [, , name, nature] = link;
			return event.filterCard({ name, nature, isCard: true }, player, event);
		});
}

function virtualCard(link) {
	return { name: link[2], nature: link[3], isCard: true };
}

function hadCardsThisTurn(player) {
	return player.getHistory("gain").reduce((count, gain) => count + gain.cards.length, 0);
}

function fenyueCardScore(player, target, card) {
	const rank = get.number(card, player);
	const name = get.name(card, player);
	if (["shan", "tao", "jiu", "wuxie"].includes(name) && player.countCards("h", { name }) <= 1) return 0;

	const phase = get.event()?.getParent("phaseUse");
	const gains = target.getHistory("gain").length;
	const previous = phase?.hanFenyueReads?.get(target);
	if (previous?.failedLow) return 0;
	const estimate = previous?.gains === gains ? Math.min(13, previous.rank - Number(previous.rank < 9)) : 9;
	if (rank <= estimate) return 0;

	const attack = { name: "sha", nature: "fire", isCard: true };
	if (rank < 9) {
		if (!player.canUse(attack, target, false)) return 0;
		const effect = get.effect(target, attack, player, player);
		return effect > 0 ? Math.max(1, 7 + effect - get.value(card, player) / 2) : 0;
	}

	// One high comparison can set up a hit and reveal a public point value.
	if (phase?.hanFenyueUses) return 0;
	const followUp = player.getCards("h").some(next => next !== card && get.tag(next, "damage")
		&& player.canUse(next, target) && get.effect(target, next, player, player) > 0);
	return followUp ? Math.max(1, rank - 6 - get.value(card, player) / 3) : 0;
}

function onlyNormalSha(event) {
	return event.card?.name === "sha" && !get.nature(event.card);
}

function canMakeThirteen(cards, player, remaining = 13) {
	const totals = new Set([0]);
	for (const card of cards) {
		const rank = get.number(card, player);
		for (const total of [...totals]) {
			if (rank > 0 && total + rank <= remaining) totals.add(total + rank);
		}
	}
	return totals.has(remaining);
}

function minsiCardFilter(card, player) {
	const left = 13 - get.number(card, player) - ui.selected.cards.reduce((sum, current) => sum + get.number(current, player), 0);
	if (left < 0) return false;
	return lib.skill.gz_han_minsi.canMakeThirteen(
		player.getCards("he", current => current !== card && !ui.selected.cards.includes(current) && lib.filter.cardDiscardable(current, player, "gz_han_minsi")),
		player,
		left
	);
}

async function resolveMinsi(player, count) {
	const cards = await player.draw(2 * count).forResult("cards");
	if (!cards?.length) return;
	await player.showCards(cards, "【敏思】");
	const hearts = cards.filter(card => player.getCards("h").includes(card) && get.suit(card, player) === "heart");
	if (hearts.length) {
		player.addGaintag(hearts, "gz_han_minsi_hearts");
		player.addTempSkill("gz_han_minsi_hearts", phaseEnd);
	}
}

function giftCost(card, player) {
	const name = get.name(card, player);
	if (name === "shan" && ownCount(player, "shan") <= 1) return Infinity;
	if (player.hp <= 2 && (name === "tao" || name === "jiu")) return Infinity;
	return Math.max(0, get.value(card, player));
}

function qiuyuanScore(player, target, use) {
	const attacker = use.player;
	const ownArgs = use.customArgs?.[player.playerid];
	const defaults = use.customArgs?.default;
	const ownRequired = ownArgs?.shanRequired ?? defaults?.shanRequired ?? 1;
	const canDodge = current => {
		const args = use.customArgs?.[current.playerid];
		return !use.directHit?.includes(current) && !(args?.directHit ?? defaults?.directHit)
			&& !(args?.directHit2 ?? defaults?.directHit2) && !current.hasSkillTag("noShan", null, "use");
	};
	const hasDodge = canDodge(player) && player.countCards("hs", card =>
		get.name(card, player) === "shan" && lib.filter.cardEnabled(card, player, "forceEnable")
	) >= ownRequired;
	const attitude = attitudeOf(player, target);
	if (isAlly(player, target) || attitude > 0) {
		const damage = (ownArgs?.baseDamage ?? defaults?.baseDamage ?? use.baseDamage ?? 1)
			+ (ownArgs?.extraDamage ?? defaults?.extraDamage ?? 0);
		const armor = attacker.hasSkillTag("jueqing", false, player) ? 0 : (player.hujia || 0);
		if (hasDodge || damage < player.hp + armor || target.identity !== player.identity
			|| ["unknown", "ye"].includes(player.identity) || target.hp < 3 || target.countCards("h") < 3 || !canDodge(target)) return 0;
		const required = use.customArgs?.[target.playerid]?.shanRequired ?? defaults?.shanRequired ?? 1;
		const dodges = target.mayHaveShan(player, "use", undefined, "count");
		return dodges > required - 1 ? 8 + Math.min(1, dodges / required) : 0;
	}
	if (attitude >= 0) return 0;
	if (!hasDodge) return -attitude;
	const priority = isAlly(attacker, target) ? 6 : 2;
	return priority + Math.min(3, get.guozhanThreat(player, target) / 8);
}

function duelScore(viewer, actor, target, gift, view = responseView(viewer)) {
	const duel = { name: "juedou", isCard: true };
	if (actor === target || attitudeOf(viewer, target) >= 0 || !actor.canUse(duel, target)) return 0;
	const shaCount = current => {
		return (view.estimate(current, "sha", { type: "respond" })?.expected ?? 0)
			+ (current === actor && gift && get.name(gift, viewer) === "sha" ? 1 : 0);
	};
	// A tie favors the user of Duel, since its target has to respond first.
	const targetLoses = Math.max(0.1, Math.min(0.9, 0.65 + (shaCount(actor) - shaCount(target)) * 0.2));
	const extra = target.hasSkill("gz_han_lianji_damage") ? 1.4 : 1;
	return targetLoses * get.damageEffect(target, actor, viewer) * extra
		+ (1 - targetLoses) * get.damageEffect(actor, target, viewer);
}

function bestDuel(viewer, actor, gift) {
	const view = responseView(viewer);
	return Math.max(0, ...game.filterPlayer().map(target => duelScore(viewer, actor, target, gift, view)));
}

function lianjiSupport(player, target, card) {
	const name = get.name(card, player);
	const subtype = get.subtype(card);
	const canAttack = game.hasPlayer(enemy => attitudeOf(target, enemy) < 0 && target.canUse({ name: "sha", isCard: true }, enemy));
	if (name === "tao" && target.isDamaged() && target.hp <= 2) return 4;
	if (name === "shan" && target.hp <= 2 && response(player, target, "shan")?.pLegal !== 1) return 3;
	if (name === "jiu" && (target.hp <= 1 || (canAttack && response(player, target, "sha")?.pLegal === 1))) return 3;
	if ((subtype === "equip1" || subtype === "equip4") && !target.getEquip(subtype) && target.canEquip(card)) return 3;
	if (name === "sha" && canAttack && (response(player, target, "sha")?.pLegal ?? 1) < 0.5) return 3;
	return 0;
}

function lianjiScore(player, target, card, duelReady) {
	if (!card || !Number.isFinite(giftCost(card, player))) return 0;
	const attitude = attitudeOf(player, target);
	const name = get.name(card, player);
	const cost = giftCost(card, player);
	const opensDuel = !duelReady && player.name2 === "gz_han_wangyun" && !hadCardsThisTurn(target);
	const duel = opensDuel ? bestDuel(player, target, card) : 0;
	if (attitude > 0) {
		const support = lianjiSupport(player, target, card);
		// An ally with the damage mark should only receive a card with a concrete use.
		return Math.max(duel * 3, support) - cost * 0.45 - 0.25;
	}
	if (duelReady || attitude >= 0 || ["shan", "tao", "jiu", "sha"].includes(name) || get.type(card) === "equip") return 0;
	const attack = player.getCards("h", attack => attack !== card && get.tag(attack, "damage") && player.canUse(attack, target, undefined, true))
		.some(attack => get.effect(target, attack, player, player) > 0);
	return Math.max(attack ? get.damageEffect(target, player, player) * 2.4 : 0, duel * 2.5) - cost * 0.55 - 0.5;
}

function lianjiDuelReady(player) {
	return player.name2 === "gz_han_wangyun" && game.hasPlayer(actor => actor !== player && hadCardsThisTurn(actor) > 0 && bestDuel(player, actor) > 0);
}

const nijuRankBonus = 3;

function kannanShaTargets(player, card, enemy) {
	return game.filterPlayer(target => (!enemy || target === enemy) && attitudeOf(player, target) < 0
		&& player.canUse(card, target, undefined, true) && get.effect(target, card, player, player) > 0);
}

function kannanFollowUp(player, spent, enemy) {
	return player.getCards("h", card => card !== spent && get.name(card, player) === "sha")
		.flatMap(card => kannanShaTargets(player, card, enemy));
}

function kannanRank(player, card) {
	return adjustedRank(player, get.number(card, player));
}

function adjustedRank(player, number) {
	const bonus = player.hasSkill("gz_han_niju_rank") ? nijuRankBonus : 0;
	return Math.min(13, (number || 0) + bonus);
}

function kannanCompareCardScore(player, target, card) {
	const attitude = attitudeOf(player, target);
	const ally = attitude > 0;
	const cost = giftCost(card, player);
	if (!attitude || !Number.isFinite(cost)) return -50;
	const followUp = kannanFollowUp(player, card, ally ? null : target);
	if (!followUp.length) return -100;

	const rank = kannanRank(player, card);
	const view = viewFor(player, target);
	const known = knownCards(view, target.playerid);
	const bestKnown = Math.max(0, ...known.map(card => adjustedRank(target, card.number)));
	const handCount = view.handCount(target.playerid);
	const unknown = view.unknownHandCount(target.playerid);
	const impact = Math.max(...followUp.map(enemy => get.damageEffect(enemy, player, player)));
	if (ally) {
		const winChance = bestKnown > rank ? 1 : 1 - (rank / 13) ** unknown;
		return winChance * (2 + impact) - 0.55 * cost - 0.8 - rank / 100;
	}

	const winChance = rank > bestKnown ? ((rank - 1) / 13) ** Math.min(4, unknown) : 0;
	// Removing the last hand card can leave the target without a Dodge.
	const defensePressure = handCount === 1 ? 2 : 1;
	const bonus = player.countMark("gz_han_kannan_damage");
	const extraDamage = bonus < target.hp + (target.hujia || 0) - 1 ? 1 : 0;
	const risk = winChance < 0.35 && handCount > 1 ? 1 : 0;
	return defensePressure + winChance * (1 + impact * extraDamage) - 0.55 * cost - risk - 0.8 + rank / 100;
}

function kannanTargetScore(player, target) {
	if (!target) return 0;
	const attempted = get.event()?.getParent("phaseUse")?.hanKannanTargets || [];
	if (attempted.length >= 2 || (attitudeOf(player, target) > 0 && player.countMark("gz_han_kannan_damage"))) return 0;
	return Math.max(0, ...player.getCards("h").map(card => kannanCompareCardScore(player, target, card)));
}

function mizhaoScore(player, recipient, opponent, cards) {
	const ally = attitudeOf(player, recipient) > 0;
	if (!isEnemy(player, opponent) || opponent.countCards("h") === 0 || cards.some(card => !Number.isFinite(giftCost(card, player)))) return 0;
	const rank = Math.max(0, ...cards.map(card => get.number(card, player) || 0));
	const sha = { name: "sha", isCard: true };
	if (ally) {
		const view = viewFor(player, opponent);
		const known = knownCards(view, opponent.playerid);
		const bestKnown = Math.max(0, ...known.map(card => card.number || 0));
		const odds = rank <= bestKnown ? 0.25 : Math.max(0.35, (rank - 1) / 13) ** Math.min(3, view.unknownHandCount(opponent.playerid));
		const reward = recipient.canUse(sha, opponent, false) ? get.damageEffect(opponent, recipient, player) : 0;
		const risk = opponent.canUse(sha, recipient, false) ? Math.max(0, -get.damageEffect(recipient, opponent, player)) : 0;
		if (reward <= 0) return 0;
		const cost = cards.reduce((sum, card) => sum + giftCost(card, player), 0);
		return 1 + 2 * (odds * reward - (1 - odds) * risk) - cost * 0.15;
	}
	if (!isEnemy(player, recipient) || recipient.countCards("h") > 0 || cards.length > 2 || rank > 6) return 0;
	if (cards.some(card => ["shan", "tao", "jiu"].includes(get.name(card, player)))) return 0;
	const reward = opponent.canUse(sha, recipient, false) ? get.damageEffect(recipient, opponent, player) : 0;
	return 2 * reward * (1 - rank / 13) - cards.length * 0.4;
}

function aiwuBudget(owner, target, viewer) {
	// 唐姬满血时三张牌只能换一次回复，优先留给只剩一点体力的队友。
	if (viewer === owner && !owner.isDamaged() && target.hp > 1) return 0;
	const benefit = [owner, target].filter(current => current.isDamaged())
		.reduce((sum, current) => sum + get.recoverEffect(current, current, viewer), 0);
	return 3 * Math.max(0, benefit);
}

function aiwuCost(card, player) {
	// 保留救援和反制牌，不能把它们算进凑够三张的低价值牌里。
	if (["tao", "wuxie"].includes(get.name(card, player))) return Infinity;
	const cost = giftCost(card, player);
	return cost >= 6 ? Infinity : cost;
}

function aiwuDiscardScore(card, player, needed, budget) {
	const remaining = needed - ui.selected.cards.length - 1;
	if (remaining < 0 || budget <= 0) return 0;
	const cost = aiwuCost(card, player);
	const extra = player.getCards("he", other => other !== card && !ui.selected.cards.includes(other)
		&& lib.filter.cardDiscardable(other, player, "gz_han_aiwu"))
		.map(other => aiwuCost(other, player)).sort((a, b) => a - b);
	if (extra.length < remaining) return 0;
	const total = [...ui.selected.cards.map(selected => aiwuCost(selected, player)), cost, ...extra.slice(0, remaining)]
		.reduce((sum, value) => sum + value, 0);
	return total <= budget ? Math.max(0.1, 10 - cost) : 0;
}

const skills = {
	tianming: {
		audio: "tianming",
		trigger: { target: "useCardToTargeted" },
		filter: event => event.card.name === "sha",
		check(_event, player) {
			const hand = player.getCards("h");
			return hand.length - hand.filter(card => ["tao", "shan"].includes(get.name(card, player))).length >= Math.min(hand.length, 2);
		},
		async content(_event, _trigger, player) {
			const count = Math.min(player.countCards("h"), 2);
			if (count) await player.chooseToDiscard("h", count, true);
			await player.draw(2);
		},
	},
	mizhao: {
		audio: "mizhao",
		enable: "phaseUse",
		usable: 1,
		position: "he",
		discard: false,
		lose: false,
		filter(_event, player) {
			return player.countCards("he") >= Math.max(1, factionCount(player)) && game.countPlayer(target => target !== player && target.countCards("h")) >= 1 && game.countPlayer() >= 3;
		},
		filterCard: true,
		check(card) {
			const player = get.player();
			if (ui.selected.cards.length >= Math.max(1, factionCount(player))) return 0;
			const cost = giftCost(card, player);
			const rank = get.number(card, player) || 0;
			const alreadyHigh = ui.selected.cards.some(card => get.number(card, player) >= 9);
			const hasAlly = game.hasPlayer(current => current !== player && attitudeOf(player, current) > 0);
			return 7 - cost + (hasAlly && !alreadyHigh ? rank * 0.3 : -rank * 0.18);
		},
		selectCard() {
			return [Math.max(1, factionCount(get.player())), Infinity];
		},
		filterTarget(_card, player, target) {
			return target !== player && game.hasPlayer(other => other !== player && other !== target && other.countCards("h"));
		},
		async content(event, _trigger, player) {
			const recipient = event.target;
			const scores = Object.fromEntries(game.filterPlayer(other => other !== player && other !== recipient)
				.map(other => [other.playerid, mizhaoScore(player, recipient, other, event.cards)]));
			await player.give(event.cards, recipient);
			if (!game.hasPlayer(other => other !== player && recipient.canCompare(other))) return;
			const { targets } = await player
				.chooseTarget("选择与收牌者拼点的角色", true, (_card, player, target) => target !== player && get.event("recipient").canCompare(target))
				.set("recipient", recipient)
				.set("hanMizhaoScores", scores)
				.set("ai", target => get.event("hanMizhaoScores")[target.playerid] || (get.guozhanAttitudeOf(get.player(), target) < 0 ? 0.1 : -10))
				.forResult();
			if (!targets?.length) return;
			const opponent = targets[0];
			const result = await recipient.chooseToCompare(opponent).forResult();
			if (result.tie || !result.winner) return;
			const loser = result.winner === recipient ? opponent : recipient;
			const sha = { name: "sha", isCard: true };
			if (result.winner.canUse(sha, loser, false)) await result.winner.useCard(sha, loser, false);
		},
		ai: {
			order: 4,
			result: {
				player(player, target) {
					if (!target) return 0;
					const cards = ui.selected.cards;
					return Math.max(0, ...game.filterPlayer(other => other !== target && other !== player)
						.map(other => mizhaoScore(player, target, other, cards)));
				},
			},
		},
	},
	shiyuan: {
		audio: "shiyuan",
		trigger: { target: "useCardToTargeted" },
		filter(event, player) {
			const tier = event.player.hp > player.hp ? 2 : 1;
			return event.player !== player && !player.getStorage("gz_han_shiyuan_used").includes(tier);
		},
		async content(_event, trigger, player) {
			const tier = trigger.player.hp > player.hp ? 2 : 1;
			player.addTempSkill("gz_han_shiyuan_used", phaseEnd);
			player.markAuto("gz_han_shiyuan_used", [tier]);
			await player.draw(tier);
		},
		subSkill: { used: { onremove: true, charlotte: true } },
	},
	dushi: {
		audio: "dushi",
		global: "gz_han_dushi_block",
		trigger: { player: "die" },
		forced: true,
		forceDie: true,
		filter: (event, player) => event.source?.isIn() && event.source !== player,
		async content(_event, trigger) {
			await trigger.source.addSkills("gz_han_dushi");
		},
		subSkill: {
			block: {
				mod: {
					cardSavable(card, player, target) {
						if (card.name === "tao" && player !== target && target.hasSkill("gz_han_dushi")) return false;
					},
					targetEnabled(card, player, target) {
						if (card.name === "tao" && player !== target && target.hasSkill("gz_han_dushi")) return false;
					},
				},
			},
		},
	},
	taoluan: {
		audio: "taoluan",
		enable: "chooseToUse",
		preHidden: true,
		filter(event, player) {
			const name = "gz_han_zhangrang";
			const slot = player.name1 === name ? 0 : player.name2 === name ? 1 : -1;
			return slot >= 0 && player.isUnseen(slot)
				&& game.checkMod(player, name, "unchanged", "guozhanRevealEnabled", player) !== false
				&& cardChoices(event, player, ["basic", "trick"]).length > 0;
		},
		chooseButton: {
			check: taoluanValue,
			dialog: (event, player) =>
				ui.create.dialog("滔乱", [cardChoices(event, player, ["basic", "trick"]), "vcard"], "hidden"),
			backup(links) {
				return {
					audio: "gz_han_taoluan",
					viewAs: virtualCard(links[0]),
					filterCard: () => false,
					selectCard: -1,
					onuse(result, player) {
						if (player.name1 === "gz_han_zhangrang" && player.isUnseen(0)) player.showCharacter(0);
						if (player.name2 === "gz_han_zhangrang" && player.isUnseen(1)) player.showCharacter(1);
						player.addTempSkill("gz_han_taoluan_used", phaseEnd);
						player.markAuto(
							"gz_han_taoluan_used",
							(result.targets || []).filter(target => target !== player)
						);
					},
				};
			},
			prompt: links => "视为使用" + get.translation(virtualCard(links[0])),
		},
		subSkill: {
			used: {
				charlotte: true,
				onremove: true,
				trigger: { global: "phaseEnd" },
				filter: (_event, player) => player.getStorage("gz_han_taoluan_used").some(target => target.isIn() && target.countCards("h")),
				async cost(event, _trigger, player) {
					event.result = await player
						.chooseTarget("滔乱：选择至多三名角色，各展示并交给你一张手牌", [1, 3], (_card, player, target) => player.getStorage("gz_han_taoluan_used").includes(target) && target.countCards("h"))
						.set("ai", target => -get.guozhanAttitudeOf(get.player(), target))
						.forResult();
				},
				async content(event, _trigger, player) {
					let red = 0,
						black = 0;
					for (const target of event.targets.sortBySeat()) {
						if (!target.isIn() || !target.countCards("h")) continue;
						const { cards } = await target.chooseCard("h", true, "展示一张手牌并交给张让").forResult();
						if (!cards?.length) continue;
						await target.showCards(cards, "【滔乱】");
						await target.give(cards, player);
						if (!player.getCards("h").includes(cards[0])) continue;
						const color = get.color(cards[0], player);
						if (color === "red") red++;
						if (color === "black") black++;
					}
					if (red <= black) return;
					const options = [];
					if (!player.isUnseen(0)) options.push("主将");
					if (player.name2 && !player.isUnseen(1)) options.push("副将");
					if (!options.length) return;
					const { control } = await player.chooseControl(options).set("prompt", "滔乱：暗置一张武将牌")
						.set("scoreOptions", options)
						.set("ai", () => {
							// 暗置张让能重开滔乱，并保留另一槽当前生效的技能。
							const name = "gz_han_zhangrang";
							if (get.event().scoreOptions.length !== 2 || game.checkMod(get.player(), name, "unchanged", "guozhanRevealEnabled", get.player()) === false) return 0;
							return get.player().name2 === name ? 1 : 0;
						}).forResult();
					await player.hideCharacter(control === "主将" ? 0 : 1);
				},
			},
		},
		ai: { order: 8, result: { player: 1 } },
	},
	mouzhu: {
		audio: "mouzhu",
		enable: "phaseUse",
		usable: 1,
		filterTarget: (_card, player, target) => target !== player && target.countCards("h"),
		async content(event, _trigger, player) {
			const target = event.target;
			await target.chooseToGive(player, "h", 1, true);
			if (target.countCards("h") >= player.countCards("h")) return;
			const options = ["sha", "juedou"].filter(name => target.hasUseTarget({ name, isCard: true }));
			if (!options.length) return;
			const { control } = await target.chooseControl(options).set("prompt", "谋诛：选择视为使用的牌").forResult();
			const result = await target.chooseUseTarget({ name: control, isCard: true }, true, false).forResult();
			if (result.bool && result.targets?.some(other => other.isFriendOf(player))) await target.chooseToDiscard("he", true);
		},
		ai: { order: 6, result: { target: -1 } },
	},
	gounan: {
		audio: "yanhuo",
		trigger: { player: "die" },
		forced: true,
		forceDie: true,
		filter: (event, player) => event.source?.isIn() && event.source !== player,
		async content(_event, trigger) {
			await trigger.source.addSkills("gz_han_gounan_mark");
		},
		subSkill: {
			mark: {
				charlotte: true,
				forced: true,
				mark: true,
				marktext: "构",
				intro: { name: "构难", content: "使用普通【杀】造成伤害或受到普通【杀】伤害时，此伤害+1。" },
				trigger: { source: "damageBegin1", player: "damageBegin3" },
				filter: (event, player, triggerName) => onlyNormalSha(event) && (triggerName !== "damageBegin3" || event.source !== player),
				content(_event, trigger) {
					trigger.num++;
				},
			},
		},
	},
	lianji: {
		audio: "xinlianji",
		enable: "phaseUse",
		position: "h",
		filterCard: true,
		check(card) {
			const player = get.player();
			const used = get.event().getParent("phaseUse").hanLianjiTargets || [];
			const duelReady = lianjiDuelReady(player);
			return Math.max(0, ...game.filterPlayer(target => target !== player && !used.includes(target))
				.map(target => lianjiScore(player, target, card, duelReady)));
		},
		discard: false,
		lose: false,
		filter: (_event, player) => player.countCards("h") > 0,
		filterTarget: (_card, player, target) => target !== player && !get.event().getParent("phaseUse").hanLianjiTargets?.includes(target),
		async content(event, _trigger, player) {
			const phase = event.getParent("phaseUse");
			(phase.hanLianjiTargets ??= []).push(event.target);
			await player.give(event.cards, event.target);
			event.target.addTempSkill("gz_han_lianji_damage", phaseEnd);
			event.target.addMark("gz_han_lianji_damage", 1, false);
		},
		subSkill: {
			damage: {
				charlotte: true,
				onremove: true,
				mark: true,
				marktext: "计",
				intro: { name: "连计", content: "本回合下次受到的伤害+#。" },
				forced: true,
				trigger: { player: "damageBegin3" },
				content(_event, trigger, player) {
					trigger.num += player.countMark("gz_han_lianji_damage");
					player.removeSkill("gz_han_lianji_damage");
				},
				ai: {
					effect: {
						target(card) {
							if (get.tag(card, "damage")) return [1.35, 0];
						},
					},
				},
			},
		},
		ai: {
			order: 8,
			result: {
				player(player, target) {
					return target ? lianjiScore(player, target, ui.selected.cards[0], lianjiDuelReady(player)) : 0;
				},
			},
		},
	},
	dingzhu: {
		audio: "moucheng",
		bestDuel,
		duelScore,
		viceSkill: true,
		init(player) {
			if (player.name2 && player.checkViceSkill("gz_han_dingzhu") && !player.viceChanged) player.removeMaxHp();
		},
		trigger: { player: "phaseUseEnd" },
		filter(_event, player) {
			return player.name2 === "gz_han_wangyun" && game.hasPlayer(actor => actor !== player && hadCardsThisTurn(actor) > 0 && actor.hasUseTarget({ name: "juedou", isCard: true }));
		},
		async cost(event, _trigger, player) {
			event.result = await player
				.chooseTarget("定著：选择一名本回合获得过牌的其他角色，再选择其【决斗】的目标", 2, (_card, player, target) => {
					const actor = ui.selected.targets[0];
					return actor ? actor.canUse({ name: "juedou", isCard: true }, target) : target !== player && target.getHistory("gain").length > 0 && target.hasUseTarget({ name: "juedou", isCard: true });
				})
				.set("multitarget", true)
				.set("ai", target => {
					const actor = ui.selected.targets[0];
					const viewer = get.player();
					const skill = lib.skill.gz_han_dingzhu;
					return actor ? skill.duelScore(viewer, actor, target) : skill.bestDuel(viewer, target);
				})
				.set("targetprompt", ["用牌者", "决斗目标"])
				.forResult();
		},
		async content(event) {
			const [actor, target] = event.targets;
			await actor.useCard({ name: "juedou", isCard: true }, target, false);
		},
	},
	minsi: {
		audio: "minsi",
		canMakeThirteen,
		enable: "phaseUse",
		usable: 1,
		position: "he",
		filter: (_event, player) =>
			canMakeThirteen(
				player.getCards("he", card => lib.filter.cardDiscardable(card, player, "gz_han_minsi")),
				player
			),
		filterCard: minsiCardFilter,
		selectCard() {
			return ui.selected.cards.reduce((sum, card) => sum + get.number(card, get.player()), 0) === 13 ? ui.selected.cards.length : [1, Infinity];
		},
		filterOk: () => ui.selected.cards.reduce((sum, card) => sum + get.number(card, get.player()), 0) === 13,
		async content(event, _trigger, player) {
			await resolveMinsi(player, event.cards.length);
		},
		subSkill: {
			hearts: {
				charlotte: true,
				onremove(player) {
					player.removeGaintag("gz_han_minsi_hearts");
				},
				mod: {
					ignoredHandcard(card) {
						if (card.hasGaintag("gz_han_minsi_hearts")) return true;
					},
					cardDiscardable(card, player, name) {
						if (name === "phaseDiscard" && card.hasGaintag("gz_han_minsi_hearts")) return false;
					},
				},
			},
		},
		ai: { order: 8, result: { player: 2 } },
	},
	zhuide: {
		audio: "zhuide",
		trigger: { player: "die" },
		forceDie: true,
		filter: (_event, player) => player.countCards("he", { suit: "heart" }) > 0 && game.hasPlayer(target => target !== player),
		async cost(event, _trigger, player) {
			event.result = await player
				.chooseCardTarget({
					prompt: "追德：展示并交给一名其他角色任意张红桃牌",
					position: "he",
					selectCard: [1, Infinity],
					filterCard: card => get.suit(card) === "heart",
					filterTarget: (_card, player, target) => player !== target,
				})
				.set("forceDie", true)
				.forResult();
		},
		async content(event, _trigger, player) {
			const target = event.targets[0];
			await player.showCards(event.cards, "【追德】");
			await player.give(event.cards, target);
			const count = event.cards.filter(card => target.getCards("h").includes(card)).length;
			if (count) await target.draw(count);
			const { cards } = await target.chooseToDiscard("敏思：可弃置点数之和为13的牌", "he", [1, Infinity], minsiCardFilter).set("filterOk", lib.skill.gz_han_minsi.filterOk).forResult();
			if (cards?.length) await resolveMinsi(target, cards.length);
		},
	},
	zhukong: {
		audio: "zhuikong",
		trigger: { global: "phaseZhunbeiBegin" },
		filter: (event, player) => event.player !== player && player.isDamaged() && player.canCompare(event.player),
		check: (event, player) => !isAlly(player, event.player) && attitudeOf(player, event.player) <= 0 && canRiskCompare(player),
		async content(_event, trigger, player) {
			const target = trigger.player;
			const { bool } = await player.chooseToCompare(target).forResult();
			if (bool) {
				target.addTempSkill("gz_han_zhukong_prevent", phaseEnd);
			} else if (target.canUse({ name: "sha", isCard: true }, player, false)) {
				await target.chooseUseTarget({ name: "sha", isCard: true }, [player], false, "nodistance");
			}
		},
		subSkill: {
			prevent: {
				charlotte: true,
				forced: true,
				trigger: { source: "damageBegin1" },
				content(_event, trigger) {
					trigger.cancel();
				},
			},
		},
	},
	qiuyuan: {
		audio: "qiuyuan",
		trigger: { target: "useCardToTargeted" },
		targetScore: qiuyuanScore,
		filter(event, player) {
			return event.card.name === "sha" && game.hasPlayer(target => target !== player && target !== event.player && !event.targets.includes(target) && lib.filter.targetEnabled2(event.card, event.player, target));
		},
		async cost(event, trigger, player) {
			event.result = await player
				.chooseTarget("求援：令一名角色先成为此【杀】的目标", (_card, player, target) => {
					const use = get.event("shaUse");
					return target !== player && target !== use.player && !use.targets.includes(target) && lib.filter.targetEnabled2(use.card, use.player, target);
				})
				.set("shaUse", trigger.getParent())
				.set("ai", target => lib.skill.gz_han_qiuyuan.targetScore(get.player(), target, get.event("shaUse")))
				.forResult();
		},
		async content(event, trigger) {
			const use = trigger.getParent();
			const target = event.targets[0];
			use.fixedSeat = true;
			use.targets.unshift(target);
			use.hanQiuyuan = true;
			use.player.addTempSkill("gz_han_qiuyuan_miss", phaseEnd);
			game.log(target, "成为了", trigger.card, "的额外目标");
		},
		subSkill: {
			miss: {
				charlotte: true,
				trigger: { player: "shaMiss" },
				filter(event, player) {
					const use = event.getParent("useCard");
					return use.player === player && use.hanQiuyuan && use.targets.includes(event.target);
				},
				forced: true,
				popup: false,
				content(_event, trigger) {
					const use = trigger.getParent("useCard");
					use.excluded.addArray(use.targets.slice(use.targets.indexOf(trigger.target) + 1));
				},
			},
		},
	},
	moukui: {
		audio: "moukui",
		trigger: { player: "useCardToPlayered" },
		filter: event => event.card.name === "sha" && event.isFirstTarget && event.targets.length > 0,
		async cost(event, trigger, player) {
			event.result = await player
				.chooseTarget("谋溃：选择此【杀】的一名目标", (_card, _player, target) => get.event("shaTargets").includes(target))
				.set("shaTargets", trigger.targets.slice())
				.set("ai", target => -get.guozhanAttitudeOf(get.player(), target))
				.forResult();
		},
		async content(event, trigger, player) {
			const target = event.targets[0];
			const options = ["摸一张牌"];
			if (target.countDiscardableCards(player, "he")) options.push("弃置其一张牌", "两项都做");
			// Only rely on direct hit already set for this use. Weapon values here
			// are public base values, some contextual values inspect the owner's hand.
			const use = trigger.getParent("useCard");
			const weapons = options.length > 1 && use.directHit?.includes(target) && isEnemy(player, target) && !target.hasSkillTag("noe")
				? target.getCards("e", card => get.subtype(card) === "equip1" && !get.info(card).onLose &&
					get.equipValueNumber(card) > 0 && lib.filter.canBeDiscarded(card, player, target))
				: [];
			const { control } = await player.chooseControl(options).set("scoreOptionCount", weapons.length).set("ai", () => get.event().scoreOptionCount ? 2 : 0).forResult();
			if (control !== "弃置其一张牌") await player.draw();
			if (control !== "摸一张牌" && target.countDiscardableCards(player, "he")) {
				const discard = player.discardPlayerCard(target, "he", true);
				if (control === "两项都做" && weapons.length) discard.set("scoreWeapons", weapons).set("ai", button => get.event().scoreWeapons.includes(button.link) ? get.equipValueNumber(button.link) : 0);
				await discard;
			}
			if (control === "两项都做") {
				use.hanMoukuiTarget = target;
				player.addTempSkill("gz_han_moukui_miss", phaseEnd);
			}
		},
		subSkill: {
			miss: {
				charlotte: true,
				trigger: { player: "shaMiss" },
				forced: true,
				popup: false,
				filter: (event, player) => event.getParent("useCard").hanMoukuiTarget === event.target && player.countDiscardableCards(event.target, "he") > 0,
				async content(_event, trigger, player) {
					await trigger.target.discardPlayerCard(player, "he", true);
				},
			},
		},
	},
	chengzhao: {
		scoreTarget(target) {
			return canRiskCompare(get.player()) ? -get.guozhanAttitudeOf(get.player(), target) : 0;
		},
		audio: "chengzhao",
		trigger: { global: "phaseEnd" },
		filter: (_event, player) => hadCardsThisTurn(player) >= 2 && game.hasPlayer(other => player.canCompare(other)),
		async cost(event, _trigger, player) {
			event.result = await player
				.chooseTarget("承诏：选择一名角色拼点", (_card, player, target) => player.canCompare(target))
				.set("ai", target => lib.skill.gz_han_chengzhao.scoreTarget(target))
				.forResult();
		},
		async content(event, _trigger, player) {
			const target = event.targets[0];
			const result = await player.chooseToCompare(target).forResult();
			const sha = { name: "sha", isCard: true, storage: { gzHanChengzhao: true } };
			if (!result.bool || !player.canUse(sha, target, false)) return;
			player.addTempSkill("gz_han_chengzhao_ignore", phaseEnd);
			await player.useCard(sha, target, false);
		},
		subSkill: {
			ignore: {
				charlotte: true,
				ai: {
					unequip: true,
					skillTagFilter(_player, _tag, arg) {
						return !!arg?.card?.storage?.gzHanChengzhao;
					},
				},
			},
		},
	},
	aiwu: {
		audio: "jielie",
		discardScore: aiwuDiscardScore,
		trigger: { global: "damageEnd" },
		usable: 1,
		filter: (event, player) => event.player !== player && event.player.isIn() && player.countCards("he") > 0,
		async cost(event, trigger, player) {
			const target = trigger.player;
			const budget = attitudeOf(player, target) > 0 ? aiwuBudget(player, target, player) : 0;
			const own = player.getCards("he", card => lib.filter.cardDiscardable(card, player, "gz_han_aiwu"))
				.map(card => aiwuCost(card, player)).sort((a, b) => a - b);
			const needed = [2, 1, 3].find(count => {
				const partnerNeeds = 3 - count;
				if (own.length < count || target.countCards("he") < partnerNeeds) return false;
				return own.slice(0, count).reduce((sum, cost) => sum + cost, 0) + 2 * partnerNeeds <= budget;
			}) || 0;
			const result = await player
				.chooseCard("he", [1, Infinity], "哀舞：可以弃置至少一张牌")
				.set("filterCard", card => lib.filter.cardDiscardable(card, get.player(), "gz_han_aiwu"))
				.set("hanAiwuNeeded", needed)
				.set("hanAiwuBudget", budget - 2 * (3 - needed))
				.set("ai", card => lib.skill.gz_han_aiwu.discardScore(card, get.player(), get.event("hanAiwuNeeded"), get.event("hanAiwuBudget")))
				.forResult();
			event.result = { ...result, targets: [trigger.player] };
		},
		async content(event, _trigger, player) {
			const target = event.targets[0];
			await player.discard(event.cards);
			const needed = Math.max(0, 3 - event.cards.length);
			const budget = attitudeOf(target, player) > 0 ? aiwuBudget(player, target, target) : 0;
			const prompt = needed ? `哀舞：唐姬已弃${event.cards.length}张，再弃${needed}张双方各回复1点体力` : "哀舞：合计已达三张，可直接取消或继续弃牌";
			const { cards } = await target.chooseToDiscard("he", [1, Infinity], prompt)
				.set("cardProgressTarget", needed)
				.set("hanAiwuNeeded", needed)
				.set("hanAiwuBudget", budget)
				.set("ai", card => lib.skill.gz_han_aiwu.discardScore(card, get.player(), get.event("hanAiwuNeeded"), get.event("hanAiwuBudget")))
				.forResult();
			if ((cards?.length || 0) < needed) return;
			await player.recover();
			await target.recover();
		},
	},
	juebie: {
		audio: "kangge",
		trigger: { global: "die" },
		direct: true,
		filter: (event, player) => player.isIn() && event.player !== player && event.player.isFriendOf(player) && game.hasPlayer(target => target !== event.player && target.isFriendOf(player)),
		async content(_event, trigger, player) {
			if (!player.isIn()) return;
			const dying = trigger.player;
			const { targets } = await dying
				.chooseTarget("诀别：选择一名与唐姬同势力的角色", (_card, dying, target) => target !== dying && target.isFriendOf(get.event("tangji")))
				.set("tangji", player)
				.set("forceDie", true)
				.set("ai", target => get.guozhanAttitudeOf(get.player(), target))
				.forResult();
			if (!player.isIn() || !targets?.length) return;
			const target = targets[0];
			const cards = dying.getCards("hejxs");
			const options = cards.length ? ["获得死者所有牌", "摸三张牌"] : ["摸三张牌"];
			const { control } = await dying.chooseControl(options).set("forceDie", true).forResult();
			if (!player.isIn() || !target.isIn()) return;
			player.logSkill("gz_han_juebie", target);
			if (control === "获得死者所有牌") await target.gain(cards, dying, "giveAuto");
			else await target.draw(3);
		},
	},
	zhudian: {
		scoreCard(card) {
			const name = get.name(card, get.player());
			const response = { sha: "shan", wanjian: "shan", nanman: "sha", juedou: "sha" }[get.event().scoreName];
			if ((name === response || name === "tao" || name === "jiu" && get.player().hp <= 1) && get.player().countCards("hs", name) === 1) return 0;
			const keepsSet = botongSet(get.player(), get.player().getCards("he").filter(c => c !== card)).length;
			return 10 + (keepsSet ? 3 : 0) - get.value(card, get.player());
		},
		audio: "bizhuan",
		trigger: { target: "useCardToTargeted" },
		filter: (event, player) => event.player !== player && get.color(event.card, event.player) === "black" && player.hasCard(card => player.canRecast(card), "he"),
		async cost(event, trigger, player) {
			event.result = await player.chooseCard("he", "铸典：重铸一张牌", card => get.player().canRecast(card)).set("scoreName", trigger.card.name).set("ai", card => lib.skill.gz_han_zhudian.scoreCard(card)).forResult();
		},
		async content(event, _trigger, player) {
			const recast = player.recast(event.cards);
			await recast;
			const draw = recast.recastingGainingEvents.find(event => event.name === "draw");
			const drawn = draw?.result?.cards || [];
			if (drawn.length !== 1 || get.color(drawn[0], player) !== "black" || !player.getCards("h").includes(drawn[0])) return;
			if (await player.chooseBool("铸典：是否展示刚摸到的黑牌并额外摸一张？").forResultBool()) {
				await player.showCards(drawn, "【铸典】");
				await player.draw();
			}
		},
	},
	botong: {
		audio: "tongbo",
		enable: "chooseToUse",
		hiddenCard(player, name) {
			return get.type(name) === "basic" && botongSet(player).length > 0;
		},
		filter(event, player) {
			return botongSet(player).length > 0 && cardChoices(event, player, ["basic"]).length > 0;
		},
		chooseButton: {
			check(button) {
				const player = get.player();
				const name = button.link[2];
				if (player.countCards("hs", name)) return 0;
				if (get.event().getParent().dying) return name === "tao" ? 10 : 6;
				if (name === "tao" && player.isDamaged()) return 8;
				if (name === "shan" || name === "sha" && get.event().getParent().type !== "phase") return 5;
				return player.countCards("h") > player.getHandcardLimit() + 2 ? player.getUseValue(virtualCard(button.link)) : 0;
			},
			dialog(event, player) {
				return ui.create.dialog("博通", [cardChoices(event, player, ["basic"]), "vcard"], "hidden");
			},
			backup(links) {
				return {
					audio: "gz_han_botong",
					position: "he",
					viewAs: { ...virtualCard(links[0]), storage: { gzHanBotong: true } },
					filterCard(card, player) {
						const selected = [...ui.selected.cards, card];
						return (selected.length <= 4 && new Set(selected.map(card => get.suit(card, player))).size === selected.length) || (selected.length <= 3 && new Set(selected.map(card => get.type2(card, player))).size === selected.length);
					},
					selectCard: [3, 4],
					filterOk() {
						const player = get.player();
						const cards = ui.selected.cards;
						return cards.length === 3 ? new Set(cards.map(card => get.type2(card, player))).size === 3 : cards.length === 4 && new Set(cards.map(card => get.suit(card, player))).size === 4;
					},
					ai1(card, candidates = get.selectableCards()) {
						const player = get.player();
						const selected = ui.selected.cards;
						if (selected.length === 3 && new Set(selected.map(card => get.type2(card, player))).size === 3) return 0;
						const materials = botongSet(player, candidates, selected);
						return materials.includes(card) ? Math.max(1, 12 - get.value(card, player)) : 0;
					},
				};
			},
		},
		group: "gz_han_botong_give",
		subSkill: {
			give: {
				trigger: { player: "useCardAfter" },
				filter: (event, player) => event.card.storage?.gzHanBotong && event.cards.some(card => ["o", "d"].includes(get.position(card, true))) && game.hasPlayer(target => target !== player),
				async cost(event, _trigger, player) {
					event.result = await player
						.chooseTarget("博通：可以将材料交给另一名角色", lib.filter.notMe)
						.set("ai", target => get.guozhanAttitudeOf(get.player(), target))
						.forResult();
				},
				async content(event, trigger) {
					const cards = trigger.cards.filter(card => ["o", "d"].includes(get.position(card, true)));
					if (cards.length) await event.targets[0].gain(cards, "gain2");
				},
			},
		},
		ai: {
			order(_item, player) {
				const owner = player || get.player();
				return owner.isDamaged() && owner.countCards("h") > owner.getHandcardLimit() && !ownCount(owner, "tao") ? 10 : 7;
			},
			save: true,
			noShan: true,
			skillTagFilter(player, tag, target) {
				if (tag === "noShan") {
					const attack = get.event();
					// 只在普通单伤、血线安全且留有整组材料和余牌时考虑承伤。
					return attack.name === "sha" && attack.target === player && player.hp >= 3 && !player.isDamaged()
						&& !player.isLinked() && !get.nature(attack.card) && attack.baseDamage + attack.extraDamage === 1
						&& player.countCards("h") >= 5 && botongSet(player).length === 3 && !ownCount(player, "tao");
				}
				if (tag === "save") return botongSet(player).length > 0 && lib.filter.cardSavable({ name: "tao" }, player, target);
			},
			result: {
				player(player) {
					if (!player.isPhaseUsing()) return 1;
					return player.isDamaged() || player.countCards("h") > player.getHandcardLimit() + 2 ? 1 : 0;
				},
			},
		},
		mod: {
			aiOrder(player, card, order) {
				if (get.itemtype(card) !== "card" || !player.isPhaseUsing() || get.position(card) !== "h") return;
				if (get.name(card, player) === "tao" || get.tag(card, "draw") || get.type(card) === "equip") return;
				if (order <= 0 || player.countCards("h") > player.getHandcardLimit() && !player.isDamaged()) return;
				const hand = player.getCards("he");
				if (botongSet(player, hand).length && !botongSet(player, hand.filter(c => c !== card)).length) return 0;
			},
		},
	},
	fenyue: {
		audio: "fenyue",
		enable: "phaseUse",
		compareCardScore: fenyueCardScore,
		filter(event, player) {
			return (event.getParent("phaseUse").hanFenyueUses || 0) < factionCount(null, player) && game.hasPlayer(target => player.canCompare(target));
		},
		filterTarget: (_card, player, target) => player.canCompare(target),
		async content(event, _trigger, player) {
			const phase = event.getParent("phaseUse");
			const target = event.target;
			const result = await player.chooseToCompare(target, card => {
				if (typeof card === "string") return lib.skill[card]?.check?.() || 0;
				const compare = get.event();
				const actor = compare.player;
				if (actor !== compare.source) return get.number(card, actor) - get.value(card, actor) / 2;
				const score = lib.skill.gz_han_fenyue.compareCardScore(actor, compare.compareTarget, card);
				return score + (get.number(card, actor) - get.value(card, actor)) / 1000;
			}).forResult();
			phase.hanFenyueUses = (phase.hanFenyueUses || 0) + 1;
			if (Number.isFinite(result.num2)) {
				(phase.hanFenyueReads ??= new Map()).set(target, {
					rank: result.num2,
					gains: target.getHistory("gain").length,
					failedLow: !result.bool && result.num1 < 9,
				});
			}
			if (!result.bool) {
				const { index } = await player.chooseControl("失去一点体力", "结束出牌阶段")
					.set("ai", () => get.player().hp <= 2 ? 1 : 0).forResult();
				if (index === 0) await player.loseHp();
				else phase.finish();
				return;
			}
			player.addTempSkill("gz_han_fenyue_direct", phaseEnd);
			player.markAuto("gz_han_fenyue_direct", [target]);
			const sha = { name: "sha", nature: "fire", isCard: true };
			if (result.num1 < 9 && player.canUse(sha, target, false)) await player.useCard(sha, target, false);
		},
		subSkill: {
			direct: {
				charlotte: true,
				forced: true,
				popup: false,
				onremove: true,
				trigger: { player: "useCard1" },
				content(_event, trigger, player) {
					trigger.directHit.addArray(player.getStorage("gz_han_fenyue_direct"));
					player.removeSkill("gz_han_fenyue_direct");
				},
			},
		},
		ai: {
			order: 7,
			result: {
				player(player, target) {
					if (!target || attitudeOf(player, target) >= 0) return 0;
					return Math.max(0, ...player.getCards("h").map(card => fenyueCardScore(player, target, card)));
				},
			},
		},
	},
	jinnu: {
		audio: "dcjini",
		trigger: { player: "phaseUseEnd" },
		filter(event, player) {
			const used = player.getHistory("useCard", use => use.getParent("phaseUse") === event);
			if (!used.length) return false;
			return used.every(use => use.card.name === "sha") || (used.length >= 2 && used.slice(-2).every(use => use.card.name !== "sha"));
		},
		direct: true,
		async content(event, _trigger, player) {
			await player.chooseUseTarget({ name: "sha", isCard: true }, "劲弩：使用一张无距离限制的【杀】", false, "nodistance")
				.set("manualConfirm", true).set("logSkill", [event.name]);
		},
	},
	weitun: {
		audio: "dcminze",
		trigger: { player: "phaseDiscardBefore" },
		limited: true,
		skillAnimation: true,
		animationColor: "fire",
		filter(_event, player) {
			return !game.hasPlayer(target => target.countCards("h") > player.countCards("h"));
		},
		async cost(event, _trigger, player) {
			event.result = await player
				.chooseTarget("威屯：跳过弃牌阶段，选择【桃园结义】和【五谷丰登】的目标", [1, Infinity])
				.set("ai", target => get.guozhanAttitudeOf(get.player(), target))
				.forResult();
		},
		async content(event, trigger, player) {
			player.awakenSkill("gz_han_weitun");
			trigger.cancel();
			for (const name of ["taoyuan", "wugu"]) {
				const targets = event.targets.filter(target => target.isIn());
				if (targets.length) await player.useCard({ name, isCard: true }, targets, false);
			}
		},
	},
	minze: {
		audio: "dcminze",
		enable: "phaseUse",
		position: "he",
		selectCard: [1, 2],
		filterCard: true,
		check: minzeCard,
		discard: false,
		lose: false,
		usable(_skill, player) {
			return player.hasSkill("gz_han_minze_extra") ? 2 : 1;
		},
		filter(_event, player) {
			return player.countCards("he") > 0;
		},
		filterTarget: (_card, player, target) => target !== player,
		async content(event, _trigger, player) {
			const target = event.target;
			const fewestBefore = target.isMinHandcard();
			await player.give(event.cards, target);
			if (fewestBefore || player.isMinHandcard()) {
				player.addTempSkill("gz_han_minze_extra", "phaseUseAfter");
				await player.draw();
			}
		},
		subSkill: { extra: { charlotte: true } },
		ai: { order: 5, result: { target: minzeTarget } },
	},
	jiebing: {
		audio: "dcjini",
		global: "gz_han_jiebing_use",
		subSkill: {
			use: {
				enable: "chooseToUse",
				hiddenCard(player, name) {
					return ["sha", "wuxie"].includes(name) && canUseJiebing(player);
				},
				filter(event, player) {
					return canUseJiebing(player) && cardChoices(event, player, ["trick", "basic"]).some(link => ["sha", "wuxie"].includes(link[2]) && !link[3]);
				},
				chooseButton: {
					check: jiebingButton,
					dialog(event, player) {
						const links = cardChoices(event, player, ["trick", "basic"]).filter(link => ["sha", "wuxie"].includes(link[2]) && !link[3]);
						return ui.create.dialog("皆兵", [links, "vcard"], "hidden");
					},
					backup(links) {
						return {
							audio: "gz_han_jiebing",
							position: "h",
							selectCard: -1,
							filterCard: true,
							viewAs: { ...virtualCard(links[0]), storage: { gzHanJiebing: true } },
						};
					},
				},
				mod: {
					targetInRange(card) {
						if (card.name === "sha" && card.storage?.gzHanJiebing) return true;
					},
				},
				ai: { order: 1, result: { player: 1 } },
			},
		},
	},
	kannan: {
		audio: "xinfu_kannan",
		compareCardScore: kannanCompareCardScore,
		enable: "phaseUse",
		filter(event, player) {
			const attempted = event.getParent("phaseUse").hanKannanTargets || [];
			return !player.hasSkill("gz_han_kannan_won") && game.hasPlayer(target => !attempted.includes(target) && player.canCompare(target));
		},
		filterTarget(_card, player, target) {
			return player.canCompare(target) && !get.event().getParent("phaseUse").hanKannanTargets?.includes(target);
		},
		async content(event, _trigger, player) {
			const phase = event.getParent("phaseUse");
			const target = event.target;
			(phase.hanKannanTargets ??= []).push(target);
			const result = await player.chooseToCompare(target, card => {
				if (typeof card === "string") return lib.skill[card]?.check?.() || 0;
				const compare = get.event();
				const actor = compare.player;
				const initiator = compare.source;
				if (actor === initiator) {
					const opponent = compare.compareTarget;
					const score = lib.skill.gz_han_kannan.compareCardScore(actor, opponent, card);
					const rank = get.number(card, actor) || 0;
					const tieBreak = get.guozhanAttitudeOf(actor, opponent) > 0 ? -rank : rank;
					return score + (tieBreak - get.value(card, actor) * 0.5) / 1000;
				}
				return get.number(card, actor) - get.value(card, actor) * 0.5;
			}).forResult();
			if (result.tie || !result.winner) return;
			if (result.bool) player.addTempSkill("gz_han_kannan_won", phaseEnd);
			const card = result.winner === player ? result.target : result.player;
			const winner = result.winner;
			const threatensWinner = game.hasPlayer(target => (target === winner || attitudeOf(winner, target) > 0)
				&& player.canUse({ name: "sha", isCard: true }, target, undefined, true));
			const accepts = winner === player || attitudeOf(winner, player) > 0
				|| (!threatensWinner && card && get.value(card, winner) > 0);
			if (await winner.chooseBool("戡难：是否获得对方的拼点牌，并使刘繇下张【杀】的伤害+1？", Boolean(accepts)).forResultBool()) {
				if (card && ["o", "d"].includes(get.position(card, true))) await winner.gain(card, "gain2");
				player.addTempSkill("gz_han_kannan_damage", phaseEnd);
				player.addMark("gz_han_kannan_damage", 1, false);
			}
		},
		subSkill: {
			won: { charlotte: true },
			damage: {
				charlotte: true,
				onremove: true,
				forced: true,
				trigger: { player: "useCard1" },
				filter: event => event.card.name === "sha",
				content(_event, trigger, player) {
					trigger.baseDamage = (trigger.baseDamage || 1) + player.countMark("gz_han_kannan_damage");
					player.removeSkill("gz_han_kannan_damage");
				},
			},
		},
		ai: { order: 7, result: { player: kannanTargetScore } },
	},
	niju: {
		trigger: { global: "chooseToCompareAfter" },
		forced: true,
		losses(event, player) {
			const result = event.result;
			if (!result || result.cancelled) return 0;
			if (Array.isArray(result.num1)) {
				if (Object.hasOwn(result, "winner")) {
					return Number((event.player === player || event.targets?.includes(player)) && result.winner !== player);
				}
				if (event.player === player) return result.num1.filter((number, index) => number <= result.num2[index]).length;
				const index = event.targets?.indexOf(player) ?? -1;
				return Number(index >= 0 && result.num2[index] <= result.num1[index]);
			}
			return Number((event.player === player || event.target === player) && result.winner !== player);
		},
		filter: (event, player) => lib.skill.gz_han_niju.losses(event, player) > 0,
		async content(_event, trigger, player) {
			await player.draw(lib.skill.gz_han_niju.losses(trigger, player));
			player.addTempSkill("gz_han_niju_rank", phaseEnd);
		},
		subSkill: {
			rank: {
				charlotte: true,
				mark: true,
				marktext: "+3",
				intro: { name: "逆拒", content: "本回合拼点牌点数+3（至多为13）。" },
				forced: true,
				popup: false,
				trigger: { player: "compare", target: "compare" },
				async content(_event, trigger, player) {
					if (trigger.player === player) trigger.num1 = Math.min(13, trigger.num1 + nijuRankBonus);
					else trigger.num2 = Math.min(13, trigger.num2 + nijuRankBonus);
				},
			},
		},
	},
	jibing: {
		audio: "twkunsi",
		trigger: { player: "phaseDrawBegin2" },
		filter: event => !event.numFixed,
		check(_event, player) {
			if (player.hp > 1 || ownCount(player, "tao")) return true;
			const required = 1 + game.countPlayer(target => target !== player && target.isFriendOf(player));
			const attacks = player.getCards("h", card => get.tag(card, "damage") && player.hasUseTarget(card));
			const kills = attacks.filter(card => get.name(card, player) === "sha").length;
			return attacks.length - kills + Math.min(kills, 1) >= required;
		},
		async content(_event, trigger, player) {
			const count = 1 + game.countPlayer(target => target !== player && target.isFriendOf(player));
			trigger.num += count;
			player.addTempSkill("gz_han_jibing_check", phaseEnd);
			player.addMark("gz_han_jibing_check", count, false);
		},
		subSkill: {
			check: {
				charlotte: true,
				onremove: true,
				trigger: { player: "phaseEnd" },
				forced: true,
				filter: (_event, player) => player.getHistory("sourceDamage").reduce((count, damage) => count + damage.num, 0) < player.countMark("gz_han_jibing_check"),
				async content(_event, _trigger, player) {
					await player.loseHp();
				},
			},
		},
	},
};

export default Object.fromEntries(Object.entries(skills).map(([name, skill]) => ["gz_han_" + name, skill]));

function taoluanValue(button) {
	const player = get.player();
	const slot = player.name1 === "gz_han_zhangrang" ? 0 : 1;
	const response = get.event().getParent().type !== "phase";
	const benefit = response ? 6 : player.getUseValue(virtualCard(button.link));
	if (!(benefit > 0)) return 0;
	const result = get.guozhanReveal(player, [slot], { benefit, skill: "gz_han_taoluan" });
	return result.slot === slot ? result.score : 0;
}
