// Re-evaluate a single immutable batch, never combine legs from separate runs.
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { compact, pairedReport, protocol } from "./paired-report.mjs";
import { isDeepStrictEqual } from "node:util";

const dir = process.argv[2];
if (!dir || process.argv.length !== 3) throw Error("Expected one AI-02D batch directory");
const json = await readFile(join(dir, "manifest.json"), "utf8");
const manifest = JSON.parse(json);
if (manifest.schema !== "AI-02D/1" || !isDeepStrictEqual(manifest.protocol, protocol)) throw Error("Unsupported experiment protocol");
const batch = createHash("sha256").update(json).digest("hex");
const rows = [];
for (const { group, leg } of manifest.fixtures) {
	if (!Number.isInteger(group) || ![0, 1].includes(leg)) throw Error("Invalid fixture");
	const file = "leg-" + group + "-" + leg + ".json";
	try {
		const row = JSON.parse(await readFile(join(dir, file), "utf8"));
		if (row.group !== group || row.leg !== leg || row.batch !== batch) throw Error("Wrong leg or batch");
		rows.push(compact(row, manifest.config.stage));
	} catch (error) {
		if (error.code !== "ENOENT") rows.push({ group, leg, file, status: "invalid-file", errors: [error.message] });
	}
}
const summary = pairedReport(manifest, rows);
console.log(JSON.stringify(summary, null, 2));
if (summary.validPairs * 2 !== manifest.config.games) process.exitCode = 1;
