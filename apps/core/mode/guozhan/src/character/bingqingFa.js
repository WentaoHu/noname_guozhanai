import { lib } from "noname";

const roster = {
	gz_bq_dongguiren: ["female", "han", 3, "dongguiren", ["jinchong", "shanglian"]],
	gz_bq_caorui: ["male", "wei", 3, "caorui", ["xinggong", "huikuo"]],
	gz_bq_liufeng: ["male", "shu", 4, "liufeng", ["xiansi"]],
	gz_bq_sunhao: ["male", "wu", 4, "sunhao", ["canshi", "chouhai"]],
	gz_bq_yuantanyuanxiyuanshang: ["male", "qun", 4, "yuantanyuanxiyuanshang", ["neifa"]],
	gz_bq_simazhong: ["male", "jin", 3, "simazhong", ["chunzhi", "lingduo"]],
};

export default Object.fromEntries(Object.entries(roster).map(([id, [sex, group, hp, image, skills]]) => [
	id,
	new lib.element.Character({
		sex, group, hp, maxHp: hp,
		img: "image/character/" + image + ".jpg",
		skills: skills.map(skill => "gz_bq_" + skill),
	}),
]));
