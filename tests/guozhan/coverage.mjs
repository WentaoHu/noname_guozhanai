// Runs inside the game page. Only publish numbers and IDs, never engine objects.
export async function installCoverage(enabled) {
	const { lib, game, _status } = await import("/noname.js");
	const mode = (await import("/mode/guozhan/index.js")).default;
	const { guozhanRosterCharacterVisible } = await import("/mode/guozhan/src/pool.js");
	// Playwright serializes this entry function, so import the testable tracker in-page.
	const { createCoverageTracker } = await import("/tests/coverage.mjs");
	const roster = new Map();
	const translate = id => mode.translate[id] ?? lib.translate[id] ?? lib.translate[id.slice(3)] ?? id;
	for (const [pack, ids] of Object.entries(mode.characterSort.mode_guozhan)) {
		for (const id of ids) {
			const info = mode.characterPack.mode_guozhan[id];
			if (!info || !guozhanRosterCharacterVisible(info, id) || roster.has(id)) continue;
			roster.set(id, { id, pack, group: info.group, doubleGroup: [...(info.doubleGroup ?? [])],
				skills: [...new Set(info.skills)] });
		}
	}
	const tracker = createCoverageTracker({ roster, lib, game, _status });
	lib.announce.subscribe("Noname.Game.Event.Changed", tracker.onEvent);
	window.skillCoverage = tracker.snapshot;
	window.coverageRoster = () => {
		const counts = tracker.snapshot();
		return [...roster.values()].filter(row => enabled.includes(row.pack) || Object.hasOwn(counts, row.id))
			.map(row => ({ ...row, name: translate(row.id), skills: row.skills.map(id => ({ id, name: translate(id) })) }));
	};
}

export function createCoverageTracker({ roster, lib, game, _status }) {
	const owners = new WeakMap();
	const eventOwners = new WeakMap();
	const counts = Object.create(null);
	const seen = new WeakSet();
	const decisions = new WeakMap();
	const used = new WeakMap();
	const expanded = new Map();

	function register(player) {
		if (!player?.name1 || !player.name2) return [];
		const names = [player.name1, player.name2];
		const current = owners.get(player);
		if (current && current.names.every((id, index) => id === names[index])) return current.skills;
		const skills = [];
		for (const id of new Set(names)) {
			const character = roster.get(id);
			if (!character) continue;
			counts[id] ??= Object.create(null);
			for (const skill of character.skills) {
				const row = counts[id][skill] ??= { uses: 0, offers: null, declines: null, events: Object.create(null), ambiguous: 0 };
				skills.push({ id: skill, row });
			}
		}
		owners.set(player, { names, skills });
		return skills;
	}

	function syncPlayers() {
		// Swap/reinit can change the target as well as the active event.player.
		for (const player of [...(game.players ?? []), ...(game.dead ?? [])]) register(player);
	}

	function lookup(bySkill, skill) {
		if (!skill || skill.startsWith("player_when_")) return [];
		const chain = new Set([skill]);
		let source = lib.skill[skill]?.sourceSkill;
		while (source && !chain.has(source)) {
			chain.add(source);
			source = lib.skill[source]?.sourceSkill;
		}
		// Do not choose the last matching general if both current generals own it.
		for (const id of chain) {
			const exact = bySkill.filter(item => item.id === id);
			if (exact.length) return exact.map(item => item.row);
		}
		return bySkill.filter(({ id }) => {
			if (!skill.startsWith(id + "_")) return false;
			if (skill === id + "_backup") return true;
			if (!expanded.has(id)) expanded.set(id, new Set(game.expandSkills([id])));
			return expanded.get(id).has(skill);
		}).map(item => item.row);
	}

	function activation(rows, event, skill) {
		if (!rows.length || !event) return;
		let recorded = used.get(event);
		if (!recorded) used.set(event, recorded = new Set());
		for (const row of rows) {
			if (recorded.has(row)) continue;
			recorded.add(row);
			if (rows.length > 1) row.ambiguous++;
			else {
				row.uses++;
				row.events[skill] = (row.events[skill] ?? 0) + 1;
			}
		}
	}

	function onEvent([event, previous]) {
		if (!event || event.name === "chooseCharacter") return;
		// Also refresh on a resumed event; the player object survives a swap.
		syncPlayers();
		const current = register(event.player);
		if (previous?.parent === event && decisions.has(previous)) {
			const rows = decisions.get(previous); // freeze the owner at decision time
			decisions.delete(previous);
			const answer = previous.result;
			const accepted = typeof answer?.control === "string" ? !answer.control.includes("cancel") : answer?.bool;
			if (typeof accepted === "boolean") {
				for (const row of rows) {
					if (rows.length > 1) { row.ambiguous++; continue; }
					row.offers = (row.offers ?? 0) + 1;
					row.declines = (row.declines ?? 0) + Number(!accepted);
				}
			}
		}
		if (seen.has(event)) return;
		seen.add(event);
		eventOwners.set(event, current);
		const parent = event.parent;
		if (parent?.name === "trigger" && event.player === parent.player && parent.skill) {
			const info = lib.skill[parent.skill];
			const triggerOwners = eventOwners.get(parent) ?? current;
			if (_status.auto && !info?.forced && !info?.direct && !parent.revealed &&
				(event.name === parent.skill + "_cost" || (event.name === "chooseBool" && !info?.cost))) {
				decisions.set(event, lookup(triggerOwners, parent.skill));
			}
			if (event.name === parent.skill && !info?.direct && !info?.silent && info?.popup !== false) {
				activation(lookup(triggerOwners, event.name), parent, event.name);
			}
		}
		if (!event.skill || !event.player) return;
		if (["useSkill", "useCard", "respond"].includes(event.name)) {
			activation(lookup(current, event.skill), event, event.skill);
		} else if (event.name === "logSkillBegin") {
			const source = event.log_event ?? parent;
			// log_event is often the engine's skill content event (name=skill,
			// no .skill), or a nested event. Find the same player's enclosing
			// activation rather than rebinding a log to a replacement general.
			const visited = new Set();
			let ownerEvent;
			for (let ancestor = source; ancestor && !visited.has(ancestor); ancestor = ancestor.parent) {
				visited.add(ancestor);
				if (ancestor.player === event.player && (ancestor.skill === event.skill || ancestor.name === event.skill)) {
					ownerEvent = ancestor;
					const outer = ancestor.parent;
					if (outer?.player === event.player && outer.skill === event.skill &&
						["trigger", "useSkill", "useCard", "respond"].includes(outer.name)) ownerEvent = outer;
					break;
				}
			}
			if (ownerEvent?.name === "trigger") {
				const info = lib.skill[event.skill];
				if (!info?.direct && !info?.silent && info?.popup !== false) return;
			}
			const sourceOwners = ownerEvent ? eventOwners.get(ownerEvent) ?? current : current;
			activation(lookup(sourceOwners, event.skill), ownerEvent ?? source ?? event, event.skill);
		}
	}

	return { onEvent, snapshot() { syncPlayers(); return counts; } };
}
