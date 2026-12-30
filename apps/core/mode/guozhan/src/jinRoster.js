const roster = new Set([
	"gz_hanjin_jin_simayan",
	"gz_hanjin_jin_simashi",
	"gz_hanjin_jin_simazhao",
	"gz_hanjin_jin_jiachong",
	"gz_hanjin_jin_yanghu",
	"gz_hanjin_jin_wangyuanji",
	"gz_hanjin_jin_xiahouhui",
	"gz_hanjin_jin_simayi",
	"gz_hanjin_jin_zhangchunhua",
	"gz_hanjin_jin_zhanghuyuechen",
	"gz_hanjin_jin_yanghuiyu",
	"gz_hanjin_jin_wangjun",
	"gz_hanjin_jin_wenyang",
	"gz_hanjin_jin_shibao",
	"gz_hanjin_jin_zhanghua",
]);

export function maintainedJin(id) {
	return roster.has(id);
}
