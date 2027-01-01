import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import * as fs from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, posix, win32 } from "node:path";
import process from "node:process";
import { test } from "node:test";
import { URL } from "node:url";
import { createConfigStore, defaults, expandPacks, normalize, resolveProfilePath, validate } from "../../../../packages/dedicated-server/config/index.mjs";
import { cliCases, invalidSettings, mergeCases, projection } from "./samples.mjs";

const profileId = "default";
const ok = value => ({ ok: true, value });
const engine = async settings => ok({ effective: settings, restrictions: {} });

function success(result) {
	assert.equal(result.ok, true, JSON.stringify(result.error));
	return result.value;
}

function rejectsWith(result, code, path) {
	assert.equal(result.ok, false);
	assert.equal(result.error.code, code);
	if (path !== undefined) assert.equal(result.error.path, path);
	return result.error;
}

function subset(actual, expected) {
	for (const [key, value] of Object.entries(expected)) {
		if (value !== null && typeof value === "object" && !Array.isArray(value)) subset(actual[key], value);
		else assert.deepEqual(actual[key], value, key);
	}
}

async function fixture(t) {
	const dir = await fs.mkdtemp(join(tmpdir(), "noname-ds-config-"));
	t.after(() => fs.rm(dir, { recursive: true, force: true }));
	const options = { projection, preflight: engine, platform: process.platform, env: { XDG_DATA_HOME: dir, LOCALAPPDATA: dir }, cwd: dir };
	const path = id => resolveProfilePath(id, options);
	return { dir, options, path, store: createConfigStore(options) };
}

function writeProfile(file, settings, metadata = {}) {
	return fs.writeFile(file, JSON.stringify({ schemaVersion: 1, profileId, revision: 3, settings, ...metadata }));
}

test("T26: merges the F1 layers and expands pack aliases into additive switches", () => {
	const before = globalThis.structuredClone({ projection, mergeCases, cliCases });
	for (const { file, patch, expect } of mergeCases) {
		const { settings } = normalize(projection, file, patch);
		if (expect) subset(settings, expect);
	}
	for (const { argv, patch, error } of cliCases) {
		if (argv[0] === "--packs=") {
			assert.throws(() => expandPacks(projection, []), { code: error, path: "--packs" });
		}
		if (argv[0] !== "--packs" || error === "DUPLICATE") continue;
		const names = argv[1].split(",");
		if (error) {
			assert.throws(() => expandPacks(projection, names), { code: error, path: "--packs" });
			continue;
		}
		const packs = expandPacks(projection, names);
		assert.deepEqual(packs, patch.guozhanPool.packs);
		const file = mergeCases[2].file;
		const result = normalize(projection, file, { guozhanPool: { packs } });
		assert.deepEqual(result.temporaryPaths, Object.keys(packs).map(id => `guozhanPool.packs.${id}`));
		assert.equal(result.settings.guozhanPool.packs.guozhan_default, packs.guozhan_default === true);
		assert.equal(result.settings.guozhanPool.packs.guozhan_zhen, true);
		assert.equal(result.settings.guozhanPool.factions.jin, true);
		assert.deepEqual(result.settings.banned, file.banned);
		assert.equal(result.settings.guozhanPool.wild, false);
		assert.equal(result.settings.guozhanPool.jun, false);
	}
	const identical = normalize(projection, {}, { aozhan: true, banned: [] });
	assert.deepEqual(identical.temporaryPaths, ["aozhan", "banned"]);
	identical.settings.characterPack.length = 0;
	assert.deepEqual({ projection, mergeCases, cliCases }, before);
});

test("T27: rejects invalid layers before overlay or engine preflight", async () => {
	for (const [input, code] of invalidSettings) {
		assert.throws(() => normalize(projection, input), { code });
		assert.throws(() => normalize(projection, {}, input), { code });
	}
	assert.throws(() => normalize(projection, { choice_num: 8 }, { choice_num: "8" }), { code: "TYPE" });
	assert.throws(() => normalize(projection, JSON.parse('{"guozhanPool":{"__proto__":{"jin":true}}}')), { code: "UNKNOWN_KEY" });
	assert.throws(() => normalize(projection, { "guozhanPool.factions.jin": true }), { code: "UNKNOWN_KEY" });
	assert.throws(() => normalize(projection, { guozhanPool: null }), { code: "TYPE" });
	assert.throws(() => normalize(projection, { banned: Array(1) }), { code: "TYPE" });
	assert.throws(() => normalize(projection, { bannedcards: ["unknown"] }), { code: "UNKNOWN_ID" });
	assert.throws(() => normalize(projection, { guozhanPool: { hanjinLordDisabled: { unknown: true } } }), { code: "UNKNOWN_KEY" });
	for (const key of ["admin", "configOL", "guozhanRound", "token", "observeReady"]) {
		assert.throws(() => normalize(projection, { [key]: true }), { code: "UNKNOWN_KEY", path: key });
	}
	const result = await validate(projection, { choice_num: "8" }, () => assert.fail("invalid settings reached engine"));
	rejectsWith(result, "TYPE", "guozhan_mode");

	for (const { file, patch, effective } of mergeCases.filter(item => item.effective)) {
		const { settings } = normalize(projection, file, patch);
		const saved = globalThis.structuredClone(settings);
		const value = success(await validate(projection, settings, async mutable => {
			// Isolated stand-in for F3's same-version rule and pairing probe.
			if (mutable.guozhan_mode === "hanjin_shibei") mutable.guozhanPool.hanjinAdaptation = false;
			if (mutable.guozhan_mode !== "hanjin" || !mutable.guozhanPool.hanjinAdaptation) mutable.guozhanPool.factions.jin = false;
			return ok({ effective: mutable, restrictions: {} });
		}));
		subset(value.effective, effective);
		assert.deepEqual(settings, saved);
	}
});

test("T17/T26: resolves user and explicit paths, initializes only a missing default", async t => {
	const { options, dir, store, path } = await fixture(t);
	assert.equal(resolveProfilePath(profileId, { platform: "win32", env: { LOCALAPPDATA: "C:\\UserData" } }),
		win32.join("C:\\UserData", "NonameGuozhan", "dedicated-server", "profiles", "default.json"));
	assert.equal(resolveProfilePath(profileId, { platform: "darwin", home: "/home/user" }), posix.join("/home/user", "Library", "Application Support", "NonameGuozhan", "dedicated-server", "profiles", "default.json"));
	assert.equal(resolveProfilePath(profileId, { platform: "linux", env: { XDG_DATA_HOME: "relative" }, home: "/home/user" }), posix.join("/home/user", ".local", "share", "noname-guozhan", "dedicated-server", "profiles", "default.json"));
	assert.equal(resolveProfilePath(profileId, { ...options, configPath: "./family.json" }), join(dir, "family.json"));
	assert.equal(resolveProfilePath(profileId, { ...options, configPath: join(dir, "family.json") }), join(dir, "family.json"));
	assert.throws(() => resolveProfilePath("../escape", options), { code: "VALUE", path: "profileId" });
	assert.throws(() => resolveProfilePath(profileId, { ...options, configPath: "./family.json.bak" }), { code: "VALUE", path: "--config" });
	const initial = success(await store.load(profileId));
	assert.equal(initial.revision, 0);
	assert.deepEqual(initial.settings, projection.defaults);
	initial.settings.banned.push("gz_caocao");
	assert.deepEqual(success(await store.load(profileId)).settings.banned, []);
	await assert.rejects(fs.stat(path(profileId)), { code: "ENOENT" });
	const updatedProjection = { ...projection, defaults: { ...projection.defaults, choice_num: "9" } };
	const updatedStore = createConfigStore({ ...options, projection: updatedProjection });
	assert.equal(success(await updatedStore.load(profileId)).settings.choice_num, "9");

	const explicit = createConfigStore({ ...options, configPath: "./famliy.json" });
	const file = join(dir, "famliy.json");
	rejectsWith(await explicit.load(profileId), "NOT_FOUND", file);
	rejectsWith(await explicit.commit(profileId, 0, defaults(projection)), "NOT_FOUND", file);
	await assert.rejects(fs.stat(file), { code: "ENOENT" });
});

test("T26: temporary overlays are read-only, explicit save updates only its selected file once", async t => {
	const { dir, options, store, path } = await fixture(t);
	const primary = success(await store.commit(profileId, 0, defaults(projection)));
	const before = await fs.readFile(path(profileId), "utf8");
	const second = join(dir, "family.json");
	await writeProfile(second, { aozhan: false, banned: ["gz_caocao"], guozhanPool: { factions: { jin: true } } });
	const familyStore = createConfigStore({ ...options, configPath: "./family.json" });
	const family = success(await familyStore.load(profileId));
	const familyBefore = await fs.readFile(second, "utf8");
	const patch = { ...cliCases.find(({ argv }) => argv[0] === "--no-jin").patch, choice_num: "8" };
	const temporary = normalize(projection, family.settings, patch);
	assert.deepEqual(temporary.temporaryPaths, ["banned", "guozhanPool.factions.jin", "choice_num"]);
	assert.equal(temporary.settings.aozhan, false);
	assert.equal(temporary.settings.choice_num, "8");
	assert.deepEqual(temporary.settings.banned, []);
	assert.equal(temporary.settings.guozhanPool.factions.jin, false);
	assert.equal(family.settings.guozhanPool.factions.jin, true);
	assert.equal(await fs.readFile(second, "utf8"), familyBefore);
	assert.equal(success(await familyStore.load(profileId)).revision, 3);
	await assert.rejects(fs.stat(second + ".bak"), { code: "ENOENT" });

	const saved = success(await familyStore.commit(profileId, family.revision, temporary.settings));
	assert.equal(saved.revision, 4);
	assert.deepEqual(saved.settings, temporary.settings);
	assert.equal(await fs.readFile(path(profileId), "utf8"), before);
	assert.equal(await fs.readFile(second + ".bak", "utf8"), familyBefore);
	assert.deepEqual(success(await createConfigStore(options).load(profileId)), primary);
	const restarted = createConfigStore({ ...options, configPath: second });
	assert.deepEqual(success(await restarted.load(profileId)), saved);
	assert.deepEqual(normalize(projection, saved.settings).temporaryPaths, []);
	assert.equal(success(await restarted.load(profileId)).revision, 4);
});

test("T27: migrates only documented v0 fields and never rewrites a read", async t => {
	const { path, store } = await fixture(t);
	success(await store.commit(profileId, 0, defaults(projection)));
	const file = path(profileId);
	const old = { guozhanPool: { packs: { guozhan_single: true, guozhan_default: false } }, banned: [] };
	await writeProfile(file, old, { schemaVersion: 0 });
	const before = await fs.readFile(file, "utf8");
	const migrated = success(await store.load(profileId));
	assert.equal(migrated.schemaVersion, 1);
	assert.equal(migrated.revision, 3);
	assert.equal(migrated.settings.guozhanPool.packs.guozhan_default, false);
	assert.equal(migrated.settings.guozhanPool.packs.guozhan_buchen_xia, true);
	assert.equal(migrated.settings.guozhanPool.factions.wei, true);
	assert.equal(await fs.readFile(file, "utf8"), before);
	const saved = success(await store.commit(profileId, 3, migrated.settings));
	assert.equal(saved.revision, 4);
	assert.equal(await fs.readFile(file + ".bak", "utf8"), before);
	assert.deepEqual(success(await store.loadBackup(profileId)), migrated);
	await writeProfile(file, { guozhanPool: { packs: { guozhan_single: true, guozhan_buchen_xia: false } } }, { schemaVersion: 0 });
	assert.equal(success(await store.load(profileId)).settings.guozhanPool.packs.guozhan_buchen_xia, false);
	await writeProfile(file, { guozhanPool: { packs: { guozhan_single: "true" } } }, { schemaVersion: 0 });
	rejectsWith(await store.load(profileId), "TYPE", "guozhanPool.packs.guozhan_single");
	await writeProfile(file, old);
	rejectsWith(await store.load(profileId), "UNKNOWN_KEY", "guozhanPool.packs.guozhan_single");
});

test("T27: invalid input and failed preflight leave primary and backup bytes and revisions intact", async t => {
	const { store, options, path } = await fixture(t);
	success(await store.commit(profileId, 0, defaults(projection)));
	const current = success(await store.commit(profileId, 1, defaults(projection)));
	const file = path(profileId);
	const before = await fs.readFile(file, "utf8");
	const backup = await fs.readFile(file + ".bak", "utf8");
	const guarded = createConfigStore({
		...options,
		preflight: async settings => settings.guozhanPool.packs.guozhan_default
			? ok({ effective: settings, restrictions: {} })
			: { ok: false, error: { code: "NO_PAIRS", path: "guozhanPool" } },
	});
	const { settings } = normalize(projection, current.settings, { guozhanPool: { packs: { guozhan_default: false } } });
	rejectsWith(await guarded.commit(profileId, 2, settings), "NO_PAIRS", "guozhanPool");
	rejectsWith(await store.commit(profileId, 2, { ...settings, observeReady: true }), "UNKNOWN_KEY", "observeReady");
	assert.equal(await fs.readFile(file, "utf8"), before);
	assert.equal(await fs.readFile(file + ".bak", "utf8"), backup);
	assert.deepEqual(success(await store.load(profileId)), current);
});

test("T27: damaged, missing-with-backup and future profiles require explicit recovery", async t => {
	const { store, path } = await fixture(t);
	const first = success(await store.commit(profileId, 0, defaults(projection)));
	success(await store.commit(profileId, 1, normalize(projection, first.settings, { choice_num: "8" }).settings));
	const file = path(profileId);
	const backup = await fs.readFile(file + ".bak", "utf8");
	for (const [record, code] of [
		["{", "TYPE"],
		[JSON.stringify({ ...first, schemaVersion: 42 }), "VERSION"],
		[JSON.stringify({ ...first, profileId: "other" }), "VALUE"],
		[JSON.stringify({ ...first, revision: -1 }), "VALUE"],
		[JSON.stringify({ ...first, gameStarted: true }), "UNKNOWN_KEY"],
		[JSON.stringify({ ...first, settings: { banned: ["unknown"] } }), "UNKNOWN_ID"],
	]) {
		await fs.writeFile(file, record);
		rejectsWith(await store.load(profileId), code);
		rejectsWith(await store.commit(profileId, 2, first.settings), code);
		assert.equal(await fs.readFile(file, "utf8"), record);
		assert.equal(await fs.readFile(file + ".bak", "utf8"), backup);
	}
	assert.deepEqual(success(await store.loadBackup(profileId)), first);
	await fs.rename(file, file + ".damaged");
	rejectsWith(await store.load(profileId), "NOT_FOUND", file);
	rejectsWith(await store.commit(profileId, 0, first.settings), "NOT_FOUND", file);
	await fs.copyFile(file + ".bak", file);
	assert.deepEqual(success(await store.load(profileId)), first);
	assert.equal(success(await store.commit(profileId, first.revision, first.settings)).revision, 2);
	await fs.writeFile(file + ".bak", "{");
	rejectsWith(await store.loadBackup(profileId), "TYPE");
});

test("T27/T32: serializes independent stores and rejects duplicate or stale revisions", async t => {
	const { options, path, store } = await fixture(t);
	const current = success(await store.commit(profileId, 0, defaults(projection)));
	const other = createConfigStore({ ...options, configPath: path(profileId) });
	const change = normalize(projection, current.settings, { choice_num: "8" }).settings;
	const [result, conflict] = await Promise.all([
		store.commit(profileId, 1, change),
		other.commit(profileId, 1, defaults(projection)),
	]);
	const committed = success(result.ok ? result : conflict);
	const stale = result.ok ? conflict : result;
	assert.equal(committed.revision, 2);
	assert.equal(rejectsWith(stale, "REVISION_CONFLICT", "expectedRevision").revision, 2);
	assert.equal(rejectsWith(await store.commit(profileId, 1, committed.settings), "REVISION_CONFLICT").revision, 2);
	assert.deepEqual(success(await other.load(profileId)), committed);
	assert.deepEqual(success(await other.loadBackup(profileId)), current);
});

test("T27: permission errors before backup or primary rename preserve the current version", async t => {
	const { store, path, options } = await fixture(t);
	const current = success(await store.commit(profileId, 0, defaults(projection)));
	const file = path(profileId);
	const before = await fs.readFile(file, "utf8");
	for (const denied of [file + ".bak", file]) {
		const failing = createConfigStore({
			...options,
			io: { ...fs, rename: async (source, target) => {
				if (target === denied) throw Object.assign(new Error("simulated permission failure"), { code: "EACCES" });
				await fs.rename(source, target);
			} },
		});
		rejectsWith(await failing.commit(profileId, 1, current.settings), "WRITE_FAILED", file);
		assert.equal(await fs.readFile(file, "utf8"), before);
		assert.deepEqual(success(await store.load(profileId)), current);
		assert.equal((await fs.readdir(dirname(file))).some(name => name.endsWith(".tmp") || name.endsWith(".lock")), false);
	}
	assert.deepEqual(success(await store.loadBackup(profileId)), current);
	assert.equal(success(await store.commit(profileId, 1, current.settings)).revision, 2);
});

test("T26/T27/T32: a live writer excludes another process and can be interrupted safely", { timeout: 10000 }, async t => {
	const { store, path } = await fixture(t);
	const file = path(profileId);
	const current = success(await store.commit(profileId, 0, defaults(projection)));
	const configUrl = new URL("../../../../packages/dedicated-server/config/index.mjs", import.meta.url);
	const samplesUrl = new URL("./samples.mjs", import.meta.url);
	const source = `
		import * as fs from "node:fs/promises";
		import { createConfigStore } from ${JSON.stringify(configUrl.href)};
		import { projection } from ${JSON.stringify(samplesUrl.href)};
		const configPath = process.argv[1];
		const io = { ...fs, rename: async (source, target) => {
			if (target === configPath) {
				process.stdout.write("primary-ready");
				process.stdin.resume();
				await new Promise(resolve => process.stdin.once("end", resolve));
				process.exit(73);
			}
			await fs.rename(source, target);
		} };
		const store = createConfigStore({ configPath, projection, io, preflight: async effective => ({ ok: true, value: { effective, restrictions: {} } }) });
		const loaded = await store.load("default");
		if (loaded.value?.revision !== 1) process.exit(2);
		await store.commit("default", 1, { ...loaded.value.settings, choice_num: "8" });
	`;
	const child = spawn(process.execPath, ["--input-type=module", "-e", source, file], { stdio: ["pipe", "pipe", "inherit"], timeout: 8000 });
	const exited = once(child, "close");
	try {
		const reachedRename = once(child.stdout, "data").then(([chunk]) => chunk.toString());
		assert.equal(await Promise.race([reachedRename, exited]), "primary-ready");
		const locked = rejectsWith(await store.commit(profileId, 1, current.settings), "WRITE_FAILED", file);
		assert.match(locked.message, /locked/);
		child.stdin.end();
		assert.deepEqual(await exited, [73, null]);
	} finally {
		child.kill();
	}
	assert.deepEqual(success(await store.load(profileId)), current);
	assert.deepEqual(success(await store.loadBackup(profileId)), current);
	rejectsWith(await store.commit(profileId, 1, current.settings), "WRITE_FAILED", file);
	// The child has exited, so the operator can clear the abandoned lock.
	await fs.rmdir(file + ".lock");
	assert.equal(success(await store.commit(profileId, 1, current.settings)).revision, 2);
});
