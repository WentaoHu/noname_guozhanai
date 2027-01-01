import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { scopePlannerClock } from "./harness/opening-hooks.mjs";
import { additions } from "./harness/common-router.mjs";

const host = "27818223097ebbfafccbae34a716d23a4162281c"; // b58d7d8ce:apps/core
const finalHost = "5d68ed4011e1a28457c54bd0d9c161d0685b1813"; // #339 + PACE-01 + PERF-01
const integrated = "3171d39f63a1023979aea6c1d5112f032a1c860d"; // ec4b86a81:apps/core
const refs = {
	B2: "ec4b86a811781f4478e9e35939ee10b1e7e07338",
	A0: "d13a8eddd7982dfa1bc485e0c29913aed0c3691a",
	B1: "b58d7d8ce63d529749a291c69429f46424485104",
};
const historical = {
	board: "649acff3ab067fc0224b02d8cb60044ca8e86bdd",
	focus: "b625799c713d3733c42e62b33c6133b3179cfaf7",
	revealBoard: "3837cfc644a0be3a3825bc69b0ca3fb3cc08fe98",
};
const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trimEnd();
const root = "/mode/guozhan/src/ai/strategy/";

export function commonPolicy(id, b2Host = id === "B2", previous = false) {
	if (!Object.hasOwn(refs, id)) throw Error("Unsupported Common AI combination: " + id);
	const modules = id === "A0" ? [] : ["AI-14", "AI-14B", "AI-15"];
	if (b2Host) {
		if (id === "A0") throw Error("A0 requires the historical host");
		if (id === "B2") modules.push(...additions);
		const source = previous ? refs.B2 : finalHost;
		return { id, version: source + "/" + id, source, host: previous ? integrated : finalHost, modules,
			disabled: id === "B1" ? additions : [] };
	}
	if (id === "B2") throw Error("B2 requires the integrated host");
	return { id, version: refs[id], source: refs[id], host, modules };
}

function checked(path) {
	const body = readFileSync("dist/web" + path, "utf8");
	if (body !== readFileSync("apps/core" + path, "utf8")) throw Error("Stale strategy " + path);
	return body;
}

function registered(policies) {
	const { A, B } = policies;
	const current = [integrated, finalHost].includes(A?.host);
	return [A, B].every(p => p && Object.hasOwn(refs, p.id) &&
		(current ? p.id !== "A0" : p.id !== "B2") && isDeepStrictEqual(p, commonPolicy(p.id, current, A.host === integrated)));
}

// Never accept a user-supplied module/ref. This is a test-server overlay only.
// Refuse a new host until all added consumers and defaults have been reviewed.
export function commonSources(policies, clock) {
	if (!registered(policies) ||
		git("rev-parse", "HEAD:apps/core") !== policies.A.host || git("status", "--porcelain", "--", "apps/core")) {
		throw Error("Unreviewed Common AI host or policy");
	}
	const sources = new Map();
	const final = policies.A.host === finalHost;
	const current = final || policies.A.host === integrated;
	if (current) {
		// Intercept the existing switch at its call sites. Never publish a
		// per-player policy query on get. A later page route takes precedence
		// over browser.mjs, so compose the planner clock here as well.
		if (!["frozen", "wall"].includes(clock)) throw Error("Missing Common AI planner clock");
		for (const [file, n] of Object.entries({
			"ai/planner/index": final ? 4 : 3, "ai/planner/search": 0, "ai/planner/reserve": 2, "ai/planner/group": 0,
			"ai/strategy/intent": 0, "ai/strategy/board": 6, "ai/support": 1, "ai/commander": 0,
			commanders: 5, "patch/get": 1, "skill/character/normal": 0, "skill/character/nuAI": 0,
		})) {
			const path = "/mode/guozhan/src/" + file + ".js";
			let body = checked(path);
			const gate = "get.guozhanStrategyEnabled?.(";
			if (body.split(gate).length !== n + 1) throw Error("Unreviewed switches: " + file);
			if (!n) continue;
			if (file === "ai/planner/index" && clock === "frozen") body = scopePlannerClock(body);
			sources.set(path, body.replaceAll(gate, "enabledFor(") +
				'\nimport { enabledFor } from "/tests/harness/common-router.mjs";\n');
		}
	} else for (const [file, blob] of Object.entries(historical)) {
		const body = git("cat-file", "blob", blob)
			.replace('"./focus.js"', '"./A0-focus.js"').replace('"./board.js"', '"./A0-board.js"');
		sources.set(root + "A0-" + file + ".js", body);
	}
	for (const [file, functions] of Object.entries({
		board: ["evaluate"], revealBoard: ["reveal"], team: ["saveScore", "relay", "protectReserve"],
	})) {
		const path = root + file + ".js";
		let body = sources.get(path) ?? checked(path);
		body += '\nimport { dispatch } from "/tests/harness/common-router.mjs";\n';
		if (!current && file !== "team") body += 'import * as old from "./A0-' + file + '.js";\n';
		for (const name of functions) {
			const signature = "export function " + name + "(";
			if (body.split(signature).length !== 2) throw Error("Missing strategy consumer: " + name);
			// The pre-14 team hooks did not exist. Continue the native consumer
			// (including relayLastSha) with its original short-circuit value.
			const previous = current ? "null" : file !== "team" ? "old." + name : name === "saveScore" ? "() => undefined" : "() => false";
			body = body.replace(signature, "function current_" + name + "(");
			body += `export function ${name}(...args) { return dispatch("${name}", args, ${previous}, current_${name}); }\n`;
		}
		sources.set(path, body);
	}
	return sources;
}

export async function serveCommon(page, sources, origin) {
	for (const [path, body] of sources) {
		await page.route(origin + path, route => route.fulfill({ contentType: "text/javascript", body }));
	}
}

export function validateCommon(row, config) {
	if (!registered(config.policies)) return "common-assignment";
	const current = [integrated, finalHost].includes(config.policies.A.host);
	const seats = row.common?.seats;
	if (seats?.length !== 8 || row.common.errors?.length !== 0) return "common-incomplete";
	const used = new Set();
	for (const [i, audit] of seats.entries()) {
		const policy = config.policies[row.sides[i]];
		if (audit.seat !== i + 1 || audit.owner !== "bot" || audit.requested !== policy.id) return "common-assignment";
		for (const key of ["evaluate", "saveScore", "relay", "protectReserve", "reveal"]) {
			const c = audit.modules[key];
			if (!Number.isInteger(c?.calls) || c.calls < 0 || c.actual !== (c.calls ? policy.id : null) ||
				!Number.isInteger(c.applied) || c.applied < 0 || c.applied > c.calls) return "common-module";
			if (c.calls) used.add(row.sides[i]);
		}
		if (current) {
			for (const key of additions) {
				const gate = audit.switches?.[key];
				if (!Number.isSafeInteger(gate?.calls) || gate.calls < 0 ||
					gate.enabled !== (policy.modules.includes(key) ? gate.calls : 0)) return "common-switch";
			}
			if (!audit.outputs || Object.entries(audit.outputs).some(([key, n]) =>
				!Number.isSafeInteger(n) || n < 1 || !audit.switches[key]?.enabled)) return "common-leak";
		}
		if (policy.id === "A0" && (audit.field || audit.stance || audit.doubleStrike ||
			["relay", "saveScore", "protectReserve"].some(k => audit.modules[k].applied))) return "common-leak";
	}
	return config.mode === "mixed" && used.size !== 2 ? "common-no-call" : null;
}
