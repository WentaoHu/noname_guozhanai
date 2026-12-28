import { lib } from "noname";

export const guozhanFactions = ["wei", "shu", "wu", "qun", "han", "jin"];

export const guozhanCategories = [
	{ label: "标准", packs: ["guozhan_default", "guozhan_han"], standard: true },
	{ label: "阵势变权", packs: ["guozhan_zhen", "guozhan_shi", "guozhan_bian", "guozhan_quan"], hideUnmaintainedJin: true },
	{ label: "矢弩发", packs: ["guozhan_bingqing_shi", "guozhan_bingqing_nu", "guozhan_bingqing_fa"] },
	{ label: "SP", packs: ["guozhan_sp"], byFaction: true, unmaintained: true },
	{ label: "不臣", packs: ["guozhan_buchen_shang", "guozhan_buchen_zhong", "guozhan_buchen_xia"] },
	{ label: "双势力旧将", packs: ["guozhan_double"], unmaintained: true },
	{ label: "分壁", packs: ["guozhan_fenbi"], localSwitch: true },
	{ label: "野心家", packs: ["guozhan_yexinjia"] },
	{ label: "君主", packs: ["guozhan_jun"] },
	{ label: "偏将&士兵", followers: true },
	{ label: "晋国", packs: ["guozhan_jin", "guozhan_jinEX1"], localSwitch: true, unmaintained: true },
	{ label: "EX", localSwitch: true, unmaintained: true },
];

export const guozhanExpansionSwitches = [
	["国战标准", "guozhan_default"],
	["阵", "guozhan_zhen"],
	["势", "guozhan_shi"],
	["矢", "guozhan_bingqing_shi"],
	["弩", "guozhan_bingqing_nu"],
	["发", "guozhan_bingqing_fa"],
	["变", "guozhan_bian"],
	["权", "guozhan_quan"],
	["SP", "guozhan_sp"],
	["不臣·上", "guozhan_buchen_shang"],
	["不臣·中", "guozhan_buchen_zhong"],
	["不臣·下", "guozhan_buchen_xia"],
	["双势力旧将", "guozhan_double"],
	["分壁", "guozhan_fenbi"],
];

const defaultPacks = new Set(["guozhan_default", "guozhan_jun", "guozhan_yexinjia"]);

export function guozhanPoolConfigKey(online) {
	return online ? "connect_guozhan_pool" : "guozhan_pool";
}

export function readGuozhanPoolSettings(online) {
	return lib.config[guozhanPoolConfigKey(online)] || {};
}

export function showUnmaintainedGuozhan(settings) {
	return settings.showUnmaintained === true;
}

export function guozhanRosterCharacterVisible(category, info, settings) {
	return !category.hideUnmaintainedJin || info.group !== "jin" || showUnmaintainedGuozhan(settings);
}

export function guozhanCommandersEnabled(settings) {
	return settings.commanders !== false;
}

export function guozhanFactionEnabled(settings, faction) {
	return settings.factions?.[faction] ?? faction !== "jin";
}

export function guozhanPackEnabled(settings, pack) {
	// The Han roster is one section of the standard pack.
	const key = pack === "guozhan_han" ? "guozhan_default" : pack;
	if (key === "guozhan_buchen_xia") return settings.packs?.[key] ?? settings.packs?.guozhan_single ?? false;
	return settings.packs?.[key] ?? defaultPacks.has(key);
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

export function guozhanCategoryPacks(category, membership, ids) {
	return category.packs || [...new Set(ids.map(id => membership[id] || "guozhan_other"))].filter(pack =>
		!guozhanCategories.some(item => item.packs?.includes(pack))
	);
}

export function guozhanCharacterFactions(info) {
	return info.doubleGroup?.length ? info.doubleGroup : [info.group];
}

export function guozhanCharacterEnabled(settings, name, info, pack) {
	if (name.startsWith("gz_jun_") && settings.jun !== true) return false;
	if (info.group === "ye" && settings.wild !== true) return false;
	if (pack && !guozhanPackEnabled(settings, pack)) return false;
	return guozhanCharacterFactions(info).some(group => !guozhanFactions.includes(group) || guozhanFactionEnabled(settings, group));
}
