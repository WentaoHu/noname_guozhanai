import { attitudeOf } from "../../ai/queries.js";
import { game, get } from "noname";

const seal = "gz_xiyuanjun_sealed";
const visibleTag = "visible_gz_xiyuanjun";

function sealedCards(player) {
	return player.getCards("h", card => card.hasGaintag(visibleTag));
}

function isSealed(card) {
	return card.hasGaintag?.(visibleTag) || card.cards?.some(material => material.hasGaintag?.(visibleTag));
}

function blockSealed(card) {
	if (isSealed(card)) return false;
}

export default {
	gz_xiyuanjun: {
		trigger: { global: "phaseUseBegin" },
		filter(event, player) {
			return !["ye", "unknown"].includes(player.identity) && player.identity === event.player.identity && game.hasPlayer(target => target.countCards("h"));
		},
		async cost(event, _trigger, player) {
			event.result = await player
				.chooseTarget("西园军：选择一名角色，背面选定其一张手牌", (_card, _player, target) => target.countCards("h") > 0)
				.set("ai", target => {
					const player = get.player();
					return -attitudeOf(player, target) * (target.hp <= 2 ? 1.5 : 1);
				})
				.forResult();
		},
		async content(event, _trigger, player) {
			const target = event.targets[0];
			const hand = target.getCards("h").randomSort();
			if (!target.isIn() || !hand.length) return;
			const choices = hand.map((_card, index) => [index, `暗置手牌 ${index + 1}`]);
			const { links } = await player.chooseButton(["西园军：选定一张背面朝上的手牌", [choices, "textbutton"]], true).forResult();
			const card = hand[links?.[0]];
			if (!card || !target.getCards("h").includes(card)) return;

			target.addTempSkill(seal, { global: "phaseAfter" });
			await target.addShownCards(card, visibleTag);
			if (sealedCards(target).length) target.markSkill(seal);
		},
	},
	[seal]: {
		charlotte: true,
		mark: true,
		intro: {
			mark(dialog, _storage, player) {
				const cards = sealedCards(player);
				if (cards.length) {
					dialog.addText("西园军公开的手牌");
					dialog.addSmall(cards);
				}
			},
			markcount: (_storage, player) => sealedCards(player).length,
		},
		onremove(player) {
			player.removeGaintag(visibleTag);
		},
		mod: {
			cardEnabled: blockSealed,
			cardEnabled2: blockSealed,
			cardRespondable: blockSealed,
			cardSavable: blockSealed,
		},
		trigger: { player: ["damageEnd", "dieBegin", "loseAfter"], global: ["loseAsyncAfter", "gainAfter", "equipAfter", "addJudgeAfter", "addToExpansionAfter"] },
		silent: true,
		forced: true,
		filter(event, player) {
			if (event.name !== "damage" && event.name !== "die") {
				return event.getl(player)?.cards2?.length > 0 && !sealedCards(player).length;
			}
			const damage = event.name === "die" ? event.getParent("damage") : event;
			return damage.player === player && damage.source !== player && damage.source?.isIn() && sealedCards(player).length > 0;
		},
		async content(_event, trigger, player) {
			if (trigger.name !== "damage" && trigger.name !== "die") {
				player.removeSkill(seal);
				return;
			}
			const damage = trigger.name === "die" ? trigger.getParent("damage") : trigger;
			await damage.source.gain(sealedCards(player), player, "give");
			if (player.hasSkill(seal) && !sealedCards(player).length) player.removeSkill(seal);
		},
	},
};
