import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";

const host = "27818223097ebbfafccbae34a716d23a4162281c"; // b58d7d8ce:apps/core
const refs = {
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

export function commonPolicy(id) {
	if (!Object.hasOwn(refs, id)) throw Error("Unsupported Common AI combination: " + id);
	const modules = id === "A0" ? [] : ["AI-14", "AI-14B", "AI-15"];
	return { id, version: refs[id], source: refs[id], host, modules };
}

// Never accept a user-supplied module/ref. This is a test-server overlay only.
// Refuse a new host until all added consumers and defaults have been reviewed.
export function commonSources(policies) {
	if (!Object.values(policies).every(p => isDeepStrictEqual(p, commonPolicy(p.id))) ||
		git("rev-parse", "HEAD:apps/core") !== host || git("status", "--porcelain", "--", "apps/core")) {
		throw Error("Unreviewed Common AI host or policy");
	}
	const sources = new Map();
	for (const [file, blob] of Object.entries(historical)) {
		const body = git("cat-file", "blob", blob)
			.replace('"./focus.js"', '"./A0-focus.js"').replace('"./board.js"', '"./A0-board.js"');
		sources.set(root + "A0-" + file + ".js", body);
	}
	for (const [file, functions] of Object.entries({
		board: ["evaluate"], revealBoard: ["reveal"], team: ["saveScore", "relay", "protectReserve"],
	})) {
		const path = root + file + ".js";
		let body = readFileSync("dist/web" + path, "utf8");
		if (body !== readFileSync("apps/core" + path, "utf8")) throw Error("Stale strategy " + path);
		body += '\nimport { dispatch } from "/tests/harness/common-router.mjs";\n';
		if (file !== "team") body += 'import * as old from "./A0-' + file + '.js";\n';
		for (const name of functions) {
			const signature = "export function " + name + "(";
			if (body.split(signature).length !== 2) throw Error("Missing strategy consumer: " + name);
			// The pre-14 team hooks did not exist. Continue the native consumer
			// (including relayLastSha) with its original short-circuit value.
			const previous = file !== "team" ? "old." + name : name === "saveScore" ? "() => undefined" : "() => false";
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
	const seats = row.common?.seats;
	if (seats?.length !== 8 || row.common.errors?.length !== 0) return "common-incomplete";
	const used = new Set();
	for (const [i, audit] of seats.entries()) {
		const policy = config.policies[row.sides[i]];
		if (audit.seat !== i + 1 || audit.owner !== "bot" || audit.requested !== policy.id ||
			!isDeepStrictEqual(policy, commonPolicy(policy.id))) return "common-assignment";
		for (const key of ["evaluate", "saveScore", "relay", "protectReserve", "reveal"]) {
			const c = audit.modules[key];
			if (!Number.isInteger(c?.calls) || c.calls < 0 || c.actual !== (c.calls ? policy.id : null) ||
				!Number.isInteger(c.applied) || c.applied < 0 || c.applied > c.calls) return "common-module";
			if (c.calls) used.add(row.sides[i]);
		}
		if (policy.id === "A0" && (audit.field || audit.stance || audit.doubleStrike ||
			["relay", "saveScore", "protectReserve"].some(k => audit.modules[k].applied))) return "common-leak";
	}
	return config.mode === "mixed" && used.size !== 2 ? "common-no-call" : null;
}
