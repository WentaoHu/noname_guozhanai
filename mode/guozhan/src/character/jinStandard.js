import { lib } from "noname";

const roster = {
	gz_hanjin_jin_simayan: ["male", 3, ["gz_hanjin_jin_chuitong", "gz_hanjin_jin_xingtu"]],
	gz_hanjin_jin_simashi: ["male", 4, ["gz_hanjin_jin_tairan", "gz_hanjin_jin_yimie"]],
	gz_hanjin_jin_simazhao: ["male", 3, ["gz_hanjin_jin_zhaoran", "gz_hanjin_jin_xiezheng"]],
	gz_hanjin_jin_jiachong: ["male", 3, ["gz_hanjin_jin_tongfa", "gz_hanjin_jin_beishi"]],
	gz_hanjin_jin_yanghu: ["male", 4, ["gz_hanjin_jin_rouke", "gz_hanjin_jin_shunliu"]],
	gz_hanjin_jin_wangyuanji: ["female", 3, ["gz_hanjin_jin_shiren", "gz_hanjin_jin_xuxia"]],
	gz_hanjin_jin_xiahouhui: ["female", 3, ["gz_hanjin_jin_yishi", "gz_hanjin_jin_shiduo"]],
	gz_hanjin_jin_simayi: ["male", 3, ["gz_hanjin_jin_quanbian", "gz_hanjin_jin_zhouting", "gz_hanjin_jin_yingqi"]],
	gz_hanjin_jin_zhangchunhua: ["female", 3, ["gz_hanjin_jin_shangshi", "gz_hanjin_jin_ejue"]],
	gz_hanjin_jin_zhanghuyuechen: ["male", 4, ["gz_hanjin_jin_guoyi"]],
	gz_hanjin_jin_yanghuiyu: ["female", 3, ["gz_hanjin_jin_ciwei", "gz_hanjin_jin_hongxun"]],
	gz_hanjin_jin_wangjun: ["male", 4, ["gz_hanjin_jin_chengliu", "gz_hanjin_jin_keqing"]],
	gz_hanjin_jin_wenyang: ["male", 5, ["gz_hanjin_jin_lvli", "gz_hanjin_jin_duoqi"]],
	gz_hanjin_jin_shibao: ["male", 4, ["gz_hanjin_jin_qianqu"]],
	gz_hanjin_jin_zhanghua: ["male", 3, ["gz_hanjin_jin_fuli", "gz_hanjin_jin_fengwu"]],
};

export default Object.fromEntries(Object.entries(roster).map(([id, [sex, hp, skills]]) => [
	id,
	new lib.element.Character({
		sex, group: "jin", hp, maxHp: hp, skills,
		img: "image/guozhan/character/" + id + ".jpg",
	}),
]));
