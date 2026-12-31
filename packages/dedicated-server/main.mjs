import { parseOptions, startRuntime } from "./runtime/index.mjs";
import { createHost } from "./host/index.mjs";
import { runSessions } from "./session/index.mjs";

const controller = new AbortController();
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
}

let stage = "options";
try {
	const options = parseOptions(process.argv.slice(2));
	stage = "runtime";
	runtime = await startRuntime({ options, signal, emit });
	try {
		stage = "session";
		await runSessions({ runtime, options, createHost, signal: runtime.signal, emit });
		runtime.signal.throwIfAborted();
	} finally {
		await runtime.stop().catch(error => {
			stage = "stop";
			throw error;
		});
	}
} catch (error) {
	if (!signal.aborted || stage === "stop") {
		process.exitCode = 1;
		emit({ type: "error", stage, message: error.message });
	}
}
if (!process.exitCode) emit({ type: "stopped" });
