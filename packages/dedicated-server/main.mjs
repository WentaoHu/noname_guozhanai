import { formatHelp, parseOptions } from "./runtime/options.mjs";
import { createRoomConfig } from "./config/index.mjs";
import { openConfigProbe } from "./config/probe.mjs";
import { createHost } from "./host/index.mjs";
import { runSessions } from "./session/index.mjs";

const controller = new AbortController();
async function startProfile(runtime, options) {
	let probe = await openConfigProbe(runtime);
	const checked = new Map();
	const { fields, catalogs } = probe.projection;
	const profile = createRoomConfig({
		projection: probe.projection,
		async preflight(settings) {
			const key = JSON.stringify(settings);
			if (!checked.has(key)) {
				probe ??= await openConfigProbe(runtime);
				checked.set(key, await probe.preflight(settings));
			}
			return checked.get(key);
		},
		configPath: options.profilePath, patch: options.patch, saveOnce: options.saveOnce,
	});
	async function withProbe(operation) {
		try {
			return await operation();
		} finally {
			await probe?.close().catch(() => {
				if (!runtime.signal.aborted) console.error("房间配置预检页面释放失败");
			});
			probe = undefined;
		}
	}
	// Read before the session starts so profile errors have their own stage.
	let first = await withProbe(profile.read);
	return {
		projection: { fields, catalogs },
		read() {
			if (!first) return withProbe(profile.read);
			const snapshot = first;
			first = undefined;
			return snapshot;
		},
		commit(revision, changes) {
			return withProbe(() => profile.commit(revision, changes));
		},
	};
}

const { signal } = controller;
for (const name of ["SIGINT", "SIGTERM", "SIGHUP"]) {
	process.on(name, () => controller.abort());
}

let runtime;
function emit(event) {
	if (process.env.DS_SAMPLE === "1" && (event.type === "started" || (event.type === "waiting" && !event.joined))) {
		const { generation, type } = event;
		runtime.sample(1500).then(({ elapsedMs, cpuPercent, rssBytes, contexts }) => {
			const pages = runtime.browser.contexts().reduce((sum, context) => sum + context.pages().length, 0);
			console.error("DS_SAMPLE " + JSON.stringify({ generation, type, elapsedMs, cpuPercent, rssBytes, contexts, pages }));
		}).catch(() => {
			if (!runtime.signal.aborted) console.error("资源采样中断");
		});
	}
	console.log("DS_EVENT " + JSON.stringify(event));
	if (event.type === "waiting") console.error("第 " + event.generation + " 局，等待真人 " + event.joined + "/" + event.target);
	if (event.type === "started") console.error("第 " + event.generation + " 局开始，真人 " + event.humans + "，AI " + event.ai);
	if (event.type === "adminChanged") {
		const { generation, reason, previousAdminSeatId, adminSeatId } = event;
		const change = {
			assigned: "管理员已分配给 " + adminSeatId,
			transfer: "管理员已从 " + previousAdminSeatId + " 移交给 " + adminSeatId,
			departure: adminSeatId ? "管理员 " + previousAdminSeatId + " 已离房，由 " + adminSeatId + " 递补"
				: "管理员 " + previousAdminSeatId + " 已离房，当前无管理员",
		};
		console.error("第 " + generation + " 局，" + change[reason]);
	}
}

let stage = "options";
let helpOnly = false;
try {
	const options = parseOptions(process.argv.slice(2));
	helpOnly = options.helpOnly;
	if (helpOnly) {
		console.log(formatHelp());
	} else {
		stage = "runtime";
		const { startRuntime } = await import("./runtime/index.mjs");
		runtime = await startRuntime({ options, signal, emit });
		try {
			stage = "config";
			const profile = await startProfile(runtime, options);
			stage = "session";
			await runSessions({
				runtime, options, createHost, signal: runtime.signal, emit, profile,
				onControl: (adapter, _scope, host) => host.connectSettings(adapter, profile.projection),
			});
			runtime.signal.throwIfAborted();
		} finally {
			await runtime.stop().catch(error => {
				stage = "stop";
				throw error;
			});
		}
	}
} catch (error) {
	if (!signal.aborted || stage === "stop") {
		process.exitCode = 1;
		const { code, path, allowed, revision } = error;
		const detail = path && code ? `${code} ${path} · ${error.message}` : error.message;
		if (path && allowed) console.error("合法值 " + allowed.join(", "));
		console.error(detail);
		emit({ type: "error", stage: path && stage === "session" ? "config" : stage, message: detail, code, path, allowed, revision });
	}
}
if (!helpOnly && !process.exitCode) emit({ type: "stopped" });
