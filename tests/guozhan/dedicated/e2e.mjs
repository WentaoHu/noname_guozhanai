import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";
import { main, dedicated, stop, until, freePair } from "./fixtures/services.mjs";

const modes = ["self-test", "legacy-test", "lan-test", "early-test", "idle-test", "disconnect-test", "stop-test", "isolation-test", "conflict-test"];
const options = Object.fromEntries(modes.map(key => [key, { type: "boolean" }]));
const scope = {
	services: new Set(), stage: "检查入口", seats: [],
	wait: (read, label, timeout) => until(read, label, timeout, scope.signal),
	async stop(service) {
		await stop(service);
		scope.services.delete(service);
	},
};

function diagnostic(error) {
	console.error("失败阶段", scope.stage, "座位", scope.seats);
	for (const { trace, child } of scope.services) {
		console.error("PID", child.pid, "最近事件", trace?.events.slice(-8).map(({ roomId, ...record }) => record) ?? []);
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
	try {
		await Promise.race([
			scenario(mode),
			new Promise((_, reject) => scope.signal.addEventListener("abort", () => reject(scope.signal.reason), { once: true })),
		]);
	} catch (error) {
		diagnostic(error);
	} finally {
		clearTimeout(timer);
		scope.abort(Error("清理"));
		process.removeListener("SIGINT", interrupt);
		process.removeListener("SIGTERM", interrupt);
		const cleanup = await Promise.allSettled([
			scope.browser?.close(), ...Array.from(scope.services, stop),
		]);
		for (const item of cleanup) if (item.status === "rejected") diagnostic(item.reason);
	}
	if (!process.exitCode) console.log("浏览器专项完成", mode, process.platform, process.version);
}

async function scenario(mode) {
	const { launchBrowser } = await import("../harness/browser.mjs");
	const { rounds, dual, early, interrupt, idle, conflict, disconnect } = await import("./fixtures/games.mjs");
	scope.stage = mode;
	scope.browser = await launchBrowser();
	console.log(process.platform, process.version, "Chromium", scope.browser.version());
	if (mode === "legacy-test" || mode === "isolation-test") {
		for (const stopOld of [false, true]) {
			scope.stage = mode + (stopOld ? " 停第一实例" : " 停第二实例");
			await dual(scope, stopOld, mode === "legacy-test");
			for (const service of scope.services) await scope.stop(service);
		}
		return;
	}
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
	await early(scope, service);
}

try {
	const { values } = parseArgs({ options });
	assert.equal(Object.keys(values).length, 1, "请选择一种验收方式");
	const [mode] = Object.keys(values);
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
