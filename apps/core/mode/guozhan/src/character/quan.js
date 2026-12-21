import { lib } from "noname";
const Character = lib.element.Character;

export default {
	gz_cuimao: new Character({
		sex: "male",
		group: "wei",
		hp: 3,
		maxHp: 3,
		skills: ["gz_zhengbi", "gz_fengying"],
		isUnseen: true,
		hasSkinInGuozhan: true,
	}),
	gz_yujin: new Character({
		sex: "male",
		group: "wei",
		hp: 4,
		maxHp: 4,
		skills: ["gz_hj_changling"],
		img: "image/character/yujin_yujin.jpg",
		dieAudios: ["yujin"],
	}),
	gz_wangping: new Character({
		sex: "male",
		group: "shu",
		hp: 4,
		maxHp: 4,
		skills: ["gz_hj_jianglue"],
		hasSkinInGuozhan: true,
	}),
	gz_fazheng: new Character({
		sex: "male",
		group: "shu",
		hp: 3,
		maxHp: 3,
		skills: ["gz_hj_dingjun", "gz_hj_enyuan"],
		hasSkinInGuozhan: true,
		dieAudios: ["xin_fazheng"],
	}),
	gz_wuguotai: new Character({
		sex: "female",
		group: "wu",
		hp: 3,
		maxHp: 3,
		skills: ["gzbuyi", "ganlu"],
		img: "image/character/re_wuguotai.jpg",
	}),
	gz_lukang: new Character({
		sex: "male",
		group: "wu",
		hp: 4,
		maxHp: 4,
		skills: ["gz_hj_jueyan", "gz_hj_keshou"],
		hasSkinInGuozhan: true,
	}),
	gz_yuanshu: new Character({
		sex: "male",
		group: "qun",
		hp: 4,
		maxHp: 4,
		skills: ["gz_hj_yongsi", "gz_hj_weidi"],
		hasSkinInGuozhan: true,
	}),
	gz_zhangxiu: new Character({
		sex: "male",
		group: "qun",
		hp: 4,
		maxHp: 4,
		skills: ["gz_hj_congjian", "gz_hj_fudi"],
		hasSkinInGuozhan: true,
	}),
	gz_maojie: new Character({
		sex: "male",
		group: "wei",
		hp: 3,
		maxHp: 3,
		skills: ["gz_hj_zhengbi", "gz_fengying"],
		img: "image/character/default_silhouette_male.jpg",
	}),
	gz_cuiyan: new Character({
		sex: "male",
		group: "wei",
		hp: 3,
		maxHp: 3,
		skills: ["gz_hj_yajun", "gz_hj_daixing"],
		img: "image/character/default_silhouette_male.jpg",
	}),
	gz_jiananfeng: new Character({
		sex: "female",
		group: "jin",
		hp: 3,
		maxHp: 3,
		skills: ["gz_hj_shangbai", "gz_hj_feilu"],
		isUnseen: true,
		img: "image/character/default_silhouette_female.jpg",
	}),
};

export const intro = {};

export const sort = "guozhan_quan";
