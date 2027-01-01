import { game, lib, _status, get } from "noname";

export async function observeAdaptation(condition) {
	const seats = game.players.slice();
	const [actor, enemy, friend] = seats;
	_status.currentPhase = actor;
	const card = actor.getCards("h")[0];
	if (!get.cardtag(card, "yingbian_" + condition) || !actor.canUse(card, enemy)) throw Error("Invalid adaptation window");
	const targets = [enemy];
	if (card.name === "jiedao") {
		if (!lib.card.jiedao.filterAddedTarget(card, actor, friend, enemy)) throw Error("Illegal secondary target");
		targets.push(friend);
	}
	const use = actor.useCard(card, targets);
	await use;
	if (!actor.getHistory("useCard").includes(use)) throw Error("Missing card use");
	return { condition, triggered: !!use.card.yingbian, targets: use.targets.map(p => seats.indexOf(p)),
		hit: seats.map(p => use.directHit.includes(p)), hp: seats.map(p => p.hp), hands: seats.map(p => p.countCards("h")) };
}
