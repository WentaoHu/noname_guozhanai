import { lib } from "noname";
import { bingqingDieAudios } from "./bingqingDieAudios.js";

const roster = {
	gz_bq_taoqian: ["male", "han", 3, ["lizhi", "zhouyou"]],
	gz_bq_yangfenghanxian: ["male", "han", 4, ["bajia"]],
	gz_bq_caochun: ["male", "wei", 4, ["durui"]],
	gz_bq_caozhen: ["male", "wei", 4, ["sizhen"]],
	gz_bq_zhangyi: ["male", "shu", 4, ["yuexian"]],
	gz_bq_zhangyì: ["male", "shu", 4, ["dianjun", "kangrui"]],
	gz_bq_heqi: ["male", "wu", 4, ["shanji", "huajia"]],
	gz_bq_handang: ["male", "wu", 4, ["gongqi", "chiyuan"]],
	gz_bq_gaoshun: ["male", "qun", 4, ["xunji", "huanjia"]],
	gz_bq_guanhai: ["male", "qun", 4, ["xiewei", "youque"]],
	gz_bq_mengguan: ["male", "jin", 4, ["jinu", "tianshu"]],
	gz_bq_lixiu: ["female", "jin", 4, ["tijun", "shizhong"]],
};

export default Object.fromEntries(Object.entries(roster).map(([id, [sex, group, hp, skills]]) => [
	id,
	new lib.element.Character({
		sex, group, hp, maxHp: hp,
		dieAudios: bingqingDieAudios(id),
		img: "image/guozhan/character/" + (id === "gz_bq_zhangyì" ? "gz_bq_zhangyi_shu054" : id) + ".jpg",
		skills: skills.map(skill => "gz_bq_" + skill),
	}),
]));
