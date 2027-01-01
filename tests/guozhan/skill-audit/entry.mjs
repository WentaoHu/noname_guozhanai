import { runScenario as play } from "../harness/game.mjs";
import { lib, game, ui, get } from "noname";
import { sort, pack } from "/mode/guozhan/src/character/index.js";
import { guozhanCharacterEnabled as enabled, guozhanCharacterFactions as groups } from "/mode/guozhan/src/pool.js";
import { record } from "./observe.mjs";

function inventory(packs, includeScores) {
	game.finishCards();
	const settings = { packs: Object.fromEntries(packs.map(id => [id, true])), factions: { jin: true }, hanjinAdaptation: true };
	const generals = [], skills = {};
	function inspect(id) {
		if (skills[id]) return;
		const s = lib.skill[id];
		if (!s) return skills[id] = { id, actions: ["missing"], children: [] };
		const children = new Set(Object.keys(s.subSkill ?? {}).map(key => id + "_" + key));
		for (const child of [s.group, s.global].flat()) if (typeof child === "string") children.add(child);
		const derived = [s.derivation].flat().filter(key => typeof key === "string" && lib.skill[key]);
		const actions = new Set();
		if (s.enable) actions.add("active");
		if (s.trigger && !s.forced && !s.silent) actions.add("trigger");
		if (s.viewAs || s.chooseButton) actions.add("convert");
		const source = [s.cost, s.content, s.contentBefore, s.contentAfter, s.init].flat().join(" ");
		// Some helpers are top-level definitions installed temporarily, rather
		// than subSkill entries (for example gz_kanpo_view).
		for (const [, child] of source.matchAll(/\.(?:addTempSkill|addSkill|addTempSkills|addSkills)\(\s*["']([\w$]+)["']/g)) {
			if (lib.skill[child] && child !== id) children.add(child);
		}
		for (const [, kind] of source.matchAll(/\.(choose\w+|discardPlayerCard|gainPlayerCard|moveCard)\s*\(/g)) actions.add(kind);
		if (!actions.size) {
			if (s.forced || s.mod || s.silent || s.charlotte || s.locked || s.init || s.sub) actions.add("passive");
			else actions.add(children.size ? "group" : "unclassified");
		}
		skills[id] = { id, name: lib.translate[id] || id, actions: [...actions], children: [...children],
			...(derived.length && { derived }), ...(s.inherit && { inherit: s.inherit }) };
		if (includeScores) {
			const result = s.ai?.result;
			skills[id].scores = {
				enable: typeof s.enable === "function" ? String(s.enable) : s.enable ?? null,
				dynamicBackup: typeof s.chooseButton?.backup === "function",
				dynamicResult: typeof result === "function" ? String(result) : null,
				player: result?.player == null ? null : String(result.player),
				target: result?.target == null ? null : String(result.target),
				playerType: typeof result?.player,
				targetType: typeof result?.target,
			};
		}
		for (const child of [...children, ...derived]) inspect(child);
		if (s.inherit) inspect(s.inherit);
	}
	for (const key of packs) for (const id of sort[key]) {
		const info = pack[id];
		if (!enabled(settings, id, info, key, "hanjin")) continue;
		const factions = groups(info);
		if (factions.includes("jin")) {
			const gate = ["guozhan_han", "guozhan_hanjin_jin"].includes(key) ? "guozhan_default" : key;
			for (const [options, mode = "hanjin"] of [[settings, "normal"], [{ ...settings, factions: { jin: false } }],
				[{ ...settings, hanjinAdaptation: false }], [{ ...settings, packs: { [gate]: false } }]]) {
				if (enabled(options, id, info, key, mode)) throw Error("Jin gate " + id);
			}
		}
		const registered = lib.character[id]?.skills;
		if (JSON.stringify(registered) !== JSON.stringify(info.skills)) throw Error("Registration " + id);
		generals.push({ id, pack: key, factions, skills: registered });
		registered.forEach(inspect);
	}
	return { generals, skills };
}

export async function runScenario(event) {
	try {
		if (window.packs) {
			window.audit = inventory(window.packs, window.includeScores);
			return;
		}
		// Particle frames otherwise consume a timing-dependent number of random draws.
		lib.config.animation = false;
		lib.config.skill_animation_type = "off";
		window.resetRandom();
		const result = record(window.observeSkill);
		await play(event);
		if (window.report?.error) throw Error(window.report.error);
		window.audit = { ...result(), state: window.report.state, trace: window.trace,
			randomCalls: window.calls, deck: Array.from(ui.cardPile.children, c => c.name + ":" + c.suit),
			seats: game.players.map(p => [p.hp, ...["h", "e", "j"].map(zone => p.getCards(zone).map(c => c.name + ":" + c.suit))]) };
	} catch (error) {
		window.audit = { error: error.stack || String(error) };
	}
}
