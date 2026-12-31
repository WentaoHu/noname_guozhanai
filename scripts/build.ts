import { spawnSync } from "node:child_process";
import { execPath } from "node:process";
import fs from "node:fs/promises";
import path from "node:path";

const staticWeb = process.argv.includes("--static-web");
const output = staticWeb ? "dist/web" : "dist";

const pnpmExecPath = process.env.npm_execpath;
const useCurrentPnpm = pnpmExecPath?.toLowerCase().includes("pnpm");
const command = useCurrentPnpm ? execPath : "pnpm";
const baseArgs = useCurrentPnpm && pnpmExecPath ? [pnpmExecPath] : [];

function runPnpm(...args: string[]) {
	const result = spawnSync(command, [...baseArgs, ...args], {
		stdio: "inherit",
		env: { ...process.env, NONAME_STATIC_WEB: staticWeb ? "1" : "0" },
	});
	if (result.error) throw result.error;
	if (result.status) process.exit(result.status);
}

if (staticWeb) {
	runPnpm("-F", "noname", "build");
} else {
	runPnpm("-F", "noname...", "build");
	runPnpm("-F", "./packages/extension/**", "build");
}

await fs.rm(output, { recursive: true, force: true });
await fs.mkdir(output, { recursive: true });

const copy = (source: string, destination = source) =>
	fs.cp(source, path.join(output, destination), { recursive: true });

async function copyWebImages() {
	const portraits = await fs.readdir("apps/core/image/guozhan/character");
	const dedicated = new Set(portraits.map(file => path.parse(file).name));
	const sharedPortraits = path.resolve("apps/core/image/character");
	const legacyCardFaces = path.resolve("apps/core/image/guozhan/card");
	const guozhanNames = new Set<string>();
	const sources = await fs.readdir("apps/core/mode/guozhan", { recursive: true });
	for (const file of sources.filter(file => file.endsWith(".js"))) {
		const content = await fs.readFile(path.join("apps/core/mode/guozhan", file), "utf8");
		// 立绘文件名可能含带声调的拼音（如孙秀），保留原图名，避免被下方的 ASCII ID 扫描截断。
		for (const portrait of content.matchAll(/"image\/character\/([^"/]+)\.jpg"/g)) guozhanNames.add(portrait[1]);
		for (const name of content.matchAll(/\b[a-z][a-z_\d]+\b/g)) {
			// 有国战专属立绘的 ID 不再推导共用图库中的旧文件名。
			if (dedicated.has(name[0]) || name[0].startsWith("gz_bq_")) continue;
			guozhanNames.add(name[0]);
			if (name[0].startsWith("gz_")) {
				// Some rosters derive the default portrait by dropping their namespace.
				const parts = name[0].split("_");
				for (let i = 1; i < parts.length; i++) {
					guozhanNames.add(parts.slice(i).join("_"));
				}
			}
		}
	}

	await fs.cp("apps/core/image", path.join(output, "image"), {
		recursive: true,
		filter(source) {
			const sourcePath = path.resolve(source);
			if (sourcePath === legacyCardFaces) return false;
			if (path.dirname(sourcePath) !== sharedPortraits) return true;
			const name = path.parse(source).name;
			// 暗置武将和立绘缺失时，引擎按性别动态拼接默认剪影路径。
			if (name.startsWith("default_silhouette_")) return true;
			if (dedicated.has(name)) return false;
			return name.startsWith("gz_") || name.startsWith("shibing") || guozhanNames.has(name);
		},
	});
}

console.log("合并打包结果");
await Promise.all([
	copy("apps/core/dist", "."),
	copy(staticWeb ? "assets/guozhan/audio" : "apps/core/audio", "audio"),
	staticWeb ? copyWebImages() : copy("apps/core/image", "image"),
	...(staticWeb ? [copy("apps/mobile/icon.png", "icon.png")] : [copy("apps/core/extension", "extension")]),
	copy("docs"),
	copy(".nomedia"),
	copy("LICENSE"),
	copy("README.md"),
]);

if (staticWeb) {
	const directories: Record<string, [string[], string[]]> = {};

	async function indexDirectory(directory: string) {
		const entries = await fs.readdir(path.join(output, directory), { withFileTypes: true });
		const folders = entries.filter(entry => entry.isDirectory() && !entry.name.startsWith(".")).map(entry => entry.name);
		const files = entries.filter(entry => entry.isFile() && !entry.name.startsWith(".")).map(entry => entry.name);
		directories[directory] = [folders, files];
		await Promise.all(folders.map(folder => indexDirectory(directory ? `${directory}/${folder}` : folder)));
	}

	await indexDirectory("");

	// 通用资源清单还包含归档武将的立绘和配音。静态网页只发布实际打包的条目。
	const manifest = path.join(output, "game", "asset.json");
	const assets: string[] = JSON.parse(await fs.readFile(manifest, "utf8"));
	const files = new Set(Object.entries(directories).flatMap(([dir, [, names]]) => names.map(name => path.posix.join(dir, name))));
	const published = [...new Set(assets.filter(file => files.has(file)))];
	await fs.writeFile(manifest, JSON.stringify(published, null, "\t"));
	await fs.writeFile(path.join(output, "web-files.json"), JSON.stringify(directories));
}
