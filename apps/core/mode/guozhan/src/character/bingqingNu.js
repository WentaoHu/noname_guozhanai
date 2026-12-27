import { lib } from "noname";

const roster = {
	gz_bq_taoqian: ["male", "han", 3, "taoqian", ["lizhi", "zhouyou"]],
	gz_bq_yangfenghanxian: ["male", "han", 4, "yangfeng", ["bajia"]],
	gz_bq_caochun: ["male", "wei", 4, "caochun", ["durui"]],
	gz_bq_caozhen: ["male", "wei", 4, "caozhen", ["sizhen"]],
	gz_bq_zhangyi: ["male", "shu", 4, "zhangyi", ["yuexian"]],
	gz_bq_zhangyì: ["male", "shu", 4, "zhangyì", ["dianjun", "kangrui"]],
	gz_bq_heqi: ["male", "wu", 4, "heqi", ["shanji", "huajia"]],
	gz_bq_handang: ["male", "wu", 4, "handang", ["gongqi", "chiyuan"]],
	gz_bq_gaoshun: ["male", "qun", 4, "gaoshun", ["xunji", "huanjia"]],
	gz_bq_guanhai: ["male", "qun", 4, "guanhai", ["xiewei", "youque"]],
	gz_bq_mengguan: ["male", "jin", 4, "gz_shibing_huwei", ["jinu", "tianshu"]],
	gz_bq_lixiu: ["female", "jin", 4, "shibing2", ["tijun", "shizhong"]],
};

export default Object.fromEntries(Object.entries(roster).map(([id, [sex, group, hp, image, skills]]) => [
	id,
	new lib.element.Character({
		sex, group, hp, maxHp: hp,
		img: "image/character/" + image + ".jpg",
		skills: skills.map(skill => "gz_bq_" + skill),
	}),
]));
