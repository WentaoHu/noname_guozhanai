import { bank, panels } from "../loop/bank.mjs";
import { adapt } from "./decks.mjs";
import { visibleKey } from "./catalog.mjs";
import { freeze,openVolume } from "./split.mjs";

// A small public engineering run. These V groups are spent historical
// screens, never final evidence. Full runs also stop after five blocks.
const pilot = ["Q101","Q108","Q141","Q181","Q1001","Q1011","Q1021","Q1041","Q1061","Q1071","Q1081","Q1091"];
const wrap = q => ({ q, mother:visibleKey(q), family:q.group });
export function volumes(profile) {
	if (!["pilot","legacy"].includes(profile)) throw Error("Unknown profile");
	const small = profile === "pilot";
	const sets = { dev:bank.filter(q => !small || pilot.includes(q.id)).map(wrap) };
	for (const [i,panel] of panels.entries()) {
		sets["screen-"+(i+1)] = (small ? panel.filter(q => ["V502","V511","V522","V534","V546","V551","V557","V559"].includes(q.id)) : panel).map(wrap);
	}
	const manifest = freeze(sets);
	function open(name,stage) {
		const cases = openVolume(manifest,name,sets[name],stage);
		return ["normal","hanjin"].map(deck => {
			const projected = cases.map(q => adapt(q,deck));
			const ready = projected.filter(q => !q.unavailable);
			for (const q of ready) q.scenario.loop3 = deck;
			return { deck, cases:ready, skipped:projected.filter(q => q.unavailable) };
		});
	}
	return { manifest,open };
}
