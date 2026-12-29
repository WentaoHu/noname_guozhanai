// Offline catalog from current source, not from whichever batch happened to run first.
// The report denominator is the maintained ordinary-general pool in AGENTS.md.
import { registerHooks } from "node:module";

export const publicPacks = [
	"guozhan_default", "guozhan_han", "guozhan_hanjin_jin",
	"guozhan_zhen", "guozhan_shi", "guozhan_bian", "guozhan_quan", "guozhan_fenbi",
	"guozhan_bingqing_shi", "guozhan_bingqing_nu", "guozhan_bingqing_fa",
	"guozhan_buchen_shang", "guozhan_buchen_zhong", "guozhan_buchen_xia",
];

const core = new URL("../../apps/core/", import.meta.url);
const mode = new URL("mode/guozhan/src/", core);
const element = new URL("noname/library/element/", core);
const characterClass = new URL("character.js", element).href;

// Only roster/translation modules need this adapter. Use the actual Character class
// and pool predicate; do not boot the engine, read assets or run any game skills.
let cached;
export async function loadPublicRoster() {
	return cached ??= (async () => {
		const adapter = "data:text/javascript," + encodeURIComponent(`
			import { Character } from ${JSON.stringify(characterClass)};
			export const lib = { element: { Character }, configOL: {}, poptip: { getInfo: id => id } };
			export const get = { config: () => false, poptip: id => id,
				is: { object: value => value !== null && typeof value === "object" } };
			export const game = {}, ui = {}, ai = {}, _status = {};
		`);
		const hook = registerHooks({
			resolve(specifier, context, next) {
				const parent = context.parentURL ?? "";
				if (specifier === "noname" && (parent.startsWith(mode.href) ||
					parent === characterClass || parent.startsWith(new URL("character/", core).href))) {
					return { url: adapter, shortCircuit: true };
				}
				if (parent.startsWith(mode.href) && specifier.endsWith("/element/index.js")) {
					return { url: characterClass, shortCircuit: true };
				}
				return next(specifier, context);
			},
		});
		try {
			const { pack, sort } = await import(new URL("character/index.js", mode));
			const { guozhanRosterCharacterVisible } = await import(new URL("pool.js", mode));
			const { default: translations } = await import(new URL("translate/index.js", mode));
			const fallback = {};
			for (const source of ["standard", "shenhua", "refresh", "sp", "mobile", "newjiang", "old", "yijiang", "tw", "offline", "sp2", "xianding"]) {
				Object.assign(fallback, (await import(new URL("character/" + source + "/translate.js", core))).default);
			}
			// These three audio variants inherit gz_mashu in the skill source.
			const inheritedNames = { gz_pd_mashu: "gz_mashu", gz_mt_mashu: "gz_mashu", gz_md_mashu: "gz_mashu" };
			const translate = id => translations[id] ?? fallback[id] ?? fallback[id.slice(3)] ??
				translations[inheritedNames[id]] ?? id;
			const rows = new Map();
			for (const packId of publicPacks) {
				if (!sort[packId]) throw Error("公开维护分包不存在: " + packId);
				for (const id of sort[packId]) {
					const info = pack[id];
					if (!info) throw Error("公开分包武将定义缺失: " + id);
					if (!guozhanRosterCharacterVisible(info, id) || rows.has(id)) continue;
					rows.set(id, { id, pack: packId, name: translate(id), group: info.group,
						doubleGroup: [...info.doubleGroup], skills: [...new Set(info.skills)].map(id => ({ id, name: translate(id) })) });
				}
			}
			return [...rows.values()];
		} finally {
			hook.deregister();
		}
	})();
}
