import { lib } from "noname";

const roster = {
	gz_bc_weizi: [["han", "wei"], 3, ["gz_bc_xingwu", "gz_bc_liejie"], "weizi"],
	gz_bc_zhangshipingsushuang: [["shu", "han"], 3, ["gz_bc_zilei", "gz_bc_yixie"], "zhangshiping"],
	gz_bc_yufan: [["wu", "han"], 3, ["gz_bc_zongxuan", "zhiyan"], "yufan"],
	gz_bc_yufuluo: [["han", "qun"], 4, ["gz_bc_xiaoshi", "gz_bc_lidong"], "tw_yufuluo"],
	gz_bc_liuyuan: [["han", "jin"], 4, ["gz_bc_yueyuan"], "-"],
	gz_mengda: [["wei", "shu"], 4, ["qiuan", "gz_bc_liangfan"], "pe_mengda"],
	gz_tangzi: [["wei", "wu"], 4, ["gz_bc_fuhai"], "gz_tangzi"],
	gz_zhanglu: [["qun", "wei"], 3, ["gz_bc_mijiao", "gz_bc_guian"], "zhanglu"],
	gz_bc_wangji: [["wei", "jin"], 3, ["gz_bc_qizhi", "gz_bc_jinqu"], "gz_bc_wangji"],
	gz_mifangfushiren: [["shu", "wu"], 4, ["mffengshi"], "mifangfushiren"],
	gz_liuqi: [["qun", "shu"], 3, ["gz_bc_wenji", "gz_bc_tunjiang"], "gz_liuqi"],
	gz_bc_qiaozhou: [["shu", "jin"], 3, ["gz_bc_huiming", "gz_bc_jiguo"], "qiaozhou"],
	gz_shixie: [["qun", "wu"], 3, ["gzbiluan", "gz_bc_lixia"], "shixie"],
	gz_bc_wuyan: [["wu", "jin"], 4, ["gz_bc_pingjiang", "gz_bc_huilan"], "wuyan"],
	gz_bc_xiangxiu: [["jin", "qun"], 3, ["gz_bc_kongyin", "gz_bc_youhua"], "mp_xiangxiu"],
	gz_bc_yangbiao: [["han"], 3, ["gz_bc_rangjie", "gz_bc_yichi"], "yangbiao"],
	gz_dongzhao: [["wei"], 3, ["gz_bc_fuxiao", "gz_bc_daoyun"], "dongzhao"],
	gz_re_xushu: [["shu"], 4, ["gz_bc_zhuhai", "gz_bc_xibie"], "xushu"],
	gz_wujing: [["wu"], 4, ["gz_bc_heji", "gz_bc_fengyang"], "wujing"],
	gz_yanbaihu: [["qun"], 4, ["gz_bc_zhidao", "gz_bc_yijili"], "yanbaihu"],
	gz_bc_fugu: [["jin"], 3, ["gz_bc_huanchao", "gz_bc_daxian"], "-"],
};

export default Object.fromEntries(Object.entries(roster).map(([id, [groups, hp, skills, death]]) => [
	id,
	new lib.element.Character({
		sex: "male", group: groups[0], hp, maxHp: hp, skills,
		doubleGroup: groups.length > 1 ? groups : [],
		dieAudios: [death === "-" ? "false" : death + ".mp3"],
		img: "image/guozhan/character/" + id + ".jpg",
	}),
]));
