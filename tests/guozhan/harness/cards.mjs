import { game, get, lib, ui, _status } from "noname";

export function createCard(spec) {
	const [name, suit, number = 7, nature] = spec.split(":");
	if (!lib.card[name] || !lib.suit.includes(suit) || !Number.isInteger(+number) || +number < 1 || +number > 13) {
		throw Error("无效卡牌 " + spec);
	}
	return game.createCard2(name, suit, Number(number), nature);
}

export function snapshot(player) {
	const names = cards => Array.from(cards, card => card.name + ":" + card.suit);
	return {
		hp: player.hp,
		linked: player.isLinked(),
		expansions: names(player.getCards("x")).sort(),
		inGame: player.isIn(),
		marks: Object.fromEntries(Object.keys(player.marks).filter(skill => player.countMark(skill) > 0).map(skill => [skill, player.storage[skill]])),
		main: player.name1,
		characterPool: _status.characterlist.slice().sort(),
		soulCount: player.getStorage("gz_hj_huaxing").length,
		souls: player.getStorage("gz_hj_huaxing").slice().sort(),
		vice: player.name2,
		activeSkills: player.getSkills().slice().sort(),
		range: player.getAttackRange(),
		handLimit: player.getHandcardLimit(),
		judge: names(player.getCards("j")).sort(),
		hand: names(player.getCards("h")).sort(),
		handNames: player.getCards("h").map(card => get.name(card, player)).sort(),
		handTags: player.getCards("h").flatMap(card => card.gaintag || []).sort(),
		equip: names(player.getCards("e")).sort(),
		deck: names(ui.cardPile.children),
		discard: names(ui.discardPile.children).sort(),
	};
}
