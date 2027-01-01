import { execFileSync } from "node:child_process";

// Reviewed, standalone, pure scoreTarget modules only. Never evaluate arbitrary
// code from a revision. Add new blobs only after auditing the public inputs.
const focus = "apps/core/mode/guozhan/src/ai/strategy/focus.js";
const supported = new Set([
	"33cb8555faba44cdd4ec073f767db89143a58ab6", // AI-07, constant uncertainty
	"b625799c713d3733c42e62b33c6133b3179cfaf7", // AI-09, probability-weighted
	"ccabeb9080d0cae723caa12ee0735f367e182984", // AI-15, public pressure and temporary cooperation
	"7d020dae2f98783fa6ddb2930ae3ae1a219f39bc", // AI-15, bounded AI-09 pressure
]);
const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();

export function resolveFocus(ref) {
	const commit = git("rev-parse", "--verify", "--end-of-options", ref + "^{commit}");
	const source = git("rev-parse", "--verify", commit + ":" + focus);
	if (!supported.has(source)) throw Error("No reviewed scoreTarget adapter for " + commit);
	return { id: "focus-" + source.slice(0, 8), version: source, source, commit };
}

export function focusModules(config) {
	const modules = new Map();
	for (const policy of Object.values(config.policies)) {
		if (!policy.commit) continue;
		if (!supported.has(policy.source)) throw Error("Unknown focus module");
		modules.set(policy.id, git("cat-file", "blob", policy.source));
	}
	return modules;
}
