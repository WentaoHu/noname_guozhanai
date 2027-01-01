import { game, lib, get, _status } from "noname";
import { defaults, limitedFeatures, scores } from "./policy.mjs";

export async function timing(skill, weights, probe, deck) {
	const [actor, left, ally, right] = game.players;
	const info = lib.skill[skill];
	const attack = skill === "gz_qun_xiaoni";
	const targets = attack ? [left, right] : skill === "xiongyi" ? [actor, ally] : [ally];
	game.phaseNumber = 1;
	_status.currentPhase = actor;
	if (!info.limited || !actor.hasSkill(skill) || info.enable !== "phaseUse" || actor.awakenedSkills.includes(skill)
		|| (info.filter && !info.filter(_status.event, actor)) || !actor.isFriendOf(ally)
		|| ![left, right].every(p => actor.isEnemyOf(p))) throw Error("Unavailable " + skill);
	for (const p of game.players) {
		if (p.hp > p.maxHp) throw Error("Invalid hp " + p.name + p.maxHp);
		if (p.countCards("h")) await p.addShownCards(p.getCards("h"), "visible_loop");
		if (p.getKnownCards(actor).length !== p.countCards("h")) throw Error("Hidden hand");
		const legal = info.filterTarget === true || info.filterTarget(null, actor, p);
		if (targets.includes(p) && !legal || skill === "xiongyi" && legal !== targets.includes(p)) throw Error("Invalid target " + skill);
	}
	const state = () => [actor,left,ally,right].map(p => ({ hp:p.hp, cards:p.getCards("h").map(c => c.name).sort() }));
	const before = state();
	const view = { recipients: attack ? [] : targets.map(p => before[game.players.indexOf(p)]),
		foes: attack ? [before[1], before[3]] : [] };
	// Player utility already has the actor's sign. Order is a separate
	// phase-use signal, never a multiplier or veto for a fixed target set.
	const perspective = attack ? "player" : "target";
	const result = info.ai.result;
	if (typeof result[perspective] !== "function") throw Error("Registration drift " + skill);
	const order = attack ? info.ai.order(skill, actor) : null;
	if (attack && !Number.isFinite(order)) throw Error("Invalid order");
	const native = targets.map(p => attack ? result.player(actor, p) :
		result.target(actor, p) * Math.sign(get.attitude(actor, p)));
	if (!native.every(Number.isFinite)) throw Error("Invalid target score");
	const base = native.reduce((a,b) => a+b,0) > 0 ? 0.375 : -0.375;
	const choices = [{ base:0, f:defaults }, { base, f:limitedFeatures(view) }];
	const pick = w => choose(scores(choices,w));
	async function choose([hold,use]) {
		const value = await actor.chooseBool(get.translation(skill)).set("ai", () => use > hold).forResult("bool");
		if (value !== (use > hold)) throw Error("Timing selection mismatch");
		return Number(value);
	}
	const probes = {};
	if (probe && !deck) for (const [k,v] of Object.entries(choices[1].f)) {
		if (v) probes[k] = [await pick({ ...defaults, [k]: -4 }), await pick({ ...defaults, [k]: 4 })];
	}
	const trial = deck && await (await import("../loop3/factors.mjs")).experiment({
		choices, view, card:null, deck, taggedDodge:[],
	}, choose, { weights,probe });
	const selected = trial ? trial.selected : await pick(weights);
	if (selected) await actor.useSkill(skill, targets.slice());
	const spent = actor.awakenedSkills.includes(skill);
	if (spent !== !!selected) throw Error("Limited mark mismatch " + skill);
	return { perspective, order, skill, choices, probes, ...trial, native, view, selected, before, after:state(), spent };
}
