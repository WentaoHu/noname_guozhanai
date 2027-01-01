import { game, get, lib } from "noname";

const ownerSkill = "gz_bq_yangdao";

function longestWeapons(player) {
	if (player.getEquips(1).length) return [];
	const weapons = game.filterPlayer(p => p !== player).flatMap(p => p.getVCards("e", card => get.subtypes(card).includes("equip1")));
	const ranges = weapons.map(card => player.getEquipRange([card]));
	const max = Math.max(...ranges);
	return weapons.filter((_card, i) => ranges[i] === max);
}

// 只借用技能与距离，不生成装备实体，装备区的转移、失去和借刀照常读取实体。
function refresh(player) {
	const skills = get.skillsFromEquips(longestWeapons(player)).toUniqued();
	const current = player.additionalSkills[ownerSkill] || [];
	if (skills.length === current.length && skills.every(key => current.includes(key))) return;
	if (skills.length) player.addAdditionalSkill(ownerSkill, skills);
	else player.removeAdditionalSkill(ownerSkill);
}

function victims(owner) {
	return game.filterPlayer(p => owner !== p && owner.inRange(p) && lib.filter.targetEnabled({ name: "sha", isCard: true }, owner, p));
}

function options(player, target) {
	const list = [];
	if (player.canUse("guohe", target)) list.push("guohe");
	// 借刀只放宽首目标持有武器的要求。保留禁用、免疫和第二目标的范围检查。
	const card = { name: "jiedao", isCard: true, storage: { gzBqChuming: true } };
	if (victims(target).length && lib.filter.cardEnabled(card, player)
		&& lib.filter.targetEnabledx(card, player, target)) list.push("jiedao");
	return list;
}

export const attackSkills = {
	yangdao: {
		locked: true,
		forced: true,
		init: refresh,
		onremove(player) { player.removeAdditionalSkill(ownerSkill); },
		trigger: { global: [
			"gameStart", "phaseBefore", "showCharacterAfter", "swapGeneralsAfter", "equipAfter",
			"loseAfter", "loseAsyncAfter", "addJudgeAfter", "gainAfter", "addToExpansionAfter", "dieAfter",
		] },
		silent: true,
		filter(event) {
			if (["equip", "die"].includes(event.name)) return true;
			if (event.name === "lose") return event.es?.length;
			return !event.getl || game.hasPlayer(p => event.getl(p)?.es.length, true);
		},
		async content(event, trigger, player) {
			refresh(player);
		},
		mod: {
			attackRangeBase(player) {
				const weapons = longestWeapons(player);
				if (weapons.length) return player.getEquipRange(weapons);
			},
		},
	},
	chuming: {
		scoreControl() {
			const { victim, trickNames, player } = get.event();
			const attack = victims(victim).some(t => get.damageEffect(t, victim, player) > 0);
			return Math.max(0, trickNames.indexOf(attack ? "jiedao" : "guohe"));
		},
		global: "gz_bq_chuming_use",
		subSkill: {
			use: {
				enable: "phaseUse",
				usable: 1,
				position: "h",
				filterCard: (card, player) => get.name(card, player) === "sha" && lib.filter.cardEnabled(card, player),
				filter: (_event, player) => player.countCards("h", "sha") && lib.filter.cardEnabled({ name: "jiu", isCard: true }, player)
					&& lib.filter.cardUsable({ name: "jiu", isCard: true }, player) && game.hasPlayer(target => canServe(player, target)),
				filterTarget: (_card, player, target) => canServe(player, target),
				discard: false, lose: false,
				mod: {
					playerEnabled(card, player, target) {
						if (["jiedao", "jiu"].includes(card.name) && card.storage?.gzBqChuming && target.hasSkill("gz_bq_chuming") && player !== target) return true;
					},
				},
				async content(event, trigger, player) {
					const { target, cards } = event;
					await player.useCard({ name: "jiu", cards, storage: { gzBqChuming: true } }, cards, target);
					if (!target.isIn() || !player.isIn()) return;
					const remaining = cards.filter(card => get.position(card, true) === "d");
					if (remaining.length) await target.gain(remaining, "gain2");
					const list = options(player, target);
					if (!list.length) return;
					const name = list.length === 1 ? list[0] : list[await player.chooseControl(list.map(key => get.translation(key)))
						.set("prompt", "畜鸣：选择对其使用的锦囊").set("victim", target).set("trickNames", list).set("ai", () => lib.skill.gz_bq_chuming.scoreControl()).forResult("index")];
					if (name === "guohe") {
						await player.useCard({ name, isCard: true }, target);
						return;
					}
					const choices = victims(target);
					const targets = await player.chooseTarget("畜鸣：指定借刀的出杀目标", true, (_card, _player, p) => get.event().choices.includes(p))
						.set("choices", choices).set("ai", p => get.damageEffect(p, get.event().owner, get.player())).set("owner", target).forResult("targets");
					if (targets?.length) await player.useCard({ name, isCard: true, storage: { gzBqChuming: true } }, [target, targets[0]]);
				},
				ai: {
					order: 4,
					result: {
						player(player, target) {
							// 酒和杀先交给对方。只有借刀可打到敌人时才给队友。
							if (get.attitude(player, target) <= 0 || !options(player, target).includes("jiedao")) return 0;
							return victims(target).some(t => get.damageEffect(t, target, player) > 0) ? 1 : 0;
						},
					},
				},
			},
		},
	},
};

function canServe(player, target) {
	const wine = { name: "jiu", isCard: true, storage: { gzBqChuming: true } };
	return player !== target && target.hasSkill("gz_bq_chuming") && lib.filter.targetEnabled(wine, player, target);
}
