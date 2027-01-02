import { maintainedJin } from "./jinRoster.js";
import { lib } from "noname";

export const guozhanFactions = ["wei", "shu", "wu", "qun", "han", "jin"];

export const guozhanCategories = [
	{ label: "标准", packs: ["guozhan_default", "guozhan_han", "guozhan_hanjin_jin"], standard: true },
	{ label: "阵势变权", packs: ["guozhan_zhen", "guozhan_shi", "guozhan_bian", "guozhan_quan"] },
	{ label: "不臣", packs: ["guozhan_buchen_shang", "guozhan_buchen_zhong", "guozhan_buchen_xia"] },
	{ label: "矢弩发", packs: ["guozhan_bingqing_shi", "guozhan_bingqing_nu", "guozhan_bingqing_fa"] },
	{ label: "分壁", packs: ["guozhan_fenbi"], localSwitch: true },
	{ label: "野心家", packs: ["guozhan_yexinjia"] },
	{ label: "君主", packs: ["guozhan_jun"] },
	{ label: "偏将&士兵", followers: true },
	{ label: "历史博物馆", museum: true },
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
	["不臣·上", "guozhan_buchen_shang"],
	["不臣·中", "guozhan_buchen_zhong"],
	["不臣·下", "guozhan_buchen_xia"],
	["分壁", "guozhan_fenbi"],
];

// 展览分包与可选分包互斥。旧存档里勾选过的 EX、SP 和扩展也不能回到国战将池。
const playablePacks = new Set(guozhanCategories.flatMap(category => category.packs || []));
// Keep CLI aliases and stored pack keys stable while following the roster tabs in every menu.
const displayOrder = [...playablePacks];
export const rosterExpansionSwitches = guozhanExpansionSwitches.slice().sort(([, a], [, b]) => displayOrder.indexOf(a) - displayOrder.indexOf(b));
const defaultPacks = new Set(["guozhan_default", "guozhan_jun", "guozhan_yexinjia"]);

export function guozhanPoolConfigKey(online) {
	return online ? "connect_guozhan_pool" : "guozhan_pool";
}

export function readGuozhanPoolSettings(online) {
	return lib.config[guozhanPoolConfigKey(online)] || {};
}

// 将池排序独立于对局抽取势力的顺序。双势力按设计稿的第一势力排列。
export const rosterFactionLabels = { han: "汉", wei: "魏", shu: "蜀", wu: "吴", qun: "群", jin: "晋" };
export const rosterFactions = Object.keys(rosterFactionLabels);

export function rosterFactionOrder(info) {
	const index = rosterFactions.indexOf(guozhanCharacterFactions(info)[0]);
	return index < 0 ? rosterFactions.length : index;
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
	if (faction === "jin") return settings.factions?.jin === true && canEnableJin(settings, mode);
	return settings.factions?.[faction] ?? true;
}

export function guozhanPackEnabled(settings, pack) {
	if (!playablePacks.has(pack)) return false;
	// 汉、晋标准与魏蜀吴群共用国战标准开关，各自的势力偏好独立保存。
	const key = pack === "guozhan_han" || pack === "guozhan_hanjin_jin" ? "guozhan_default" : pack;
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
		!["guozhan_jin", "guozhan_jinEX1"].includes(pack) && !playablePacks.has(pack)
	);
}

export function guozhanCharacterFactions(info) {
	return info.doubleGroup?.length ? info.doubleGroup : [info.group];
}

export function guozhanCharacterEnabled(settings, name, info, pack, mode) {
	if (!guozhanRosterCharacterVisible(info, name)) return false;
	if (name.startsWith("gz_jun_") && settings.jun !== true) return false;
	if (info.group === "ye" && settings.wild !== true) return false;
	// 单独按 ID 查询时也要执行标准包开关。
	if (!pack && name.startsWith("gz_hanjin_jin_")) pack = "guozhan_hanjin_jin";
	if (pack && !guozhanPackEnabled(settings, pack)) return false;
	// 含晋的双势力将也须先解锁晋，另一侧不能绕过牌堆与分包开关。
	if (guozhanCharacterFactions(info).includes("jin") && !guozhanFactionEnabled(settings, "jin", mode)) return false;
	return guozhanCharacterFactions(info).some(group => !guozhanFactions.includes(group) || guozhanFactionEnabled(settings, group, mode));
}
