import { homedir } from "node:os";
import path from "node:path";
import process from "node:process";
import { configError } from "./settings.mjs";

export function checkProfileId(profileId) {
	// Keep logical IDs portable and avoid collisions on case-insensitive filesystems.
	if (typeof profileId !== "string" || !/^[a-z0-9][a-z0-9_-]{0,63}$/.test(profileId)
		|| /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/.test(profileId)) {
		throw configError("VALUE", "profileId");
	}
}

export function resolveProfilePath(profileId = "default", {
	configPath, cwd = process.cwd(), platform = process.platform, env = process.env, home = homedir(),
} = {}) {
	checkProfileId(profileId);
	const paths = platform === "win32" ? path.win32 : path.posix;
	if (configPath !== undefined) {
		if (typeof configPath !== "string" || !configPath.trim() || configPath.includes("\0")) {
			throw configError("VALUE", "--config");
		}
		const file = paths.resolve(cwd, configPath);
		if (/\.(bak|lock)$/i.test(file)) throw configError("VALUE", "--config", "Reserved profile sidecar suffix");
		return file;
	}
	const localAppData = env.LOCALAPPDATA;
	const xdgDataHome = env.XDG_DATA_HOME;
	const directory = platform === "win32"
		? paths.join(localAppData && paths.isAbsolute(localAppData) ? localAppData : paths.join(home, "AppData", "Local"), "NonameGuozhan")
		: platform === "darwin"
			? paths.join(home, "Library", "Application Support", "NonameGuozhan")
			: paths.join(xdgDataHome && paths.isAbsolute(xdgDataHome) ? xdgDataHome : paths.join(home, ".local", "share"), "noname-guozhan");
	return paths.join(directory, "dedicated-server", "profiles", `${profileId}.json`);
}
