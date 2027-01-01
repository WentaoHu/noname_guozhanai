// Re-evaluate a single immutable batch, never combine legs from separate runs.
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { join } from "node:path";
import { compact, pairedReport, protocol } from "./paired-report.mjs";
import { isDeepStrictEqual } from "node:util";

export async function replayBatch(dir, expected, { auditDeck = false } = {}) {
	const json = await readFile(join(dir, "manifest.json"), "utf8");
	const manifest = JSON.parse(json);
	if (expected && !isDeepStrictEqual(manifest, expected)) throw Error("Unexpected batch manifest");
	if (manifest.schema !== "AI-02D/1" || !isDeepStrictEqual(manifest.protocol, protocol)) throw Error("Unsupported experiment protocol");
	const batch = createHash("sha256").update(json).digest("hex");
	const rows = [];
	for (const { group, leg } of manifest.fixtures) {
		if (!Number.isInteger(group) || ![0, 1].includes(leg)) throw Error("Invalid fixture");
		const file = "leg-" + group + "-" + leg + ".json";
		try {
			const row = JSON.parse(await readFile(join(dir, file), "utf8"));
			if (row.group !== group || row.leg !== leg || row.batch !== batch) throw Error("Wrong leg or batch");
			rows.push(compact(row, manifest.config.stage, manifest.config.experiment));
		} catch (error) {
			if (error.code !== "ENOENT") rows.push({ group, leg, file, status: "invalid-file", errors: [error.message] });
		}
	}
	const summary = pairedReport(manifest, rows);
	if (!auditDeck) return { manifest, summary };
	if (manifest.config.diagnostics !== 2) throw Error("Supplementary audit requires original v2 traces");
	const config = { ...manifest.config, diagnostics: 3 };
	return { manifest, summary,
		deckAudit: pairedReport({ ...manifest, config }, rows),
		exploratory: pairedReport({ ...manifest, config: { ...config, diagnostics: 4 } }, rows) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	const dir = process.argv[2];
	if (!dir || process.argv.length !== 3) throw Error("Expected one AI-02D batch directory");
	const { manifest, summary } = await replayBatch(dir);
	console.log(JSON.stringify(summary, null, 2));
	if (summary.validPairs * 2 !== manifest.config.games) process.exitCode = 1;
}
