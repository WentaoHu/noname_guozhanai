import { parseArgs } from "node:util";
import catalog from "../config/cli-catalog.json" with { type: "json" };
import { expandPacks, resolveProfilePath } from "../config/index.mjs";
import { configError } from "../config/settings.mjs";

const integers = {
	humans: [2, 7, 2], "max-ai": [1, 6, 6], "web-port": [1, 65535, 8090], "lobby-port": [1, 65535, 8083],
};
const parameters = {
	...Object.fromEntries(Object.entries(integers).map(([key, [, , fallback]]) => [key, { type: "string", default: String(fallback) }])),
	"start-policy": { type: "string" }, deck: { type: "string" }, packs: { type: "string" }, jin: { type: "boolean" }, "no-jin": { type: "boolean" },
	banned: { type: "string" }, choice: { type: "string" }, config: { type: "string" },
	"save-config": { type: "boolean" }, help: { type: "boolean" },
};
const flags = Object.keys(parameters).map(name => "--" + name);

function integer(name, value) {
	const [min, max] = integers[name];
	if (!/^\d+$/.test(value) || Number(value) < min || Number(value) > max) {
		throw configError("VALUE", "--" + name, "需要 " + min + " 到 " + max + " 之间的整数");
	}
	return Number(value);
}

function oneOf(path, value, allowed, code = "VALUE") {
	if (!allowed.includes(value)) throw configError(code, path, "未知值 " + JSON.stringify(value), { allowed });
	return value;
}

function csv(path, value) {
	const members = value.split(",");
	if (members.some(id => !id.trim())) throw configError("EMPTY_MEMBER", path, "逗号前后须填写 ID");
	return members;
}

export function parseOptions(argv) {
	let parsed;
	try {
		parsed = parseArgs({ args: argv, options: parameters, tokens: true });
	} catch (error) {
		if (!error.code?.startsWith("ERR_PARSE_ARGS")) throw error;
		const path = error.message.match(/--[\w-]+/)?.[0] ?? "argv";
		const unknown = ["ERR_PARSE_ARGS_UNKNOWN_OPTION", "ERR_PARSE_ARGS_UNEXPECTED_POSITIONAL"].includes(error.code);
		throw configError(unknown ? "UNKNOWN_KEY" : "VALUE", path, error.message, unknown ? { allowed: flags } : {});
	}
	const { values, tokens } = parsed;
	const seen = new Set();
	for (const { kind, name } of tokens) {
		if (kind !== "option") continue;
		if (seen.has(name)) throw configError("DUPLICATE", "--" + name, "每项参数只接受一次");
		seen.add(name);
	}
	if (values.help) return { helpOnly: true };
	const humans = integer("humans", values.humans);
	const maxAI = integer("max-ai", values["max-ai"]);
	const webPort = integer("web-port", values["web-port"]);
	const lobbyPort = integer("lobby-port", values["lobby-port"]);
	if (8 - humans > maxAI) throw configError("VALUE", "--max-ai", "AI 上限不足，至少需要 " + (8 - humans) + " 席");
	if (webPort === lobbyPort) throw configError("CONFLICT", "--lobby-port", "网页与大厅需要不同的端口");
	if (values.jin && values["no-jin"]) throw configError("CONFLICT", "--jin / --no-jin", "请只传入其中一个开关");

	const options = { humans, maxAI, webPort, lobbyPort };
	if (seen.has("start-policy")) options.startPolicy = oneOf("--start-policy", values["start-policy"], ["auto", "confirm-first"]);
	const patch = {};
	const pool = {};
	if (seen.has("deck")) patch.guozhan_mode = oneOf("--deck", values.deck, catalog.decks);
	if (seen.has("choice")) patch.choice_num = oneOf("--choice", values.choice, catalog.choices);
	if (seen.has("packs")) pool.packs = expandPacks(catalog, values.packs === "" ? [] : csv("--packs", values.packs));
	if (values.jin || values["no-jin"]) pool.factions = { jin: !!values.jin };
	if (Object.keys(pool).length) patch.guozhanPool = pool;
	if (seen.has("banned")) {
		patch.banned = values.banned === "" ? [] : csv("--banned", values.banned)
			.map(id => oneOf("--banned", id, catalog.characterIds, "UNKNOWN_ID"));
	}
	if (Object.keys(patch).length) options.patch = patch;
	if (seen.has("config")) {
		resolveProfilePath("default", { configPath: values.config });
		options.profilePath = values.config;
	}
	if (values["save-config"]) options.saveOnce = true;
	return options;
}

export function formatHelp() {
	const groups = ["buchen", "bingqing", "zhenshibianquan"];
	const short = id => id.slice("guozhan_".length);
	const packIds = catalog.aliases.all;
	return [
		"用法  pnpm dedicated:lan [选项]",
		"",
		"  --humans <2-7>        真人席位，默认 2",
		"  --max-ai <1-6>        AI 上限，默认 6",
		"  --web-port <端口>     网页端口，默认 8090",
		"  --lobby-port <端口>   大厅端口，默认 8083",
		"  --start-policy <策略>  auto 满员即开（默认），confirm-first 首局由管理员确认",
		"  --deck <ID>           牌堆，" + catalog.decks.join(", "),
		"  --packs <ID,ID,...>   在当前将池上增量开启分包，保留其他包的开关",
		"  --jin / --no-jin      晋势力偏好，须同时满足汉晋应变和所属分包规则",
		"  --banned <ID,ID,...>  替换禁将列表，--banned= 清空",
		"  --choice <数量>       候选武将数，" + catalog.choices.join(", "),
		"  --config <文件>       读取已有档，相对路径以调用目录为准",
		"  --save-config         预检通过后把本次合并的偏好保存一次",
		"  --help                显示帮助并退出",
		"",
		"分包短名  " + packIds.map(short).join(", "),
		"规范 ID  " + packIds.join(", "),
		...groups.map(name => "  " + name + " = " + catalog.aliases[name].map(short).join(", ")),
		"  bq_shi = bingqing_shi，bq_nu = bingqing_nu，bq_fa = bingqing_fa；shi 表示势",
		"  all = 全部可玩分包（含标准包），仍遵守晋势力等国战准入规则",
		"",
		"优先级  CLI > 所选配置文件 > 同版本联机默认值",
		"临时覆盖跨局保留，停服后再次启动需重新传参。恢复和默认目录见 docs/dedicated-server/lan.md。",
		"",
		"  pnpm dedicated:lan --packs buchen",
		"  pnpm dedicated:lan --packs bq_shi,shi --choice 8",
		"  pnpm dedicated:lan --packs bingqing,zhenshibianquan",
		"  pnpm dedicated:lan --config ./family.json --packs buchen,bingqing --save-config",
		"",
		"可禁武将 ID  " + catalog.characterIds.join(", "),
	].join("\n");
}
