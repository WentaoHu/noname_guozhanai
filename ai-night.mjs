// Run from the repository root: node ai-night.mjs
import { execFileSync } from "node:child_process";
import { existsSync, writeFileSync, mkdirSync, unlinkSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL(".", import.meta.url));
process.chdir(root);
const dir = "test-results/common-loop";
const cli = "tests/guozhan/common-loop.mjs";
const env = { ...process.env };
function run(command, args) {
	// Arguments for the Windows shell are fixed literals, never file paths
	// from the operator. Node commands always run without shell expansion.
	execFileSync(command, args, { stdio: "inherit", env, shell: process.platform === "win32" && command !== process.execPath });
}
function prepare() {
	if (Number(process.versions.node.split(".")[0]) < 24) throw Error("请先安装 Node.js 24 或更新版本。");
	if (existsSync(dir + "/ready.json")) return;
	if (existsSync(dir + "/reference")) throw Error("上次采集不完整，请保留现场交 Codex 排查。");
	let local = false;
	try {
		local = execFileSync("pnpm", ["--version"], { encoding: "utf8", shell: process.platform === "win32" }).startsWith("10.");
	} catch { /* npm can supply the repository's pinned pnpm. */ }
	const pnpm = (...args) => local ? run("pnpm", args) : run("npx", ["--yes", "pnpm@10.32.1", ...args]);
	console.log("首次准备国战网页和测试依赖，请保持电脑唤醒。");
	pnpm("--filter", ".", "--filter", "noname...", "--filter", "@noname/server", "install", "--frozen-lockfile");
	pnpm("build:web");
}
mkdirSync(dir, { recursive: true });
const lock = dir + "/LAUNCHING";
writeFileSync(lock, String(process.pid), { flag: "wx" });
try {
	prepare();
	run(process.execPath, [cli, "--run", "--dir", dir, "--parallel", env.COMMON_AI_PARALLEL || "3"]);
	run(process.execPath, [cli, "--verify", "--dir", dir]);
	const text = "请让Codex校验 " + resolve(".") + " 仓库里的结果。请在该仓库执行 node " + cli +
		" --verify --dir " + dir + "，只读复算 " + dir + " 下的全部轮次和 morning.md，用大白话说明继承了什么、哪些决策进步或退步、哪些仍未解决，区分开发与复核。不要重跑、改权重或发布。";
	writeFileSync(dir + "/给Codex.txt", text + "\n");
	console.log("\n校验通过。复制下面这段话给能访问本机仓库的 Codex（也已保存到 " + dir + "/给Codex.txt）\n\n" + text);
} catch (error) {
	console.error(error.message);
	console.error("本次未完成。请让Codex校验 " + resolve(".") + " 仓库里的 " + dir + "，保留原始记录，先诊断失败原因。");
	process.exitCode = 1;
} finally { unlinkSync(lock); }
