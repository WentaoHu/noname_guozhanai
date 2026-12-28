import { lib } from "noname";
import { bingqingDieAudios } from "./bingqingDieAudios.js";

// 国战以半点体力为单位。兵情篇的“矢”与阵势变权的“势”使用独立编号。
const roster = {
	gz_bq_tianchou: ["male", "han", 4, ["fengyin", "jingchu"]],
	gz_bq_yuanwei: ["male", "han", 3, ["suoling", "qufeng"]],
	gz_bq_chengyu: ["male", "wei", 3, ["danli", "tuoxian"]],
	gz_bq_chenqun: ["male", "wei", 3, ["pindi", "faen"]],
	gz_bq_yangyi: ["male", "shu", 3, ["duduan", "gufen"]],
	gz_bq_dongyun: ["male", "shu", 3, ["bingzheng", "sheyan"]],
	gz_bq_chengpu: ["male", "wu", 4, ["tieji", "chunyi"]],
	gz_bq_guyong: ["male", "wu", 3, ["mizhong", "bingyi"]],
	gz_bq_gaolan: ["male", "qun", 4, ["xizhen", "shandi"]],
	gz_bq_caifuren: ["female", "qun", 3, ["qieting", "xianzhou"]],
	gz_bq_hufen: ["male", "jin", 4, ["weihui", "lianzhan", "zhuanzheng"]],
	gz_bq_chengjichengcui: ["male", "jin", 4, ["yangdao", "chuming"]],
};

export default Object.fromEntries(Object.entries(roster).map(([id, [sex, group, hp, skills]]) => [
	id,
	new lib.element.Character({
		sex, group, hp, maxHp: hp,
		dieAudios: bingqingDieAudios(id),
		img: "image/guozhan/character/" + id + ".jpg",
		skills: skills.map(skill => "gz_bq_" + skill),
	}),
]));
