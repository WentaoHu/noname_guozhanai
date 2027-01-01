import { crossPeach } from "./balance.js";
import { game, get, lib, _status } from "noname";
import { responseView, visibleSkill } from "../knowledge/index.js";
import { board } from "./board.js";
import { forces, forecast } from "./field.js";

const enabled = p => get.guozhanStrategyEnabled?.(p, "AI-14B") !== false;
const friend = (a, b) => a && b && a !== b && a.identity !== "unknown" && b.identity !== "unknown" && !a.isUnseen() && !b.isUnseen() && a.isFriendOf(b);
const ready = p => !p.isTurnedOver() && !p.skipList?.includes("phaseUse") && !p.hasJudge("lebu");

// Count only the extra attack. Never award the same damage to both partners.
export function relay(giver, target, card) {
	if (!card || !target || !enabled(giver) || giver.hp <= 0 || giver.getNext() !== target || !friend(giver, target)
		|| !ready(target) || target.hasSkillTag("nogain") || giver.getStorage("gz_rende_targeted").includes(target)
		|| !visibleSkill(giver, target, "gz_paoxiao") || !visibleSkill(giver, target, "gz_wusheng")
		|| get.color(card, giver) !== "red" || !["shan", "sha"].includes(get.name(card, giver))) return false;
	if (!target.getKnownCards(giver).some(c => c.name === "sha" || get.color(c, false) === "red")) return false;
	return game.players.some(t => t !== target && !t.isUnseen() && !giver.isFriendOf(t) && t.hp + (t.hujia || 0) <= 2
		&& target.canUse({ name: "sha", isCard: true }, t) && !t.getEquip(2) && !t.countCards("h"));
}

function expendable(viewer, target) {
	// Unknown slots, live limited skills, retained cards and judgement-based
	// control all rule out a deliberate sacrifice.
	return target.countCards("he") === 0 && get.guozhanView(target, viewer).every(slot => slot && !slot.active.length);
}

export function protectReserve(player, target, options) {
	if (!enabled(player) || !friend(player, target) || target.guozhanSeatOwner !== "bot" || player.hp > 1
		|| !expendable(player, target) || !visibleSkill(player, player, "gz_niepan")
		|| player.awakenedSkills.includes("gz_niepan") || player.storage.gz_niepan) return false;
	return options.length > 0 && options.every(slot => get.guozhanView(player, player)[slot]?.active.includes("gz_niepan"));
}

// Bound subsequent responses in actual _save order. Unknown hands are
// opportunities, never promises. Do not ask canSave about another hand.
function remaining(player, target) {
	const start = _status.currentPhase ?? _status.event.getTrigger()?.source ?? target;
	const order = game.filterPlayer().sortBySeat(start);
	const view = responseView(player);
	let known = 0, possible = 0;
	for (const p of order.slice(order.indexOf(player))) {
		const estimate = view.estimate(p, "tao", { dying: target });
		if (!estimate) continue;
		const { ready, h, substitute } = estimate.evidence;
		if (!estimate.evidence.blocked) {
			known += ready;
			possible += ready + h + Math.ceil(substitute);
		}
		// A concealed skill or non-card intervention is unresolved.
		if (p.isUnseen(2) || p.countCards("s") || get.guozhanView(p, player).some(slot => slot?.active.some(s => lib.skill[s]?.ai?.save && s !== "gz_longdan"))) possible = Infinity;
	}
	return { known, possible };
}

export function saveScore(player, target, card) {
	if (!player || !target || target === player || target.hp > 0 || card?.name !== "tao") return;
	if (!friend(player, target)) return crossPeach(player, target, board(player).rows);
	if (!enabled(player)) return;
	const need = 1 - target.hp;
	if (need > 1) {
		const bounds = remaining(player, target);
		get.guozhanRecordRescueBounds?.(player, target, { need, ...bounds });
		if (bounds.possible < need) return 0;
	}
	if (target.guozhanSeatOwner !== "bot") return 2;
	if (player.hp === 1 && !player.hujia && player.countCards("hs") === 1 && expendable(player, target)
		&& !player.countCards("e") && !visibleSkill(player, player, "gz_buqu") && !visibleSkill(player, player, "gz_han_xinji")) {
		const { rows } = board(player);
		const units = forces(player, rows);
		const self = units[game.players.indexOf(player)];
		const victim = units[game.players.indexOf(target)];
		const field = forecast(units, self, victim);
		const rival = field.sides.find(c => c.side === field.primary);
		const ours = field.sides.find(c => c.side === self.group);
		const attacker = _status.currentPhase;
		get.guozhanRecordTeam?.(player, target, field);
		if (!self.reserve && attacker && !attacker.isUnseen() && !player.isFriendOf(attacker)
			&& attacker.getKnownCards(player).some(c => c.name === "juedou" && attacker.canUse(c, player))
			&& ours?.hold > (rival?.hold ?? Infinity) && self.stock + self.pressure > victim.stock + victim.pressure) return 0;
	}
	return 2;
}
