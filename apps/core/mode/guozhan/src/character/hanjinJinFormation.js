import { lib } from "noname";

const Character = lib.element.Character;

export default {
	gz_hj_duyu: new Character({
		img: "image/guozhan/character/gz_hj_duyu.jpg",
		sex: "male",
		group: "jin",
		hp: 4,
		maxHp: 4,
		skills: ["gz_hj_sanchen", "gz_hj_pozhu", "gz_hj_wuku"],
	}),
	gz_hj_malong: new Character({
		img: "image/guozhan/character/gz_hj_malong.jpg",
		sex: "male",
		group: "jin",
		hp: 4,
		maxHp: 4,
		skills: ["gz_hj_fengxie", "gz_hj_zhuixing"],
	}),
};
