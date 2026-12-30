import test from "node:test";
import assert from "node:assert/strict";
import { guozhanBaseScore } from "../../apps/core/mode/guozhan/src/info/baseRank.js";
import { contributions, tags } from "../../apps/core/mode/guozhan/src/ai/draft/tags.js";
import { continuousRank, currentStrength, general, removalCost, runtimeRank } from "../../apps/core/mode/guozhan/src/ai/draft/value.js";
import { draftRank } from "../../apps/core/mode/guozhan/src/ai/draft/selection.js";
import { loadPublicRoster, publicPacks } from "./public-roster.mjs";

const pool = new Map((await loadPublicRoster()).map(row => [row.id, row]));
const skills = id => pool.get(id).skills.map(skill => skill.id);
const profile = (id, slot, disabled = []) =>
	general(id, skills(id), continuousRank(guozhanBaseScore(id)), slot, key => disabled.includes(key));

test("AI-04 公开分包、技能版本与冲突明细", () => {
	assert.equal(pool.size, 238);
	for (const [id, annotation] of Object.entries(tags)) {
		assert.ok(pool.has(id), id);
		for (const skill of Object.keys(annotation)) assert.ok(skills(id).includes(skill), id + " " + skill);
	}
	const catalog = {};
	for (const pack of publicPacks) {
		const ids = [...pool.values()].filter(row => row.pack === pack).map(row => row.id);
		const missing = ids.filter(id => guozhanBaseScore(id) == null);
		const fallback = ids.filter(id => profile(id, 0).fallback);
		const tagged = ids.filter(id => !fallback.includes(id));
		const conflicts = [];
		for (const id of tagged) {
			for (const [skill, tag] of Object.entries(tags[id])) {
				if (tag.competes) conflicts.push({ id, skill, resource: tag.competes });
			}
		}
		assert.deepEqual(missing, []);
		if (pack.startsWith("guozhan_buchen_")) assert.equal(ids.length, pack.endsWith("_xia") ? 22 : 21);
		catalog[pack] = { total: ids.length, missing, tagged, fallback, conflicts };
	}
	console.log("AI-04 catalog", JSON.stringify(catalog));
});

test("AI-04 连续映射及同档 61、69，在相同体力、协同和位置下可区分", () => {
	for (let i = 1; i < 100; i++) assert.ok(continuousRank(i + 1) > continuousRank(i));
	const rules = { rank: id => continuousRank(guozhanBaseScore(id)), synergy: () => 0,
		health: () => ({ hp: 3, maxHp: 3 }), perfectPair: () => false };
	// Synthetic offers isolate the scale. Actual faction legality is tested separately.
	const a = draftRank(["gz_yuejin", "gz_caocao"], rules);
	const b = draftRank(["gz_lukang", "gz_caocao"], rules);
	assert.ok(a.total < b.total);
	assert.ok(runtimeRank([profile("gz_yuejin", 0)], 0) < runtimeRank([profile("gz_lukang", 0)], 0));
});

test("AI-04 人工覆盖同一杀源，缺技能版本不匹配，换位后保留方向", () => {
	const a = profile("gz_guanyu", 0), b = profile("gz_zhangfei", 1);
	assert.deepEqual(contributions([a, b]), [{ source: "gz_wusheng", sink: "gz_paoxiao",
		effectKey: "sha", slot: 0, value: 7, manual: true }]);
	assert.equal(contributions([b, a])[0].slot, 1);
	assert.deepEqual(contributions([general(a.id, ["wusheng"], 4, 0), b]), []);
	assert.equal(contributions([profile("gz_bq_handang", 0), profile("gz_sunshangxiang", 1)])[0].value, 4);
	assert.deepEqual(contributions([profile("gz_lingtong", 0, ["yongjin"]), profile("gz_sunshangxiang", 1)]), []);
	assert.deepEqual(contributions([profile("gz_simayi", 0), profile("gz_zhenji", 1, ["luoshen"])]), []);
	assert.deepEqual(contributions([profile("gz_guojia", 0), profile("gz_zhenji", 1)]), []);
});

test("AI-04 竞争同一红牌与互斥摸牌，移除后释放冲突", () => {
	for (const [a, b] of [["gz_guanyu", "gz_sp_zhugeliang"], ["gz_zhanghe", "gz_zhangliao"]]) {
		const view = [profile(a, 0), profile(b, 1)];
		const control = [view[0], general("fixture", ["independent"], view[1].base, 1)];
		assert.ok(currentStrength(view) < currentStrength(control));
		for (const slot of [0, 1]) {
			const after = [...view];
			after[slot] = null;
			assert.ok(Math.abs(removalCost(view, slot) - (currentStrength(view) - currentStrength(after))) < 1e-9);
			assert.ok(removalCost(view, slot) < runtimeRank(view, slot));
		}
	}
});

test("AI-04 多项限定消耗、无技能、翼从和新增未标注武将", () => {
	const id = "gz_jiaxu";
	const active = profile(id, 1), spent = profile(id, 1, ["luanwu"]);
	assert.ok(active.strength > spent.strength && spent.strength > 4);
	assert.equal(profile("gz_wangping", 1, ["gz_hj_jianglue"]).strength, 0);
	const synthetic = general("new", ["a", "b", "c"], 6, 0, s => s !== "b");
	assert.equal(synthetic.strength, 2);
	assert.equal(synthetic.fallback, true);
	assert.equal(general("new", ["a"], 6, 0).strength, 6);
	assert.equal(general("gz_shibing1wei", [], 0, 0).strength, 0);
	assert.ok(general("gz_shibing_hubao", ["gz_bq_hubao"], 2, 0).strength > 0);
});

test("AI-04 晋标准：逐将有评分和实际技能标签，失去技能后解除组合", () => {
	const ids = [...pool].filter(([, row]) => row.pack === "guozhan_hanjin_jin").map(([id]) => id);
	assert.equal(ids.length, 15);
	for (const id of ids) {
		assert.ok(pool.has(id), id);
		assert.ok(guozhanBaseScore(id) > 0, id);
		assert.equal(profile(id, 0).fallback, false, id);
		assert.equal(runtimeRank([profile(id, 0, skills(id))], 0), 0);
	}
	const a = profile("gz_hanjin_jin_simazhao", 0), b = profile("gz_hanjin_jin_jiachong", 1);
	assert.ok(contributions([a, b]).some(row => row.effectKey === "cards"));
	assert.deepEqual(contributions([a, profile(b.id, 1, skills(b.id))]), []);
});

test("AI-04 阵势变权与分壁：晋将印刷技能、资源匹配和移除成本", () => {
	const ids = ["gz_hj_duyu", "gz_hj_malong", "gz_qianhong", "gz_wanghun", "gz_xunxu", "gz_chenqian", "gz_hj_weiguan", "gz_jiananfeng", "gz_hulie"];
	for (const id of ids) {
		assert.ok(guozhanBaseScore(id) > 0, id);
		assert.ok(!profile(id, 0).fallback, id);
		assert.equal(runtimeRank([profile(id, 0, skills(id))], 0), 0, id);
	}
	const pair = [profile("gz_hj_duyu", 0), profile("gz_hulie", 1)];
	assert.ok(contributions(pair).some(item => item.effectKey === "cards"));
	assert.ok(removalCost(pair, 1) > runtimeRank(pair, 1));
	assert.deepEqual(contributions([pair[0], profile(pair[1].id, 1, skills(pair[1].id))]), []);
});

test("AI-04 矢弩发：晋将印刷技能、资源匹配和移除成本", () => {
	const ids = ["gz_bq_hufen", "gz_bq_chengjichengcui", "gz_bq_mengguan", "gz_bq_lixiu", "gz_bq_simazhong"];
	for (const id of ids) {
		assert.ok(guozhanBaseScore(id) > 0, id);
		assert.ok(!profile(id, 0).fallback, id);
		assert.equal(runtimeRank([profile(id, 0, skills(id))], 0), 0, id);
	}
	const pair = [profile("gz_bq_chengjichengcui", 0), profile("gz_bq_lixiu", 1)];
	assert.ok(contributions(pair).some(item => item.effectKey === "sha"));
	assert.ok(removalCost(pair, 1) > runtimeRank(pair, 1));
	assert.deepEqual(contributions([pair[0], profile(pair[1].id, 1, skills(pair[1].id))]), []);
});

test("AI-04 不臣三卷：晋将印刷技能、资源匹配和移除成本", () => {
	const ids = ["gz_bc_liuyuan", "gz_bc_wangji", "gz_bc_qiaozhou", "gz_bc_wuyan", "gz_bc_xiangxiu", "gz_bc_fugu", "gz_bc_liushi", "gz_bc_luzhi", "gz_bc_luoxian", "gz_bc_zhouchu", "gz_bc_ruanji", "gz_bc_yangjun", "gz_bc_huyanshi", "gz_bc_simafu", "gz_bc_huoyi", "gz_bc_taohuang", "gz_bc_liuling", "gz_bc_yangyanyangzhi", "gz_bc_guohuai"];
	for (const id of ids) {
		assert.ok(guozhanBaseScore(id) > 0, id);
		assert.ok(!profile(id, 0).fallback, id);
		assert.equal(runtimeRank([profile(id, 0, skills(id))], 0), 0, id);
	}
	const pair = [profile("gz_bc_wangji", 0), profile("gz_bc_liuyuan", 1)];
	assert.ok(contributions(pair).some(item => item.effectKey === "cards"));
	assert.ok(removalCost(pair, 1) > runtimeRank(pair, 1));
	assert.deepEqual(contributions([pair[0], profile(pair[1].id, 1, skills(pair[1].id))]), []);
});
