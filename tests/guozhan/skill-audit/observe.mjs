import { lib, game, get, ui } from "noname";

const seat = p => game.players.indexOf(p) + 1;
const key = c => c.name + ":" + c.suit;
const names = list => list?.map(key);
const choices = e => {
	const r = e.result;
	return { bool: r?.bool, skill: r?.skill, targets: r?.targets?.map(seat),
		cards: names(r?.cards), links: names(r?.links), moved: r?.moved?.map(names),
		card: r?.card && key(r.card), judge: r?.judge };
};

// Both arms retain event references for the same after-game comparison. Only
// the observed arm takes live candidate snapshots. Never invoke an AI scorer.
export function record(skill) {
	const ids = new Map(), events = [], log = [];
	const id = e => ids.get(e) ?? null;
	const cards = new Map();
	function card(c) {
		if (!cards.has(c)) cards.set(c, key(c) + "#" + (cards.size + 1));
		return cards.get(c);
	}
	const zones = () => game.players.map(p => p.getCards("e").map(card));
	const board = viewer => game.players.map(p => ({
		visible: get.guozhanView(p, viewer).map(g => g?.id ?? null),
		group: get.guozhanPublicGroup(viewer, p), hp: p.hp, equip: p.getCards("e").map(card),
		judge: p.getCards("j").map(c => c.viewAs || c.name), handCount: p.countCards("h"),
	}));
	function destinations(player, excluded, cost) {
		const moves = [];
		for (const from of cost ? [player] : game.players) {
			for (const c of from.getCards(cost ? "he" : "e")) {
				if (excluded.includes(c) || get.type(c) !== "equip") continue;
				for (const to of game.players) {
					if (cost ? !cost.filterCard(c, player) || !cost.filterTarget(c, player, to)
						: from === to || to.isMin() || !to.canEquip(c)) continue;
					moves.push({ from: seat(from), to: seat(to), card: card(c), slot: get.subtype(c) });
				}
			}
		}
		return moves;
	}
	if (skill === "yongjin") {
		const filter = lib.filter.filterEnable;
		lib.filter.filterEnable = function (event, player, name) {
			const ok = filter.apply(this, arguments);
			if (name === skill && ok && event.type === "phase" && id(event)) {
				const line = log[id(event) - 1];
				if (!line.window) {
					line.window = { board: board(player), legal: destinations(player, []) };
					pending = { parent: event.parent, line, player, board: line.window.board };
				}
			}
			return ok;
		};
	}
	let pending, order;
	lib.announce.subscribe("Noname.Game.Event.Changed", ([e]) => {
		if (!window.trace || !e) return;
		if (order && e === order.parent) {
			order.line.pile = Array.from(ui.cardPile.children, card);
			order = null;
		}
		if (pending && e === pending.parent) {
			pending.line.after = zones();
			pending.line.delta = game.players.map((p, i) => {
				const before = pending.board[i];
				return { hp: p.hp - before.hp, hand: p.countCards("h") - before.handCount };
			});
			pending.line.spent = pending.player.awakenedSkills.includes("yongjin");
			pending.line.discard = Array.from(ui.discardPile.children, card);
			pending = null;
		}
		if (ids.has(e)) return;
		events.push(e);
		ids.set(e, events.length);
		if (!skill) return;
		const p = e.player, name = e.name;
		const line = { id: id(e), parent: id(e.parent), name, seat: seat(p), skill: e.skill, cause: id(e._trigger), timing: e.triggername };
		log.push(line);
		// The engine creates a trigger only after filterTrigger succeeds.
		if (name === "phaseJieshu" && skill === "fake_huyuan") line.available = lib.skill.fake_huyuan.filter(e, p);
		if (name === "trigger" && e.skill === skill) {
			line.window = { board: board(p) };
			if (skill === "fake_huyuan") pending = { parent: e.parent, line, player: p, board: line.window?.board ?? board(p) };
		}
		if (name === "yongjin") pending = { parent: e.parent, line, player: p, board: line.window?.board ?? board(p) };
		if (name === "chooseTarget" && e.parent.name === "yongjin") {
			line.legal = destinations(p, e.cards);
			line.before = zones();
		}
		if (name === "chooseCardTarget" && e.parent.skill === "fake_huyuan") {
			line.legal = destinations(p, [], e);
		}
		if (name === "chooseTarget" && e.parent.skill === "fake_huyuan_discard") {
			line.legal = game.players.filter(t => e.filterTarget(null, p, t)).map(seat);
			line.before = zones();
		}
		if (name === "chooseToGuanxing") {
			line.offered = Array.from(ui.cardPile.children).slice(0, e.num).map(card);
			order = { parent: e.parent, line };
		}
		if (name === "judge") {
			line.delay = e.parent.card?.viewAs || e.parent.card?.name;
			line.top = ui.cardPile.firstChild && card(ui.cardPile.firstChild);
		}
		if (e.washCard) line.wash = true;
		if (name === "draw") line.phase = e.parent.name;
		if (name === "discardPlayerCard") line.target = seat(e.target);
		if (name === "phaseDraw") line.skip = p.skipList.includes("phaseDraw");
		if (e.forced === true) line.forced = true;
	});
	return () => {
		const actual = events.filter(e => /^(choose|discardPlayerCard|judge|draw)/.test(e.name)).map(choices);
		if (!skill) return { actual };
		for (const line of log) {
			const e = events[line.id - 1], r = e.result;
			if (/^(choose|discardPlayerCard|judge|draw)/.test(e.name)) {
				line.selection = { ...choices(e), cards: r?.cards?.map(card), links: r?.links?.map(card),
					moved: r?.moved?.map(group => group.map(card)), card: r?.card && card(r.card) };
			}
		}
		return { actual, events: log };
	};
}
