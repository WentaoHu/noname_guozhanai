// Share exactly the inputs used by offline verification, without logs,
// absolute paths, shell instructions, executable code or other play data.
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync, lstatSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, sep } from "node:path";
import { summarize } from "./summary.mjs";
import { digest } from "./collect.mjs";

const allowed = /^(?:freeze\.json|ready\.json|reference\/Q\d{3,4}\.json|night-\d{4}\/(?:plan\.json|panel\.json|morning\.md|record\.json|(?:replay|control|candidate)\/[QV]\d{3,4}\.json))$/;
export function pack(dir) {
	const files = {};
	for (const path of readdirSync(dir, { recursive: true }).sort()) {
		const name = path.split(sep).join("/");
		if (allowed.test(name) && lstatSync(join(dir, path)).isFile()) files[name] = readFileSync(join(dir, path), "utf8");
	}
	return { files, checksum: digest(files) };
}
export function unpackAndCheck({ files, checksum }) {
	if (digest(files) !== checksum) throw Error("Invalid package checksum");
	const root = mkdtempSync(join(tmpdir(), "common-loop-"));
	try {
		for (const [name, data] of Object.entries(files)) {
			if (!allowed.test(name) || typeof data !== "string") throw Error("Invalid result file");
			const path = join(root, name);
			mkdirSync(dirname(path), { recursive: true });
			writeFileSync(path, data, { flag: "wx" });
		}
		const state = summarize(root);
		if (!state.night) throw Error("No completed night");
		return state;
	} finally { rmSync(root, { recursive: true, force: true }); }
}
