import { maintainedJin } from "./jinRoster.js";
import { lib } from "noname";

export const guozhanFactions = ["wei", "shu", "wu", "qun", "han", "jin"];

export const guozhanCategories = [
	{ label: "标准", packs: ["guozhan_default", "guozhan_han"], standard: true },
	{ label: "晋标准", packs: ["guozhan_hanjin_jin"] },
	{ label: "阵势变权", packs: ["guozhan_zhen", "guozhan_shi", "guozhan_bian", "guozhan_quan"] },
	{ label: "矢弩发", packs: ["guozhan_bingqing_shi", "guozhan_bingqing_nu", "guozhan_bingqing_fa"] },
	{ label: "SP", packs: ["guozhan_sp"], byFaction: true, unmaintained: true },
	{ label: "不臣", packs: ["guozhan_buchen_shang", "guozhan_buchen_zhong", "guozhan_buchen_xia"] },
	{ label: "分壁", packs: ["guozhan_fenbi"], localSwitch: true },
	{ label: "野心家", packs: ["guozhan_yexinjia"] },
	{ label: "君主", packs: ["guozhan_jun"] },
	{ label: "偏将&士兵", followers: true },
	{ label: "EX", localSwitch: true, unmaintained: true },
];

export const guozhanExpansionSwitches = [
	["国战标准", "guozhan_default"],
	["晋标准", "guozhan_hanjin_jin"],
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
	["分壁", "guozhan_fenbi"],
];

// 晋标准须由玩家明确启用，选择汉晋应变牌堆本身不开放晋将。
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

// 目录决定哪些版本受维护，实际选将还要核对本局的牌堆、分包和晋势力。
export function guozhanRosterCharacterVisible(info, id) {
	if (!guozhanCharacterFactions(info).includes("jin")) return true;
	return maintainedJin(id) || id === "gz_shibing_fuxin_sishi" || id === "gz_shibing_wenhu";
}

export function guozhanCommandersEnabled(settings) {
	return settings.commanders !== false;
}

export function canEnableJin(settings, mode) {
	return mode === "hanjin" && settings.hanjinAdaptation !== false;
}

export function guozhanFactionEnabled(settings, faction, mode) {
	if (faction === "jin" && !guozhanPackEnabled(settings, "guozhan_hanjin_jin", mode)) return false;
	return settings.factions?.[faction] ?? true;
}

export function guozhanPackEnabled(settings, pack, mode) {
	if (pack === "guozhan_hanjin_jin" && !canEnableJin(settings, mode)) return false;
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
		!["guozhan_jin", "guozhan_jinEX1"].includes(pack) && !guozhanCategories.some(item => item.packs?.includes(pack))
	);
}

export function guozhanCharacterFactions(info) {
	return info.doubleGroup?.length ? info.doubleGroup : [info.group];
}

export function guozhanCharacterEnabled(settings, name, info, pack, mode) {
	if (!guozhanRosterCharacterVisible(info, name)) return false;
	if (name.startsWith("gz_jun_") && settings.jun !== true) return false;
	if (info.group === "ye" && settings.wild !== true) return false;
	if (pack && !guozhanPackEnabled(settings, pack, mode)) return false;
	// 含晋的双势力将也须先解锁晋，另一侧不能绕过牌堆与分包开关。
	if (guozhanCharacterFactions(info).includes("jin") && !guozhanFactionEnabled(settings, "jin", mode)) return false;
	return guozhanCharacterFactions(info).some(group => !guozhanFactions.includes(group) || guozhanFactionEnabled(settings, group, mode));
}
