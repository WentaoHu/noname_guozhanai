import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";
import { main, dedicated, stop, until, freePair } from "./fixtures/services.mjs";

const modes = [
	"self-test", "legacy-test", "lan-test", "three-test", "early-test", "idle-test",
	"disconnect-test", "stop-test", "isolation-test", "conflict-test",
];
const options = Object.fromEntries(modes.map(key => [key, { type: "boolean" }]));
const scope = {
	services: new Set(), clients: new Set(), stage: "检查入口", seats: [],
	wait: (read, label, timeout) => until(read, label, timeout, scope.signal),
	async stop(service) {
		await stop(service);
		scope.services.delete(service);
	},
};

function diagnostic(error) {
	console.error("失败阶段", scope.stage, "座位", scope.seats);
	for (const { trace, child, web, lobby, stderrLines, startupErrors } of scope.services) {
		console.error("PID", child.pid, "端口", web, lobby, "stderr 行数", stderrLines,
			"最近事件", trace?.events.slice(-8) ?? []);
		if (startupErrors.length) console.error(startupErrors.join("\n"));
	}
	for (const { config, stage, last, report } of scope.clients) {
		console.error(config.name, config.lobby, stage, last ?? {});
		if (report.rawExceptionStack) console.error(report.rawExceptionStack);
	}
	console.error(error.stack);
	process.exitCode = 1;
}

async function execute(mode) {
	const controller = new AbortController();
	scope.signal = controller.signal;
	scope.abort = error => controller.abort(error);
	const interrupt = () => scope.abort(Error("用户中断"));
	process.once("SIGINT", interrupt);
	process.once("SIGTERM", interrupt);
	const timer = setTimeout(() => scope.abort(Error("专项总超时")), 3600000);
	const interrupted = new Promise((_, reject) => {
		scope.signal.addEventListener("abort", () => reject(scope.signal.reason), { once: true });
	});
	try {
		await Promise.race([scenario(mode), interrupted]);
	} catch (error) {
		diagnostic(error);
	} finally {
		clearTimeout(timer);
		scope.abort(Error("清理"));
		const cleanup = await Promise.allSettled(Array.from(scope.services, stop));
		cleanup.push(...await Promise.allSettled([scope.browser?.close()]));
		for (const item of cleanup) {
			if (item.status !== "rejected") continue;
			if (process.exitCode) console.error("清理失败", item.reason.stack);
			else diagnostic(item.reason);
		}
		process.removeListener("SIGINT", interrupt);
		process.removeListener("SIGTERM", interrupt);
	}
	if (!process.exitCode) console.log("浏览器专项完成", mode, process.platform, process.version);
}

async function scenario(mode) {
	const { launchBrowser } = await import("../harness/browser.mjs");
	const { rounds, three, dual, early, interrupt, idle, conflict, disconnect } = await import("./fixtures/games.mjs");
	scope.stage = mode;
	scope.browser = await launchBrowser();
	if (scope.signal.aborted) {
		await scope.browser.close();
		scope.signal.throwIfAborted();
	}
	console.log(process.platform, process.version, "Chromium", scope.browser.version());
	if (mode === "legacy-test" || mode === "isolation-test") {
		for (const stopOld of [false, true]) {
			scope.stage = mode + (stopOld ? " 停第一实例" : " 停第二实例");
			await dual(scope, stopOld, mode === "legacy-test");
		}
		return;
	}
	if (mode === "three-test") return three(scope, await dedicated(scope, 3));
	if (mode === "conflict-test") return conflict(scope);
	if (mode === "stop-test") {
		const ports = await freePair();
		for (const phase of ["waiting", "playing", "rebuilding"]) {
			scope.stage = "T12 " + phase;
			await interrupt(scope, await dedicated(scope, 3, ports), phase);
		}
		await scope.stop(await dedicated(scope, 2, ports));
		return;
	}
	const service = await dedicated(scope);
	if (mode === "lan-test") return rounds(scope, service);
	if (mode === "disconnect-test") return disconnect(scope, service);
	if (mode === "idle-test") return idle(scope, service);
	if (mode === "early-test") return early(scope, service);
	throw Error("无法识别的验收方式 " + mode);
}

try {
	const { tokens } = parseArgs({ options, tokens: true });
	assert.ok(tokens.length === 1 && tokens[0].kind === "option", "请选择一种验收方式");
	const mode = tokens[0].name;
	if (mode === "self-test") {
		console.log("仅自测，真实双客机和双手机未运行");
		const result = spawnSync(process.execPath, ["--test", fileURLToPath(new URL("./e2e.test.mjs", import.meta.url))], {
			stdio: "inherit", timeout: 30000,
		});
		if (result.error) throw result.error;
		process.exitCode = result.status ?? 1;
	} else if (mode !== "legacy-test" && !existsSync(main)) {
		console.error("未运行，缺少 DS-01E 正式入口", main);
		process.exitCode = 2;
	} else {
		await execute(mode);
	}
} catch (error) {
	diagnostic(error);
}
