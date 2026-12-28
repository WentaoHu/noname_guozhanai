// Runs inside the game page. Only store numbers and IDs, never live engine objects.
export async function installCoverage(enabled) {
	const { lib, game, _status } = await import("/noname.js");
	const mode = (await import("/mode/guozhan/index.js")).default;
	const { guozhanRosterCharacterVisible } = await import("/mode/guozhan/src/pool.js");
	const roster = [];
	for (const pack of enabled) {
		for (const id of mode.characterSort.mode_guozhan[pack]) {
			const info = mode.characterPack.mode_guozhan[id];
			roster.push({ id, pack, excluded: !guozhanRosterCharacterVisible(info), skills: [...info.skills] });
		}
	}
	const owners = new Map();
	const counts = {};
	const seen = new WeakSet();
	const decisions = new WeakSet();
	const used = new WeakMap();

	function register(player) {
		const bySkill = new Map();
		for (const id of [player.name1, player.name2]) {
			const character = roster.find(row => row.id === id);
			if (!character) continue;
			counts[id] ??= {};
			for (const skill of character.skills) {
				const row = counts[id][skill] ??= { uses: 0, offers: null, declines: null, events: {} };
				bySkill.set(skill, row);
			}
		}
		owners.set(player, bySkill);
	}
	function lookup(player, skill) {
		const bySkill = owners.get(player);
		if (!bySkill || !skill) return;
		if (skill.startsWith("player_when_")) return;
		const source = lib.skill[skill]?.sourceSkill;
		return bySkill.get(skill) ?? bySkill.get(source) ?? [...bySkill].find(([id]) =>
			skill.startsWith(id + "_") && (skill === id + "_backup" || game.expandSkills([id]).includes(skill))
		)?.[1];
	}
	function activation(row, event, skill) {
		if (!row || !event) return;
		let recorded = used.get(event);
		if (!recorded) used.set(event, recorded = new Set());
		if (recorded.has(row)) return;
		recorded.add(row);
		row.uses++;
		row.events[skill] = (row.events[skill] ?? 0) + 1;
	}
	lib.announce.subscribe("Noname.Game.Event.Changed", ([event, previous]) => {
		// Only explicit AI decisions have a measurable denominator.
		if (previous?.parent === event && decisions.has(previous)) {
			decisions.delete(previous);
			const answer = previous.result;
			const accepted = typeof answer?.control === "string" ? !answer.control.includes("cancel") : answer?.bool;
			const row = lookup(event.player, event.skill);
			if (row && typeof accepted === "boolean") {
				row.offers = (row.offers ?? 0) + 1;
				row.declines = (row.declines ?? 0) + Number(!accepted);
			}
		}
		if (!event || seen.has(event)) return;
		seen.add(event);
		if (event.name === "chooseCharacter") return;
		if (event.player?.name1 && event.player.name2 && !owners.has(event.player)) register(event.player);
		const parent = event.parent;
		if (parent?.name === "trigger" && event.player === parent.player && parent.skill) {
			const info = lib.skill[parent.skill];
			if (_status.auto && !info?.forced && !info?.direct && !parent.revealed &&
				(event.name === parent.skill + "_cost" || (event.name === "chooseBool" && !info?.cost))) {
				decisions.add(event);
			}
			if (event.name === parent.skill && !info?.direct && !info?.silent && info?.popup !== false) {
				activation(lookup(event.player, event.name), parent, event.name);
			}
		}
		if (!event.skill || !event.player) return;
		const row = lookup(event.player, event.skill);
		if (["useSkill", "useCard", "respond"].includes(event.name)) {
			activation(row, event, event.skill);
		} else if (event.name === "logSkillBegin") {
			const source = event.log_event ?? parent;
			// A direct skill can decline silently. Count its explicit log only.
			if (source?.name === "trigger" && source.skill === event.skill) {
				const info = lib.skill[event.skill];
				if (!info?.direct && !info?.silent && info?.popup !== false) return;
			}
			activation(row, source, event.skill);
		}
	});
	window.skillCoverage = () => counts;
	window.coverageRoster = () => {
		const translate = id => mode.translate[id] ?? lib.translate[id] ?? lib.translate[id.slice(3)] ?? id;
		return roster.map(({ id, pack, excluded, skills }) => ({
			id, pack, excluded, name: translate(id),
			skills: skills.map(skill => ({ id: skill, name: translate(skill) })),
		}));
	};
}
