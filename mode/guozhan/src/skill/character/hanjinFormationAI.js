import { response } from "../../ai/knowledge/index.js";
import { game, get, ui } from "noname";
import { attitudeOf } from "../../ai/queries.js";

// 同一轮换牌优先帮自己和有弃置空间的队友，不能替敌人整理暗牌。
export function cycleTarget(player, target) {
	if (target === player) return 2;
	return attitudeOf(player, target) > 0 ? 1 + Math.min(target.countCards("h"), 4) / 3 : -1;
}

export function keepDefense(card) {
	const p = get.owner(card) || get.player();
	if (["tao", "shan", "jiu"].includes(get.name(card, p)) && p.hp < 3) return -1;
	return 5 - get.value(card, p);
}

export function equipmentSwap(player, target) {
	const first = ui.selected.targets[0];
	if (!first) {
		// 先选自己，用低价值装备换取敌装和一次出杀机会。
		if (target !== player) return -1;
		return game.hasPlayer(t => attitudeOf(player, t) < 0 && t.countCards("e") && equipmentSwapGain(player, t) > 0) ? 1 : -1;
	}
	return first === player ? equipmentSwapGain(player, target) : -1;
}

function equipmentSwapGain(player, target) {
	if (attitudeOf(player, target) >= 0) return -1;
	const values = p => p.getCards("e").map(c => get.equipValue(c, p));
	const diff = Math.max(...values(target)) - Math.min(...values(player));
	return diff + get.effect(target, { name: "sha", isCard: true }, player, player);
}

export function fireRaid(player) {
	if (player.hp <= 1) return 0;
	const sha = { name: "sha", nature: "fire", isCard: true };
	const lethal = game.hasPlayer(t => attitudeOf(player, t) < 0 && t.hp === 1 && response(player, t, "shan")?.pLegal !== 1
		&& player.canUse(sha, t, false) && get.effect(t, sha, player, player) > 0);
	return lethal || (player.hp > 2 && player.hasUseTarget(sha)
		&& player.getUseValue(sha) > 0) ? 1 : 0;
}

// 只有本回合确有收割目标且换出代价小才消耗限定技，防止开局白送副将。
export function expedition(player) {
	if (player.hp <= 1 || get.guozhanRemovalCost(player, 1, player) >= 3.5) return 0;
	const kill = player.getCards("h", "sha").some(c => game.hasPlayer(t =>
		t.hp === 1 && attitudeOf(player, t) < 0 && response(player, t, "shan")?.pLegal !== 1 && player.canUse(c, t) && get.effect(t, c, player, player) > 0));
	return kill ? 1 : 0;
}

export function extraTarget(card, p, t) {
	return get.effect(t, card, p, p);
}

// 只比较已被用牌覆盖的势力。敌方无手牌时不浪费结束阶段的唯一选项。
export function groupPlan(player) {
	const seen = new Set(player.getHistory("useCard").flatMap(event => event.targets || []));
	const groups = new Map();
	for (const t of game.filterPlayer()) {
		if (!t.identity || ["unknown", "ye"].includes(t.identity)) continue;
		if (!groups.has(t.identity)) groups.set(t.identity, []);
		groups.get(t.identity).push(t);
	}
	let best = { score: 0 };
	for (const [identity, members] of groups) {
		if (members.some(p => !seen.has(p))) continue;
		const ally = members.reduce((score, t) => score + Math.sign(attitudeOf(player, t)), 0);
		const discard = members.reduce((s, t) => s - Math.sign(attitudeOf(player, t)) * Number(t.countCards("h") > 0), 0);
		const score = Math.max(ally, discard);
		if (score > best.score) best = { identity, score, choice: Number(discard > ally) };
	}
	return best;
}

export function showOrHurt(target) {
	return target.hp < 3 || target.countCards("h") < 4 ? 0 : 1;
}

export function rescueSlot(player, target) {
	const main = get.guozhanRemovalCost(target, 0, player);
	const vice = get.guozhanRemovalCost(target, 1, player);
	return Number(attitudeOf(player, target) > 0 ? vice <= main : vice > main);
}
