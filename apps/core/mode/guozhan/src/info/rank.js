import { baseRatings, compatibleRank } from "./baseRank.js";

export const aozhan = {
	8: ["gz_ol_lisu", "gz_panjun"],
	7: ["gz_zhongyan", "gz_yangyan"],
	6: ["gz_caoang", "gz_xianglang", "gz_wangyi"],
	5: ["gz_re_panshu", "gz_lukang", "gz_caoren", "gz_lvfan", "gz_machao", "gz_ganfuren", "gz_madai", "gz_jiling", "gz_pangde", "gz_huangzu"],
	4: ["gz_caozhen", "gz_re_lidian", "gz_yuejin", "gz_huangzhong", "gz_menghuo", "gz_sunshangxiang", "gz_lvmeng", "gz_lvbu", "gz_xiahouba", "gz_chendao", "gz_tw_tianyu"],
	3: ["gz_mazhong", "gz_tengyin", "gz_simayi", "gz_luxun", "gz_wuguotai", "gz_caiwenji", "gz_shibao", "gz_xuyou", "gz_zhugeke", "gz_re_nanhualaoxian", "gz_zhouyi"],
	2: ["gz_bulianshi", "gz_maliang", "gz_re_lusu", "gz_zhangzhang", "gz_jin_simashi", "gz_jin_zhangchunhua", "gz_zhugejin"],
	1: ["gz_caocao", "gz_guojia", "gz_xiahoudun", "gz_xunyu", "gz_caopi", "gz_liubei", "gz_fazheng", "gz_dongzhuo", "gz_yuji", "gz_liqueguosi", "gz_huanggai", "gz_re_xushu", "gz_panjun", "gz_yangxiu"],
};

// Only records outside the public ordinary pool remain hand-maintained here.
export const guozhan = {
	8: ["gz_hulie", "gz_lifeng", "gz_beimihu", "gz_jin_wangyuanji", "gz_huaxin", "gz_zhonghui", "gz_simazhao", "gz_jsrg_liuyan", "gz_sb_lvbu", "gz_yl_yuanshu", "gz_zhugedan", "gz_new_jin_simayi"],
	7: ["gz_xianglang", "gz_wangyi", "gz_jianggan", "gz_hetaihou", "gz_jin_simashi", "gz_sp_duyu", "gz_shibao", "gz_gongsunyuan", "gz_re_nanhualaoxian", "gz_xin_zhuran", "gz_jin_jiachong", "gz_jin_yanghu", "gz_pot_weiyan", "gz_simalun", "gz_new_jin_zhangchunhua", "gz_bailingyun"],
	6: ["gz_duyu", "gz_caoang", "gz_tengyin", "gz_wangji", "gz_lingcao", "gz_jin_simazhao", "gz_zhouyi", "gz_re_xunchen", "gz_fuwan", "gz_zhugejin", "gz_yangxiu", "gz_yangyan", "gz_tw_tianyu", "gz_yangwan", "gz_wangling", "gz_jin_guohuai", "gz_wangjun", "gz_wenyang", "gz_sunxiù", "gz_zuofen"],
	5: ["gz_malong", "gz_bulianshi", "gz_re_panshu", "gz_liqueguosi", "gz_zhanghuyuechen", "gz_weiguan", "gz_miheng", "gz_zumao", "gz_xuangongzhu", "gz_tw_xiahoushang", "gz_simaliang", "gz_yangjun", "gz_wangxiang"],
	4: ["gz_chenqian", "gz_mazhong", "gz_caozhen", "gz_dengai", "gz_jin_zhangchunhua", "gz_zongyu", "gz_jin_yanghuiyu", "gz_sunchen", "gz_liaohua", "gz_zhongyan", "gz_xinchang", "gz_tw_liufuren"],
	3: ["gz_qianhong", "gz_wanghun", "gz_maliang", "gz_dongzhuo", "gz_jin_xiahouhui", "gz_simazhou", "gz_chendao", "gz_yangzhi", "gz_old_huaxiong", "gz_gaoshun"],
	2: ["gz_xunxu", "gz_cuimao", "gz_jiangfei", "gz_luyusheng", "gz_kongrong", "gz_jin_simayi"],
	1: ["gz_sufei", "gz_yanyan"],
};

for (const [id, { baseScore }] of Object.entries(baseRatings)) {
	guozhan[compatibleRank(id, baseScore)].push(id);
}
