import assert from "node:assert/strict";
import console from "node:console";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { runInNewContext } from "node:vm";
import { aliases, catalogs, choices, cliCases, decks, defaults, exclusions, factions, missingOnUpdate, packIds, projection, readOnly } from "./samples.mjs";
import { normal, old, yingbian } from "../../../../apps/core/mode/guozhan/src/info/pile.js";
import { buildGuozhanHanjinDeck, hanjinLordEquipment } from "../../../../apps/core/mode/guozhan/src/info/hanjinPile.js";

// Run the checked-in menu definitions and both projections with a small, isolated catalog.
// Fail on changed boundaries rather than silently falling back to fixture values.
const read = path => readFileSync("apps/core/" + path, "utf8").replaceAll("\r", "");
function section(source, start, end) {
	const i = source.indexOf(start);
	const j = source.indexOf(end, i + start.length);
	assert.ok(i >= 0 && j > i, start);
	return source.slice(i, j);
}
const library = read("noname/library/index.js");
const menu = read("noname/ui/create/menu/pages/startMenu.js");
const config = JSON.parse(read("game/config.json"));
const lib = { config, mode: {}, configOL: { mode: "guozhan" } };
const context = { lib, get: { cnNumber: String }, _status: {}, name: "guozhan", configx: null, readGuozhanPoolSettings: () => ({}) };
function evaluate(code) {
	return runInNewContext(code, context, { timeout: 2000 });
}
evaluate("lib.mode = ({" + section(library, 'guozhan: {\n\t\t\tname: "国战"', "\n\t\tversus: {") + "})");
evaluate("var infoconfig = lib.mode.guozhan.connect;\n" + section(menu, "infoconfig.connect_choose_timeout =", "\n\t\t\t\t}\n\t\t\t\tfor (var j in infoconfig)"));
const connect = lib.mode.guozhan.connect;
const plain = value => JSON.parse(JSON.stringify(value));
export const fields = Object.fromEntries(Object.entries(connect).map(([key, v]) => [key.slice(8), [v.name, v.init, Object.keys(v.item || {})]]));
assert.deepEqual(fields.guozhan_mode[2], decks);
assert.deepEqual(fields.choice_num[2], choices);
assert.deepEqual(fields.choose_timeout[2], projection.fields.choose_timeout.values);
assert.deepEqual(fields.initshow_draw[2], projection.fields.initshow_draw.values);
assert.deepEqual(Object.keys(fields).sort(), [...Object.keys(defaults).filter(k => ![...missingOnUpdate, "guozhanPool", "zhinang_tricks"].includes(k)), ...readOnly].sort());
for (const [key, [, value]] of Object.entries(fields)) if (!readOnly.includes(key)) assert.equal(value, defaults[key], key);
for (const key of Object.keys(exclusions)) assert.deepEqual(config[key], exclusions[key]);
assert.match(menu, /j === "connect_junzhu"/);
context.get = { config: key => key === "connect_junzhu" ? undefined : connect[key].init };
config.connect_guozhan_banned = [];
config.connect_guozhan_bannedcards = [];
evaluate(`Array.prototype.remove = function (value) {
	const index = this.indexOf(value);
	if (index >= 0) this.splice(index, 1);
};
lib.connectCharacterPack = ${JSON.stringify(catalogs.characterPack)};
lib.connectCardPack = ${JSON.stringify(catalogs.cardPack)};`);
const switchMode = section(read("noname/game/index.js"), "lib.configOL.mode = name;\n\t\t\t\tif (configx)", "lib.configOL.version = lib.versionOL");
evaluate(switchMode);
const waiting = plain(evaluate(section(menu, "var config = {};\n\t\t\t\t\tfor (var i in lib.mode[lib.configOL.mode].connect)", "if (game.online)") + "\nconfig"));
const created = plain(lib.configOL);
delete created.mode;
context.active = { mode: "guozhan" };
const create = section(menu, "var config = {};\n\t\t\t\t\t\tfor (var i in lib.mode[lib.configOL.mode].connect)", 'game.send("server", "create"');
assert.deepEqual(plain(evaluate(create + "\nconfig")), created);
context.game = { onlinezhu: "owner", broadcastAll: (fn, patch) => fn(patch), connectPlayers: [] };
context.ui = {};
const handler = evaluate("({" + section(library, "changeRoomConfig(config) {", "\n\t\t\t/**") + "}).changeRoomConfig");
handler.call({ id: "guest" }, { choice_num: "8" });
assert.equal(lib.configOL.choice_num, "7");
handler.call({ id: "owner" }, { choice_num: "8", aozhan: false, guozhanPool: { jun: true } });
assert.equal(lib.configOL.choice_num, "8");
assert.equal(lib.configOL.aozhan, false);
assert.deepEqual(lib.configOL.guozhanPool, { jun: true });
for (const key of missingOnUpdate) {
	assert.deepEqual(created[key], defaults[key]);
	delete created[key];
}
assert.deepEqual(created, waiting);
assert.deepEqual(waiting.zhinang_tricks, defaults.zhinang_tricks);
assert.equal(waiting.player_number, "8");

// Keep the actual registration data, but do not initialize the DOM or player classes.
const stub = `export class Character { constructor(data) { Object.assign(this, data); } }
	export const lib = { config: {}, configOL: {}, element: { Character } };
	export const _status = { connectMode: true }, get = {};`;
const hook = registerHooks({
	resolve(specifier, context, next) {
		if (context.parentURL?.includes("/guozhan/src/") && (specifier === "noname" || specifier.endsWith("noname/library/element/index.js"))) {
			return { shortCircuit: true, url: "data:text/javascript," + encodeURIComponent(stub) };
		}
		return next(specifier, context);
	},
});
const pool = await import("../../../../apps/core/mode/guozhan/src/pool.js");
const { pack, sort } = await import("../../../../apps/core/mode/guozhan/src/character/index.js").finally(() => hook.deregister());
const membership = pool.guozhanPackMembership(sort);
const eligible = (id, settings, mode) => pool.guozhanCharacterEnabled(settings, id, pack[id], membership[id], mode);
const ids = pool.guozhanExpansionSwitches.map(([, id]) => id);
assert.deepEqual([...ids].sort(), [...packIds].sort());
assert.deepEqual(pool.guozhanFactions, factions);
const playable = pool.guozhanCategories.flatMap(c => c.packs || []);
for (const id of ids) {
	assert.ok(playable.includes(id));
	const members = sort[id].filter(name => membership[name] === id);
	assert.ok(members.length > 0);
	for (const name of members) {
		assert.ok(pack[name], name);
		assert.equal(eligible(name, { packs: { [id]: false }, factions: { jin: true } }, "hanjin"), false, name);
		assert.equal(eligible(name, { packs: { [id]: true }, factions: { jin: true } }, "hanjin"), true, name);
	}
	assert.equal(pool.guozhanPackEnabled({}, id), defaults.guozhanPool.packs[id]);
	for (const enabled of [false, true]) assert.equal(pool.guozhanPackEnabled({ packs: { [id]: enabled } }, id), enabled);
	for (const name of [id, id.slice(8)]) assert.deepEqual(aliases[name], [id]);
}
for (const id of ["guozhan_han", "guozhan_hanjin_jin"]) assert.equal(pool.guozhanPackEnabled({ packs: { guozhan_default: false } }, id), false);
for (const id of ["guozhan_sp", "guozhan_jin", "guozhan_other"]) assert.equal(pool.guozhanPackEnabled({ packs: { [id]: true } }, id), false);
for (const faction of factions) {
	assert.equal(pool.guozhanFactionEnabled({}, faction, "hanjin"), defaults.guozhanPool.factions[faction]);
	for (const enabled of [false, true]) assert.equal(pool.guozhanFactionEnabled({ factions: { [faction]: enabled } }, faction, "hanjin"), enabled);
}
for (const enabled of [true, false]) {
	assert.equal(pool.guozhanCommandersEnabled({ commanders: enabled }), enabled);
	assert.equal(eligible("gz_jun_caocao", { jun: enabled }, "normal"), enabled);
	assert.equal(eligible("gz_zhonghui", { wild: enabled }, "normal"), enabled);
}
for (const mode of decks) {
	for (const hanjinAdaptation of [true, false]) {
		const settings = { factions: { jin: true }, hanjinAdaptation, packs: { guozhan_buchen_zhong: true } };
		for (const name of ["gz_hanjin_jin_simayi", "gz_bc_luzhi"]) assert.equal(eligible(name, settings, mode), mode === "hanjin" && hanjinAdaptation);
		assert.equal(settings.factions.jin, true);
	}
}
for (const { argv, patch, error } of cliCases) {
	if (argv[0] !== "--packs" || !["UNKNOWN_ID", undefined].includes(error)) continue;
	const groups = argv[1].split(",").map(name => Object.hasOwn(aliases, name) && aliases[name]);
	if (error) assert.ok(groups.includes(false));
	else assert.deepEqual(Object.fromEntries(groups.flat().map(id => [id, true])), patch.guozhanPool.packs);
}
const piles = { normal, old, yingbian };
for (const mode of ["hanjin", "hanjin_shibei"]) {
	const pile = buildGuozhanHanjinDeck(mode, factions, true);
	assert.ok(pile.every(card => card._replaced));
	assert.equal(pile.some(card => card[2] === "tongque"), mode === "hanjin");
	piles[mode] = pile;
}
assert.deepEqual(Object.keys(piles).sort(), [...decks].sort());
assert.equal(Object.keys(hanjinLordEquipment).length, 14);
console.log("T17/T19/T23 source", { fields: Object.keys(fields).length, packs: ids.length, missingOnUpdate, sizes: Object.fromEntries(Object.entries(piles).map(([key, list]) => [key, list.length])) });
