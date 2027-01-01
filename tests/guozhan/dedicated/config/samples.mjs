// F1 合同样例。仅作测试输入与预期，生产默认值由干净联机页投影。
export const decks = ["normal", "hanjin_shibei", "yingbian", "hanjin", "old"];
export const choices = ["5", "6", "7", "8", "9", "10"];
const series = {
	buchen: ["buchen_shang", "buchen_zhong", "buchen_xia"],
	bingqing: ["bingqing_shi", "bingqing_nu", "bingqing_fa"],
	zhenshibianquan: ["zhen", "shi", "bian", "quan"],
};
const canonical = names => names.map(name => "guozhan_" + name);
export const packIds = canonical(["default", ...Object.values(series).flat(), "fenbi"]);
export const aliases = {
	...Object.fromEntries(packIds.flatMap(id => [[id, [id]], [id.slice(8), [id]]])),
	...Object.fromEntries(Object.entries(series).map(([key, names]) => [key, canonical(names)])),
	bq_shi: ["guozhan_bingqing_shi"],
	bq_nu: ["guozhan_bingqing_nu"],
	bq_fa: ["guozhan_bingqing_fa"],
	all: packIds,
};
export const cli = {
	"--deck": { path: "guozhan_mode", values: decks },
	"--choice": { path: "choice_num", values: choices },
	"--packs": { path: "guozhanPool.packs", action: "enable", csv: aliases },
	"--jin": { path: "guozhanPool.factions.jin", value: true },
	"--no-jin": { path: "guozhanPool.factions.jin", value: false },
	"--banned": { path: "banned", action: "replace", csv: "characterIds", clear: "--banned=" },
	"--config": { control: "profilePath", argument: "file" },
	"--save-config": { control: "saveOnce" },
	"--help": { control: "helpOnly" },
};
export const help = {
	priority: ["CLI", "profile", "defaults"],
	temporary: "pnpm dedicated:lan --packs buchen",
	save: "pnpm dedicated:lan --config ./family.json --packs buchen,bingqing --save-config",
};
export const missingOnUpdate = ["characterPack", "cardPack", "banned", "bannedcards"];
export const readOnly = ["player_number", "junzhu", "jinEx", "observe_handcard"];
export const factions = ["wei", "shu", "wu", "qun", "han", "jin"];
// 通用包的缩小目录用于验证排除方向，不能当作完整网页目录。
export const catalogs = {
	characterPack: ["mode_guozhan", "diy"], cardPack: ["standard", "guozhan", "yingbian"],
	equipmentIds: ["gz_hj_zouyu_fan"], characterIds: ["gz_caocao", "gz_liubei"], cardIds: ["sha", "guohe", "wuxie", "wuzhong", "dongzhuxianji"],
	trickIds: ["guohe", "wuxie", "wuzhong", "dongzhuxianji"],
};
export const exclusions = { connect_characters: ["diy"], connect_cards: ["guozhan", "yingbian"] };
export const defaults = {
	guozhan_mode: "normal", choice_num: "7", aozhan: true, separatism: false, shenInGuozhan: false,
	initshow_draw: "mark", viewnext: false, zhulian: true, change_card: false, choose_timeout: "30", mount_combine: false, observe: true,
	characterPack: ["mode_guozhan"], cardPack: ["standard"], banned: [], bannedcards: [],
	zhinang_tricks: [...catalogs.trickIds],
	guozhanPool: {
		factions: Object.fromEntries(factions.map(id => [id, id !== "jin"])),
		packs: Object.fromEntries(packIds.map(id => [id, id === "guozhan_default"])),
		hanjinAdaptation: true, hanjinLordDisabled: {}, commanders: true, wild: false, jun: false, jilinqianyi: false,
	},
};
const enable = ids => ({ guozhanPool: { packs: Object.fromEntries(ids.map(id => [id, true])) } });
const buchen = enable(["guozhan_buchen_shang", "guozhan_buchen_zhong", "guozhan_buchen_xia"]);
export const cliCases = [
	{ argv: [], patch: {} },
	{ argv: ["--packs", "buchen"], patch: buchen },
	{ argv: ["--packs", "buchen,buchen_shang"], patch: buchen },
	{ argv: ["--packs", "buchen_shang"], patch: enable(["guozhan_buchen_shang"]) },
	{ argv: ["--packs", "bq_shi,shi"], patch: enable(["guozhan_bingqing_shi", "guozhan_shi"]) },
	{ argv: ["--packs", "bq_nu,bq_fa"], patch: enable(["guozhan_bingqing_nu", "guozhan_bingqing_fa"]) },
	{ argv: ["--packs", "bingqing,bq_shi,shi"], patch: enable([...aliases.bingqing, "guozhan_shi"]) },
	{ argv: ["--packs", "bingqing,zhenshibianquan"], patch: enable([...aliases.bingqing, ...aliases.zhenshibianquan]) },
	{ argv: ["--packs", "buchen,bingqing"], patch: enable([...aliases.buchen, ...aliases.bingqing]) },
	{ argv: ["--packs", "all"], patch: enable(packIds) },
	{ argv: ["--deck", "hanjin", "--jin", "--choice", "8"], patch: { guozhan_mode: "hanjin", choice_num: "8", guozhanPool: { factions: { jin: true } } } },
	{ argv: ["--no-jin", "--banned="], patch: { banned: [], guozhanPool: { factions: { jin: false } } } },
	{ argv: ["--banned", "gz_caocao,gz_liubei"], patch: { banned: ["gz_caocao", "gz_liubei"] } },
	{ argv: ["--config", "./family.json", "--save-config"], patch: {}, controls: { profilePath: "./family.json", saveOnce: true } },
	{ argv: ["--help"], controls: { helpOnly: true } },
	...["buchen,unknown", "guozhan_han", "guozhan_jin", "guozhan_jun", "sp", "nu"].map(value => ({ argv: ["--packs", value], error: "UNKNOWN_ID" })),
	{ argv: ["--packs="], error: "EMPTY_LIST" },
	{ argv: ["--packs", "shi,,bq_shi"], error: "EMPTY_MEMBER" },
	{ argv: ["--banned", "gz_caocao,"], error: "EMPTY_MEMBER" },
	{ argv: ["--banned", "gz_invalid"], error: "UNKNOWN_ID" },
	{ argv: ["--jin", "--no-jin"], error: "CONFLICT" },
	{ argv: ["--packs", "shi", "--packs", "bian"], error: "DUPLICATE" },
	{ argv: ["--choice", "05"], error: "VALUE" },
	{ argv: ["--choice", "11"], error: "VALUE" },
	{ argv: ["--deck", "free"], error: "VALUE" },
	{ argv: ["--only-packs", "shi"], error: "UNKNOWN_KEY" },
];
export const mergeCases = [
	{ file: {}, patch: buchen, expect: { guozhanPool: { packs: { guozhan_default: true, ...buchen.guozhanPool.packs } } } },
	{
		file: { guozhanPool: { packs: { guozhan_quan: true, guozhan_buchen_shang: false } } },
		patch: buchen,
		expect: { guozhanPool: { packs: { guozhan_default: true, guozhan_quan: true, ...buchen.guozhanPool.packs } } },
	},
	{
		file: { banned: ["gz_caocao"], aozhan: false, guozhanPool: { packs: { guozhan_default: false, guozhan_zhen: true }, factions: { jin: true } } },
		patch: { ...buchen, banned: [] },
		expect: { banned: [], aozhan: false, guozhanPool: { packs: { guozhan_default: false, guozhan_zhen: true, ...buchen.guozhanPool.packs }, factions: { jin: true } } },
		effective: { guozhanPool: { factions: { jin: false } } },
	},
	{ file: { guozhan_mode: "hanjin", guozhanPool: { hanjinAdaptation: false } }, patch: { guozhanPool: { factions: { jin: true } } }, effective: { guozhanPool: { factions: { jin: false } } } },
	{
		file: { guozhan_mode: "hanjin", guozhanPool: { factions: { jin: true } } },
		patch: { guozhan_mode: "hanjin_shibei" },
		expect: { guozhan_mode: "hanjin_shibei", guozhanPool: { factions: { jin: true }, hanjinAdaptation: true } },
		effective: { guozhanPool: { factions: { jin: false }, hanjinAdaptation: false } },
	},
	{
		file: { guozhanPool: { packs: { guozhan_default: false } } },
		patch: enable(packIds),
		expect: { guozhanPool: { packs: enable(packIds).guozhanPool.packs, wild: false, jun: false, factions: { jin: false } } },
	},
];
export const invalidSettings = [
	[{ gameStarted: true }, "UNKNOWN_KEY"], [{ guozhanPool: { packs: { shi: true } } }, "UNKNOWN_KEY"],
	[{ guozhanPool: { factions: { other: true } } }, "UNKNOWN_KEY"], [{ player_number: "7" }, "READ_ONLY"],
	[{ choice_num: 8 }, "TYPE"], [{ banned: ["unknown"] }, "UNKNOWN_ID"], [{ guozhan_mode: "free" }, "VALUE"],
];
export const edit = {
	instanceId: "server-a", roomKey: "default", roomId: "room-a", generation: 2, baseRevision: 3, requestId: "r1", editId: "e1",
	changes: { "guozhanPool.packs.guozhan_shi": false, banned: [] },
};

const draftSettings = {
	...defaults, banned: ["gz_caocao"],
	guozhanPool: { ...defaults.guozhanPool, packs: { ...defaults.guozhanPool.packs, guozhan_shi: true, guozhan_bingqing_shi: true } },
};
export const draftCase = {
	file: { banned: ["gz_caocao"], guozhanPool: { packs: { guozhan_shi: true } } },
	snapshot: {
		settings: draftSettings, effective: globalThis.structuredClone(draftSettings), restrictions: {},
		temporaryPaths: ["guozhanPool.packs.guozhan_bingqing_shi"], revision: 3, appliedRevision: 3, canEdit: true,
	},
	request: edit,
	expected: {
		persisted: { banned: [], guozhanPool: { packs: { guozhan_shi: false, guozhan_bingqing_shi: false } } },
		running: { banned: [], guozhanPool: { packs: { guozhan_shi: false, guozhan_bingqing_shi: true } } },
		temporaryPaths: ["guozhanPool.packs.guozhan_bingqing_shi"],
	},
};

// Mock projection shared by store and menu tests. Labels are fixture paths, not UI translations.
const enums = { guozhan_mode: decks, choice_num: choices, choose_timeout: ["10", "15", "30", "60", "90"], initshow_draw: ["off", "draw", "mark"] };
const collections = { characterPack: "characterPack", cardPack: "cardPack", banned: "characterIds", bannedcards: "cardIds", zhinang_tricks: "trickIds" };
const fields = {};
function describe(record, prefix = "") {
	for (const [key, value] of Object.entries(record)) {
		const path = prefix + key;
		if (Array.isArray(value)) {
			fields[path] = { type: "string[]", catalog: collections[key] };
		} else if (typeof value === "object") {
			describe(value, path + ".");
			continue;
		} else {
			fields[path] = enums[key] ? { type: "string", values: enums[key] } : { type: "boolean" };
		}
		const rebuild = [...missingOnUpdate, "mount_combine", "shenInGuozhan"].includes(path);
		Object.assign(fields[path], { label: path, writable: true, apply: rebuild ? "rebuild" : "waiting" });
	}
}
describe(defaults);
describe(Object.fromEntries(catalogs.equipmentIds.map(id => [id, false])), "guozhanPool.hanjinLordDisabled.");
for (const path of readOnly) {
	fields[path] = { label: path, type: path === "player_number" ? "string" : "boolean", writable: false, apply: "disabled" };
}
export const projection = { fields, catalogs, defaults, aliases };
