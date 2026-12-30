// The only input to attribution is the isolated scenario log. AI-02 callbacks
// alone have neither a legal-window witness nor a parent instance.
const unknown = (reason, at) => ({ status: "unknown", reason, at });
const error = (reason, at) => ({ status: "error", reason, at });
const pass = reason => ({ status: "pass", reason });
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const zones = row => row.board.map(p => p.equip);

function equipment(row) {
	const { skill, steps, after, cost, discard, event } = row;
	if (!after || !steps || !cost) return unknown("missing-settlement", event);
	if (skill === "yongjin" && cost.spent !== true) return unknown("missing-cost", event);
	const moved = new Set(), slots = new Set();
	for (const [i, step] of steps.entries()) {
		const { from, to, card, legal, at } = step;
		if (step.declined) break;
		if (!card || !from || !to || !legal?.length) return unknown("missing-step", at);
		const option = legal.find(m => m.card === card && m.from === from && m.to === to);
		const slot = to + "/" + option?.slot;
		if (moved.has(card) || (option && slots.has(slot))) return error("reuse", at);
		if (!option) return unknown("candidate-mismatch", at);
		const before = step.before, result = steps[i + 1]?.before ?? after;
		if (!before || !result || !step.equip) return unknown("missing-equip", at);
		if (skill === "yongjin" && !before[from - 1]?.includes(card)) return unknown("missing-source", at);
		if (!result[to - 1]?.includes(card) || (from !== to && result[from - 1]?.includes(card))) return unknown("equipment-changed", at);
		moved.add(card);
		slots.add(slot);
	}
	if (!moved.size) {
		if (!steps.at(-1)?.declined) return unknown("missing-choice", event);
		if (cost.spent && same(zones(row), after) && row.otherBenefit === false) return error("wasted-limit", event);
		return row.otherBenefit ? pass("other-benefit") : unknown("benefit-unverified", event);
	}
	if (discard && !discard.declined) {
		const { target, legal, card, at } = discard;
		if (!target || !legal) return unknown("missing-target", at);
		if (!legal.includes(target)) return error("conflicting-target", at);
		if (!card || discard.actualTarget !== target || !discard.pile?.includes(card) || after[target - 1]?.includes(card)) {
			return unknown("discard-unconfirmed", at);
		}
	}
	return pass("equipment-settled");
}

function order(row) {
	const { offered, top, bottom, pile, consumption, event, seat, board } = row;
	if (!offered?.length || !top || !bottom || !pile || !consumption?.length) return unknown("missing-consumption", event);
	if (!same([...top, ...bottom].sort(), [...offered].sort()) || !same(top, pile.slice(0, top.length)) ||
		(bottom.length && !same(bottom, pile.slice(-bottom.length)))) return unknown("pile-mismatch", event);
	let offset = 0, skip = false;
	const used = new Set(), delays = board.map(p => [...p.judge]);
	for (const e of consumption) {
		const { id, name, selection, delay } = e;
		if (e.wash || name === "washCard" || name === "wash") return unknown("wash", id);
		if (name === "draw") {
			const cards = selection?.cards;
			if (!cards?.length) return unknown("missing-draw", id);
			if (e.phase !== "phaseDraw" && !(row.timing === "phaseJieshuBegin" && e.seat !== seat && offset === 0)) return unknown("inserted-draw", id);
			if (skip && e.seat === seat) return unknown("unexpected-draw", id);
			if (!same(cards, pile.slice(offset, offset + cards.length))) return unknown("draw-changed", id);
			offset += cards.length;
			cards.forEach(c => used.add(c));
			continue;
		}
		const card = selection?.card;
		if (!card || !e.top || selection.judge == null) return unknown("missing-judge", id);
		if (card !== e.top || e.top !== pile[offset]) return unknown("rejudged", id);
		if (delays[e.seat - 1]?.shift() !== delay || !["lebu", "bingliang"].includes(delay)) return unknown("changed-judge", id);
		const suit = delay === "lebu" ? ":heart#" : ":club#";
		const success = card.includes(suit);
		if (success !== (selection.judge > 0)) return unknown("rejudged", id);
		if (delay === "bingliang" && e.seat === seat) skip = !success;
		const group = board[e.seat - 1].group;
		if (group === "unknown" || offset >= top.length) return unknown("uncontrolled-judge", id);
		const friendly = group === board[seat - 1].group;
		// Only compare still available cards. Earlier draws are fixed. For an
		// impossible first delay its filler can also be swapped with the next.
		if (success !== friendly && offered.some(c => !used.has(c) && c.includes(suit) === friendly)) return error("known-order", id);
		if (success === friendly) used.add(card);
		offset++;
	}
	if (skip && !row.skipped) return unknown("skip-unconfirmed", event);
	return pass(skip ? "skip-draw" : "order-settled");
}

export function evaluate(row) {
	if (!row.legal || !row.parent || !row.board?.length) return unknown("missing-window", row.event);
	if (row.interruption) return unknown(row.interruption, row.interruptedAt);
	if (row.forced) return unknown("forced", row.event);
	if (!row.candidates?.length && row.skill !== "gz_guanxing") return unknown("missing-candidates", row.event);
	if (row.accepted === false) {
		if (row.cost?.spent || row.steps?.length) return unknown("conflicting-choice", row.event);
		if (row.skill !== "gz_guanxing" && (!row.after || !same(row.after, zones(row)))) return unknown("unverified-decline", row.event);
		return pass("declined");
	}
	if (row.skill === "fake_huyuan" && !row.cost?.card && row.accepted) return unknown("missing-cost", row.event);
	if (row.accepted !== true) return unknown("missing-choice", row.event);
	return row.skill === "gz_guanxing" ? order(row) : equipment(row);
}

function step(target, pick, equip) {
	return { at: target.id, before: target.before, legal: target.legal,
		declined: target.selection?.bool === false, from: target.selection?.targets?.[0], to: target.selection?.targets?.[1],
		card: pick?.selection?.links?.[0], forcedCard: pick?.forced, equip: equip?.id };
}

export function opportunities(game, skill, events) {
	const byId = new Map(events.map(e => [e.id, e]));
	const log = [...byId.values()].sort((a, b) => a.id - b.id);
	const windows = log.filter(e => e.window && (skill === "yongjin" ? e.name === "chooseToUse" : e.name === "trigger" && e.skill === skill));
	const counts = new Map();
	return windows.map((root, index) => {
		const { id: event, seat, timing } = root;
		const parent = root.cause ?? root.parent;
		const key = [game, seat, skill, parent].join("/");
		const ordinal = (counts.get(key) ?? 0) + 1;
		counts.set(key, ordinal);
		const descendants = new Set([event]);
		const subtree = log.filter(e => {
			if (!descendants.has(e.parent)) return false;
			descendants.add(e.id);
			return true;
		});
		const find = name => subtree.find(e => e.name === name);
		const row = { game, seat, skill, parent, ordinal, event, timing, forced: root.forced,
			legal: byId.has(parent) && (skill === "yongjin" ? !!root.window.legal?.length : !!root.cause),
			board: root.window.board, candidates: root.window.legal };
		if (skill === "yongjin") {
			const content = find(skill);
			row.accepted = root.selection?.bool === false ? false : root.selection?.skill === skill ? true : null;
			row.cost = { spent: content?.spent ?? root.spent };
			row.after = content?.after ?? root.after;
			row.delta = content?.delta ?? root.delta;
			const actions = subtree.filter(e => e.parent === content?.id && ["chooseTarget", "choosePlayerCard", "equip"].includes(e.name));
			row.steps = actions.flatMap((e, i) => e.name === "chooseTarget" ?
				[step(e, actions[i + 1]?.name === "choosePlayerCard" && actions[i + 1], actions[i + 2]?.name === "equip" && actions[i + 2])] : []);
			// Do not infer absence of incidental benefits from unchanged zones.
			row.otherBenefit = null;
		} else if (skill === "fake_huyuan") {
			const cost = find("chooseCardTarget"), pick = find("chooseTarget"), discard = find("discardPlayerCard");
			row.accepted = cost?.selection?.bool;
			row.candidates = cost?.legal;
			row.after = root.after;
			row.delta = root.delta;
			row.cost = { card: cost?.selection?.cards?.[0] };
			row.steps = row.accepted ? [{ at: cost.id, before: zones(row), legal: cost.legal, from: seat,
				to: cost.selection.targets?.[0], card: row.cost.card, equip: find("equip")?.id }] : [];
			if ((discard || find("fake_huyuan_discard_cost")) && !pick) row.interruption = "missing-target";
			if (pick) row.discard = { at: pick.id, legal: pick.legal, target: pick.selection?.targets?.[0],
				declined: pick.selection?.bool === false, forcedCard: discard?.forced, actualTarget: discard?.target,
				card: discard?.selection?.links?.[0], pile: root.discard };
			const prevented = find("gz_cangji");
			if (prevented) Object.assign(row, { interruption: "prevented", interruptedAt: prevented.id });
		} else {
			row.accepted = find("chooseBool")?.selection?.bool;
			const arrange = find("chooseToGuanxing");
			row.offered = arrange?.offered;
			// chooseToGuanxing reverses moved[0] in-place before unshifting.
			row.top = arrange?.selection?.moved?.[0]?.slice().reverse();
			row.bottom = arrange?.selection?.moved?.[1];
			row.pile = arrange?.pile;
			row.cost = null;
			const interval = log.filter(e => e.id > arrange?.id && e.id < (windows[index + 1]?.id ?? Infinity));
			row.skipped = interval.some(e => e.seat === seat && e.name === "phaseDraw" && e.skip);
			row.consumption = interval.filter(e => e.wash || ["judge", "draw", "washCard", "wash"].includes(e.name));
		}
		return { ...row, verdict: evaluate(row) };
	});
}
