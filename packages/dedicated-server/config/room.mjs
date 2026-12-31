import { createConfigStore } from "./store.mjs";
import { configError, normalize, validate } from "./settings.mjs";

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

// One instance per stable room/profile. Calls are serialized by the session
// loop. A committed revision is never written again during room retries.
export function createRoomConfig({ projection, preflight, profileId = "default", configPath, patch, saveOnce }) {
	const store = createConfigStore({ projection, preflight, configPath });
	let overlay = patch;
	let pendingSave = saveOnce;
	let savedRevision;
	return {
		async read() {
			let { revision, settings } = unwrap(await store.load(profileId));
			const merged = normalize(projection, settings, overlay);
			settings = merged.settings;
			const verified = unwrap(await validate(projection, settings, preflight));
			let { temporaryPaths } = merged;
			if (pendingSave) {
				({ revision, settings } = unwrap(await store.commit(profileId, revision, settings)));
				savedRevision = revision;
				pendingSave = false;
				overlay = undefined;
				temporaryPaths = [];
			}
			return { profileId, revision, savedRevision, temporaryPaths, settings, ...verified,
				...toEngine(projection, settings, verified.effective) };
		},
	};
}

export function applicationError(room, path, cause) {
	const committed = room.savedRevision === room.revision ? "已保存版本 " + room.revision + "，未生效。" : "";
	return configError("APPLY_FAILED", path, committed + "主机未确认配置，已阻止开局。请停服检查网页版本和配置，必要时恢复备份。",
		{ revision: room.revision, cause });
}
