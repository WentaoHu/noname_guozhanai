import { game, get, lib, ui } from "noname";

export function factionEffect(event, target, faction) {
	return target[get.mode() === "guozhan" ? "identity" : "group"] === faction ||
		event.getParent("useCard")?.gz_bc_daxian === target;
}

export function availableTricks() {
	const groups = get.guozhanActiveFactions();
	return lib.card.zhaoshu.factionTricks.filter(row => groups.includes(row[3]));
}

const trick = {
	mode: ["guozhan"], type: "trick", enable: true, fullskin: true,
	destroy(card, position) { return position === "discardPile"; },
};

export const buchenCards = {
	gz_dangguzhihuo: {
		...trick, cardimage: "chiling", selectTarget: -1,
		filterTarget: (c, p, t) => t !== p,
		async content(event, trigger, player) {
			const t = event.target;
			if (factionEffect(event, t, "han") && t.countCards("he") && await t.chooseToGive(player, "he", 1, "党锢之祸：交给使用者一张牌令此牌对你无效").forResultBool()) return;
			const slots = [0, 1].filter(i => !t.isUnseen(i) && !get.is.jun(t["name" + (i + 1)]));
			if (!slots.length) return;
			const index = slots.length === 1 ? 0 : (await player.chooseControl("主将", "副将").set("prompt", "暗置" + get.translation(t) + "的一张武将牌").forResult()).index;
			await t.hideCharacter(slots[index]);
			t.addSkill("gz_bc_hide");
			t.markAuto("gz_bc_hide", [player]);
		},
		ai: { order: 6, value: 7, result: { target: -1 } },
	},
	gz_sihaiguiping: {
		...trick, cardimage: "gz_guguoanbang", audio: "gz_guguoanbang", toself: true, selectTarget: -1,
		filterTarget: (c, p, t) => p === t && p.isPhaseUsing(),
		async content(event, trigger, player) {
			const phase = event.getParent("phaseUse");
			if (!phase) return;
			phase.skipped = true;
			const all = [];
			game.getGlobalHistory("cardMove", e => {
				if (e.getParent("phaseUse") === phase && (e.name === "cardsDiscard" || e.position === ui.discardPile)) all.addArray(e.cards);
			});
			const cards = [];
			for (const suit of lib.suit) {
				const options = all.filter(c => get.position(c, true) === "d" && get.suit(c, false) === suit);
				if (!options.length) continue;
				const { links } = await player.chooseButton(["四海归平：选择一张" + get.translation(suit) + "牌", options], true)
					.set("ai", b => get.value(b.link)).forResult();
				if (links?.length) cards.push(links[0]);
			}
			if (cards.length) await player.gain(cards, "gain2");
			if (!factionEffect(event, player, "jin")) return;
			const others = game.filterPlayer(t => t !== player && t.identity === "jin");
			while (others.length && cards.length) {
				const { targets } = await player.chooseTarget("四海归平：可分配一张牌给其他晋势力角色", (c, p, t) => get.event().others.includes(t)).set("others", others).forResult();
				if (!targets?.length) break;
				const { links } = await player.chooseButton(["交出一张牌", cards], true).forResult();
				others.remove(targets[0]);
				cards.remove(links[0]);
				await player.give(links, targets[0]);
			}
			for (const t of game.filterPlayer(t => player === t || t.identity === "jin").sortBySeat()) {
				if (t.isIn()) await t.chooseToUse({ prompt: "四海归平：可以使用一张牌", addCount: false });
			}
		},
		ai: { order: 1, value: 7, result: { player: 1 } },
	},
};

export const buchenRules = {
	gz_bc_hide: {
		charlotte: true, onremove: true, mark: true, intro: { content: "不能明置武将牌" },
		mod: { guozhanRevealEnabled() { return false; } },
		ai: { nomingzhi: true },
		trigger: { global: ["phaseBegin", "dieAfter"] }, silent: true, forced: true,
		filter: (e, p) => p.getStorage("gz_bc_hide").includes(e.player),
		async content(event, trigger, player) {
			player.unmarkAuto("gz_bc_hide", [trigger.player]);
			if (!player.getStorage("gz_bc_hide").length) player.removeSkill("gz_bc_hide");
		},
	},
};

export const buchenCardText = {
	gz_dangguzhihuo: "党锢之祸",
	gz_dangguzhihuo_info: "对所有其他角色使用。你暗置其各一张武将牌，且其不能明置武将牌直到你下回合开始或死亡。汉势力目标可交给你一张牌令此牌对其无效。",
	gz_sihaiguiping: "四海归平",
	gz_sihaiguiping_info: "结束出牌阶段，获得此阶段进入弃牌堆的每种花色各一张牌。晋势力可将这些牌交给其他晋势力角色各一张，然后晋势力角色依次可使用一张牌。",
	gz_bc_hide: "党锢",
};
