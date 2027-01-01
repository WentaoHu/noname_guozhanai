// Run from the repository root: node ai-night.mjs
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync, mkdirSync, unlinkSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { guide } from "./tests/guozhan/loop/guide.mjs";
import { summarize } from "./tests/guozhan/loop/summary.mjs";
import { panels } from "./tests/guozhan/loop/bank.mjs";
import { pack, unpackAndCheck } from "./tests/guozhan/loop/portable.mjs";

const all = process.argv.length === 3 && process.argv[2] === "--five";
if (process.argv.includes("--hours") || process.argv.includes("--check-v3")) {
	const args = process.argv.slice(2);
	await (await import("./tests/guozhan/loop3/night.mjs")).main(args);
	const { morning, publishLocal } = await import("./tests/guozhan/loop3/morning.mjs");
	if (args.includes("--check-v3")) {
		const { offline } = await import("./tests/guozhan/loop3/night.mjs");
		console.log(morning(await offline(args[1])));
	} else {
		const { parseArgs } = await import("node:util");
		const str = { type:"string" };
		const { values } = parseArgs({ args,options:{ hours:str,dir:str,profile:str,rounds:str } });
		const dir = values.dir ?? "test-results/loop3-"+(values.profile ?? "legacy");
		await publishLocal(resolve(dir,"Codex-results.json"));
	}
}
else if (process.argv.length === 3 && process.argv[2] === "--book") console.log(guide());
else if (process.argv.length > 2 && !all) {
	if (process.argv.length !== 4 || process.argv[2] !== "--check") throw Error("Usage: node ai-night.mjs [--five | --book | --check FILE]");
	const file = JSON.parse(readFileSync(process.argv[3], "utf8"));
	const { night: n, markdown } = unpackAndCheck(file);
	console.log("离线校验通过，完整轮数", n, markdown);
	for (const [name, body] of Object.entries(file.files)) if (name.endsWith("/morning.md")) console.log(body);
	process.exitCode = 0;
} else launch();

function launch() {
	const root = fileURLToPath(new URL(".", import.meta.url));
	process.chdir(root);
	const dir = "test-results/common-loop-v22";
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
		const scan = dir + "/parameter-scan.json";
		if (!existsSync(scan)) run(process.execPath, ["tests/guozhan/loop/scan.mjs", scan]);
		writeFileSync(dir + "/1000题和公式.md", guide());
		const portable = dir + "/Codex-results.json";
		let result;
		do {
			// Each run starts from disk in a new process, even in unattended mode.
			run(process.execPath, [cli, "--run", "--dir", dir, "--parallel", env.COMMON_AI_PARALLEL || "3"]);
			result = summarize(dir);
			writeFileSync(dir + "/晨报.md", result.markdown);
			writeFileSync(portable, JSON.stringify(pack(dir)));
		} while (all && result.night < panels.length);
		console.log("完整轮数", result.night, "汇总见", resolve(dir, "晨报.md"));
		console.log("如果 Codex 在另一台机器，请同时附上 " + resolve(portable));
		const text = "请让Codex校验 " + resolve(".") + " 仓库里的结果。请在该仓库执行 node " + cli +
			" --verify --dir " + dir + "，只读复算 " + dir + " 下的全部轮次、晨报.md 和各轮 morning.md，用大白话说明继承了什么、哪些决策进步或退步、哪些仍未解决，分别列出普通牌、雄异、驰援、骁逆的开发与复核成绩。若无法读取本机，请在同版仓库用 node ai-night.mjs --check 加上附件 Codex-results.json 的路径离线校验。不要重跑、改权重或发布。";
		writeFileSync(dir + "/给Codex.txt", text + "\n");
		console.log("\nV2.2 校验通过。复制下面这段话给能访问本机仓库的 Codex（也已保存到 " + dir + "/给Codex.txt）\n\n" + text);
	} catch (error) {
		console.error(error.message);
		console.error("本次未完成。请让Codex校验 " + resolve(".") + " 仓库里的 " + dir + "，保留原始记录，先诊断失败原因。");
		process.exitCode = 1;
	} finally { unlinkSync(lock); }
}
