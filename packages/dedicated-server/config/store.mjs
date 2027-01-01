import { randomUUID } from "node:crypto";
import * as fs from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import process from "node:process";
import { resolveProfilePath } from "./paths.mjs";
import { checkSettings, configError, defaults, failure, isRecord, normalize, validate } from "./settings.mjs";

const schemaVersion = 1;
const envelopeKeys = new Set(["schemaVersion", "profileId", "revision", "settings"]);
const pendingWrites = new Map();

function snapshot(profileId, revision, settings) {
	return { schemaVersion, profileId, revision, settings };
}

function migrateSettings(version, settings) {
	if (version === schemaVersion) return settings;
	// v0 used the engine's legacy name for 不臣·下. An explicit new key wins.
	const packs = settings?.guozhanPool?.packs;
	if (!isRecord(packs) || !Object.hasOwn(packs, "guozhan_single")) return settings;
	const { guozhan_single: legacy, ...canonical } = packs;
	if (typeof legacy !== "boolean") throw configError("TYPE", "guozhanPool.packs.guozhan_single");
	if (!Object.hasOwn(canonical, "guozhan_buchen_xia")) canonical.guozhan_buchen_xia = legacy;
	return { ...settings, guozhanPool: { ...settings.guozhanPool, packs: canonical } };
}

function decode(projection, profileId, bytes, file) {
	let record;
	try {
		record = JSON.parse(bytes);
	} catch {
		throw configError("TYPE", file, `Invalid JSON: ${file}`);
	}
	if (!isRecord(record)) throw configError("TYPE", file);
	const version = record.schemaVersion;
	if (version !== 0 && version !== schemaVersion) {
		throw configError("VERSION", "schemaVersion", undefined, { allowed: [0, schemaVersion] });
	}
	for (const key of Object.keys(record)) {
		if (!envelopeKeys.has(key)) throw configError("UNKNOWN_KEY", key);
	}
	if (record.profileId !== profileId) throw configError("VALUE", "profileId", undefined, { allowed: [profileId] });
	if (!Number.isSafeInteger(record.revision) || record.revision < 0) throw configError("VALUE", "revision");
	if (!isRecord(record.settings)) throw configError("TYPE", "settings");
	const { settings } = normalize(projection, migrateSettings(version, record.settings));
	return snapshot(profileId, record.revision, settings);
}

function ioError(file, error) {
	if (error.path && error.code && !error.syscall) return error;
	return configError("WRITE_FAILED", file, `${file}: ${error.code ?? error.message}`);
}

async function fileInfo(io, file) {
	try {
		return await io.lstat(file);
	} catch (error) {
		if (error.code !== "ENOENT") throw error;
		return null;
	}
}

async function atomicWrite(io, file, contents) {
	const temp = join(dirname(file), `.noname-profile-${randomUUID()}.tmp`);
	const handle = await io.open(temp, "wx", 0o600);
	try {
		try {
			await handle.writeFile(contents);
			await handle.sync();
		} finally {
			await handle.close();
		}
		await io.rename(temp, file);
	} finally {
		await io.unlink(temp).catch(() => {});
	}
}

async function syncDirectory(io, directory) {
	// Some platforms/filesystems do not support directory fsync.
	try {
		const handle = await io.open(directory, "r");
		try {
			await handle.sync();
		} finally {
			await handle.close();
		}
	} catch {
		// The file was synced before rename. Directory sync is best effort.
	}
}

async function enqueue(file, write) {
	const previous = pendingWrites.get(file) ?? Promise.resolve();
	const pending = previous.catch(() => {}).then(write);
	pendingWrites.set(file, pending);
	try {
		return await pending;
	} finally {
		if (pendingWrites.get(file) === pending) pendingWrites.delete(file);
	}
}

export function createConfigStore({ projection, preflight, configPath, cwd = process.cwd(), io = fs, ...pathOptions }) {
	if (typeof preflight !== "function") throw new TypeError("A configuration preflight function is required");
	const explicit = configPath !== undefined;
	const location = profileId => resolveProfilePath(profileId, { ...pathOptions, configPath, cwd });

	async function checkRules(settings) {
		const result = await validate(projection, settings, preflight);
		if (!result.ok) throw configError(result.error.code, result.error.path, result.error.message, {
			allowed: result.error.allowed,
		});
	}

	async function read(file, profileId, { initialize = false, backup = false } = {}) {
		const info = await fileInfo(io, file);
		if (!info) {
			if (initialize && !await fileInfo(io, file + ".bak")) {
				const value = snapshot(profileId, 0, defaults(projection));
				await checkRules(value.settings);
				return { value };
			}
			throw configError("NOT_FOUND", file, initialize
				? `Profile is missing and a backup exists: ${file}.bak. Verify it with loadBackup before restoring.`
				: `Profile is missing: ${file}. Create it from a valid profile example or select the correct file.`);
		}
		try {
			if (!info.isFile() || info.nlink !== 1) throw configError("TYPE", file, "Expected a regular profile file without symlinks or hard links");
			const bytes = await io.readFile(file, "utf8");
			const value = decode(projection, profileId, bytes, file);
			await checkRules(value.settings);
			return { bytes, value };
		} catch (error) {
			const detail = ioError(file, error);
			const guidance = backup ? "" : " For recovery, verify the backup with loadBackup.";
			throw configError(detail.code, detail.path, `${file}: ${detail.message}.${guidance}`, { allowed: detail.allowed });
		}
	}

	async function loadFile(profileId, backup) {
		let file;
		try {
			file = location(profileId) + (backup ? ".bak" : "");
			const { value } = await read(file, profileId, { initialize: !backup && !explicit, backup });
			return { ok: true, value };
		} catch (error) {
			return failure(ioError(file, error));
		}
	}

	async function commit(profileId, expectedRevision, settings) {
		let file;
		try {
			file = location(profileId);
			const checked = checkSettings(projection, settings);
			if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0) throw configError("VALUE", "expectedRevision");
			const parent = dirname(file);
			if (!explicit) await io.mkdir(parent, { recursive: true, mode: 0o700 });
			try {
				file = join(await io.realpath(parent), basename(file));
			} catch (error) {
				if (explicit && error.code === "ENOENT") {
					throw configError("NOT_FOUND", file, `Profile directory is missing: ${parent}. Select an existing profile.`);
				}
				throw error;
			}

			return await enqueue(file, async () => {
				const lock = file + ".lock";
				try {
					await io.mkdir(lock, { mode: 0o700 });
				} catch (error) {
					if (error.code !== "EEXIST") throw error;
					throw configError("WRITE_FAILED", file, `Profile is locked: ${lock}`);
				}
				try {
					const current = await read(file, profileId, { initialize: !explicit });
					const { revision } = current.value;
					if (revision !== expectedRevision) {
						throw configError("REVISION_CONFLICT", "expectedRevision", undefined, { revision });
					}
					if (revision === Number.MAX_SAFE_INTEGER) throw configError("VALUE", "revision", "Revision limit reached");
					await checkRules(checked);
					const value = snapshot(profileId, revision + 1, checked);
					if (current.bytes !== undefined) {
						await atomicWrite(io, file + ".bak", current.bytes);
						await syncDirectory(io, dirname(file));
					}
					await atomicWrite(io, file, JSON.stringify(value, null, 2) + "\n");
					await syncDirectory(io, dirname(file));
					return { ok: true, value };
				} finally {
					// A cleanup failure after rename must not turn a committed revision into a reported failure.
					await io.rmdir(lock).catch(() => {});
				}
			});
		} catch (error) {
			return failure(ioError(file, error));
		}
	}

	return {
		load: profileId => loadFile(profileId, false),
		loadBackup: profileId => loadFile(profileId, true),
		commit,
	};
}
