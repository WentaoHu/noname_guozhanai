import { createConfigStore } from "./store.mjs";
import { configError, failure, normalize, settingsPatch, validate } from "./settings.mjs";

function valueAt(object, path) {
	return path.split(".").reduce((value, key) => value?.[key], object);
}

export function toEngine(projection, settings, effective) {
	const config = { player_number: "8" };
	const apply = {};
	for (const [path, field] of Object.entries(projection.fields)) {
		if (!field.writable) continue;
		const key = path.split(".")[0];
		config[key] ??= effective[key];
		apply[path] = field.apply;
	}
	return { config: globalThis.structuredClone(config), apply };
}

export function roomApplyMode(previous, next) {
	return Object.entries(next.apply).some(([path, mode]) => mode === "rebuild" &&
		JSON.stringify(valueAt(previous.settings, path)) !== JSON.stringify(valueAt(next.settings, path)))
		? "rejoinRequired" : "applied";
}

function unwrap(result) {
	if (result.ok) return result.value;
	const { code, path, message, ...details } = result.error;
	throw configError(code, path, message, details);
}

// One instance per stable room/profile. The Session serializes its mutations.
export function createRoomConfig({ projection, preflight, profileId = "default", configPath, patch, saveOnce }) {
	const store = createConfigStore({ projection, preflight, configPath });
	let overlay = patch;
	let pendingSave = saveOnce;
	let savedRevision;
	function snapshot(revision, { settings, temporaryPaths }, verified) {
		return { profileId, revision, savedRevision, temporaryPaths, settings, ...verified,
			...toEngine(projection, settings, verified.effective) };
	}
	return {
		async read() {
			let { revision, settings } = unwrap(await store.load(profileId));
			let merged = normalize(projection, settings, overlay);
			const verified = unwrap(await validate(projection, merged.settings, preflight));
			if (pendingSave) {
				({ revision, settings } = unwrap(await store.commit(profileId, revision, merged.settings)));
				savedRevision = revision;
				pendingSave = false;
				overlay = undefined;
				merged = { settings, temporaryPaths: [] };
			}
			return snapshot(revision, merged, verified);
		},
		async commit(expectedRevision, changes) {
			try {
				const edited = settingsPatch(projection, changes);
				const { revision, settings } = unwrap(await store.load(profileId));
				if (revision !== expectedRevision) throw configError("REVISION_CONFLICT", "baseRevision", undefined, { revision });
				const current = normalize(projection, settings, overlay);
				const nextOverlay = settingsPatch(projection, Object.fromEntries(current.temporaryPaths
					.filter(path => !Object.hasOwn(changes, path)).map(path => [path, valueAt(current.settings, path)])));
				const persisted = normalize(projection, settings, edited).settings;
				const merged = normalize(projection, persisted, nextOverlay);
				const verified = unwrap(await validate(projection, merged.settings, preflight));
				const saved = unwrap(await store.commit(profileId, expectedRevision, persisted));
				savedRevision = saved.revision;
				overlay = nextOverlay;
				return { ok: true, value: snapshot(savedRevision, merged, verified) };
			} catch (error) {
				return failure(error);
			}
		},
	};
}

export function applicationError(room, path, cause) {
	const committed = room.savedRevision === room.revision ? "已保存版本 " + room.revision + "，未生效。" : "";
	return configError("APPLY_FAILED", path, committed + "主机未确认配置，已阻止开局。请停服检查网页版本和配置，必要时恢复备份。",
		{ revision: room.revision, cause });
}
