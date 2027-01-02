import { response } from "../../ai/knowledge/index.js";
import { attitudeOf, isAlly, ownCount } from "../../ai/queries.js";
import { game, get, lib } from "noname";
import { publicRevival, visibleSkill } from "./shiRescue.js";

export function protectsLife(player, name) {
	const skills = get.character(name)?.skills || [];
	return skills.some(skill => player.hasSkill(skill) && (
		(skill === "gz_han_xinji" && player.maxHp > 1) ||
		(skill === "gz_niepan" && !player.storage.gz_niepan && !player.awakenedSkills.includes(skill)) ||
		skill === "gz_buqu"
	));
}

export function shouldReplaceVice(player) {
	if (!player.hasViceCharacter()) return true;
	if (protectsLife(player, player.name2)) return false;
	const skills = get.character(player.name2).skills;
	if (skills.some(key => lib.skill[key]?.limited && !player.awakenedSkills.includes(key))) return false;
	return get.guozhanRemovalCost(player, 1, player) < 3.5;
}

export function reservePeach(player) {
	return ownCount(player, "tao") === 1 && game.hasPlayer(current =>
		current.hp === 1 && isAlly(current, player) && !publicRevival(player, current));
}

export function lethal(player, target, amount) {
	return amount >= target.hp + (target.hujia || 0) && !publicRevival(player, target);
}

export function copyTrick(event, player) {
	if (player.maxHp <= 1) return false;
	const card = { name: event.card.name, isCard: true };
	const info = get.info(card);
	const targets = game.filterPlayer(target => player.canUse(card, target, true, true));
	const available = targets.filter(target => !event.targets?.includes(target));
	const [min, max] = get.select(info.selectTarget);
	// 全体锦囊不能把原目标再带进来。多目标牌必须凑够合法目标。
	if (max === -1 && targets.length !== available.length) return false;
	if (card.name === "huogong" && !player.hasCard(item => lib.filter.cardDiscardable(item, player, "huogong"), "h")) return false;
	const good = available.filter(target => {
		if (target !== player && attitudeOf(player, target) < 0) {
			if (response(player, target, "wuxie")?.pLegal === 1) return false;
			if (card.name === "huogong" && target.hp === 1 && lib.skill._gz_commander.publicCounterspell(target)) return false;
		}
		if (info.changeTarget) {
			const group = [target];
			info.changeTarget(player, group);
			if (group.some(other => event.targets?.includes(other))) return false;
		}
		return get.effect(target, card, player, player) > 0;
	});
	return good.length >= Math.max(1, min);
}

export function firstEquip(player, current) {
	return !game.hasGlobalHistory("everything", evt =>
		evt !== current && evt.name === "equip" && evt.player === player, current);
}

// 三步选择共用同一套估值。获得的基准收益为零，移动须比获得更好。
export function equipmentPlan(player, owner, card) {
	const armor = get.subtype(card) === "equip2";
	const healing = card.name === "baiyin" && owner.isDamaged();
	const departure = (healing ? 6 : 0) + (visibleSkill(player, owner, "xuanlve") ? 2 : 0);
	const loss = Math.max(0, get.value(card, owner)) + (armor && owner.hp === 1 && !healing ? 8 : 0);
	const take = owner === player ? -1 : 1;
	const move = target => {
		if (target === owner || !isAlly(target, player) || !target.canEquip(card, true)) return 0;
		const old = target.getEquip(get.subtype(card));
		const replacement = old ? Math.max(0, get.value(old, target)) : 0;
		const need = armor && target.hp === 1 ? 6 : 0;
		return get.value(card, target) - replacement + need + (firstEquip(target) ? 2 : 0) - take;
	};
	const best = Math.max(0, ...game.filterPlayer().map(move));
	const score = departure - loss + take + best;
	return { score, move };
}
