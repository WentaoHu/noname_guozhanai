import { timing } from "./timing.mjs";
import { game, lib, get, _status } from "noname";
import { defaults, features, keys, scores } from "./policy.mjs";

export async function play(event, scenario, setup) {
	const { weights, probe } = scenario.commonLoop;
	_status.auto = lib.config.auto_confirm = true;
	lib.config.animation = lib.config.background_audio = false;
	await setup(event, scenario);
	if (scenario.adaptationWindow) return (await import("../loop3/adaptation.mjs")).observeAdaptation(scenario.adaptationWindow);
	if (scenario.skill) return timing(scenario.skill, weights, probe, scenario.loop3);
	const [actor, ...foes] = game.players;
	_status.currentPhase = actor;
	const card = actor.getCards("h")[0];
	for (const [i, p] of foes.entries()) {
		if (scenario.players[i + 1].turned) await p.turnOver();
		if (p.countCards("h")) await p.addShownCards(p.getCards("h"), "visible_loop");
	}
	const choices = foes.map(p => {
		if (!actor.canUse(card, p) || !actor.isEnemyOf(p)) throw Error("Missing legal opponent");
		const view = {
			hp: p.hp, count: p.countCards("h"), known: p.getKnownCards(actor).map(c => c.name).sort(),
			bow: !!p.getEquip("zhuge"), turned: p.isTurnedOver(), equip: p.getCards("e").map(c => c.name),
		};
		if (view.known.length !== view.count) throw Error("Expected public hands");
		const engine = get.effect(p, card, actor, actor);
		const base = ["sha", "lebu"].includes(card.name) ? get.guozhanFocusScore(actor, p, { card, engine }) : engine;
		if (!Number.isFinite(base)) throw Error("Invalid Common AI score");
		return { view, base, f: features(get.nature(card) === "fire" ? "fire" : card.name, view) };
	});
	// Directed test: the card is fixed. Only the choice between two legal
	// enemies is graded. No scripted targets or phase-use win assumptions.
	const pick = w => choose(scores(choices,w));
	async function choose(values) {
		const seen = new Set();
		const result = await actor.chooseTarget(true, (_, player, p) => foes.includes(p) && player.canUse(card, p))
			.set("ai", p => {
				seen.add(p);
				return values[foes.indexOf(p)];
			}).forResult();
		const index = foes.indexOf(result.targets?.[0]);
		if (seen.size !== 2 || index < 0 || values[index] < Math.max(...values)) throw Error("Target call mismatch " + JSON.stringify({ index, values, seen: seen.size }));
		return index;
	}
	const probes = {};
	if (probe && !scenario.loop3) {
		for (const k of keys) {
			if (choices[0].f[k] !== choices[1].f[k]) {
				probes[k] = [await pick({ ...defaults, [k]: -4 }), await pick({ ...defaults, [k]: 4 })];
			}
		}
	}
	const trial = scenario.loop3 && await (await import("../loop3/factors.mjs")).experiment({
		choices, deck:scenario.loop3, card:get.nature(card) === "fire" ? "fire" : card.name,
		taggedDodge:foes.map(p => p.getKnownCards(actor).some(c => c.name === "shan" && !!get.cardtag(c,"yingbian_kongchao"))),
	}, choose, scenario.commonLoop);
	const selected = trial ? trial.selected : await pick(weights);
	const target = foes[selected];
	const state = () => foes.map(p => ({
		hp: p.hp, dead: p.isDead(), delay: p.hasJudge("lebu"),
		cards: p.getCards("he").map(c => c.name).sort(),
	}));
	const before = state();
	await actor.useCard(card, target);
	if (!actor.getHistory("useCard").some(e => e.card.name === card.name && e.targets.includes(target))) throw Error("Missing settlement");
	return { choices, probes, selected, ...trial, before, after: state(), own: actor.getCards("h").map(c => c.name) };
}
