import { isAlly } from "../../ai/queries.js";
import { game, get, _status } from "noname";

function orderedBefore(first, second, target) {
	const order = game.filterPlayer().sortBySeat(_status.currentPhase || target);
	return order.indexOf(first) < order.indexOf(second);
}

// 公开展示的桃在失去追踪后只提供弱信号。未公开牌只按张数、留牌和救援行为估计。
function hiddenReserve(holder, unknown, target) {
	if (unknown <= 0) return 0;
	const recent = holder.actionHistory.slice(-game.countPlayer());
	const using = _status.event.getParent("useCard", true);
	let held = 0;
	for (const turn of recent.reverse()) {
		// 本次使用的桃已经离手。判断余牌是否一直留在手里，只看公开进出数量。
		if (turn.gain.length || turn.lose.some(loss => loss.hs?.length && (!using || loss.getParent("useCard", true) !== using))) break;
		held++;
	}
	const history = game.getGlobalHistory("everything");
	const reveal = history.findLastIndex(event => event.name === "showCards" && event.show_map?.get(holder)?.hs?.some(card => card.name === "tao"));
	const changed = index => history.slice(index + 1).some(event => event.player === holder && (
		event.name === "gain" || (event.name === "lose" && event.visible && event.hs?.some(card => card.name === "tao"))
	));
	// 只用公开展示与实际出桃记录。暗失牌后只保留弱信号，再摸牌便清除。
	const hint = reveal >= 0 && !changed(reveal) ? 0.12 : held >= 3 ? 0.08 : 0;
	// 本回合曾轮到此人而由后位救起，稍微降低估计。补牌后不再沿用。
	const rescue = history.findLastIndex(event => event.name === "useCard" && event.targets?.includes(target)
		&& event.player !== holder && event.card?.name === "tao" && event.getParent("_save", true));
	const missed = rescue >= 0 && !changed(rescue) && orderedBefore(holder, history[rescue].player, target);
	return Math.min(0.65, unknown * 0.11 + hint - (missed ? 0.05 : 0));
}

// 国战未明置技能可能已注册在角色上。只检查本人或实际明置的武将槽。
export function visibleSkill(viewer, owner, key) {
	if (viewer === owner || !owner.isUnseen(2)) return owner.hasSkill(key);
	return [0, 1].some(slot => !owner.isUnseen(slot) && get.character(owner["name" + (slot + 1)])?.skills.includes(key));
}

function rescueValue(viewer, helper, target, passed) {
	if (passed) return 0;
	const self = helper === target;
	const tao = helper.canSaveCard({ name: "tao", isCard: true }, target);
	const wine = self && helper.canSaveCard({ name: "jiu", isCard: true }, target);
	if (!tao && !wine) return 0;
	const known = helper.getKnownCards(viewer);
	const certain = known.filter(card => {
		const name = get.name(card, helper);
		return ((tao && name === "tao") || (wine && name === "jiu")) && helper.canSaveCard(card, target);
	}).length;
	const unknown = helper.countCards("h") - known.length;
	let estimate = hiddenReserve(helper, unknown, target);
	if (self) estimate *= 1.6;
	if (tao && visibleSkill(viewer, helper, "gz_qun_jishi")) {
		if (known.concat(helper.getCards("e")).some(card => get.color(card) === "red")) return certain + 1;
		if (unknown) estimate += 0.3;
	}
	return certain + estimate;
}

export function publicRevival(viewer, target) {
	return (visibleSkill(viewer, target, "gz_niepan") && !target.storage.gz_niepan && !target.awakenedSkills.includes("gz_niepan"))
		|| visibleSkill(viewer, target, "gz_buqu") || (visibleSkill(viewer, target, "gz_han_xinji") && target.maxHp > 1);
}

// 求桃从当前回合角色开始，成功使用后同一人仍可继续救援。跨到回合末时重算整圈。
export function rescueEstimate(viewer, target, save) {
	let total = 0;
	let passed = !!save;
	const order = game.filterPlayer().sortBySeat(_status.currentPhase || save?._trigger?.source || target);
	for (const helper of order) {
		if (helper === save?.player) passed = false;
		if (helper !== target && (helper.isUnseen() || helper.identity === "unknown" || !isAlly(helper, target))) continue;
		total += rescueValue(viewer, helper, target, passed);
	}
	return total;
}
