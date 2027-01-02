import { response } from "./knowledge/index.js";
import { game, get, lib } from "noname";
import { isAlly, knownHandOf } from "./queries.js";
import { visibleSkill } from "../skill/character/shiRescue.js";
import { followerGain } from "./commanderValue.js";

// Build one snapshot per decision. Never ask a recipient to evaluate another
// seat on the observer's behalf (in particular, during Zhang Ren's offer).
export function followerView(viewer, recipient) {
	const cards = knownHandOf(viewer, recipient);
	const count = name => cards.filter(card => card.name === name).length;
	const enemies = game.filterPlayer(other => other !== recipient && !other.isUnseen() && other.identity !== "unknown" &&
		(recipient.identity === "ye" || other.identity !== recipient.identity));
	const targets = enemies.filter(other => recipient.inRange(other));
	const allies = game.filterPlayer(other => other !== recipient && !other.isUnseen() && other.identity === recipient.identity &&
		recipient.identity !== "ye" && recipient.identity !== "unknown");
	const hand = recipient.countCards("h");
	const equipment = recipient.countCards("e");
	const hands = new Map();
	function known(other, name) {
		if (!hands.has(other)) hands.set(other, knownHandOf(viewer, other));
		return hands.get(other).some(card => card.name === name);
	}
	return {
		hand, equipment, hp: recipient.hp,
		attacks: count("sha"), dodges: count("shan"),
		fuel: equipment || count("tao") || count("jiu"),
		wounded: [recipient, ...allies].some(current => current.hp < current.maxHp),
		allies: allies.length,
		enemyHand: enemies.some(other => other.countCards("h")),
		equipmentOnTable: game.hasPlayer(other => other.countCards("e") > 0),
		reachable: targets.length > 0,
		healing: targets.some(other => other.hp <= 2 || known(other, "tao")),
		loot: targets.some(other => other.countCards("e") && other.inRange(recipient)),
		sameHp: enemies.some(other => other.hp === recipient.hp),
		threat: enemies.some(other => other.inRange(recipient) && other.countCards("he") &&
			(response(viewer, other, "sha")?.pLegal ?? 0) >= 0.35),
	};
}

// A slot being replaced cannot supply a duplicate. Direct grants (穿心拒绝、龙飞)
// keep both generals, and never spend the recruitment quota.
export function evaluateFollower(viewer, recipient, remaining, entry, mode) {
	const skills = entry.skills.filter(key => {
		if (recipient.awakenedSkills.includes(key)) return false;
		if (viewer === recipient && recipient.disabledSkills?.[key]?.length) return false;
		if (remaining.some(general => general?.active.includes(key))) return false;
		if (!mode.removed?.active.includes(key)) return !visibleSkill(viewer, recipient, key);
		return true;
	});
	if (!skills.length) return 0;
	return followerGain(skills, mode.view ?? followerView(viewer, recipient)) - (mode.reserve ?? 0);
}

function canResetTaoluan(player) {
	const pending = "gz_han_taoluan_used";
	if (player.hasSkill(pending) && lib.skill[pending].filter(null, player)) return true;
	// Only count allies that can hide the retained general after payment.
	return game.hasPlayer(ally => ally !== player && isAlly(player, ally) && (
		visibleSkill(player, ally, "gz_bc_yongyi") ||
		(ally.countCards("he") > 0 && visibleSkill(player, ally, "gz_han_yujue"))
	));
}

// Preserve AI-04's unknown-slot prior. Do not fetch an unseen general by ID.
export function generalLoss(viewer, recipient, slot, general = get.guozhanView(recipient, viewer)[slot], printing = false) {
	let loss = get.guozhanRemovalCost(recipient, slot, viewer);
	if (!general) return loss;
	const { active } = general;
	// 明置的滔乱需要重新暗置才能使用。没有恢复途径时扣掉技能价值，组合代价仍由 AI-04 计算。
	if (printing && active.includes("gz_han_taoluan") && !recipient.isUnseen(slot) && !canResetTaoluan(recipient)) {
		loss -= general.strength;
	}
	// AI-04 already includes the pair term. For printing, a survival
	// skill gets one premium, even if also labelled "limited".
	const survival = key => (key === "gz_niepan" && !recipient.storage.gz_niepan) ||
		key === "gz_buqu" || (key === "gz_han_xinji" && recipient.maxHp > 1);
	if (active.some(skill => (!printing || !survival(skill)) && (lib.skill[skill]?.limited || lib.skill[skill]?.zhenfa))) loss += 2;
	if (active.includes("gz_yiji") && recipient.hp > 2) loss++;
	if (active.some(survival)) loss += 10;
	return loss;
}
