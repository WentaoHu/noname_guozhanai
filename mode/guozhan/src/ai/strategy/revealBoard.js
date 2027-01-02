import { disclosure } from "./balance.js";
import { game, get, lib, _status } from "noname";
import { board } from "./board.js";
import { chooseReveal, disclosureRisk, revealControls } from "./reveal.js";

function rewards(p) {
	// Mirror $showCharacter and the two non-stacking mark events, without firing them.
	if (p.viceChanged) return { first: 0, completion: 0 };
	const mode = _status.connectMode ? lib.configOL.initshow_draw : "mark";
	const first = !_status.initshown && !_status.overing && mode !== "off" && p.isAlive() && _status.mode !== "mingjiang";
	let completion = 0;
	if (!p._mingzhied) {
		if (p.singleHp && !p.hasMark("yinyang_mark")) completion += 1;
		if (!p.hasMark("zhulianbihe_mark") && p.perfectPair()) completion += 3.5;
	}
	return { first: first ? (mode === "draw" ? 3 : 2.8) : 0, completion };
}

function slotGain(p, active, trigger, source) {
	let gain = 0;
	for (const skill of active) {
		const pref = lib.skill[skill]?.ai?.mingzhi;
		const want = typeof pref === "function" ? pref(trigger, p) : pref;
		if (want === false) gain -= 3;
		if (want === true) gain += 1;
		if (skill === "gz_hj_guixiu") gain += 3;
		if (skill === "gz_bq_weihui") gain += 1.5;
		if (skill === "gz_bq_lianzhan") {
			const sha = { name: "sha", isCard: true, storage: { gzBqLianzhan: true } };
			if (p.hasUseTarget(sha) && p.getUseValue(sha) > 0) gain += 2;
		}
		if (skill === "gz_bq_bajia" && game.hasPlayer(t => t.getCards("e").some(c => p.canEquip(c, true)))) gain += 1.5;
		if (skill === "gz_bc_juyi" && !p.storage.gz_bc_juyi_seen) {
			const secede = p.name1 === "gz_bc_zhugedan" && !game.hasPlayer(t => t !== p && t.identity === "unknown");
			if (!secede || !game.hasPlayer(t => t !== p && get.guozhanLikelyAlly(p, t))) gain += Math.min(3, game.countGroup());
		}
		// 滔乱 consumes the hidden slot itself. Preserve it for a useful virtual card.
		if (skill === "gz_han_taoluan" && source !== skill) gain -= 3;
	}
	return gain;
}

function slotThreat(general) {
	if (!general.active.length) return 0;
	const rating = get.guozhanRating(general.id);
	if (!rating) return 0;
	const [, attack, control, , support] = rating.dimensions;
	return Math.max(attack.value, control.value, support.value);
}

function snapshot(p, options, { benefit = 0, trigger, skill, phase = false, voluntary = false, edict = false }) {
	const unknown = p.identity === "unknown";
	const hidden = [p.isUnseen(0), p.isUnseen(1)];
	const blocked = p.hasSkillTag("nomingzhi", false, null, true);
	const legal = hidden.map((dark, i) => dark && !blocked && (options.includes(i) || options.includes(2))
		&& game.checkMod(p, p["name" + (i + 1)], "unchanged", "guozhanRevealEnabled", p) !== false);
	const view = get.guozhanView(p, p);
	const values = view.map((general, i) => legal[i] && general ?
		{ strength: general.strength, threat: slotThreat(general), gain: slotGain(p, general.active, trigger, skill) } : null);
	const { rows, camps } = board(p);
	const own = rows.get(p)?.side;
	const ours = camps.get(own)?.power ?? 0;
	let pressure = 0;
	for (const [target, row] of rows) {
		if (target === p || !row.side || row.side === own || !row.tempo) continue;
		const dominant = camps.get(row.side).power > 1.2 * ours;
		pressure += (dominant ? 0.65 : 0.15) * (target.inRange(p) ? 1 : 0.4);
	}
	pressure = Math.min(2.5, pressure * (p.hp + (p.hujia || 0) <= 1 ? 1.7 : 1));
	// Read public identities anew at each Edict seat. Ordinary turn windows
	// use disclosure() below, which also checks for an immediate kill.
	const counts = new Map();
	if (edict && unknown) {
		for (const other of rows.keys()) {
			const side = other.identity;
			if (other.isIn() && side !== "unknown" && side !== "ye") counts.set(side, (counts.get(side) ?? 0) + 1);
		}
		// Only one slot must be shown and the draw is immediate.
		pressure = Math.min(pressure, 0.5);
	}
	const active = get.guozhanActiveFactions();
	const projection = [0, 1, 2].map(slot => {
		const group = p.getGuozhanGroup(slot);
		if (!unknown && !(slot !== 1 && group === "ye")) return { support: 0, wild: 0 };
		if (!active.includes(group) || !p.wontYe(group)) return { support: 0, wild: 4 };
		let support = 0;
		for (const [t, row] of rows) {
			if (t !== p && row.side === group) support += t.identity === "unknown" ? 0.4 : 1.5;
		}
		const risk = disclosureRisk(group, counts);
		return { risk, support: Math.min(2.6, support), wild: p.wontYe(group, 2) ? 0 : 0.4 };
	});
	return {
		hidden, legal, values, unknown, edict, benefit, pressure, camps: projection, ...rewards(p),
		preference: (p.hasSkillTag("mingzhi_no") ? -5 : p.hasSkillTag("mingzhi_yes") ? 3 : 0)
			+ (unknown && (phase || voluntary) ? disclosure(p, own, camps) : 0),
		// Only the voluntary turn window ages. Do not turn a rejected skill into a yes.
		age: phase ? Math.min(4, Math.max(0, (p.phaseNumber || 1) - 1) * 0.9) : 0,
	};
}

export function reveal(p, options, context = {}) {
	const record = get.guozhanRecordReveal;
	const start = record && performance.now();
	let result;
	try {
		result = chooseReveal(options, snapshot(p, options, context), context.random);
	} catch (error) {
		result = { slot: options.includes(-1) ? -1 : options[0], score: 0, fallback: String(error) };
	}
	record?.(p, result, context, performance.now() - start);
	return result;
}

export function control(p, context) {
	const controls = get.event().controls;
	const options = revealControls(controls, [get.translation(p.name1), get.translation(p.name2)]);
	const { slot } = reveal(p, [...options.keys()], context);
	return options.get(slot) ?? options.get(-1) ?? controls[0];
}
