import { lib } from "noname";
const Character = lib.element.Character;

export default {
	gz_caohong: new Character({
		sex: "male",
		group: "wei",
		hp: 4,
		maxHp: 4,
		skills: ["fake_huyuan", "heyi"],
		hasSkinInGuozhan: true,
	}),
	gz_jiangfei: new Character({
		sex: "male",
		group: "shu",
		hp: 3,
		maxHp: 3,
		skills: ["gz_shengxi", "gz_shoucheng"],
		hasSkinInGuozhan: true,
	}),
	gz_jiangwei: new Character({
		sex: "male",
		group: "shu",
		hp: 4,
		maxHp: 4,
		skills: ["gz_hj_tiaoxin", "gz_hj_tianfu", "gz_hj_chengzhi"],
		hasSkinInGuozhan: true,
	}),
	gz_xusheng: new Character({
		sex: "male",
		group: "wu",
		hp: 4,
		maxHp: 4,
		skills: ["gz_hj_yicheng", "gz_hj_pojun"],
		hasSkinInGuozhan: true,
	}),
	gz_jiangqing: new Character({
		sex: "male",
		group: "wu",
		hp: 4,
		maxHp: 4,
		skills: ["gz_hj_shangyi", "niaoxiang"],
	}),
	gz_hetaihou: new Character({
		sex: "female",
		group: "qun",
		hp: 3,
		maxHp: 3,
		skills: ["zhendu", "qiluan"],
		hasSkinInGuozhan: true,
	}),
	gz_feiyi: new Character({
		sex: "male",
		group: "shu",
		hp: 3,
		maxHp: 3,
		skills: ["gz_shengxi", "gz_hj_shoucheng"],
		img: "image/character/default_silhouette_male.jpg",
	}),
	gz_jiangwan: new Character({
		sex: "male",
		group: "shu",
		hp: 3,
		maxHp: 3,
		skills: ["gz_hj_beiwu", "gz_hj_liuzhu"],
		img: "image/character/default_silhouette_male.jpg",
	}),
	gz_yuji: new Character({
		sex: "male",
		group: "qun",
		hp: 3,
		maxHp: 3,
		skills: ["gz_hj_qianhuan"],
		hasSkinInGuozhan: true,
	}),
};

export const intro = {};

export const sort = "guozhan_zhen";
