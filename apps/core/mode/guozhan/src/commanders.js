import { game, get, lib, ui, _status } from "noname";
import { guozhanCommandersEnabled } from "./pool.js";
import xiyuanSkills from "./skill/character/xiyuan.js";

const commanders = {
	gz_han_fuwan: {
		follower: "gz_shibing_mushun",
		name: "穆顺",
		group: "han",
		card: "shan",
		cardName: "闪",
		unique: true,
		portrait: "mushun",
		skills: ["gz_mushun_discard"],
	},
	gz_han_jianshuo: {
		follower: "gz_shibing_xiyuanjun",
		name: "西园军",
		group: "han",
		card: "shan",
		cardName: "闪",
		portrait: "gz_shibing_xiyuanjun",
		skills: ["gz_xiyuanjun"],
	},
};

const definitions = Object.values(commanders);
const names = player => [player.name1, player.name2];
const isSoldier = name => name?.startsWith("gz_shibing");
const isFaction = identity => identity && !["unknown", "ye"].includes(identity);

export const followerCharacters = Object.fromEntries(
	definitions.map(entry => [
		entry.follower,
		new lib.element.Character({
			sex: entry.sex || "male",
			group: entry.group,
			hp: 0,
			maxHp: 0,
			skills: entry.skills || [],
			isUnseen: true,
			img: "image/character/" + (entry.portrait || "shibing1") + ".jpg",
		}),
	])
);

export const commanderTitles = Object.fromEntries(Object.entries(commanders).map(([general, entry]) => [general, `统领${entry.unique ? "（限一）" : ""}：${entry.name}｜【${entry.cardName}】`]));

export const commanderTranslations = {
	...Object.fromEntries(Object.entries(commanders).map(([general, entry]) => [
		general + "_commander_notes",
		`${entry.unique ? "偏将（限一）" : "翼从"}：${entry.name}。印牌：【${entry.cardName}】。`
			+ "统领明置后，同势力有士兵的角色可以将士兵升级为翼从。没有士兵的同势力角色可移除一张符合条件的武将牌，视为使用对应牌。"
			+ (entry.unique ? "该偏将的获取和对应牌的使用分别全场限一次。" : ""),
	])),
	...Object.fromEntries(definitions.map(entry => [entry.follower, entry.name])),
	gz_commander_badge: "统领",
	gz_commander_badge_bg: "统",
	_gz_commander: "统领",
	_gz_commander_info: "已确定势力且没有士兵的角色，可以移除一张武将牌，视为使用本势力已明置统领所指定的牌。已明置的君主、野心家专属武将和提供本次牌名的统领不可移除。获得士兵时，若本势力有可选翼从，须选择一种。偏将的获取与印牌次数分别全场限一次。",
	gz_xiyuanjun_info: "与你同势力的一名角色开始出牌阶段时，你可从任一角色的手牌中背面选定一张。本回合内，这张牌公开，持有者既不能使用也不能打出。若持有者受到伤害，伤害来源在伤害结算后取得这张牌。",
	gz_xiyuanjun_sealed: "西园军",
	gz_xiyuanjun_sealed_bg: "封",
	gz_mushun_discard_info: "每回合限一次，当你弃置角色的牌后，或其他角色弃置你的牌后，你可以获得其中一张。若如此做，本回合下一次发生上述任一情况时，你失去1点体力。",
	gz_mushun_discard_due: "穆顺",
	gz_mushun_discard_due_info: "本回合下一次你弃置角色的牌或其他角色弃置你的牌时，你失去1点体力。",
	...Object.fromEntries(definitions.flatMap(({ name, skills = [] }) => {
		const [primarySkill] = skills;
		return primarySkill ? [[primarySkill, name], [primarySkill + "_ab", name]] : [];
	})),
};

function applyLimit(kind, follower) {
	_status.guozhanCommanderLimits ??= { recruited: [], printed: [] };
	_status.guozhanCommanderLimits[kind].add(follower);
}

function spendLimit(kind, entry) {
	if (!entry.unique) return;
	_status.postReconnect.guozhanCommanderLimits ??= [
		function (limits) {
			_status.guozhanCommanderLimits = limits;
		},
		null,
	];
	game.broadcastAll(applyLimit, kind, entry.follower);
	_status.postReconnect.guozhanCommanderLimits[1] = _status.guozhanCommanderLimits;
}

function available(entry, kind) {
	return !entry.unique || !_status.guozhanCommanderLimits?.[kind].includes(entry.follower);
}

function activeCommanders(identity) {
	if (!isFaction(identity) || !guozhanCommandersEnabled(get.guozhanPoolSettings())) return [];
	return game.filterPlayer(player => player.identity === identity).flatMap(owner => names(owner).flatMap((general, slot) => (commanders[general] && !owner.isUnseen(slot) ? [{ general, owner, entry: commanders[general] }] : [])));
}

function removableSlots(player, commander) {
	if (names(player).some(isSoldier)) return [];
	return names(player).flatMap((name, slot) => {
		if (!name || name === commander) return [];
		if (!player.isUnseen(slot) && (get.is.jun(name) || get.character(name).group === "ye")) return [];
		return [slot];
	});
}

function printOptions(player, name) {
	return activeCommanders(player.identity).filter(({ general, entry }) => (!name || name === entry.card) && available(entry, "printed") && removableSlots(player, general).length);
}

function cardChoices(event, player) {
	if (!event?.filterCard) return [];
	const cards = new Set(printOptions(player).map(({ entry }) => entry.card));
	return [...cards].filter(name => event.filterCard({ name, isCard: true }, player, event)).map(name => [get.type(name), "", name]);
}

function followerOptions(player) {
	return [...new Set(activeCommanders(player.identity).map(({ entry }) => entry))].filter(entry => available(entry, "recruited") || names(player).includes(entry.follower));
}

function equipFollower(player, slot, entry) {
	const current = names(player)[slot];
	if (!isSoldier(current) || current === entry.follower || !available(entry, "recruited")) return;
	spendLimit("recruited", entry);
	game.log(player, "将士兵升级为", "#g" + entry.name);
	player.reinit(current, entry.follower, false);
}

function followerValue(player, entry) {
	if (!entry.unique) return 2;
	const source = activeCommanders(player.identity).find(option => option.entry === entry);
	return source?.owner === player || names(player).includes(entry.follower) ? 4 : 0;
}

async function chooseFollower(player, slots) {
	const options = followerOptions(player);
	if (!slots.length || !options.length) return;
	const preferred = options.reduce((best, entry, i) => (followerValue(player, entry) > followerValue(player, options[best]) ? i : best), 0);
	const index =
		options.length === 1
			? 0
			: await player
					.chooseControl(options.map(entry => entry.name))
					.set("prompt", "统领：选择你的翼从")
					.set("choice", preferred)
					.forResult("index");
	const entry = options[index];
	if (!entry || !player.isIn() || !followerOptions(player).includes(entry)) return;
	for (const slot of slots.slice().reverse()) {
		equipFollower(player, slot, entry);
	}
}

function soldierSlots(player) {
	return names(player).flatMap((name, slot) => (isSoldier(name) ? [slot] : []));
}

async function payPrintCost(event, player) {
	const card = event.result.card.name;
	const candidates = printOptions(player, card);
	const ownPair = names(player).every((general, slot) => commanders[general]?.card === card && !player.isUnseen(slot));
	const ownOptions = ownPair ? candidates.filter(({ owner }) => owner === player) : [];
	const keepCommander = ownOptions.length === 2;
	const options = keepCommander ? ownOptions : candidates;
	const abort = () => {
		event.result.cancel = true;
		event.getParent()._aiexclude?.add("_gz_commander");
	};
	if (!options.length) return abort();
	const preferred = options.findIndex(({ entry }) => !entry.unique);
	const labels = options.map(({ general, entry }) => {
		if (keepCommander) return `保留${general === player.name1 ? "主将" : "副将"} ${get.translation(general)}`;
		return get.translation(general) + (entry.unique ? "（限一）" : "");
	});
	const index =
		options.length === 1
			? 0
			: await player.chooseControl(labels)
					.set("prompt", keepCommander ? "统领：请选择要保留的统领" : "统领：选择本次提供牌名的武将")
					.set("choice", Math.max(0, preferred)).forResult("index");
	const choice = options[index];
	if (!choice) return abort();
	const slots = removableSlots(player, choice.general);
	if (!slots.length) return abort();
	const cheaperMain = slots.length === 2 && get.guozhanRank(player.name1) < get.guozhanRank(player.name2);
	const slotIndex =
		slots.length === 1
			? 0
			: await player
					.chooseControl(slots.map(slot => (slot ? "副将 " : "主将 ") + get.translation(names(player)[slot])))
					.set("prompt", "统领：移除一张武将牌，视为使用【" + get.translation(card) + "】")
					.set("choice", cheaperMain ? 0 : 1)
					.forResult("index");
	const slot = slots[slotIndex];
	if (!printOptions(player, card).some(({ general, owner }) => general === choice.general && owner === choice.owner) || !removableSlots(player, choice.general).includes(slot)) return abort();
	spendLimit("printed", choice.entry);
	const removal = player.removeCharacter(slot);
	if (ownPair && choice.owner === player) removal.guozhanPreferredFollower = choice.entry.follower;
	await removal;
}

function wantsToPrint(event, player, name) {
	if (!event || player.countCards("hs", card => get.name(card, player) === name && event.filterCard(card, player, event))) return false;
	const card = { name, isCard: true };
	if (event.dying) return player.isFriendOf(event.dying) && get.tag(card, "recover");
	if (name === "wuxie" && event.info_map?.state > 0) {
		const { target, targets, multitargets, card: incoming, player: source } = event.info_map;
		return get.tag(incoming, "damage") && (multitargets ? targets : [target]).some(ally => ally && player.isFriendOf(ally) && ally.hp + (ally.hujia || 0) <= 1 && get.effect(ally, incoming, source, player) < 0);
	}
	if (name === "shan" || event.type === "respondSha") {
		const attack = event.getParent("sha");
		const damage = Math.max(1, (attack?.baseDamage || 1) + (attack?.extraDamage || 0));
		if (player.hp + (player.hujia || 0) <= damage) return true;
		return player.isLinked() && get.nature(attack?.card || {}) && game.hasPlayer(target => target !== player && target.isLinked() && player.isFriendOf(target) && target.hp + (target.hujia || 0) <= damage);
	}
	if (name === "jiu") return player.hasSha() && game.hasPlayer(target => !player.isFriendOf(target) && get.attitude(player, target) < 0 && target.hp + (target.hujia || 0) <= 2 && player.canUse({ name: "sha", isCard: true }, target) && get.effect(target, { name: "sha" }, player, player) > 0);
	return get.tag(card, "damage") && game.hasPlayer(target => get.attitude(player, target) < 0 && target.hp + (target.hujia || 0) <= 1 && player.canUse(card, target) && get.effect(target, card, player, player) > 0);
}

function mushunDiscarded(event, player) {
	if (event.type !== "discard" || event.getlx === false) return [];
	const discarder = event.discarder || event.getParent("discard")?.discarder || event.player;
	if (discarder === player) return event.cards || [];
	return discarder && discarder !== player ? event.getl(player)?.cards2 || [] : [];
}

export const commanderSkills = {
	...xiyuanSkills,
	_gz_commander: {
		enable: "chooseToUse",
		ai2: () => 1,
		onChooseToUse(event) {
			if (event.type !== "respondShan" || !cardChoices(event, event.player).length) return;
			const hint = "可点「统领」印【闪】。";
			if (!event.prompt2?.includes(hint)) event.prompt2 = (event.prompt2 || "") + hint;
		},
		filter: (event, player) => cardChoices(event, player).length > 0,
		chooseButton: {
			dialog: (event, player) => ui.create.dialog("统领：选择要印的牌", [cardChoices(event, player), "vcard"], "hidden"),
			check(button) {
				const event = get.event().getParent();
				return wantsToPrint(event, get.player(), button.link[2]) ? 1 : 0;
			},
			backup(links) {
				return {
					viewAs: { name: links[0][2], isCard: true },
					filterCard: () => false,
					selectCard: -1,
					async precontent(event, _trigger, player) {
						await lib.skill._gz_commander.payPrintCost(event, player);
					},
				};
			},
			prompt: links => "移除一张武将牌，视为使用【" + get.translation(links[0][2]) + "】",
		},
		payPrintCost,
		hiddenCard: (player, name) => printOptions(player, name).length > 0,
		ai: {
			order(_item, player) {
				const event = get.event();
				return cardChoices(event, player).some(link => wantsToPrint(event, player, link[2])) ? 2 : 0;
			},
			respondSha: true,
			respondShan: true,
			save: true,
			skillTagFilter(player, tag, type) {
				if (type === "respond") return false;
				const cards = { respondSha: ["sha"], respondShan: ["shan"], save: ["tao", "jiu"] };
				return Boolean(cards[tag]?.some(name => printOptions(player, name).length));
			},
			result: {
				player(player) {
					const event = get.event();
					return cardChoices(event, player).some(link => wantsToPrint(event, player, link[2])) ? 1 : 0;
				},
			},
		},
	},
	_gz_commander_recruit: {
		trigger: { player: ["showCharacterAfter", "removeCharacterAfter"] },
		forced: true,
		popup: false,
		firstDo: true,
		filter(event, player) {
			if (!followerOptions(player).length) return false;
			if (event.name === "removeCharacter") {
				return !isSoldier(event.toRemove) && isSoldier(names(player)[event.num]);
			}
			return event.toShow?.some(name => commanders[name]) && game.hasPlayer(target => target.identity === player.identity && soldierSlots(target).length);
		},
		async content(_event, trigger, player) {
			if (trigger.name === "removeCharacter") {
				const preferred = followerOptions(player).find(entry => entry.follower === trigger.guozhanPreferredFollower);
				if (preferred) equipFollower(player, trigger.num, preferred);
				else await chooseFollower(player, [trigger.num]);
				return;
			}
			const seats = game.filterPlayer(target => target.identity === player.identity && soldierSlots(target).length).sortBySeat(_status.currentPhase || player);
			for (const target of seats) {
				if (target.isIn() && target.identity === player.identity) await chooseFollower(target, soldierSlots(target));
			}
		},
	},
	gz_mushun_discard: {
		trigger: { global: ["loseAfter", "loseAsyncAfter"] },
		filter(event, player) {
			return !player.hasSkill("gz_mushun_discard_due") && !player.hasSkill("gz_mushun_discard_used") && mushunDiscarded(event, player).some(card => get.position(card, true) === "d");
		},
		async cost(event, trigger, player) {
			const cards = mushunDiscarded(trigger, player).filter(card => get.position(card, true) === "d");
			const { bool, links } = await player
				.chooseButton(["穆顺：获得其中一张牌", cards])
				.set("ai", button => get.value(button.link, get.player()) - (get.player().hp <= 1 ? 7 : 4))
				.forResult();
			event.result = { bool, cost_data: links?.[0] };
		},
		async content(event, trigger, player) {
			const card = event.cost_data;
			if (get.position(card, true) !== "d") return;
			trigger.guozhanMushunRecovered = player;
			player.addTempSkill("gz_mushun_discard_due", { global: "phaseAfter" });
			player.addTempSkill("gz_mushun_discard_used", { global: "phaseAfter" });
			await player.gain(card, "gain2");
		},
		subSkill: {
			due: {
				charlotte: true,
				mark: true,
				intro: { content: "本回合下一次符合条件的弃牌发生后，失去1点体力。" },
				trigger: { global: ["loseAfter", "loseAsyncAfter"] },
				forced: true,
				filter: (event, player) => event.guozhanMushunRecovered !== player && mushunDiscarded(event, player).length > 0,
				async content(_event, _trigger, player) {
					player.removeSkill("gz_mushun_discard_due");
					await player.loseHp();
				},
			},
			used: { charlotte: true },
		},
	},
	_gz_commander_badge: {
		trigger: {
			player: ["showCharacterAfter", "hideCharacterAfter", "removeCharacterAfter", "changeCharacterAfter", "dieAfter"],
			global: "gameStart",
		},
		forced: true,
		silent: true,
		forceDie: true,
		filter: (_event, player) => Boolean(shownCommanderEntries(player).length) !== player.hasSkill("gz_commander_badge"),
		async content(_event, _trigger, player) {
			if (shownCommanderEntries(player).length) player.addSkill("gz_commander_badge");
			else player.removeSkill("gz_commander_badge");
		},
	},
	gz_commander_badge: {
		charlotte: true,
		mark: true,
		intro: {
			content(_storage, player) {
				return shownCommanderEntries(player).map(entry =>
					`${entry.unique ? "偏将（限一）" : "翼从"}：${entry.name}｜【${entry.cardName}】`
				).join("<br>");
			},
		},
	},
};

function shownCommanderEntries(player) {
	if (!player.isIn() || !guozhanCommandersEnabled(get.guozhanPoolSettings())) return [];
	return names(player).flatMap((name, slot) => commanders[name] && !player.isUnseen(slot) ? [commanders[name]] : []);
}
