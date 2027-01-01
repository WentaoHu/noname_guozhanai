import { game, get, lib, ui, _status } from "noname";

export function createCard(spec) {
	const [name, suit, number = 7, nature, tag] = spec.split(":");
	if (!lib.card[name] || !lib.suit.includes(suit) || !Number.isInteger(+number) || +number < 1 || +number > 13) {
		throw Error("无效卡牌 " + spec);
	}
	const card = game.createCard2(name, suit, Number(number), nature || undefined);
	if (tag) {
		const entry = (_status.mode === "hanjin" ? lib.card.list : lib.guozhanPile).find(([color, rank, key, kind, tags]) => color === suit && rank === Number(number) && key === name && (_status.mode !== "hanjin" || ((kind || "") === nature && tags?.includes(tag))));
		if (!entry?.[4]?.includes(tag)) throw Error("牌堆不含该标记 " + spec);
		_status.cardtag ??= {};
		for (const label of _status.mode === "hanjin" ? entry[4] : [tag]) (_status.cardtag[label] ??= []).push(card.cardid);
	}
	return card;
}

export function snapshot(player) {
	const names = cards => Array.from(cards, card => card.name + ":" + card.suit);
	return {
		identity: player.identity,
		disabledAvatars: [player.node.avatar, player.node.avatar2].map(node => node.classList.contains("disabled")),
		hidden: ["main", "vice"].filter((_, i) => player.isUnseen(i)),
		hp: player.hp,
		maxHp: player.maxHp,
		awakened: player.awakenedSkills.slice().sort(),
		linked: player.isLinked(),
		turned: player.isTurnedOver(),
		expansions: names(player.getCards("x")).sort(),
		inGame: player.isIn(),
		marks: Object.fromEntries(Object.keys(player.marks).filter(skill => player.countMark(skill) > 0).map(skill => [skill, player.storage[skill]])),
		main: player.name1,
		useTargets: player.getHistory("useCard").map(event => [event.card.name, ...(event.targets || []).map(target => target.getSeatNum())]),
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
