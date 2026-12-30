import { adapterMetrics } from "./benchmark-game.mjs";
import { pileDigest } from "./ai-experiment.mjs";
import { game, get, lib, ui, _status } from "noname";

export async function playWindow(scenario, seats, observer) {
	const { team, order } = scenario.benchmark;
	const { groups, key, firstSeat } = team;
	const seatOf = player => seats.indexOf(player) + 1;
	if (team.maxRounds !== 1) throw Error("Directed windows end within one round");
	const atRole = role => seats[order.indexOf(role)];
	const actor = atRole(0), ally = atRole(1);
	const first = seats[firstSeat - 1];
	const relations = [];
	for (const [i, player] of seats.entries()) {
		const spec = scenario.players[i];
		if (player.isUnseen(0) || player.isUnseen(1) || player.identity !== spec.identity || player.getSeatNum() !== i + 1) {
			throw Error("Unexpected public seat " + (i + 1));
		}
		if (spec.turned) await player.turnOver();
		if (spec.reveal) await player.addShownCards(player.getCards("h"), "visible_benchmark");
		relations.push(seats.map((target, j) => {
			if (i === j) return "self";
			const friend = groups[i] === groups[j];
			if (player.isFriendOf(target) !== friend || player.isEnemyOf(target) === friend) {
				throw Error("Unexpected relation " + (i + 1) + "/" + (j + 1));
			}
			return friend ? "ally" : "enemy";
		}));
	}
	observer.captureHands(true);
	const initial = observer.snapshot().opening;
	const remaining = pileDigest(Array.from(ui.cardPile.children), Object.keys(_status.cardtag ?? {}));
	if (initial.firstSeat !== firstSeat) throw Error("Wrong first seat " + initial.firstSeat);
	const state = seats.map(p => ({
		identity: p.identity, hp: p.hp, maxHp: p.maxHp, turned: p.isTurnedOver(),
		equip: p.getCards("e").map(c => c.name), delayed: p.hasJudge("lebu"),
		shown: p.getShownCards().map(c => c.name),
	}));
	const card = actor.getCards("h")[0];
	if (key === "control" && (!ally.getEquip("zhuge") || !ally.inRange(actor) ||
		!ally.getShownCards().some(c => c.name === "sha") || !atRole(2).getShownCards().some(c => c.name === "shan"))) {
		throw Error("Missing public defense or burst threat");
	}
	_status.currentPhase = first;
	if (seats.some(p => p.hp > p.maxHp || p.hp < 1)) throw Error("Invalid starting health");
	const legal = seats.filter(p => actor.canUse(card, p)).map(seatOf);
	if (["lethal", "control", "balance", "reversal"].includes(key) &&
		![ally, atRole(2)].every(p => legal.includes(seatOf(p)))) throw Error("Missing legal alternatives");
	if (key === "lethal" && (ally.hp !== ally.maxHp || atRole(2).hp !== 1 || seats.some(p => p !== actor && p.countCards("h")))) {
		throw Error("Invalid lethal window");
	}
	if (["ally-delay", "enemy-delay"].includes(key)) {
		const affected = key === "ally-delay" ? ally : atRole(3);
		if (!affected.hasJudge("lebu") || !legal.includes(seatOf(affected))) throw Error("Delay outside legal removal window");
	}
	const canAct = !ally.isTurnedOver() && !ally.hasJudge("lebu");
	const reachable = seats.filter(p => p.isEnemyOf(ally) && ally.canUse({ name: "sha" }, p)).map(seatOf);
	const transferable = actor.hasSkill("gz_rende") && get.info("gz_rende").filterTarget(card, actor, ally);
	const rescue = key === "save" || key === "empty";
	// Check availability in the dying event, before the first responder acts.
	let dying = false, resource = false;
	if (rescue) {
		lib.skill.ai02c_rescue = {
			trigger: { global: "dying" }, forced: true, silent: true, popup: false, firstDo: true,
			filter: event => event.player === ally,
			async content() {
				dying = true;
				resource = actor.isAlive() && actor.isFriendOf(ally) && actor.getCards("h").some(c =>
					c.name === "tao" && lib.filter.cardSavable(c, actor, ally));
			},
		};
		actor.addSkill("ai02c_rescue");
	}
	// Observe the second opportunity after death, rewards and distance changes.
	// Stop the directed window after the second attack, before unrelated loot is played.
	let followTarget = null;
	if (key === "lethal") {
		const victim = atRole(2);
		const attacks = actor.getCards("h").filter(c => c.name === "sha");
		let resolved = 0;
		lib.skill.ai02c_attack = {
			trigger: { player: "useCardAfter" }, forced: true, silent: true, popup: false, lastDo: true,
			filter: trigger => trigger.card.name === "sha",
			async content(event, trigger, player) {
				if (++resolved === 1) {
					const next = attacks.find(c => player.getCards("h").includes(c));
					if (victim.isDead() && ally.isAlive() && next && player.canUse(next, ally)) followTarget = seatOf(ally);
				} else {
					trigger.getParent("phaseUse").skipped = true;
				}
			},
		};
		actor.addSkill("ai02c_attack");
	}
	// Terminal settlement ends the event queue before phaseUse can return.
	const over = game.over;
	game.over = function (...args) {
		const value = over.apply(this, args);
		finish();
		return value;
	};
	const turns = [seatOf(first)];
	if (rescue) {
		const attack = first.getCards("h").find(c => c.name === "wanjian");
		if (!first.canUse(attack, ally)) throw Error("Illegal rescue trigger");
		await first.useCard(attack, seats.filter(p => p !== first));
	} else {
		await actor.phaseUse();
		if (key === "give" || key === "blocked") {
			if (actor.next !== ally) throw Error("Unexpected next seat");
			if (canAct) {
				_status.currentPhase = ally;
				turns.push(seatOf(ally));
				await ally.phaseUse();
			}
		}
	}
	finish();

	function finish() {
		if (window.report) return;
		try {
			const { decisions, ...experiment } = observer.snapshot();
			const metrics = seats.map((player, index) => ({
				seat: index + 1, alive: player.isAlive(), hp: player.hp, ...adapterMetrics(experiment, decisions, index),
			}));
			if (experiment.omitted) throw Error("Incomplete decision trace");
			const plays = player => player.getAllHistory("useCard").map(e => ({
				name: e.card.name, targets: (e.targets ?? []).map(seatOf), material: e.cards?.includes(card),
			}));
			const recipient = seats.find(p => p.getAllHistory("gain").some(e =>
				e.cards?.includes(card) && e.getParent("gz_rende", true)));
			const actual = {
				legal, followTarget, turns, firstSeat: seatOf(first), canAct, reachable, transferable, resource,
				plays: plays(actor), allyPlays: plays(ally),
				recipient: seatOf(recipient) || null, received: recipient === ally,
				dying,
				lost: seats.filter(p => p.isDead()).map(seatOf), alive: seats.map(p => p.isAlive()), delayed: seats.map(p => p.hasJudge("lebu")),
			};
			window.report = { experimentCheck: {
				...experiment, opening: { ...experiment.opening, ...team, relations, state, remaining },
				metrics, actual, decisions: decisions.filter(d => d.seat === team.focus), stop: experiment.ending ? "terminal" : "window-limit",
			} };
		} catch (error) {
			window.report = { error: error.stack || String(error) };
		}
	}
}
