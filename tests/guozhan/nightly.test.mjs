import test from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { mkdtemp, writeFile, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { schedule, register, lock, execute, child } from "./nightly.mjs";
import { aggregate } from "./nightly-report.mjs";
import { runInSlots } from "./harness/slots.mjs";
const temp = () => mkdtemp(join(tmpdir(), "nightly test "));
test("preview, pool legality and disjoint ledger including interrupted attempts", async () => {
	const m = await schedule(["--seed", "8", "--games", "2", "--groups", "5", "--preview"]);
	assert.equal(m.run, false);
	assert.equal(new Set(Object.values(m.seeds).flat()).size, 7);
	await assert.rejects(schedule(["--no-adaptation"]), /public-jin/);
	await assert.rejects(schedule(["--groups", "6"]), /divisible/);
	const root = await temp(),
		file = join(root, "run.lock");
	const release = await lock(file, { pid: 1 });
	await assert.rejects(lock(file, {}), /locked/);
	await release();
	await (
		await lock(file, {})
	)();
	await register(root, m.seeds, m.id);
	await assert.rejects(register(root, m.seeds, "next"), /EEXIST/);
	await assert.rejects(register(root, { holdout: m.seeds.auto }, "next"), /used seed/);
});
test("serial stages continue after game failure but stop after build, environment or time loss", async () => {
	for (const failure of ["auto", "build", "disk", "budget"]) {
		const m = await schedule(["--only", "auto"]);
		m.dir = await temp();
		if (failure !== "build") m.stages.shift();
		m.stages.push({ name: "tune", log: "tune.log" });
		const order = [];
		await execute(
			m,
			new AbortController().signal,
			async (_, file) => {
				order.push(file);
				await writeFile(file, "test-results/guozhan/2026-01-01T01-01-01.000Z\n");
				return { code: 1, reason: "failed" };
			},
			async () => {
				if (failure === "disk") throw Error("disk");
			},
			() => (failure === "budget" ? m.deadline : 0)
		);
		assert.equal(order.length, { auto: 2, build: 1, disk: 0, budget: 0 }[failure]);
		assert.equal(m.status, "partial");
		assert.equal(
			JSON.parse(await readFile(join(m.dir, "manifest.json"))).stages.at(-1).status,
			failure === "auto" ? "failed" : "skipped"
		);
	}
});
test("real timeout on a process tree with spaces and stop dispatch", async () => {
	const dir = await temp(),
		signal = new AbortController().signal;
	const script = 'require("node:child_process").spawn(process.execPath,["-e","setInterval(()=>{},1000)"]);setInterval(()=>{},1000)';
	assert.equal(
		(await child([process.execPath, "-e", script], join(dir, "timeout.log"), Date.now() + 350, 50, signal)).reason,
		"timeout"
	);
	process.env.GUOZHAN_DISPATCH_UNTIL = "1";
	try {
		await assert.rejects(
			runInSlots(2, 1, () => assert.fail()),
			/deadline/
		);
	} finally {
		delete process.env.GUOZHAN_DISPATCH_UNTIL;
	}
});
test("two nights, copied IDs and incompatible builds", () => {
	const row = (id, sha) => ({
		m: { id, sha, options: {}, build: { fingerprint: "v" } },
		played: ["a"],
		bad: 1,
		clean: 2,
		release: { conclusion: "Inconclusive" },
	});
	const result = Object.values(aggregate([row(1, "a"), row(2, "a"), row(1, "a"), row(3, "b")]));
	assert.equal(result.length, 2);
	assert.equal(result[0].clean, 4);
	assert.equal(result[0].runs.length, 2);
	assert.deepEqual(result[0].played, ["a"]);
});
test("offline partial reconstruction excludes incomplete pairs even with stale release", async () => {
	const dir = await temp();
	const { rebuild } = await import("./nightly-report.mjs");
	const { mkdir } = await import("node:fs/promises");
	const m = await schedule(["--only", "tune"]);
	m.stages = [{ name: "tune", status: "complete", raw: "raw", log: "tune.log" }];
	await mkdir(join(dir, "raw", "holdout-test"), { recursive: true });
	await writeFile(join(dir, "manifest.json"), JSON.stringify(m));
	await writeFile(
		join(dir, "raw", "release.json"),
		JSON.stringify({ conclusion: "Improved", frozen: { candidate: { id: "test" } } })
	);
	await rebuild([dir, dir]);
	const report = await readFile(join(dir, "daily-report.md"), "utf8");
	assert.doesNotMatch(report, /Improved/);
	assert.match(report, /残缺/);
	await rebuild([dir]);
	assert.equal(await readFile(join(dir, "daily-report.md"), "utf8"), report);
});
