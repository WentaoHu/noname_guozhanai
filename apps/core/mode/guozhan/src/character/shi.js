import { lib } from "noname";
const Character = lib.element.Character;

export default {
	gz_re_lidian: new Character({
		img: "image/guozhan/character/gz_re_lidian.jpg",
		sex: "male",
		group: "wei",
		hp: 3,
		maxHp: 3,
		skills: ["gz_hj_xunxun", "wangxi"],
	}),
	gz_zangba: new Character({
		img: "image/guozhan/character/gz_zangba.jpg",
		sex: "male",
		group: "wei",
		hp: 4,
		maxHp: 4,
		skills: ["gz_hengjiang"],
	}),
	gz_madai: new Character({
		img: "image/guozhan/character/gz_madai.jpg",
		sex: "male",
		group: "shu",
		hp: 4,
		maxHp: 4,
		skills: ["gz_md_mashu", "gz_hj_qianxi"],
	}),
	gz_mifuren: new Character({
		img: "image/guozhan/character/gz_mifuren.jpg",
		sex: "female",
		group: "shu",
		hp: 3,
		maxHp: 3,
		skills: ["gz_hj_guixiu", "gz_hj_yongjue"],
	}),
	gz_sunce: new Character({
		img: "image/guozhan/character/gz_sunce.jpg",
		sex: "male",
		group: "wu",
		hp: 4,
		maxHp: 4,
		skills: ["jiang", "yingyang", "gz_hj_hunshang"],
	}),
	gz_chendong: new Character({
		img: "image/guozhan/character/gz_chendong.jpg",
		sex: "male",
		group: "wu",
		hp: 4,
		maxHp: 4,
		skills: ["gz_hj_duanxie", "gz_hj_fenming"],
	}),
	gz_sp_dongzhuo: new Character({
		img: "image/guozhan/character/gz_sp_dongzhuo.jpg",
		sex: "male",
		group: "qun",
		hp: 4,
		maxHp: 4,
		skills: ["hengzheng", "fake_baoling"],
	}),
	gz_zhangren: new Character({
		img: "image/guozhan/character/gz_zhangren.jpg",
		sex: "male",
		group: "qun",
		hp: 4,
		maxHp: 4,
		skills: ["gz_hj_chuanxin", "gz_hj_longfei"],
	}),
	gz_qianhong: new Character({
		img: "image/guozhan/character/gz_qianhong.jpg",
		sex: "male",
		group: "jin",
		hp: 4,
		maxHp: 4,
		skills: ["gz_hj_lierong", "gz_hj_qinbian"],
	}),
	gz_hulie: new Character({
		sex: "male",
		group: "jin",
		hp: 4,
		maxHp: 4,
		skills: ["gz_hj_miluan", "gz_hj_huihua"],
		img: "image/character/default_silhouette_male.jpg",
	}),
	gz_wanghun: new Character({
		img: "image/guozhan/character/gz_wanghun.jpg",
		sex: "male",
		group: "jin",
		hp: 4,
		maxHp: 4,
		skills: ["gz_hj_zongrong", "gz_hj_chuanzheng"],
	}),
};

export const intro = {};

export const sort = "guozhan_shi";
