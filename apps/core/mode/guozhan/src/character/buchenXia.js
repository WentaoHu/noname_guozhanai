import { lib } from "noname";

const roster = {
	gz_bc_baoxin: ["male", ["han", "wei"], 4, ["gz_bc_xuelu"], "tw_baoxin.mp3"],
	gz_bc_sunlang: ["male", ["shu", "han"], 4, ["gz_bc_juyi_shu", "gz_bc_yingshou"], "sunlang.mp3"],
	gz_bc_liuzan: ["male", ["wu", "han"], 4, ["gz_bc_zhongyi"], "liuzan.mp3"],
	gz_bc_liubiao: ["male", ["qun", "han"], 3, ["gz_bc_kanzhen", "gz_bc_pianan"], "liubiao.mp3"],
	gz_bc_huyanshi: ["female", ["han", "jin"], 3, ["gz_bc_hefu", "gz_bc_yongyi"], "false"],
	gz_xiahouba: ["male", ["shu", "wei"], 4, ["gz_bc_baolie"], "gz_xiahouba.mp3"],
	gz_wenqin: ["male", ["wei", "wu"], 4, ["gz_bc_guangao"], "ol_wenqin.mp3"],
	gz_xuyou: ["male", ["qun", "wei"], 3, ["gz_bc_shicai", "gz_bc_chenglve"], "gz_xuyou.mp3"],
	gz_bc_simafu: ["male", ["jin", "wei"], 3, ["gz_bc_zhangding", "gz_bc_tongjun"], "simafu.mp3"],
	gz_panjun: ["male", ["wu", "shu"], 3, ["gz_bc_guanwei", "gz_bc_gongqing"], "gz_panjun.mp3"],
	gz_pengyang: ["male", ["shu", "qun"], 3, ["gz_bc_fenao", "gz_bc_jincai"], "gz_pengyang.mp3"],
	gz_bc_huoyi: ["male", ["shu", "jin"], 4, ["gz_bc_zhongjue", "gz_bc_siju"], "false"],
	gz_xf_sufei: ["male", ["wu", "qun"], 4, ["gz_bc_shujian"], "gz_xf_sufei.mp3"],
	gz_bc_taohuang: ["male", ["jin", "wu"], 4, ["gz_bc_luyi", "gz_bc_pofu"], "taohuang.mp3"],
	gz_bc_liuling: ["male", ["jin", "qun"], 3, ["gz_bc_youyou", "gz_bc_huhu"], "mp_liuling.mp3"],
	gz_bc_maridi: ["male", ["han"], 3, ["gz_bc_bingjie", "gz_bc_xuchuan"], "false"],
	gz_zhuling: ["male", ["wei"], 4, ["gz_bc_jixian"], "gz_zhuling.mp3"],
	gz_liuba: ["male", ["shu"], 3, ["gz_bc_liuzhuan", "gz_bc_langji"], "gz_liuba.mp3"],
	gz_zhugeke: ["male", ["wu"], 3, ["aocai", "gzduwu"], "gz_zhugeke.mp3"],
	gz_huangzu: ["male", ["qun"], 4, ["gz_bc_xishe"], "gz_huangzu.mp3"],
	gz_bc_yangyanyangzhi: ["female", ["jin"], 3, ["gz_bc_fuji", "gz_bc_huomai"], "false"],
	gz_bc_guohuai: ["female", ["jin"], 3, ["gz_bc_zhefu", "gz_bc_yidu"], "gz_bc_guohuai.mp3"],
};

export default Object.fromEntries(Object.entries(roster).map(([id, [sex, groups, hp, skills, death]]) => [
	id,
	new lib.element.Character({
		sex, group: groups[0], hp, maxHp: hp, skills,
		doubleGroup: groups.length > 1 ? groups : [],
		dieAudios: [death],
		img: "image/guozhan/character/" + id + ".jpg",
	}),
]));
