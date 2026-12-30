import { baseRatings, compatibleRank } from "./baseRank.js";

export const aozhan = {
	8: ["gz_ol_lisu", "gz_panjun"],
	6: ["gz_caoang", "gz_xianglang", "gz_wangyi"],
	5: ["gz_re_panshu", "gz_lukang", "gz_caoren", "gz_lvfan", "gz_machao", "gz_ganfuren", "gz_madai", "gz_jiling", "gz_pangde", "gz_huangzu"],
	4: ["gz_caozhen", "gz_re_lidian", "gz_yuejin", "gz_huangzhong", "gz_menghuo", "gz_sunshangxiang", "gz_lvmeng", "gz_lvbu", "gz_xiahouba", "gz_chendao", "gz_tw_tianyu"],
	3: ["gz_mazhong", "gz_tengyin", "gz_simayi", "gz_luxun", "gz_wuguotai", "gz_caiwenji", "gz_xuyou", "gz_zhugeke", "gz_re_nanhualaoxian", "gz_zhouyi"],
	2: ["gz_bulianshi", "gz_maliang", "gz_re_lusu", "gz_zhangzhang", "gz_zhugejin"],
	1: ["gz_caocao", "gz_guojia", "gz_xiahoudun", "gz_xunyu", "gz_caopi", "gz_liubei", "gz_fazheng", "gz_dongzhuo", "gz_yuji", "gz_liqueguosi", "gz_huanggai", "gz_re_xushu", "gz_panjun", "gz_yangxiu"],
};

// Only records outside the public ordinary pool remain hand-maintained here.
export const guozhan = {
	8: ["gz_hulie", "gz_lifeng", "gz_beimihu", "gz_huaxin", "gz_zhonghui", "gz_simazhao", "gz_jsrg_liuyan", "gz_sb_lvbu", "gz_yl_yuanshu", "gz_zhugedan"],
	7: ["gz_xianglang", "gz_wangyi", "gz_jianggan", "gz_hetaihou", "gz_sp_duyu", "gz_gongsunyuan", "gz_re_nanhualaoxian", "gz_xin_zhuran", "gz_pot_weiyan"],
	6: ["gz_caoang", "gz_tengyin", "gz_lingcao", "gz_zhouyi", "gz_re_xunchen", "gz_fuwan", "gz_zhugejin", "gz_yangxiu", "gz_tw_tianyu", "gz_yangwan", "gz_wangling"],
	5: ["gz_bulianshi", "gz_re_panshu", "gz_liqueguosi", "gz_miheng", "gz_zumao", "gz_tw_xiahoushang"],
	4: ["gz_chenqian", "gz_mazhong", "gz_caozhen", "gz_zongyu", "gz_sunchen", "gz_liaohua", "gz_tw_liufuren"],
	3: ["gz_qianhong", "gz_wanghun", "gz_maliang", "gz_dongzhuo", "gz_chendao", "gz_old_huaxiong", "gz_gaoshun"],
	2: ["gz_xunxu", "gz_cuimao", "gz_jiangfei", "gz_luyusheng", "gz_kongrong"],
	1: ["gz_sufei", "gz_yanyan"],
};

for (const [id, { baseScore }] of Object.entries(baseRatings)) {
	guozhan[compatibleRank(id, baseScore)].push(id);
}
