import { lib, get } from "noname";
import { createCard } from "./cards.mjs";

export function initPlayer(player, spec, index) {
	const { main, vice, skills = [], equip = [], hand = [], judge = [], hp, maxHp, marks = {} } = spec;
	if (!lib.character[main] || !lib.character[vice]) throw Error("无效武将 " + main + "/" + vice);
	player.getId();
	player.setSeatNum(index + 1);
	player.init(main, vice);
	player.identity = spec.identity || player.group;
	player.setIdentity(player.identity);
	if (spec.hidden) player.classList.add(...spec.hidden.map(slot => slot === "main" ? "unseen" : "unseen2"));
	if (spec.shown != null) player.ai.shown = spec.shown;
	if (maxHp != null) player.maxHp = maxHp;
	if (hp != null) player.hp = hp;
	for (const skill of skills) {
		if (!lib.skill[skill]) throw Error("无效技能 " + skill);
		player.addSkill(skill);
	}
	for (const [mark, count] of Object.entries(marks)) player.addMark(mark, count, false);
	// Mid-turn Jueyan fixtures start after the preparation cost.
	if (spec.initialRange) player.storage.gz_hj_jueyan_range = 0;
	if (hand.length) player.directgain(hand.map(createCard));
	if (equip.length) player.directequip(equip.map(createCard));
	for (const spec of judge) {
		const card = createCard(spec);
		player.addVirtualJudge(get.autoViewAs(card, [card], false), [card]);
	}
	player.update();
}
