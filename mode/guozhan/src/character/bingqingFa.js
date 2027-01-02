import { lib } from "noname";
import { bingqingDieAudios } from "./bingqingDieAudios.js";

const roster = {
	gz_bq_dongguiren: ["female", "han", 3, ["jinchong", "shanglian"]],
	gz_bq_caorui: ["male", "wei", 3, ["xinggong", "huikuo"]],
	gz_bq_liufeng: ["male", "shu", 4, ["xiansi"]],
	gz_bq_sunhao: ["male", "wu", 4, ["canshi", "chouhai"]],
	gz_bq_yuantanyuanxiyuanshang: ["male", "qun", 4, ["neifa"]],
	gz_bq_simazhong: ["male", "jin", 3, ["chunzhi", "lingduo"]],
};

export default Object.fromEntries(Object.entries(roster).map(([id, [sex, group, hp, skills]]) => [
	id,
	new lib.element.Character({
		sex, group, hp, maxHp: hp,
		dieAudios: bingqingDieAudios(id),
		img: "image/guozhan/character/" + id + ".jpg",
		skills: skills.map(skill => "gz_bq_" + skill),
	}),
]));
