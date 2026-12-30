import { ai, game, get, lib, ui, _status } from "noname";
import { createDecisionContext } from "/mode/guozhan/src/ai/context.js";
import { guozhanCharacterFactions, guozhanRosterCharacterVisible } from "/mode/guozhan/src/pool.js";
import { installAIExperiment } from "./ai-experiment.mjs";
import { teamPolicies } from "./team-cases.mjs";
import { benchmarkPolicies, grade, questions } from "./benchmark-cases.mjs";

function publicInput(actor, enemy) {
	const view = createDecisionContext(actor, get, [actor, enemy]);
	const id = enemy.playerid;
	if (view.friend(id) || view.publicIdentity(id) === "unknown" || view.visibleGenerals(id).includes(null)) {
		throw Error("Expected revealed opponents");
	}
	return {
		self: { hp: actor.hp, hand: view.ownHand() },
		enemy: { hp: view.hp(id), identity: view.publicIdentity(id), attitude: view.attitude(id),
			known: view.knownHand(id), handCount: view.handCount(id),
			generals: view.visibleGenerals(id), equipment: view.equipment(id) },
	};
}

function answer(actor, enemy) {
	const plays = actor.getAllHistory("useCard");
	const actions = plays.map(({ card, cards }) => {
		if (card.name !== "sha") return card.name;
		if (cards?.[0]?.name === "shan" && get.color(cards[0]) === "red") return "wusheng";
		return get.nature(card) === "fire" ? "fire-sha" : "sha";
	});
	const retained = actor.countCards("h", "shan") === 1;
	if (!actions.length && retained) actions.push("keep-shan");
	return { actions, retained, killed: enemy.isDead(), hp: enemy.hp };
}

function resources(player, enemy, seat, decisions) {
	const damage = player.getAllHistory("sourceDamage").filter(event => event.player === enemy)
		.reduce((sum, event) => sum + event.num, 0);
	// Charge physical materials once per use/response, including virtual cards.
	// A recovered card used again is a new expenditure.
	let spent = 0, discarded = 0;
	for (const loss of player.getAllHistory("lose")) {
		const count = new Set(loss.cards2).size;
		if (loss.type === "discard") discarded += count;
		else if (["useCard", "respond"].includes(loss.getParent()?.name)) spent += count;
	}
	const timings = decisions.filter(d => d.seat === seat && Number.isFinite(d.elapsedMs)).map(d => d.elapsedMs);
	return { seat, damage, spent, discarded, alive: player.isAlive(), timings };
}

export function adapterMetrics(experiment, decisions, i) {
	const policy = experiment.opening.seats[i].strategy;
	const calls = experiment.calls.filter(row => row.stage === "in-game" && row.seat === i + 1 &&
		["chooseCard", "chooseTarget", "chooseButton"].includes(row.kind));
	if (calls.some(row => row.fallbacks || row.policy.id !== policy.id || row.policy.version !== policy.version)) {
		throw Error("Adapter fallback or unexpected version: " + JSON.stringify(calls));
	}
	const effectiveCalls = calls.reduce((sum, row) => sum + row.effectiveCalls, 0);
	const changed = decisions.filter(d => d.seat === i + 1).flatMap(d => d.candidates)
		.filter(c => c.components && c.components.engineTotal !== c.components.policyTotal).length;
	return { policy, effectiveCalls, changed };
}

export async function playBenchmark(event, scenario, setup) {
	const { options, id, team } = scenario.benchmark;
	const question = questions.find(row => row.id === id);
	for (const unit of scenario.players) {
		for (const name of [unit.main, unit.vice]) {
			const info = lib.character[name];
			if (team && (!info || !lib.characterSort.mode_guozhan.guozhan_default.includes(name) || guozhanCharacterFactions(info).includes("jin"))) {
				throw Error("General outside the public non-Jin standard pack " + name);
			}
			if (!info || !guozhanRosterCharacterVisible(info, name) || info.group !== unit.identity) throw Error("Invalid general " + name);
		}
	}
	let events = 0;
	const observer = installAIExperiment({ ai, game, ui, get, lib, _status, eventIndex: () => events },
		{ ...options, trace: true }, team ? teamPolicies() : benchmarkPolicies());
	_status.auto = true;
	lib.config.auto_confirm = true;
	await setup(event, scenario);
	const seats = game.players.slice();
	const [actor, enemy] = seats;
	if (id === 4) await enemy.addShownCards(enemy.getCards("h"), "visible_benchmark");
	const input = team ? null : publicInput(actor, enemy);
	if (!team && !(input.enemy.attitude < 0)) throw Error("Expected negative attitude");
	if (id === 4 && input.enemy.known[0]?.name !== "sha") throw Error("Counterattack must be public");
	if (question && !actor.inRange(enemy)) throw Error("Fixed target outside range");
	if (!team) observer.captureHands(true);
	if (question || team) {
		// Preset cards are created by the scenario harness. Take their physical
		// counterparts out of the ordinary pile before any skill can draw them.
		for (const player of seats) {
			for (const card of player.getCards(team ? "hej" : "he")) {
				const copy = Array.from(ui.cardPile.children).find(other =>
					other.name === card.name && other.number === card.number && other.suit === card.suit &&
					get.nature(other) === get.nature(card));
				if (!copy) throw Error("Fixed card unavailable in normal pile: " + card.name + "/" + card.suit + "/" + card.number);
				copy.remove();
			}
		}
	}
	if (team) {
		const { playWindow } = await import("./team-game.mjs");
		await playWindow(scenario, seats, observer);
		return;
	}
	const phases = [[], []];
	const misses = [new Set(), new Set()];
	const seen = new WeakSet();
	lib.announce.subscribe("Noname.Game.Event.Changed", ([current]) => {
		if (!current || seen.has(current)) return;
		seen.add(current);
		events++;
		if (current.name === "phase") phases[seats.indexOf(current.player)].push(current);
	});
	// An engine-confirmed miss is a defensive event, not an estimate of HP saved.
	// A global observer skill handles shaMiss even when neither general listens.
	lib.skill.ai02b_miss = {
		trigger: { global: "shaMiss" }, forced: true, silent: true, popup: false,
		filter: (trigger, player) => player === trigger.target,
		async content(event, trigger, player) {
			misses[seats.indexOf(player)].add(trigger);
		},
	};
	game.addGlobalSkill("ai02b_miss");
	function finish() {
		if (window.report) return;
		try {
			const { decisions, ...experiment } = observer.snapshot();
			const metrics = seats.map((p, i) => {
				return {
					...resources(p, seats[1 - i], i + 1, decisions),
					turns: phases[i].filter(phase => phase._phaseEndTriggered).length,
					dodged: misses[i].size, ...adapterMetrics(experiment, decisions, i),
				};
			});
			if (experiment.omitted) throw Error("Incomplete decision trace");
			if (question && !metrics[0].effectiveCalls) throw Error("No effective adapter call for question " + id);
			const result = question && grade(question, answer(actor, enemy));
			window.report = { experimentCheck: {
				...experiment, input, result, metrics,
				aozhanEnabled: Boolean(get.config("aozhan")), aozhan: Boolean(_status._aozhan),
			} };
		} catch (error) {
			window.report = { error: error.stack || String(error) };
		}
	}
	// game.over terminates the event loop. Read the AI-02 ending after its wrapper returns.
	const over = game.over;
	game.over = function (...args) {
		const value = over.apply(this, args);
		finish();
		return value;
	};
	if (question) {
		_status.currentPhase = actor;
		await actor.phaseUse();
		finish();
	} else {
		await game.phaseLoop(actor);
	}
}
