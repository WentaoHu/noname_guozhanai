import assert from "node:assert/strict";
import { appendFile, readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { openingKey } from "./ai-report.mjs";

const root = process.argv[2] ?? "test-results/guozhan";
const batches = (await readdir(root, { withFileTypes: true })).filter(file => file.isDirectory()).map(file => file.name).sort();
assert.equal(batches.length, 2, "并发对比需要两组独立的对局报告");

async function readBatch(dir) {
	const read = async file => JSON.parse(await readFile(join(root, dir, file), "utf8"));
	const summary = await read("summary.json");
	const report = await read("ai-report.json");
	assert.equal(report.games.length, 10);
	assert.equal(summary.requested, 10);
	return { summary, report };
}

const [three, five] = await Promise.all(batches.map(readBatch));
assert.ok(three.report.build.fingerprint);
assert.equal(three.report.build.commit, process.env.GITHUB_SHA ?? five.report.build.commit);
assert.equal(five.report.build.commit, three.report.build.commit);
assert.equal(five.report.build.fingerprint, three.report.build.fingerprint);
assert.deepEqual(five.report.settings, three.report.settings);
const rows = [
	"| 并发 | 总耗时（秒） | 正常完局 | 无异常 | 卡死 | 超时 | 资源错误 | 最慢一局（秒） |",
	"| --- | --- | --- | --- | --- | --- | --- | --- |",
];
function addBatch(limit, { summary }) {
	const count = status => summary.games.filter(game => game.status === status).length;
	const slowest = Math.max(...summary.games.map(game => game.seconds ?? 0));
	rows.push(`| ${limit} | ${summary.seconds} | ${summary.finished}/10 | ${summary.clean}/10 | ${count("stalled")} | ${count("timeout")} | ${summary.resourceErrors} | ${slowest} |`);
}
addBatch(3, three);
addBatch(5, five);

const mismatches = [];
for (const [i, game] of three.report.games.entries()) {
	const other = five.report.games[i];
	assert.equal(game.index, i + 1);
	assert.equal(other.index, game.index);
	assert.equal(other.options.seed, game.options.seed);
	const opening = openingKey(game.opening);
	if (!opening || game.opening.seats.length !== 8 || opening !== openingKey(other.opening)) mismatches.push(game.index);
}
rows.push("", "按局号核对种子和八人开局，匹配 " + (10 - mismatches.length) + "/10。");
if (mismatches.length) rows.push("开局缺失或不一致的局号 " + mismatches.join(", "));
const markdown = rows.join("\n") + "\n";
console.log(markdown);
if (process.env.GITHUB_STEP_SUMMARY) await appendFile(process.env.GITHUB_STEP_SUMMARY, markdown);
assert.equal(mismatches.length, 0, "请核对两组实际开局");
