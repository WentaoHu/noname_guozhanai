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
		sex: "male",
		group: "qun",
		hp: 3,
		maxHp: 3,
		skills: ["gz_hj_huaxing"],
		hasSkinInGuozhan: true,
	}),
	gz_bianfuren: new Character({
		sex: "female",
		group: "wei",
		hp: 3,
		maxHp: 3,
		skills: ["wanwei", "gz_hj_yuejian"],
		dieAudios: ["ol_bianfuren"],
	}),
	gz_xunyou: new Character({
		sex: "male",
		group: "wei",
		hp: 3,
		maxHp: 3,
		skills: ["gz_hj_qice", "gz_hj_zhiyu"],
		hasSkinInGuozhan: true,
	}),
	gz_lingtong: new Character({
		sex: "male",
		group: "wu",
		hp: 4,
		maxHp: 4,
		skills: ["xuanlve", "yongjin"],
		hasSkinInGuozhan: true,
	}),
	gz_lvfan: new Character({
		sex: "male",
		group: "wu",
		hp: 3,
		maxHp: 3,
		skills: ["gz_hj_diaodu", "gz_diancai"],
		hasSkinInGuozhan: true,
	}),
	gz_masu: new Character({
		sex: "male",
		group: "shu",
		hp: 3,
		maxHp: 3,
		skills: ["gz_hj_sanyao", "gz_hj_zhiman"],
		dieAudios: ["xin_masu"],
		hasSkinInGuozhan: true,
	}),
	gz_lijue: new Character({
		sex: "male",
		group: "qun",
		hp: 4,
		maxHp: 4,
		skills: ["gz_hj_xiongsuan", "gz_hj_naoxi"],
		img: "image/character/default_silhouette_male.jpg",
	}),
	gz_guosi: new Character({
		sex: "male",
		group: "qun",
		hp: 4,
		maxHp: 4,
		skills: ["gz_hj_xiongsuan", "gz_hj_sidao"],
		img: "image/character/default_silhouette_male.jpg",
	}),
	gz_xunxu: new Character({
		sex: "male",
		group: "jin",
		hp: 3,
		maxHp: 3,
		skills: ["gz_hj_yingzheng", "gz_hj_bolv"],
		img: "image/character/default_silhouette_male.jpg",
	}),
	gz_chenqian: new Character({
		sex: "male",
		group: "jin",
		hp: 3,
		maxHp: 3,
		skills: ["gz_hj_huru", "gz_hj_wudu"],
		img: "image/character/default_silhouette_male.jpg",
	}),
	gz_shamoke: new Character({
		sex: "male",
		group: "shu",
		hp: 4,
		maxHp: 4,
		skills: ["gzjili"], // ???
		hasSkinInGuozhan: true,
	}),
};

export const intro = {};

export const sort = "guozhan_bian";
