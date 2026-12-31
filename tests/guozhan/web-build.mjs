import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFile, writeFile, readdir, mkdir, rm } from "node:fs/promises";
import { relative, resolve, join, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { isDeepStrictEqual } from "node:util";

const root = "dist/web";
const manifest = "dist/guozhan-build.json";
const git = (...args) => execFileSync("git", args, { encoding: "utf8", maxBuffer: 64 << 20 });
const digest = bytes => createHash("sha256").update(bytes).digest("hex");

async function inputs() {
	// Include staged changes, modifications to tracked files, and new source
	// files even when the developer edits the same dirty file twice.
	const changed = git("diff", "--name-only", "-z", "--no-renames", "--no-ext-diff", "HEAD").split("\0").filter(Boolean);
	const added = git("ls-files", "-o", "--exclude-standard", "-z").split("\0").filter(Boolean);
	const workspace = createHash("sha256");
	for (const file of [...changed, ...added].sort()) {
		const bytes = await readFile(file).catch(error => {
			if (error.code === "ENOENT") return null;
			throw error;
		});
		workspace.update(JSON.stringify([file, bytes && digest(bytes)]));
	}
	return {
		commit: git("rev-parse", "HEAD").trim(), workspace: workspace.digest("hex"),
		lock: digest(await readFile("pnpm-lock.yaml")), node: process.version,
		pnpm: execFileSync(process.execPath, [process.env.npm_execpath, "--version"], { encoding: "utf8" }).trim(),
		platform: process.platform, arch: process.arch, command: "pnpm build:web",
		env: digest(JSON.stringify(Object.entries(process.env).filter(([key]) =>
			/^(VITE_|NONAME_|NODE_ENV$|NODE_OPTIONS$|CI$|TZ$)/i.test(key)).sort())),
	};
}

export async function fingerprint(dir) {
	const entries = await readdir(dir, { recursive: true, withFileTypes: true });
	const files = entries.filter(entry => !entry.isDirectory()).map(entry => {
		if (!entry.isFile()) throw Error("Unexpected web entry: " + entry.name);
		return join(entry.parentPath, entry.name);
	}).sort();
	const tree = createHash("sha256");
	for (let i = 0; i < files.length; i += 16) {
		const rows = await Promise.all(files.slice(i, i + 16).map(async file =>
			[relative(dir, file).split(sep).join("/"), digest(await readFile(file))]));
		for (const row of rows) tree.update(JSON.stringify(row));
	}
	return { files: files.length, sha256: tree.digest("hex") };
}

export async function verifyWeb(expected, current, dir = root) {
	if (!isDeepStrictEqual(expected.inputs, current)) throw Error("Build inputs changed");
	const version = JSON.parse(await readFile(join(dir, "build-version.json")));
	if (version.commit !== current.commit) throw Error("Wrong web commit");
	const actual = await fingerprint(dir);
	if (!isDeepStrictEqual(expected.artifact, actual)) throw Error("Web digest mismatch");
}

async function prepare() {
	if (!process.env.npm_execpath?.includes("pnpm")) throw Error("Run pnpm test:guozhan:prepare");
	const current = await inputs();
	try {
		await verifyWeb(JSON.parse(await readFile(manifest)), current);
		console.log("Verified dist/web", current.commit);
		return;
	} catch (error) {
		console.log("Rebuilding dist/web", error.message);
	}
	await rm(manifest, { force: true });
	execFileSync(process.execPath, [process.env.npm_execpath, "build:web"], { stdio: "inherit" });
	const version = JSON.parse(await readFile(join(root, "build-version.json")));
	const artifact = await fingerprint(root);
	if (version.commit !== current.commit || !isDeepStrictEqual(current, await inputs())) throw Error("Workspace changed during build");
	await writeFile(manifest, JSON.stringify({ inputs: current, artifact }, null, 2));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
	const lock = "dist/.guozhan-prepare";
	await mkdir("dist", { recursive: true });
	await mkdir(lock);
	try {
		await prepare();
	} finally {
		await rm(lock, { recursive: true });
	}
}
