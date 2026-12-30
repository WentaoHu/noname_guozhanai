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
		img: "image/guozhan/character/gz_yujin.jpg",
		sex: "male",
		group: "wei",
		hp: 4,
		maxHp: 4,
		skills: ["gz_jieyue"],
		dieAudios: ["yujin"],
	}),
	gz_wangping: new Character({
		img: "image/guozhan/character/gz_wangping.jpg",
		sex: "male",
		group: "shu",
		hp: 4,
		maxHp: 4,
		skills: ["gz_hj_jianglue"],
	}),
	gz_fazheng: new Character({
		img: "image/guozhan/character/gz_fazheng.jpg",
		sex: "male",
		group: "shu",
		hp: 3,
		maxHp: 3,
		skills: ["gz_hj_dingjun", "gz_hj_enyuan"],
		dieAudios: ["xin_fazheng"],
	}),
	gz_wuguotai: new Character({
		img: "image/guozhan/character/gz_wuguotai.jpg",
		sex: "female",
		group: "wu",
		hp: 3,
		maxHp: 3,
		skills: ["gzbuyi", "ganlu"],
	}),
	gz_lukang: new Character({
		img: "image/guozhan/character/gz_lukang.jpg",
		sex: "male",
		group: "wu",
		hp: 4,
		maxHp: 4,
		skills: ["gz_hj_jueyan", "gz_hj_keshou"],
	}),
	gz_yuanshu: new Character({
		img: "image/guozhan/character/gz_yuanshu.jpg",
		sex: "male",
		group: "qun",
		hp: 4,
		maxHp: 4,
		skills: ["gz_hj_yongsi", "gz_hj_weidi"],
	}),
	gz_zhangxiu: new Character({
		img: "image/guozhan/character/gz_zhangxiu.jpg",
		sex: "male",
		group: "qun",
		hp: 4,
		maxHp: 4,
		skills: ["gz_hj_congjian", "gz_hj_fudi"],
	}),
	gz_maojie: new Character({
		img: "image/guozhan/character/gz_maojie.jpg",
		sex: "male",
		group: "wei",
		hp: 3,
		maxHp: 3,
		skills: ["gz_hj_zhengbi", "gz_fengying"],
	}),
	gz_cuiyan: new Character({
		sex: "male",
		group: "wei",
		hp: 3,
		maxHp: 3,
		skills: ["gz_hj_yajun", "gz_hj_daixing"],
		img: "image/guozhan/character/gz_cuiyan.jpg",
	}),
	gz_hj_weiguan: new Character({
		sex: "male",
		group: "jin",
		hp: 3,
		maxHp: 3,
		skills: ["gz_hj_chengxi", "gz_hj_zhuizhu"],
		img: "image/guozhan/character/gz_hj_weiguan.jpg",
	}),
	gz_jiananfeng: new Character({
		sex: "female",
		group: "jin",
		hp: 3,
		maxHp: 3,
		skills: ["gz_hj_shangbai", "gz_hj_feilu"],
		img: "image/guozhan/character/gz_jiananfeng.jpg",
	}),
};

export const intro = {};

export const sort = "guozhan_quan";
