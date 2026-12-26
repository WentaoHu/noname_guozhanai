import { lib } from "noname";
const Character = lib.element.Character;

export default {
	gz_re_lidian: new Character({
		sex: "male",
		group: "wei",
		hp: 3,
		maxHp: 3,
		skills: ["gz_hj_xunxun", "wangxi"],
	}),
	gz_zangba: new Character({
		sex: "male",
		group: "wei",
		hp: 4,
		maxHp: 4,
		skills: ["gz_hengjiang"],
		img: "image/character/tw_zangba.jpg",
	}),
	gz_madai: new Character({
		sex: "male",
		group: "shu",
		hp: 4,
		maxHp: 4,
		skills: ["gz_md_mashu", "gz_hj_qianxi"],
		hasSkinInGuozhan: true,
	}),
	gz_mifuren: new Character({
		sex: "female",
		group: "shu",
		hp: 3,
		maxHp: 3,
		skills: ["gz_hj_guixiu", "gz_hj_yongjue"],
	}),
	gz_sunce: new Character({
		sex: "male",
		group: "wu",
		hp: 4,
		maxHp: 4,
		skills: ["jiang", "yingyang", "gz_hj_hunshang"],
		hasSkinInGuozhan: true,
	}),
	gz_chendong: new Character({
		sex: "male",
		group: "wu",
		hp: 4,
		maxHp: 4,
		skills: ["gz_hj_duanxie", "gz_hj_fenming"],
		hasSkinInGuozhan: true,
	}),
	gz_sp_dongzhuo: new Character({
		sex: "male",
		group: "qun",
		hp: 4,
		maxHp: 4,
		skills: ["hengzheng", "fake_baoling"],
	}),
	gz_zhangren: new Character({
		sex: "male",
		group: "qun",
		hp: 4,
		maxHp: 4,
		skills: ["gz_hj_chuanxin", "gz_hj_longfei"],
	}),
	gz_qianhong: new Character({
		sex: "male",
		group: "jin",
		hp: 4,
		maxHp: 4,
		skills: ["gz_hj_lierong", "gz_hj_qinbian"],
		img: "image/character/default_silhouette_male.jpg",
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
		sex: "male",
		group: "jin",
		hp: 4,
		maxHp: 4,
		skills: ["gz_hj_zongrong", "gz_hj_chuanzheng"],
		img: "image/character/default_silhouette_male.jpg",
	}),
};

export const intro = {};

export const sort = "guozhan_shi";
