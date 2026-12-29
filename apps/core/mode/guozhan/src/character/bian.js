import { lib } from "noname";
const Character = lib.element.Character;

export default {
	gz_liqueguosi: new Character({
		sex: "male",
		group: "qun",
		hp: 4,
		maxHp: 4,
		skills: ["gz_xiongsuan"],
		isUnseen: true,
		hasSkinInGuozhan: true,
	}),
	gz_zuoci: new Character({
		img: "image/guozhan/character/gz_zuoci.jpg",
		sex: "male",
		group: "qun",
		hp: 3,
		maxHp: 3,
		skills: ["gz_hj_huaxing"],
	}),
	gz_bianfuren: new Character({
		img: "image/guozhan/character/gz_bianfuren.jpg",
		sex: "female",
		group: "wei",
		hp: 3,
		maxHp: 3,
		skills: ["gz_hj_wanwei", "gz_hj_yuejian"],
		dieAudios: ["ol_bianfuren"],
	}),
	gz_xunyou: new Character({
		img: "image/guozhan/character/gz_xunyou.jpg",
		sex: "male",
		group: "wei",
		hp: 3,
		maxHp: 3,
		skills: ["gz_qice", "gz_hj_zhiyu"],
	}),
	gz_lingtong: new Character({
		img: "image/guozhan/character/gz_lingtong.jpg",
		sex: "male",
		group: "wu",
		hp: 4,
		maxHp: 4,
		skills: ["xuanlve", "yongjin"],
	}),
	gz_lvfan: new Character({
		img: "image/guozhan/character/gz_lvfan.jpg",
		sex: "male",
		group: "wu",
		hp: 3,
		maxHp: 3,
		skills: ["gz_hj_diaodu", "gz_diancai"],
	}),
	gz_masu: new Character({
		img: "image/guozhan/character/gz_masu.jpg",
		sex: "male",
		group: "shu",
		hp: 3,
		maxHp: 3,
		skills: ["gz_hj_sanyao", "gz_hj_zhiman"],
		dieAudios: ["xin_masu"],
	}),
	gz_lijue: new Character({
		img: "image/guozhan/character/gz_lijue.jpg",
		sex: "male",
		group: "qun",
		hp: 4,
		maxHp: 4,
		skills: ["gz_hj_xiongsuan", "gz_hj_naoxi"],
	}),
	gz_guosi: new Character({
		sex: "male",
		group: "qun",
		hp: 4,
		maxHp: 4,
		skills: ["gz_hj_xiongsuan", "gz_hj_sidao"],
		img: "image/guozhan/character/gz_guosi.jpg",
	}),
	gz_xunxu: new Character({
		img: "image/guozhan/character/gz_xunxu.jpg",
		sex: "male",
		group: "jin",
		hp: 3,
		maxHp: 3,
		skills: ["gz_hj_yingzheng", "gz_hj_bolv"],
	}),
	gz_chenqian: new Character({
		img: "image/guozhan/character/gz_chenqian.jpg",
		sex: "male",
		group: "jin",
		hp: 3,
		maxHp: 3,
		skills: ["gz_hj_huru", "gz_hj_wudu"],
	}),
	gz_shamoke: new Character({
		img: "image/guozhan/character/gz_shamoke.jpg",
		sex: "male",
		group: "shu",
		hp: 4,
		maxHp: 4,
		skills: ["gzjili"], // ???
	}),
};

export const intro = {};

export const sort = "guozhan_bian";
