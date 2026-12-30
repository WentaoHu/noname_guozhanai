// 仅维护分包的国战 ID。不可按势力名放行归档旧版、君主或同名异版。
const roster = new Set([
	// guozhan_hanjin_jin
	"gz_hanjin_jin_simayan", "gz_hanjin_jin_simashi", "gz_hanjin_jin_simazhao",
	"gz_hanjin_jin_jiachong", "gz_hanjin_jin_yanghu", "gz_hanjin_jin_wangyuanji",
	"gz_hanjin_jin_xiahouhui", "gz_hanjin_jin_simayi", "gz_hanjin_jin_zhangchunhua",
	"gz_hanjin_jin_zhanghuyuechen", "gz_hanjin_jin_yanghuiyu", "gz_hanjin_jin_wangjun",
	"gz_hanjin_jin_wenyang", "gz_hanjin_jin_shibao", "gz_hanjin_jin_zhanghua",
	// guozhan_zhen
	"gz_hj_duyu", "gz_hj_malong",
	// guozhan_shi
	"gz_qianhong", "gz_wanghun",
	// guozhan_bian
	"gz_xunxu", "gz_chenqian",
	// guozhan_quan
	"gz_hj_weiguan", "gz_jiananfeng",
	// guozhan_fenbi
	"gz_hulie",
	// guozhan_bingqing_shi
	"gz_bq_hufen", "gz_bq_chengjichengcui",
	// guozhan_bingqing_nu
	"gz_bq_mengguan", "gz_bq_lixiu",
	// guozhan_bingqing_fa
	"gz_bq_simazhong",
]);

export function maintainedJin(id) {
	return roster.has(id);
}
