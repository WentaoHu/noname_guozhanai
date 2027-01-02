import { lib } from "noname";

const roster = {
	gz_yanrou: ["male", ["wei", "han"], 4, ["gz_bc_guixin", "gz_bc_dizai"], "yanrou.mp3"],
	gz_bc_xujing: ["male", ["shu", "han"], 3, ["gz_bc_xuming", "gz_bc_jingde"], "xujing.mp3"],
	gz_bc_liuji: ["male", ["han", "wu"], 3, ["gz_bc_jusang", "gz_bc_jieyan"], "false"],
	gz_bc_gongsunzan: ["male", ["qun", "han"], 4, ["gz_bc_zhusai", "gz_bc_yanhang"], "gongsunzan.mp3"],
	gz_bc_liushi: ["female", ["jin", "han"], 3, ["gz_bc_gongqin", "gz_bc_jiecao"], "false"],
	gz_xf_huangquan: ["male", ["shu", "wei"], 3, ["gz_bc_jianshu", "gz_bc_zhongqin"], "xf_huangquan.mp3"],
	gz_bc_zhugedan: ["male", ["wei", "wu"], 4, ["gz_bc_gongao", "gz_bc_juyi"], "zhugedan.mp3"],
	gz_bc_caimaozhangyun: ["male", ["wei", "qun"], 4, ["gz_bc_zhuliu", "gz_bc_dielang"], "caimaozhangyun.mp3"],
	gz_bc_luzhi: ["male", ["wei", "jin"], 3, ["gz_bc_weijing", "gz_bc_qingzhong"], "gz_bc_luzhi.mp3"],
	gz_bc_haopu: ["male", ["shu", "wu"], 4, ["gz_bc_weigu"], "haopu.mp3"],
	gz_bc_liyan: ["male", ["shu", "qun"], 4, ["gz_bc_duyun", "gz_bc_hengzi"], "liyan.mp3"],
	gz_bc_luoxian: ["male", ["shu", "jin"], 4, ["gz_bc_jieshou"], "luoxian.mp3"],
	gz_bc_zulang: ["male", ["qun", "wu"], 4, ["gz_bc_raoxi", "gz_bc_shili"], "false"],
	gz_bc_zhouchu: ["male", ["wu", "jin"], 4, ["gz_bc_chuhai"], "zhouchu.mp3"],
	gz_bc_ruanji: ["male", ["jin", "qun"], 3, ["gz_bc_xingshen", "gz_bc_lishang"], "ruanji.mp3"],
	gz_bc_duangui: ["male", ["han"], 3, ["gz_bc_jiejun"], "false"],
	gz_bc_sunziliufang: ["male", ["wei"], 3, ["gz_bc_jianji", "gz_bc_shezhao"], "sunziliufang.mp3"],
	gz_bc_huanghao: ["male", ["shu"], 3, ["gz_bc_qinqing", "gz_bc_huisheng"], "huanghao.mp3"],
	gz_bc_cenhun: ["male", ["wu"], 3, ["gz_bc_xingzhu", "gz_bc_zhongshi"], "cenhun.mp3"],
	gz_bc_zhangbaozhangliang: ["male", ["qun"], 4, ["gz_bc_guifa", "gz_bc_yibian"], "false"],
	gz_bc_yangjun: ["male", ["jin"], 3, ["gz_bc_jiezhao"], "false"],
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
