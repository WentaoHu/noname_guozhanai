import { game, get, lib, _status } from "noname";
import { response, visibleSkill } from "../knowledge/index.js";
import { forces, forecast } from "./field.js";

const enabled = p => get.guozhanStrategyEnabled?.(p, "AI-15") !== false;

// This is a preference on an already legal Peach, never a friendship test.
// Require a spare, an identifiable killer and an immediate public counterhit.
export function crossPeach(player, target, rows) {
	if (!enabled(player) || target.hp !== 0 || player.hp <= 1 || player.isUnseen() || target.isUnseen()) return;
	const source = _status.event.getTrigger()?.source;
	if (!source || source !== _status.currentPhase || source.isUnseen() ||
		[source, player, target].some(p => ["unknown", "ye"].includes(p.identity)) ||
		new Set([source.identity, player.identity, target.identity]).size !== 3) return;
	const peaches = player.countCards("hs", c => get.name(c, player) === "tao" && lib.filter.cardSavable(c, player, target));
	if (peaches < 2) return;
	const units = forces(player, rows);
	const at = p => units[game.players.indexOf(p)];
	const self = at(player), victim = at(target);
	if (!self || !victim?.burst || !victim.reach.includes(source.identity)) return;
	const field = forecast(units, self, victim);
	const leader = field.sides.find(c => c.side === source.identity);
	if (!leader || leader.size < 2 || field.sides.some(c => c !== leader && (c.size >= leader.size || c.hold > 1.25 * leader.hold))) return;
	let counter = false;
	for (const p of game.players) {
		if (p === target || p.isUnseen()) continue;
		const unit = at(p);
		if (p !== source && unit.order != null && unit.order < victim.order && unit.group === leader.side) return;
		if (unit.life > victim.burst || !target.inRange(p)) continue;
		if (unit.group === self.group) return;
		if (unit.group === leader.side && !p.countCards("h") && !unit.armor && !unit.reserve) counter = true;
	}
	if (counter) return 2;
}

export function stance(viewer, target, field, action) {
	if (!enabled(viewer) || !field || !action.slash || action.win || _status.currentPhase !== viewer ||
		target.isUnseen() || action.urgent && action.reward > 0) return;
	const self = field.units[game.players.indexOf(viewer)];
	const victim = field.units[game.players.indexOf(target)];
	const ours = field.sides.find(c => c.side === self.group);
	if (!ours) return;
	if (viewer.isUnseen()) {
		if (!action.lethal && !action.support && !field.priority && ours.size === 3 &&
			viewer.countCards("h", "sha") === 1 && !field.units.some(u => u.group !== self.group && u.burst)
			&& canStore(viewer, self.group)) return "wait";
		return;
	}
	// No public Sha is not proof of an empty arsenal. Price only pressure
	// against our own side, not a certain kill or a promise to attack.
	if (!action.lethal && !action.counter && victim.group === field.primary && victim.unknown
		&& victim.order != null && victim.reach.includes(self.group) && !victim.burst
		&& field.sides.some(c => c.side === victim.group && c.hold > ours.hold)) {
		const risk = response(viewer, target, "sha");
		if (risk?.pLegal > 0) {
			const repeat = !!target.getEquip("zhuge") || visibleSkill(viewer, target, "gz_paoxiao");
			const attacks = repeat ? Math.min(2, risk.expected) : risk.pLegal;
			action.exposure = Math.min(4, attacks * (repeat ? 3 : 1) * (1.5 - victim.order / 2));
			if (repeat && victim.unknown >= 2) return "pressure";
		}
	}
	if (ours.size !== 1) return;
	const rivals = field.sides.filter(c => c !== ours);
	if (action.lethal && victim.burst && victim.reach.includes(self.group) && self.life <= victim.burst) return "survive";
	if (action.lethal && victim.burst && victim.reach.includes(field.primary) && field.beneficiary === field.primary
		&& self.life > victim.burst && !action.defense) return "protect";
	if (!action.lethal && self.life > 1 && viewer.countCards("h") === 1 && rivals.length === 2
		&& rivals.every(c => c.size === 3) && Math.abs(rivals[0].hold - rivals[1].hold) < 3
		&& !field.units.some(u => u.group !== self.group && u.burst)) return "wait";
}

// A hidden third seat can hold a lone Sha for Paoxiao. Never plan on
// another hidden partner, or postpone an available one-hit finish.
function canStore(p, own) {
	return game.players.length === 8 && p.phaseNumber <= 2 && p.hp > 1 && p.countCards("h") === 1
		&& p.hiddenSkills.includes("gz_paoxiao") && p.wontYe(own)
		&& game.players.filter(t => t !== p && t.identity === own).length === 2
		&& !game.players.some(t => t !== p && !t.isUnseen() && t.identity !== own &&
			t.hp + (t.hujia || 0) <= 1 && p.inRange(t));
}

// Only price voluntary disclosure. Never suppress a response or forced reveal.
export function disclosure(p, own, camps) {
	if (!enabled(p) || game.players.length !== 8 || !p.isUnseen() || p.hp <= 1 ||
		camps.size < 3 || camps.get(own)?.size !== 3 || !p.wontYe(own) ||
		game.players.filter(t => t !== p && t.identity === own).length !== 2) return 0;
	const attacks = p.getCards("h").filter(c => get.name(c, p) === "sha" ||
		p.hiddenSkills.includes("gz_wusheng") && get.color(c, p) === "red");
	if (attacks.length === 1 && canStore(p, own)) return -8;
	if (!attacks.length && p.phaseNumber <= 2 && p.countCards("h") <= p.hp) return -8;
	if (attacks.length >= 2 && game.players.some(t => t !== p && !t.isUnseen() && t.identity !== own &&
		t.hp + (t.hujia || 0) <= (p.hiddenSkills.includes("gz_paoxiao") ? 2 : 1) && !t.countCards("h") && !t.getEquip(2) && p.canUse({ name: "sha", isCard: true }, t))) return 5;
	return 0;
}
