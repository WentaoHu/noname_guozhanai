import { lib } from "noname";
const Character = lib.element.Character;

export default {
	gz_caohong: new Character({
		img: "image/guozhan/character/gz_caohong.jpg",
		sex: "male",
		group: "wei",
		hp: 4,
		maxHp: 4,
		skills: ["fake_huyuan", "heyi"],
	}),
	gz_jiangwei: new Character({
		img: "image/guozhan/character/gz_jiangwei.jpg",
		sex: "male",
		group: "shu",
		hp: 4,
		maxHp: 4,
		skills: ["gz_hj_tiaoxin", "gz_hj_tianfu", "gz_hj_chengzhi"],
	}),
	gz_xusheng: new Character({
		img: "image/guozhan/character/gz_xusheng.jpg",
		sex: "male",
		group: "wu",
		hp: 4,
		maxHp: 4,
		skills: ["gz_hj_yicheng", "gz_hj_pojun"],
	}),
	gz_jiangqing: new Character({
		img: "image/guozhan/character/gz_jiangqing.jpg",
		sex: "male",
		group: "wu",
		hp: 4,
		maxHp: 4,
		skills: ["gz_hj_shangyi", "niaoxiang"],
	}),
	gz_feiyi: new Character({
		img: "image/guozhan/character/gz_feiyi.jpg",
		sex: "male",
		group: "shu",
		hp: 3,
		maxHp: 3,
		skills: ["gz_shengxi", "gz_hj_shoucheng"],
	}),
	gz_jiangwan: new Character({
		sex: "male",
		group: "shu",
		hp: 3,
		maxHp: 3,
		skills: ["gz_hj_beiwu", "gz_hj_liuzhu"],
		img: "image/guozhan/character/gz_jiangwan.jpg",
	}),
	gz_yuji: new Character({
		img: "image/guozhan/character/gz_yuji.jpg",
		sex: "male",
		group: "qun",
		hp: 3,
		maxHp: 3,
		skills: ["gz_hj_qianhuan"],
	}),
};

// 旧合并将不进入任何国战包，定义留着以后参考。
export const reservedCharacters = {
	gz_jiangfei: new Character({
		sex: "male",
		group: "shu",
		hp: 3,
		maxHp: 3,
		skills: ["gz_shengxi", "gz_shoucheng"],
		hasSkinInGuozhan: true,
	}),
};

export const intro = {};

export const sort = "guozhan_zhen";
