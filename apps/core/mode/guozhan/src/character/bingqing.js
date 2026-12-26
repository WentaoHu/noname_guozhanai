import { lib } from "noname";

// 国战以半点体力为单位。兵情篇的“矢”与阵势变权的“势”使用独立编号。
const roster = {
	gz_bq_tianchou: ["male", "han", 4, "tianchou", ["fengyin", "jingchu"]],
	gz_bq_yuanwei: ["male", "han", 3, "ol_yuanhuan", ["suoling", "qufeng"]],
	gz_bq_chengyu: ["male", "wei", 3, "chengyu", ["danli", "tuoxian"]],
	gz_bq_chenqun: ["male", "wei", 3, "chenqun", ["pindi", "faen"]],
	gz_bq_yangyi: ["male", "shu", 3, "yangyi", ["duduan", "gufen"]],
	gz_bq_dongyun: ["male", "shu", 3, "dongyun", ["bingzheng", "sheyan"]],
	gz_bq_chengpu: ["male", "wu", 4, "chengpu", ["tieji", "chunyi"]],
	gz_bq_guyong: ["male", "wu", 3, "guyong", ["mizhong", "bingyi"]],
	gz_bq_gaolan: ["male", "qun", 4, "gaolan", ["xizhen", "shandi"]],
	gz_bq_caifuren: ["female", "qun", 3, "caifuren", ["qieting", "xianzhou"]],
	gz_bq_hufen: ["male", "jin", 4, "huzun", ["weihui", "lianzhan", "zhuanzheng"]],
	gz_bq_chengjichengcui: ["male", "jin", 4, "chengjichengcui", ["yangdao", "chuming"]],
};

export default Object.fromEntries(Object.entries(roster).map(([id, [sex, group, hp, image, skills]]) => [
	id,
	new lib.element.Character({
		sex, group, hp, maxHp: hp,
		img: "image/character/" + image + ".jpg",
		skills: skills.map(skill => "gz_bq_" + skill),
	}),
]));
