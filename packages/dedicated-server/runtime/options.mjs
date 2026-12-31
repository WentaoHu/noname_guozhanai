import { parseArgs } from "node:util";

function integer(name, value, min, max) {
	if (!/^\d+$/.test(value) || Number(value) < min || Number(value) > max) {
		throw Error("--" + name + " 需要 " + min + " 到 " + max + " 之间的整数");
	}
	return Number(value);
}

export function parseOptions(argv) {
	const { values } = parseArgs({
		args: argv,
		options: {
			humans: { type: "string", default: "2" },
			"max-ai": { type: "string", default: "6" },
			"web-port": { type: "string", default: "8090" },
			"lobby-port": { type: "string", default: "8083" },
		},
	});
	const humans = integer("humans", values.humans, 2, 7);
	const maxAI = integer("max-ai", values["max-ai"], 1, 6);
	const webPort = integer("web-port", values["web-port"], 1, 65535);
	const lobbyPort = integer("lobby-port", values["lobby-port"], 1, 65535);
	if (8 - humans > maxAI) throw Error("AI 上限不足，至少需要 " + (8 - humans) + " 席");
	if (webPort === lobbyPort) throw Error("网页与大厅需要不同的端口");
	return { humans, maxAI, webPort, lobbyPort };
}
