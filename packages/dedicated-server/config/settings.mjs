// The F1 projection supplies all field, enum and catalog definitions.
export function configError(code, path, message, details = {}) {
	return Object.assign(new Error(message ?? `${code}: ${path}`), { code, path, ...details });
}

export function failure(error) {
	if (!error.path || !error.code) throw error;
	const { code, path, message, allowed, revision } = error;
	return { ok: false, error: { code, path, message, ...(allowed === undefined ? {} : { allowed }), ...(revision === undefined ? {} : { revision }) } };
}

export function isRecord(value) {
	return value !== null && typeof value === "object" && [Object.prototype, null].includes(Object.getPrototypeOf(value));
}

const reservedKeys = new Set(["__proto__", "constructor", "prototype"]);

function checkField(projection, path, field, value) {
	if (!field.writable) throw configError("READ_ONLY", path);
	if (field.type === "string[]") {
		if (!Array.isArray(value)) throw configError("TYPE", path);
		const catalog = projection.catalogs[field.catalog];
		const checked = [];
		for (let index = 0; index < value.length; index++) {
			const item = Object.getOwnPropertyDescriptor(value, index);
			const id = item?.value;
			const itemPath = `${path}.${index}`;
			if (typeof id !== "string") throw configError("TYPE", itemPath);
			if (!catalog.includes(id)) throw configError("UNKNOWN_ID", itemPath, undefined, { allowed: [...catalog] });
			checked.push(id);
		}
		return checked;
	}
	if (typeof value !== field.type) throw configError("TYPE", path);
	if (field.values && !field.values.includes(value)) {
		throw configError("VALUE", path, undefined, { allowed: [...field.values] });
	}
	return value;
}

function applyLayer(projection, target, source, leaves, path = "") {
	if (!isRecord(source)) throw configError("TYPE", path || "settings");
	for (const key of Reflect.ownKeys(source)) {
		const fieldPath = path ? `${path}.${String(key)}` : String(key);
		const property = Object.getOwnPropertyDescriptor(source, key);
		if (typeof key !== "string" || key.includes(".") || reservedKeys.has(key)) throw configError("UNKNOWN_KEY", fieldPath);
		if (!property.enumerable || !Object.hasOwn(property, "value")) throw configError("TYPE", fieldPath);
		if (Object.hasOwn(projection.fields, fieldPath)) {
			target[key] = checkField(projection, fieldPath, projection.fields[fieldPath], property.value);
			leaves?.add(fieldPath);
		} else {
			if (!Object.keys(projection.fields).some(field => field.startsWith(fieldPath + "."))) {
				throw configError("UNKNOWN_KEY", fieldPath);
			}
			target[key] ??= {};
			applyLayer(projection, target[key], property.value, leaves, fieldPath);
		}
	}
}

export function defaults(projection) {
	const settings = {};
	applyLayer(projection, settings, projection.defaults);
	return settings;
}

export function normalize(projection, file = {}, patch = {}) {
	const settings = defaults(projection);
	const temporaryPaths = new Set();
	applyLayer(projection, settings, file);
	applyLayer(projection, settings, patch, temporaryPaths);
	return { settings, temporaryPaths: [...temporaryPaths] };
}

// The settings transport names only explicitly edited leaves.
export function settingsPatch(projection, changes) {
	if (!isRecord(changes)) throw configError("TYPE", "changes");
	const patch = {};
	for (const path of Reflect.ownKeys(changes)) {
		if (typeof path !== "string" || !Object.hasOwn(projection.fields, path)) {
			throw configError("UNKNOWN_KEY", String(path));
		}
		const property = Object.getOwnPropertyDescriptor(changes, path);
		if (!property.enumerable || !Object.hasOwn(property, "value")) throw configError("TYPE", path);
		const keys = path.split(".");
		const leaf = keys.pop();
		const parent = keys.reduce((target, key) => target[key] ??= {}, patch);
		parent[leaf] = checkField(projection, path, projection.fields[path], property.value);
	}
	return patch;
}

// F3 handles argv and CSV parsing. This helper only expands already split pack names.
export function expandPacks(projection, names) {
	if (!Array.isArray(names)) throw configError("TYPE", "--packs");
	if (!names.length) throw configError("EMPTY_LIST", "--packs");
	const packs = {};
	for (const name of names) {
		if (name === "") throw configError("EMPTY_MEMBER", "--packs");
		if (typeof name !== "string" || !Object.hasOwn(projection.aliases, name)) {
			throw configError("UNKNOWN_ID", "--packs", undefined, { allowed: Object.keys(projection.aliases) });
		}
		for (const id of projection.aliases[name]) packs[id] = true;
	}
	return packs;
}

export function checkSettings(projection, settings) {
	const required = new Set();
	applyLayer(projection, {}, projection.defaults, required);
	const supplied = new Set();
	const checked = {};
	applyLayer(projection, checked, settings, supplied);
	for (const path of required) {
		if (!supplied.has(path)) throw configError("TYPE", path, `Missing setting: ${path}`);
	}
	return checked;
}

export async function validate(projection, settings, preflight) {
	try {
		// Give the engine a copy so effective values cannot mutate saved preferences.
		return await preflight(checkSettings(projection, settings));
	} catch (error) {
		return failure(error);
	}
}
