import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { createMatchDiagnostics } from "../../../packages/dedicated-server/diagnostics.mjs";

test("只保存最近开局，等待、写入、重开和过期请求不会覆盖错局", async () => {
	const directory = await mkdtemp(join(tmpdir(), "noname-latest-match-"));
	try {
		const diagnostics = createMatchDiagnostics(directory);
		const first = diagnostics.forMatch("round-one", 1);
		const second = diagnostics.forMatch("round-two", 2);
		const rows = async () => (await readFile(join(directory, "latest-match.jsonl"), "utf8")).trim().split("\n").map(JSON.parse);
		assert.equal(await first.begin({ mode: "guozhan" }), true);
		await first.append([{ type: "replay", entry: { type: "log", content: "实时保存" } }]);
		assert.equal((await rows()).at(-1).entry.content, "实时保存");
		await first.finish("normal");
		assert.equal((await rows()).at(-1).reason, "normal");
		assert.equal(await second.append([{ type: "event", name: "waiting" }]), false);
		assert.equal((await rows())[0].roomId, "round-one");

		await second.begin({ mode: "guozhan" });
		await first.append([{ type: "late" }]);
		assert.equal(await first.prepareExport(1), null);
		assert.deepEqual((await rows()).map(row => row.roomId), ["round-two"]);
		assert.deepEqual(await readdir(directory), ["latest-match.jsonl"]);
	} finally {
		await rm(directory, { recursive: true, force: true });
	}
});
