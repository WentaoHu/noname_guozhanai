import { randomUUID } from "node:crypto";
import { createReadStream } from "node:fs";
import { mkdir, open, rename, stat } from "node:fs/promises";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { once } from "node:events";

export const exportPrefix = "/__noname/match-diagnostics/";
const exportLifetime = 5 * 60 * 1000;
const publicEvents = new Set(["chooseToUse", "chooseToRespond", "chooseControl", "gain", "lose", "phaseUse", "phaseDraw", "phaseDiscard"]);
const toLines = records => records.map(record => JSON.stringify(record) + "\n").join("");

function exportRow(row) {
	switch (row.type) {
		case "match":
		case "ended":
			return row;
		case "checkpoint":
		case "mark": {
			const event = row.event;
			return {
				...row,
				clientEvent: publicEvents.has(row.clientEvent) ? row.clientEvent : undefined,
				event: event && {
					name: publicEvents.has(event.name) ? event.name : undefined, turn: event.turn, round: event.round,
					...(row.reason === "zhibi-view-hand" && { card: "zhibi", target: event.target }),
				},
			};
		}
		case "hand-observation":
			return { ...row, event: publicEvents.has(row.event) ? row.event : undefined };
		case "replay":
			if (row.entry.type === "log") return row;
			if (row.entry.type === "update") return { ...row, entry: { ...row.entry, content: [row.entry.content[0]] } };
			break;
	}
}

export function createMatchDiagnostics(directory) {
	const path = join(directory, "latest-match.jsonl");
	const staging = path + ".pending";
	const downloads = new Map();
	let current, queue = Promise.resolve(), reportedFailure = false;

	function run(operation) {
		const result = queue.then(operation);
		queue = result.catch(error => {
			if (reportedFailure) return;
			reportedFailure = true;
			console.error("对局日志写入失败", error.message);
		});
		return result;
	}

	function forMatch(roomId, generation) {
		let active = false;
		const write = (records, sync = false) => run(async () => {
			if (!active || current !== roomId) return false;
			const file = await open(path, "a");
			try {
				if (records.length) await file.appendFile(toLines(records));
				if (sync) await file.sync();
				return true;
			} finally {
				await file.close();
			}
		});

		return {
			begin(metadata) {
				return run(async () => {
					await mkdir(directory, { recursive: true, mode: 0o700 });
					// Publish only once this match has assigned its seats. Waiting rooms leave the prior file intact.
					const file = await open(staging, "w", 0o600);
					try {
						await file.writeFile(toLines([{ type: "match", schema: 1, roomId, generation, ...metadata }]));
						await file.sync();
					} finally {
						await file.close();
					}
					await rename(staging, path);
					downloads.clear();
					current = roomId;
					active = true;
					return true;
				});
			},
			append: write,
			finish(reason) {
				return write([{ type: "ended", reason, time: new Date().toISOString() }], true);
			},
			async prepareExport(seat) {
				return run(async () => {
					if (!active || current !== roomId) return null;
					const now = Date.now();
					for (const [key, existing] of downloads) {
						if (existing.expires < now || existing.seat === seat) downloads.delete(key);
					}
					const token = randomUUID();
					downloads.set(token, { roomId, seat, expires: now + exportLifetime, size: (await stat(path)).size });
					return exportPrefix + token;
				});
			},
		};
	}

	async function serve(request, response) {
		const token = request.url.slice(exportPrefix.length);
		const download = downloads.get(token);
		if (request.method !== "GET" || !download || download.expires < Date.now() || download.roomId !== current) {
			response.writeHead(404, { "Cache-Control": "no-store" }).end();
			return;
		}
		// Verify the opened file too. A new round may replace the file while a download is opening.
		const stream = createReadStream(path, { start: 0, end: download.size - 1, encoding: "utf8" });
		const lines = createInterface({ input: stream, crlfDelay: Infinity });
		const stop = new AbortController();
		response.once("close", () => {
			stop.abort();
			stream.destroy();
			lines.close();
		});
		try {
			let first = true;
			for await (const line of lines) {
				if (stop.signal.aborted) return;
				const row = JSON.parse(line);
				if (first) {
					if (row.type !== "match" || row.roomId !== download.roomId) {
						response.writeHead(404).end();
						return;
					}
					first = false;
					response.writeHead(200, {
						"Content-Type": "application/x-ndjson; charset=utf-8",
						"Content-Disposition": `attachment; filename="match-${download.roomId}.jsonl"`,
						"Cache-Control": "no-store",
					});
				}
				const visible = exportRow(row);
				if (visible && !response.write(JSON.stringify(visible) + "\n")) await once(response, "drain", { signal: stop.signal });
			}
			response.end();
		} catch {
			if (!response.headersSent && !response.destroyed) response.writeHead(500).end();
			else response.destroy();
		} finally {
			lines.close();
			stream.destroy();
		}
	}

	return { forMatch, serve, drain: () => queue };
}
