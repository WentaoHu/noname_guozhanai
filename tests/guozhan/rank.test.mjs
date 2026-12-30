import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { readFile } from "node:fs/promises";
import { loadPublicRoster, publicPacks } from "./public-roster.mjs";
import { reviews, benchmarks } from "../../docs/ai/ranking-data.mjs";
import { validate, projection, affectedBy } from "../../docs/ai/ranking-tools.mjs";
import { baseRatings, compatibleRank } from "../../apps/core/mode/guozhan/src/info/baseRank.js";
import { aozhan, guozhan } from "../../apps/core/mode/guozhan/src/info/rank.js";

const roster = await loadPublicRoster();
const mode = new URL("../../apps/core/mode/guozhan/src/", import.meta.url);

// 只替换宿主和与分数无关的依赖。调用生产 GetGuozhan 的原方法。
async function loadGet() {
	const adapter = "data:text/javascript," + encodeURIComponent(`
		export class Get {}
		export const lib = {}, _status = {}, get = {}, game = {}, ui = {}, ai = {};
		export const getCommanderInfo = null, showYexingsContent = null, chooseCharacterContent = null, chooseCharacterOLContent = null;
	`);
	const hook = registerHooks({
		resolve(specifier, context, next) {
			if (context.parentURL?.startsWith(mode.href) && ["noname", "../commanders.js", "./content.js"].includes(specifier)) {
				return { url: adapter, shortCircuit: true };
			}
			return next(specifier, context);
		},
	});
	try {
		const { GetGuozhan } = await import(new URL("patch/get.js", mode));
		const { lib, _status, get } = await import(adapter);
		Object.assign(lib, { guozhanRank: guozhan, aozhanRank: aozhan, character: {}, skill: {} });
		for (const row of roster) {
			lib.character[row.id] = { 3: row.skills.map(s => s.id) };
			for (const { id } of row.skills) lib.skill[id] = { limited: id === "gz_niepan" };
		}
		return { get: Object.setPrototypeOf(get, GetGuozhan.prototype), status: _status };
	} finally {
		hook.deregister();
	}
}

test("公开名单逐 ID、技能、基准和发布数据一致", async () => {
	assert.deepEqual(publicPacks.map(pack => roster.filter(r => r.pack === pack).length), [60,15,15,12,12,12,12,6,12,12,6,21,21,22]);
	assert.equal(reviews.length, 238);
	assert.equal(new Set(benchmarks).size, 30);
	validate(reviews, roster);
	const source = await readFile(new URL("info/baseRatings.generated.js", mode), "utf8");
	assert.equal(source.replaceAll("\r\n", "\n"), projection(reviews));
	assert.equal(new Set(Object.values(guozhan).flat()).size, 290);
	assert.equal(Object.values(guozhan).flat().length, 290);
	const { get } = await loadGet();
	for (const row of reviews) {
		assert.equal(get.guozhanBaseScore(row.id), row.baseScore, row.id);
		assert.equal(get.guozhanRank(row.id), compatibleRank(row.id, row.baseScore), row.id);
	}
});

test("非法记录指出 ID，不能静默进入分桶", () => {
	const row = reviews[0];
	for (const patch of [{ baseScore: 0 }, { oldRank: 9 }, { reason: undefined }, { dimensions: null },
		{ reason: "" }, { comparison: "" }, { evidence: [] }, { skills: [] }, { dimensions: Array(7).fill(11) },
		{ anchors: [row.id, ...row.anchors] }, { anchors: ["missing", ...row.anchors] }, { anchors: [] }]) {
		assert.throws(() => validate([{ ...row, ...patch }, ...reviews.slice(1)], roster), /gz_caocao/);
	}
	assert.throws(() => validate([...reviews, row], roster), /gz_caocao/);
	assert.throws(() => validate(reviews.slice(1), roster), /gz_caocao/);
});

test("穷举 1～100 和全部边界，拒绝非法输入", () => {
	const expected = [29,10,10,10,10,10,10,11].flatMap((count, i) => Array(count).fill(i + 1));
	assert.deepEqual(expected.map((_, i) => compatibleRank("fixture", i + 1)), expected);
	for (const n of [0, -1, 101, 50.5, NaN, Infinity, -Infinity, "60", undefined, null]) {
		assert.throws(() => compatibleRank("fixture", n), /fixture/);
	}
});

test("同档不同分、普通与特殊路径优先级、限定技、鏖战回退", async () => {
	const { get, status } = await loadGet();
	const spent = { awakenedSkills: ["gz_niepan"] };
	for (const [id, score] of [["gz_yuejin", 61], ["gz_lukang", 69]]) {
		assert.equal(get.guozhanRank(id), 5);
		assert.equal(get.guozhanBaseScore(id), score);
	}
	for (const [id, rank] of [["missing", 0], ["constructor", 0], ["gz_shibing1wei", -1], ["gz_shibing_hubao", -1],
		["gz_jun_caocao", 7], ["gz_sufei", 1]]) {
		assert.equal(get.guozhanBaseScore(id), null);
		assert.equal(get.guozhanRank(id, spent), rank);
	}
	assert.equal(get.guozhanRank("gz_pangtong", { awakenedSkills: [] }), 6);
	assert.equal(get.guozhanRank("gz_pangtong", spent), 3);
	status._aozhan = true;
	assert.equal(get.guozhanRank("gz_caocao"), 1);
	assert.equal(get.guozhanBaseScore("gz_caocao"), 45);
	assert.equal(get.guozhanRank("gz_pangtong"), 6);
	assert.equal(get.guozhanRank("gz_pangtong", spent), 3);
	assert.equal(get.guozhanRank("missing"), 0);
});

test("可见威胁不计暗副，双亮后才计组合", async () => {
	const { get } = await loadGet();
	const player = { name1: "gz_guanyu", name2: "gz_zhangfei", awakenedSkills: [], isUnseen: slot => slot === 1 };
	assert.equal(get.guozhanVisibleRank(player), 4.4);
	player.isUnseen = () => false;
	assert.equal(get.guozhanVisibleRank(player), 4.4 + 3.4 + 7);
});

async function published(records) {
	const { baseRatings } = await import("data:text/javascript," + encodeURIComponent(projection(records)));
	return Object.fromEntries(records.map(({ id, evaluationVersion, skillRevision }) => {
		const { baseScore, dimensions } = baseRatings[id];
		return [id, { baseScore, dimensions, rank: compatibleRank(id, baseScore), evaluationVersion, skillRevision }];
	}));
}

test("虚拟新增和共享凶算修订后，重新发布仅改变受影响 ID", async () => {
	const before = await published(reviews);
	const fixture = { ...reviews[0], id: "fixture", oldRank: null, baseScore: 49 };
	const extra = [...reviews, fixture];
	const catalog = [...roster, { ...roster[0], id: fixture.id }];
	validate(extra, catalog);
	const afterAdd = await published(extra);
	const { fixture: inserted, ...existing } = afterAdd;
	assert.equal(inserted.rank, 3);
	assert.deepEqual(existing, before);

	const affected = affectedBy(extra, "gz_hj_xiongsuan");
	assert.deepEqual(affected, ["gz_lijue", "gz_guosi"]);
	assert.deepEqual(affectedBy(extra, "gz_mashu"), ["gz_machao", "gz_pangde", "gz_mateng", "gz_hansui", "gz_madai"]);
	const changed = extra.map(row => affected.includes(row.id)
		? { ...row, baseScore: 49, evaluationVersion: 2, skillRevision: "a".repeat(40) }
		: row);
	validate(changed, catalog);
	const afterChange = await published(changed);
	for (const [id, previous] of Object.entries(afterAdd)) {
		if (affected.includes(id)) {
			assert.equal(previous.rank, 4);
			assert.equal(afterChange[id].rank, 3);
			assert.equal(afterChange[id].evaluationVersion, 2);
			assert.notEqual(afterChange[id].skillRevision, previous.skillRevision);
		} else {
			assert.deepEqual(afterChange[id], previous, id);
		}
	}
	assert.equal(baseRatings.fixture, undefined);
});

test("晋版本隔离：登记版本的技能均在本扩展定义，不从旧版加载", async () => {
	const root = new URL("../../apps/core/mode/guozhan/src/", import.meta.url);
	const { readdir } = await import("node:fs/promises");
	const { maintainedJin } = await import(new URL("jinRoster.js", root));
	const legacy = ["gz_jin_simayi", "gz_new_jin_simayi", "gz_jin_simashi", "gz_jin_guohuai", "gz_duyu", "gz_malong", "gz_yangjun"];
	for (const id of legacy) {
		assert.equal(maintainedJin(id), false);
		assert.equal(baseRatings[id], undefined, id);
		assert.equal(roster.some(row => row.id === id), false, id);
	}
	const ids = roster.filter(row => maintainedJin(row.id));
	assert.equal(ids.length, 48);
	const scripts = new URL("skill/character/", root);
	for (const file of await readdir(scripts)) {
		if (!file.endsWith(".js")) continue;
		const source = await readFile(new URL(file, scripts), "utf8");
		assert.doesNotMatch(source, /(?:legacy-jin|\bgz_(?:yidu|zhefu|sanchen|pozhu|zhejin|beiluan|jiantong)\b)/u, file);
	}
	for (const { id, skills } of ids) {
		assert.ok(skills.length, id);
		for (const s of skills) {
			assert.match(s.id, /^gz_(?:hanjin_jin|hj|bq|bc)_/u, id + " " + s.id);
			assert.ok(s.name && s.name !== s.id, id + " " + s.id);
		}
	}
});
