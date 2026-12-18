import { get, lib } from "noname";

export const guozhanFactions = ["wei", "shu", "wu", "qun", "han", "jin"];

export const guozhanCategories = [
	{ label: "国战标准包", packs: ["guozhan_default", "guozhan_han"] },
	{ label: "阵势变权", packs: ["guozhan_zhen", "guozhan_shi", "guozhan_bian", "guozhan_quan"] },
	{ label: "不臣篇", packs: ["guozhan_single", "guozhan_double"] },
	{ label: "野心家", packs: ["guozhan_yexinjia"] },
	{ label: "君主武将", packs: ["guozhan_jun"] },
	{ label: "晋国", packs: ["guozhan_jin", "guozhan_jinEX1"] },
	{ label: "EX" },
];

const mainPacks = new Set(guozhanCategories.flatMap(category => category.packs || []));

export function guozhanPoolConfigKey(online) {
	return online ? "connect_guozhan_pool" : "guozhan_pool";
}

export function readGuozhanPoolSettings(online) {
	const settings = lib.config[guozhanPoolConfigKey(online)] || {};
	const legacyJun = get.config(online ? "connect_junzhu" : "junzhu", "guozhan");
	return { ...settings, jun: settings.jun ?? legacyJun ?? true };
}

export function guozhanFactionEnabled(settings, faction) {
	return settings.factions?.[faction] ?? faction !== "jin";
}

export function guozhanPackEnabled(settings, pack) {
	return settings.packs?.[pack] ?? mainPacks.has(pack);
}

export function guozhanPackMembership(sort) {
	const membership = {};
	for (const [pack, members] of Object.entries(sort || {})) {
		for (const name of members) {
			membership[name] ??= pack;
		}
	}
	return membership;
}

export function guozhanCharacterFactions(info) {
	return info.doubleGroup?.length ? info.doubleGroup : [info.group];
}

export function guozhanCharacterEnabled(settings, name, info, pack) {
	if (name.startsWith("gz_jun_") && settings.jun === false) return false;
	if (info.group === "ye" && settings.wild === false) return false;
	if (pack && !guozhanPackEnabled(settings, pack)) return false;
	return guozhanCharacterFactions(info).some(group => !guozhanFactions.includes(group) || guozhanFactionEnabled(settings, group));
}
