import { guozhanRosterCharacterVisible } from "../pool.js";

// 国战公开武将独立语音：只引用发布库中的文件，避免跨包角色/技能 ID 回查。
export const generalDeathAudio = {
	"gz_bc_liuyuan": ["gz_bc_liuyuan.mp3"],
	"gz_bc_wangji": ["gz_bc_wangji.mp3"],
	"gz_bc_qiaozhou": ["gz_bc_qiaozhou.mp3"],
	"gz_bc_wuyan": ["gz_bc_wuyan.mp3"],
	"gz_bc_xiangxiu": ["gz_bc_xiangxiu.mp3"],
	"gz_bc_fugu": ["gz_bc_fugu.mp3"],
	"gz_bc_liushi": ["gz_bc_liushi.mp3"],
	"gz_bc_luzhi": ["gz_bc_luzhi.mp3"],
	"gz_bc_luoxian": ["gz_bc_luoxian.mp3"],
	"gz_bc_zhouchu": ["gz_bc_zhouchu.mp3"],
	"gz_bc_ruanji": ["gz_bc_ruanji.mp3"],
	"gz_bc_yangjun": ["gz_bc_yangjun.mp3"],
	"gz_bc_huyanshi": ["gz_bc_huyanshi.mp3"],
	"gz_bc_simafu": ["gz_bc_simafu.mp3"],
	"gz_bc_huoyi": ["gz_bc_huoyi.mp3"],
	"gz_bc_taohuang": ["gz_bc_taohuang.mp3"],
	"gz_bc_liuling": ["gz_bc_liuling.mp3"],
	"gz_bc_yangyanyangzhi": ["gz_bc_yangyanyangzhi.mp3"],
	"gz_bc_guohuai": ["gz_bc_guohuai.mp3"],
	"gz_bq_hufen": ["gz_bq_hufen.mp3"],
	"gz_bq_chengjichengcui": ["gz_bq_chengjichengcui.mp3"],
	"gz_bq_mengguan": ["gz_bq_mengguan.mp3"],
	"gz_bq_lixiu": ["gz_bq_lixiu.mp3"],
	"gz_bq_simazhong": ["gz_bq_simazhong.mp3"],
	"gz_hj_duyu": ["gz_hj_duyu.mp3"],
	"gz_hj_malong": ["gz_hj_malong.mp3"],
	"gz_qianhong": ["gz_qianhong.mp3"],
	"gz_wanghun": ["gz_wanghun.mp3"],
	"gz_xunxu": ["gz_xunxu.mp3"],
	"gz_chenqian": ["gz_chenqian.mp3"],
	"gz_hj_weiguan": ["gz_hj_weiguan.mp3"],
	"gz_jiananfeng": ["gz_jiananfeng.mp3"],
	"gz_hulie": ["gz_hulie.mp3"],
	"gz_hanjin_jin_simayan": ["gz_hanjin_jin_simayan.mp3"],
	"gz_hanjin_jin_simashi": ["gz_hanjin_jin_simashi.mp3"],
	"gz_hanjin_jin_simazhao": ["gz_hanjin_jin_simazhao.mp3"],
	"gz_hanjin_jin_jiachong": ["gz_hanjin_jin_jiachong.mp3"],
	"gz_hanjin_jin_yanghu": ["gz_hanjin_jin_yanghu.mp3"],
	"gz_hanjin_jin_wangyuanji": ["gz_hanjin_jin_wangyuanji.mp3"],
	"gz_hanjin_jin_xiahouhui": ["gz_hanjin_jin_xiahouhui.mp3"],
	"gz_hanjin_jin_simayi": ["gz_hanjin_jin_simayi.mp3"],
	"gz_hanjin_jin_zhangchunhua": ["gz_hanjin_jin_zhangchunhua.mp3"],
	"gz_hanjin_jin_zhanghuyuechen": ["gz_hanjin_jin_zhanghuyuechen.mp3"],
	"gz_hanjin_jin_yanghuiyu": ["gz_hanjin_jin_yanghuiyu.mp3"],
	"gz_hanjin_jin_wangjun": ["gz_hanjin_jin_wangjun.mp3"],
	"gz_hanjin_jin_wenyang": ["gz_hanjin_jin_wenyang.mp3"],
	"gz_hanjin_jin_shibao": ["gz_hanjin_jin_shibao.mp3"],
	"gz_hanjin_jin_zhanghua": ["gz_hanjin_jin_zhanghua.mp3"],
	"gz_caocao": [
		"gz_caocao.mp3"
	],
	"gz_simayi": [
		"gz_simayi.mp3"
	],
	"gz_xiahoudun": [
		"gz_xiahoudun.mp3"
	],
	"gz_zhangliao": [
		"gz_zhangliao.mp3"
	],
	"gz_xuzhu": [
		"gz_xuzhu.mp3"
	],
	"gz_guojia": [
		"gz_guojia.mp3"
	],
	"gz_zhenji": [
		"gz_zhenji.mp3"
	],
	"gz_xiahouyuan": [
		"gz_xiahouyuan.mp3"
	],
	"gz_zhanghe": [
		"gz_zhanghe.mp3"
	],
	"gz_xuhuang": [
		"gz_xuhuang.mp3"
	],
	"gz_caoren": [
		"gz_caoren.mp3"
	],
	"gz_dianwei": [
		"gz_dianwei.mp3"
	],
	"gz_xunyu": [
		"gz_xunyu.mp3"
	],
	"gz_caopi": [
		"gz_caopi.mp3"
	],
	"gz_yuejin": [
		"gz_yuejin.mp3"
	],
	"gz_liubei": [
		"gz_liubei.mp3"
	],
	"gz_guanyu": [
		"gz_guanyu.mp3"
	],
	"gz_zhangfei": [
		"gz_zhangfei.mp3"
	],
	"gz_zhugeliang": [
		"gz_zhugeliang.mp3"
	],
	"gz_zhaoyun": [
		"gz_zhaoyun.mp3"
	],
	"gz_machao": [
		"gz_machao.mp3"
	],
	"gz_huangyueying": [
		"gz_huangyueying.mp3"
	],
	"gz_huangzhong": [
		"gz_huangzhong.mp3"
	],
	"gz_weiyan": [
		"gz_weiyan.mp3"
	],
	"gz_pangtong": [
		"gz_pangtong.mp3"
	],
	"gz_sp_zhugeliang": [
		"gz_sp_zhugeliang.mp3"
	],
	"gz_liushan": [
		"gz_liushan.mp3"
	],
	"gz_menghuo": [
		"gz_menghuo.mp3"
	],
	"gz_zhurong": [
		"gz_zhurong.mp3"
	],
	"gz_ganfuren": [
		"gz_ganfuren.mp3"
	],
	"gz_sunquan": [
		"gz_sunquan.mp3"
	],
	"gz_ganning": [
		"gz_ganning.mp3"
	],
	"gz_lvmeng": [
		"gz_lvmeng.mp3"
	],
	"gz_huanggai": [
		"gz_huanggai.mp3"
	],
	"gz_zhouyu": [
		"gz_zhouyu.mp3"
	],
	"gz_daqiao": [
		"gz_daqiao.mp3"
	],
	"gz_luxun": [
		"gz_luxun.mp3"
	],
	"gz_sunshangxiang": [
		"gz_sunshangxiang.mp3"
	],
	"gz_sunjian": [
		"gz_sunjian.mp3"
	],
	"gz_xiaoqiao": [
		"gz_xiaoqiao.mp3"
	],
	"gz_re_taishici": [
		"gz_re_taishici.mp3"
	],
	"gz_zhoutai": [
		"gz_zhoutai.mp3"
	],
	"gz_re_lusu": [
		"gz_re_lusu.mp3"
	],
	"gz_zhangzhang": [
		"gz_zhangzhang.mp3"
	],
	"gz_dingfeng": [
		"gz_dingfeng.mp3"
	],
	"gz_huatuo": [
		"gz_huatuo.mp3"
	],
	"gz_lvbu": [
		"gz_lvbu.mp3"
	],
	"gz_diaochan": [
		"gz_diaochan.mp3"
	],
	"gz_re_yuanshao": [
		"gz_re_yuanshao.mp3"
	],
	"gz_yanwen": [
		"gz_yanwen.mp3"
	],
	"gz_jiaxu": [
		"gz_jiaxu.mp3"
	],
	"gz_pangde": [
		"gz_pangde.mp3"
	],
	"gz_zhangjiao": [
		"gz_zhangjiao.mp3"
	],
	"gz_caiwenji": [
		"gz_caiwenji.mp3"
	],
	"gz_mateng": [
		"gz_mateng.mp3"
	],
	"gz_jiling": [
		"gz_jiling.mp3"
	],
	"gz_tianfeng": [
		"gz_tianfeng.mp3"
	],
	"gz_panfeng": [
		"gz_panfeng.mp3"
	],
	"gz_zoushi": [
		"gz_zoushi.mp3"
	],
	"gz_hansui": [
		"gz_hansui.mp3"
	],
	"gz_han_liuxie": [
		"gz_han_liuxie.mp3"
	],
	"gz_han_liubian": [
		"gz_han_liubian.mp3"
	],
	"gz_han_zhangrang": [
		"gz_han_zhangrang.mp3"
	],
	"gz_han_hejin": [
		"gz_han_hejin.mp3"
	],
	"gz_han_wangyun": [
		"gz_han_wangyun.mp3"
	],
	"gz_han_wangrong": [
		"gz_han_wangrong.mp3"
	],
	"gz_han_fuhuanghou": [
		"gz_han_fuhuanghou.mp3"
	],
	"gz_han_fuwan": [
		"gz_han_fuwan.mp3"
	],
	"gz_han_dongcheng": [
		"gz_han_dongcheng.mp3"
	],
	"gz_han_tangji": [
		"gz_han_tangji.mp3"
	],
	"gz_han_caiyong": [
		"gz_han_caiyong.mp3"
	],
	"gz_han_huangfusong": [
		"gz_han_huangfusong.mp3"
	],
	"gz_han_liuchong": [
		"gz_han_liuchong.mp3"
	],
	"gz_han_liuyao": [
		"gz_han_liuyao.mp3"
	],
	"gz_han_jianshuo": [
		"gz_han_jianshuo.mp3"
	],
	"gz_han_luojun": [
		"gz_han_luojun.mp3"
	],
	"gz_jiangwan": [
		"gz_jiangwan.mp3"
	],
	"gz_zhanghong": [
		"gz_zhanghong.mp3"
	],
	"gz_guosi": [
		"gz_guosi.mp3"
	],
	"gz_cuiyan": [
		"gz_cuiyan.mp3"
	],
	"gz_caohong": [
		"gz_caohong.mp3"
	],
	"gz_jiangwei": [
		"gz_jiangwei.mp3"
	],
	"gz_xusheng": [
		"gz_xusheng.mp3"
	],
	"gz_jiangqing": [
		"gz_jiangqing.mp3"
	],
	"gz_feiyi": [
		"gz_feiyi.mp3"
	],
	"gz_yuji": [
		"gz_yuji.mp3"
	],
	"gz_guohuai": [
		"gz_guohuai.mp3"
	],
	"gz_xurong": [
		"gz_xurong.mp3"
	],
	"gz_han_zhujun": [
		"gz_han_zhujun.mp3"
	],
	"gz_han_luzhi": [
		"gz_han_luzhi.mp3"
	],
	"gz_re_lidian": [
		"gz_re_lidian.mp3"
	],
	"gz_zangba": [
		"gz_zangba.mp3"
	],
	"gz_madai": [
		"gz_madai.mp3"
	],
	"gz_mifuren": [
		"gz_mifuren.mp3"
	],
	"gz_sunce": [
		"gz_sunce.mp3"
	],
	"gz_chendong": [
		"gz_chendong.mp3"
	],
	"gz_sp_dongzhuo": [
		"gz_sp_dongzhuo.mp3"
	],
	"gz_zhangren": [
		"gz_zhangren.mp3"
	],
	"gz_han_jiping": [
		"gz_han_jiping.mp3"
	],
	"gz_han_liuyu": [
		"gz_han_liuyu.mp3"
	],
	"gz_zuoci": [
		"gz_zuoci.mp3"
	],
	"gz_bianfuren": [
		"gz_bianfuren.mp3"
	],
	"gz_xunyou": [
		"gz_xunyou.mp3"
	],
	"gz_lingtong": [
		"gz_lingtong.mp3"
	],
	"gz_lvfan": [
		"gz_lvfan.mp3"
	],
	"gz_masu": [
		"gz_masu.mp3"
	],
	"gz_lijue": [
		"gz_lijue.mp3"
	],
	"gz_shamoke": [
		"gz_shamoke.mp3"
	],
	"gz_han_lingju": [
		"gz_han_lingju.mp3"
	],
	"gz_han_wuqiongzhongji": [
		"gz_han_wuqiongzhongji.mp3"
	],
	"gz_yujin": [
		"gz_yujin.mp3"
	],
	"gz_wangping": [
		"gz_wangping.mp3"
	],
	"gz_fazheng": [
		"gz_fazheng.mp3"
	],
	"gz_wuguotai": [
		"gz_wuguotai.mp3"
	],
	"gz_lukang": [
		"gz_lukang.mp3"
	],
	"gz_yuanshu": [
		"gz_yuanshu.mp3"
	],
	"gz_zhangxiu": [
		"gz_zhangxiu.mp3"
	],
	"gz_maojie": [
		"gz_maojie.mp3"
	],
	"gz_han_liuhong": [
		"gz_han_liuhong.mp3"
	],
	"gz_han_caojie": [
		"gz_han_caojie.mp3"
	],
	"gz_bq_tianchou": [
		"gz_bq_tianchou.mp3"
	],
	"gz_bq_yuanwei": [
		"gz_bq_yuanwei.mp3"
	],
	"gz_bq_chengyu": [
		"gz_bq_chengyu.mp3"
	],
	"gz_bq_chenqun": [
		"gz_bq_chenqun.mp3"
	],
	"gz_bq_yangyi": [
		"gz_bq_yangyi.mp3"
	],
	"gz_bq_dongyun": [
		"gz_bq_dongyun.mp3"
	],
	"gz_bq_chengpu": [
		"gz_bq_chengpu.mp3"
	],
	"gz_bq_guyong": [
		"gz_bq_guyong.mp3"
	],
	"gz_bq_gaolan": [
		"gz_bq_gaolan.mp3"
	],
	"gz_bq_caifuren": [
		"gz_bq_caifuren.mp3"
	],
	"gz_bq_taoqian": [
		"gz_bq_taoqian.mp3"
	],
	"gz_bq_yangfenghanxian": [
		"gz_bq_yangfenghanxian.mp3"
	],
	"gz_bq_caochun": [
		"gz_bq_caochun.mp3"
	],
	"gz_bq_caozhen": [
		"gz_bq_caozhen.mp3"
	],
	"gz_bq_zhangyi": [
		"gz_bq_zhangyi.mp3"
	],
	"gz_bq_zhangyì": [
		"gz_bq_zhangyì.mp3"
	],
	"gz_bq_heqi": [
		"gz_bq_heqi.mp3"
	],
	"gz_bq_handang": [
		"gz_bq_handang.mp3"
	],
	"gz_bq_gaoshun": [
		"gz_bq_gaoshun.mp3"
	],
	"gz_bq_guanhai": [
		"gz_bq_guanhai.mp3"
	],
	"gz_bq_dongguiren": [
		"gz_bq_dongguiren.mp3"
	],
	"gz_bq_caorui": [
		"gz_bq_caorui.mp3"
	],
	"gz_bq_liufeng": [
		"gz_bq_liufeng.mp3"
	],
	"gz_bq_sunhao": [
		"gz_bq_sunhao.mp3"
	],
	"gz_bq_yuantanyuanxiyuanshang": [
		"gz_bq_yuantanyuanxiyuanshang.mp3"
	],
	"gz_bc_weizi": [
		"gz_bc_weizi.mp3"
	],
	"gz_bc_zhangshipingsushuang": [
		"gz_bc_zhangshipingsushuang.mp3"
	],
	"gz_bc_yufan": [
		"gz_bc_yufan.mp3"
	],
	"gz_bc_yufuluo": [
		"gz_bc_yufuluo.mp3"
	],
	"gz_mengda": [
		"gz_mengda.mp3"
	],
	"gz_tangzi": [
		"gz_tangzi.mp3"
	],
	"gz_zhanglu": [
		"gz_zhanglu.mp3"
	],
	"gz_mifangfushiren": [
		"gz_mifangfushiren.mp3"
	],
	"gz_liuqi": [
		"gz_liuqi.mp3"
	],
	"gz_shixie": [
		"gz_shixie.mp3"
	],
	"gz_bc_yangbiao": [
		"gz_bc_yangbiao.mp3"
	],
	"gz_dongzhao": [
		"gz_dongzhao.mp3"
	],
	"gz_re_xushu": [
		"gz_re_xushu.mp3"
	],
	"gz_wujing": [
		"gz_wujing.mp3"
	],
	"gz_yanbaihu": [
		"gz_yanbaihu.mp3"
	],
	"gz_yanrou": [
		"gz_yanrou.mp3"
	],
	"gz_bc_xujing": [
		"gz_bc_xujing.mp3"
	],
	"gz_bc_liuji": [
		"gz_bc_liuji.mp3"
	],
	"gz_bc_gongsunzan": [
		"gz_bc_gongsunzan.mp3"
	],
	"gz_xf_huangquan": [
		"gz_xf_huangquan.mp3"
	],
	"gz_bc_zhugedan": [
		"gz_bc_zhugedan.mp3"
	],
	"gz_bc_caimaozhangyun": [
		"gz_bc_caimaozhangyun.mp3"
	],
	"gz_bc_haopu": [
		"gz_bc_haopu.mp3"
	],
	"gz_bc_liyan": [
		"gz_bc_liyan.mp3"
	],
	"gz_bc_zulang": [
		"gz_bc_zulang.mp3"
	],
	"gz_bc_duangui": [
		"gz_bc_duangui.mp3"
	],
	"gz_bc_sunziliufang": [
		"gz_bc_sunziliufang.mp3"
	],
	"gz_bc_huanghao": [
		"gz_bc_huanghao.mp3"
	],
	"gz_bc_cenhun": [
		"gz_bc_cenhun.mp3"
	],
	"gz_bc_zhangbaozhangliang": [
		"gz_bc_zhangbaozhangliang.mp3"
	],
	"gz_bc_baoxin": [
		"gz_bc_baoxin.mp3"
	],
	"gz_bc_sunlang": [
		"gz_bc_sunlang.mp3"
	],
	"gz_bc_liuzan": [
		"gz_bc_liuzan.mp3"
	],
	"gz_bc_liubiao": [
		"gz_bc_liubiao.mp3"
	],
	"gz_xiahouba": [
		"gz_xiahouba.mp3"
	],
	"gz_wenqin": [
		"gz_wenqin.mp3"
	],
	"gz_xuyou": [
		"gz_xuyou.mp3"
	],
	"gz_panjun": [
		"gz_panjun.mp3"
	],
	"gz_pengyang": [
		"gz_pengyang.mp3"
	],
	"gz_xf_sufei": [
		"gz_xf_sufei.mp3"
	],
	"gz_bc_maridi": [
		"gz_bc_maridi.mp3"
	],
	"gz_zhuling": [
		"gz_zhuling.mp3"
	],
	"gz_liuba": [
		"gz_liuba.mp3"
	],
	"gz_zhugeke": [
		"gz_zhugeke.mp3"
	],
	"gz_huangzu": [
		"gz_huangzu.mp3"
	]
};

export const generalSkillAudio = {
	"gz_bc_yidu": ["skill/gz_bc_yidu1.mp3", "skill/gz_bc_yidu2.mp3"],
	"gz_bc_yueyuan": ["skill/gz_bc_yueyuan1.mp3", "skill/gz_bc_yueyuan2.mp3"],
	"gz_bc_huanchao": ["skill/gz_bc_huanchao1.mp3", "skill/gz_bc_huanchao2.mp3"],
	"gz_bc_daxian": ["skill/gz_bc_daxian1.mp3", "skill/gz_bc_daxian2.mp3"],
	"gz_bc_gongqin": ["skill/gz_bc_gongqin1.mp3", "skill/gz_bc_gongqin2.mp3"],
	"gz_bc_jiecao": ["skill/gz_bc_jiecao1.mp3", "skill/gz_bc_jiecao2.mp3"],
	"gz_bc_jiezhao": ["skill/gz_bc_jiezhao1.mp3", "skill/gz_bc_jiezhao2.mp3"],
	"gz_bc_hefu": ["skill/gz_bc_hefu1.mp3", "skill/gz_bc_hefu2.mp3"],
	"gz_bc_yongyi": ["skill/gz_bc_yongyi1.mp3", "skill/gz_bc_yongyi2.mp3"],
	"gz_bc_zhongjue": ["skill/gz_bc_zhongjue1.mp3", "skill/gz_bc_zhongjue2.mp3"],
	"gz_bc_siju": ["skill/gz_bc_siju1.mp3", "skill/gz_bc_siju2.mp3"],
	"gz_bc_fuji": ["skill/gz_bc_fuji1.mp3", "skill/gz_bc_fuji2.mp3"],
	"gz_bc_huomai": ["skill/gz_bc_huomai1.mp3", "skill/gz_bc_huomai2.mp3"],
	"gz_hj_lierong": ["skill/gz_hj_lierong1.mp3", "skill/gz_hj_lierong2.mp3"],
	"gz_hj_qinbian": ["skill/gz_hj_qinbian1.mp3", "skill/gz_hj_qinbian2.mp3"],
	"gz_hj_yingzheng": ["skill/gz_hj_yingzheng1.mp3", "skill/gz_hj_yingzheng2.mp3"],
	"gz_hj_bolv": ["skill/gz_hj_bolv1.mp3", "skill/gz_hj_bolv2.mp3"],
	"gz_hj_huru": ["skill/gz_hj_huru1.mp3", "skill/gz_hj_huru2.mp3"],
	"gz_hj_wudu": ["skill/gz_hj_wudu1.mp3", "skill/gz_hj_wudu2.mp3"],
	"gz_hj_chengxi": ["skill/gz_hj_chengxi1.mp3", "skill/gz_hj_chengxi2.mp3"],
	"gz_hj_zhuizhu": ["skill/gz_hj_zhuizhu1.mp3", "skill/gz_hj_zhuizhu2.mp3"],
	"gz_hj_shangbai": ["skill/gz_hj_shangbai1.mp3", "skill/gz_hj_shangbai2.mp3"],
	"gz_hj_feilu": ["skill/gz_hj_feilu1.mp3", "skill/gz_hj_feilu2.mp3"],
	"gz_hj_miluan": ["skill/gz_hj_miluan1.mp3", "skill/gz_hj_miluan2.mp3"],
	"gz_hj_huihua": ["skill/gz_hj_huihua1.mp3", "skill/gz_hj_huihua2.mp3"],
	"gz_hanjin_jin_weizhan": ["skill/gz_hanjin_jin_weizhan1.mp3", "skill/gz_hanjin_jin_weizhan2.mp3"],
	"gz_hanjin_jin_fuxin": ["skill/gz_hanjin_jin_fuxin1.mp3", "skill/gz_hanjin_jin_fuxin2.mp3"],
	"gz_hanjin_jin_chuitong": ["skill/gz_hanjin_jin_chuitong1.mp3", "skill/gz_hanjin_jin_chuitong2.mp3"],
	"gz_hanjin_jin_xingtu": ["skill/gz_hanjin_jin_xingtu1.mp3", "skill/gz_hanjin_jin_xingtu2.mp3"],
	"gz_hanjin_jin_tairan": ["skill/gz_hanjin_jin_tairan1.mp3", "skill/gz_hanjin_jin_tairan2.mp3"],
	"gz_hanjin_jin_yimie": ["skill/gz_hanjin_jin_yimie1.mp3", "skill/gz_hanjin_jin_yimie2.mp3"],
	"gz_hanjin_jin_zhaoran": ["skill/gz_hanjin_jin_zhaoran1.mp3", "skill/gz_hanjin_jin_zhaoran2.mp3"],
	"gz_hanjin_jin_xiezheng": ["skill/gz_hanjin_jin_xiezheng1.mp3", "skill/gz_hanjin_jin_xiezheng2.mp3"],
	"gz_hanjin_jin_tongfa": ["skill/gz_hanjin_jin_tongfa1.mp3", "skill/gz_hanjin_jin_tongfa2.mp3"],
	"gz_hanjin_jin_beishi": ["skill/gz_hanjin_jin_beishi1.mp3", "skill/gz_hanjin_jin_beishi2.mp3"],
	"gz_hanjin_jin_rouke": ["skill/gz_hanjin_jin_rouke1.mp3", "skill/gz_hanjin_jin_rouke2.mp3"],
	"gz_hanjin_jin_shunliu": ["skill/gz_hanjin_jin_shunliu1.mp3", "skill/gz_hanjin_jin_shunliu2.mp3"],
	"gz_hanjin_jin_shiren": ["skill/gz_hanjin_jin_shiren1.mp3", "skill/gz_hanjin_jin_shiren2.mp3"],
	"gz_hanjin_jin_xuxia": ["skill/gz_hanjin_jin_xuxia1.mp3", "skill/gz_hanjin_jin_xuxia2.mp3"],
	"gz_hanjin_jin_yishi": ["skill/gz_hanjin_jin_yishi1.mp3", "skill/gz_hanjin_jin_yishi2.mp3"],
	"gz_hanjin_jin_shiduo": ["skill/gz_hanjin_jin_shiduo1.mp3", "skill/gz_hanjin_jin_shiduo2.mp3"],
	"gz_hanjin_jin_quanbian": ["skill/gz_hanjin_jin_quanbian1.mp3", "skill/gz_hanjin_jin_quanbian2.mp3"],
	"gz_hanjin_jin_zhouting": ["skill/gz_hanjin_jin_zhouting1.mp3", "skill/gz_hanjin_jin_zhouting2.mp3"],
	"gz_hanjin_jin_yingqi": ["skill/gz_hanjin_jin_yingqi1.mp3", "skill/gz_hanjin_jin_yingqi2.mp3"],
	"gz_hanjin_jin_shangshi": ["skill/gz_hanjin_jin_shangshi1.mp3", "skill/gz_hanjin_jin_shangshi2.mp3"],
	"gz_hanjin_jin_ejue": ["skill/gz_hanjin_jin_ejue1.mp3", "skill/gz_hanjin_jin_ejue2.mp3"],
	"gz_hanjin_jin_guoyi": ["skill/gz_hanjin_jin_guoyi1.mp3", "skill/gz_hanjin_jin_guoyi2.mp3"],
	"gz_hanjin_jin_ciwei": ["skill/gz_hanjin_jin_ciwei1.mp3", "skill/gz_hanjin_jin_ciwei2.mp3"],
	"gz_hanjin_jin_hongxun": ["skill/gz_hanjin_jin_hongxun1.mp3", "skill/gz_hanjin_jin_hongxun2.mp3"],
	"gz_hanjin_jin_chengliu": ["skill/gz_hanjin_jin_chengliu1.mp3", "skill/gz_hanjin_jin_chengliu2.mp3"],
	"gz_hanjin_jin_keqing": ["skill/gz_hanjin_jin_keqing1.mp3", "skill/gz_hanjin_jin_keqing2.mp3"],
	"gz_hanjin_jin_lvli": ["skill/gz_hanjin_jin_lvli1.mp3", "skill/gz_hanjin_jin_lvli2.mp3"],
	"gz_hanjin_jin_duoqi": ["skill/gz_hanjin_jin_duoqi1.mp3", "skill/gz_hanjin_jin_duoqi2.mp3"],
	"gz_hanjin_jin_qianqu": ["skill/gz_hanjin_jin_qianqu1.mp3", "skill/gz_hanjin_jin_qianqu2.mp3"],
	"gz_hanjin_jin_fuli": ["skill/gz_hanjin_jin_fuli1.mp3", "skill/gz_hanjin_jin_fuli2.mp3"],
	"gz_hanjin_jin_fengwu": ["skill/gz_hanjin_jin_fengwu1.mp3", "skill/gz_hanjin_jin_fengwu2.mp3"],
	"gz_han_niju": [
		"skill/gz_han_niju1.mp3",
		"skill/gz_han_niju2.mp3"
	],
	"gz_hj_beiwu": [
		"skill/gz_hj_beiwu1.mp3",
		"skill/gz_hj_beiwu2.mp3"
	],
	"gz_hj_liuzhu": [
		"skill/gz_hj_liuzhu1.mp3",
		"skill/gz_hj_liuzhu2.mp3"
	],
	"gz_shuishan": [
		"skill/gz_shuishan1.mp3",
		"skill/gz_shuishan2.mp3"
	],
	"gz_roufu": [
		"skill/gz_roufu1.mp3",
		"skill/gz_roufu2.mp3"
	],
	"gz_hj_sidao": [
		"skill/gz_hj_sidao1.mp3",
		"skill/gz_hj_sidao2.mp3"
	],
	"gz_hj_yajun": [
		"skill/gz_hj_yajun1.mp3",
		"skill/gz_hj_yajun2.mp3"
	],
	"gz_hj_tianfu": [
		"skill/gz_hj_tianfu1.mp3",
		"skill/gz_hj_tianfu2.mp3"
	],
	"gz_hj_chengzhi": [
		"skill/gz_hj_chengzhi1.mp3",
		"skill/gz_hj_chengzhi2.mp3"
	],
	"gz_bc_jusang": [
		"skill/gz_bc_jusang1.mp3",
		"skill/gz_bc_jusang2.mp3"
	],
	"gz_bc_jieyan": [
		"skill/gz_bc_jieyan1.mp3",
		"skill/gz_bc_jieyan2.mp3"
	],
	"gz_bc_raoxi": [
		"skill/gz_bc_raoxi1.mp3",
		"skill/gz_bc_raoxi2.mp3"
	],
	"gz_bc_shili": [
		"skill/gz_bc_shili1.mp3",
		"skill/gz_bc_shili2.mp3"
	],
	"gz_bc_guifa": [
		"skill/gz_bc_guifa1.mp3",
		"skill/gz_bc_guifa2.mp3"
	],
	"gz_bc_yibian": [
		"skill/gz_bc_yibian1.mp3",
		"skill/gz_bc_yibian2.mp3"
	],
	"gz_bc_bingjie": [
		"skill/gz_bc_bingjie1.mp3",
		"skill/gz_bc_bingjie2.mp3"
	],
	"gz_bc_xuchuan": [
		"skill/gz_bc_xuchuan1.mp3",
		"skill/gz_bc_xuchuan2.mp3"
	],
	"gz_hj_beiwu_base": [
		"skill/gz_hj_beiwu1.mp3",
		"skill/gz_hj_beiwu2.mp3"
	],
	"gz_hj_beiwu_wuzhong": [
		"skill/gz_hj_beiwu1.mp3",
		"skill/gz_hj_beiwu2.mp3"
	],
	"gz_hj_beiwu_juedou": [
		"skill/gz_hj_beiwu1.mp3",
		"skill/gz_hj_beiwu2.mp3"
	],
	"gz_bc_shili_use": [
		"skill/gz_bc_shili1.mp3",
		"skill/gz_bc_shili2.mp3"
	]
};

// 旧资源保留作兼容；实际公开武将阵亡只读上面的 gz_ 文件。
export const legacyGeneralAudio = [
	"die/caifuren.mp3",
	"die/caimaozhangyun.mp3",
	"die/caiwenji.mp3",
	"die/caiyong.mp3",
	"die/caocao.mp3",
	"die/caochun.mp3",
	"die/caohong.mp3",
	"die/caopi.mp3",
	"die/caoren.mp3",
	"die/caorui.mp3",
	"die/caozhen.mp3",
	"die/cenhun.mp3",
	"die/chendong.mp3",
	"die/chengpu.mp3",
	"die/chengyu.mp3",
	"die/chenqun.mp3",
	"die/cuiyan.mp3",
	"die/daqiao.mp3",
	"die/dianwei.mp3",
	"die/diaochan.mp3",
	"die/dingfeng.mp3",
	"die/dongcheng.mp3",
	"die/dongguiren.mp3",
	"die/dongyun.mp3",
	"die/dongzhao.mp3",
	"die/feiyi.mp3",
	"die/fuhuanghou.mp3",
	"die/fuwan.mp3",
	"die/ganfuren.mp3",
	"die/ganning.mp3",
	"die/gaolan.mp3",
	"die/gaoshun.mp3",
	"die/gongsunzan.mp3",
	"die/guanhai.mp3",
	"die/guanyu.mp3",
	"die/guohuai.mp3",
	"die/guojia.mp3",
	"die/guosi.mp3",
	"die/guyong.mp3",
	"die/handang.mp3",
	"die/hansui.mp3",
	"die/haopu.mp3",
	"die/hejin.mp3",
	"die/heqi.mp3",
	"die/huangfusong.mp3",
	"die/huanggai.mp3",
	"die/huanghao.mp3",
	"die/huangyueying.mp3",
	"die/huangzhong.mp3",
	"die/huatuo.mp3",
	"die/jiaxu.mp3",
	"die/jiling.mp3",
	"die/lidian.mp3",
	"die/lijue.mp3",
	"die/lingtong.mp3",
	"die/liubei.mp3",
	"die/liubian.mp3",
	"die/liubiao.mp3",
	"die/liufeng.mp3",
	"die/liushan.mp3",
	"die/liuxie.mp3",
	"die/liuyao.mp3",
	"die/liuzan.mp3",
	"die/liyan.mp3",
	"die/lvbu.mp3",
	"die/lvfan.mp3",
	"die/lvmeng.mp3",
	"die/machao.mp3",
	"die/madai.mp3",
	"die/mateng.mp3",
	"die/menghuo.mp3",
	"die/mifangfushiren.mp3",
	"die/mifuren.mp3",
	"die/ol_bianfuren.mp3",
	"die/ol_wenqin.mp3",
	"die/ol_yujin.mp3",
	"die/panfeng.mp3",
	"die/pangde.mp3",
	"die/pangtong.mp3",
	"die/pe_mengda.mp3",
	"die/re_lusu.mp3",
	"die/re_taishici.mp3",
	"die/shamoke.mp3",
	"die/shixie.mp3",
	"die/simayi.mp3",
	"die/sp_dongzhuo.mp3",
	"die/sp_zhugeliang.mp3",
	"die/sunce.mp3",
	"die/sunhao.mp3",
	"die/sunjian.mp3",
	"die/sunlang.mp3",
	"die/sunquan.mp3",
	"die/sunshangxiang.mp3",
	"die/sunziliufang.mp3",
	"die/tangji.mp3",
	"die/taoqian.mp3",
	"die/tianchou.mp3",
	"die/tianfeng.mp3",
	"die/tw_baoxin.mp3",
	"die/tw_jianshuo.mp3",
	"die/tw_yufuluo.mp3",
	"die/wangping.mp3",
	"die/wangrong.mp3",
	"die/wangyun.mp3",
	"die/weiyan.mp3",
	"die/weizi.mp3",
	"die/wufu.mp3",
	"die/wuguotai.mp3",
	"die/wujing.mp3",
	"die/xf_huangquan.mp3",
	"die/xiahoudun.mp3",
	"die/xiahouyuan.mp3",
	"die/xiaoqiao.mp3",
	"die/xin_fazheng.mp3",
	"die/xin_masu.mp3",
	"die/xuhuang.mp3",
	"die/xujing.mp3",
	"die/xunyou.mp3",
	"die/xunyu.mp3",
	"die/xurong.mp3",
	"die/xushu.mp3",
	"die/xuzhu.mp3",
	"die/yanbaihu.mp3",
	"die/yangbiao.mp3",
	"die/yangyi.mp3",
	"die/yanrou.mp3",
	"die/yanwen.mp3",
	"die/yuanshao.mp3",
	"die/yuanshu.mp3",
	"die/yuantanyuanxiyuanshang.mp3",
	"die/yuejin.mp3",
	"die/yufan.mp3",
	"die/zangba.mp3",
	"die/zhangfei.mp3",
	"die/zhanghe.mp3",
	"die/zhangjiao.mp3",
	"die/zhangliao.mp3",
	"die/zhanglu.mp3",
	"die/zhangrang.mp3",
	"die/zhangren.mp3",
	"die/zhangshiping.mp3",
	"die/zhangxiu.mp3",
	"die/zhangyi.mp3",
	"die/zhangyì.mp3",
	"die/zhangzhang.mp3",
	"die/zhaoyun.mp3",
	"die/zhenji.mp3",
	"die/zhoutai.mp3",
	"die/zhouyu.mp3",
	"die/zhugedan.mp3",
	"die/zhugeliang.mp3",
	"die/zhurong.mp3",
	"die/zoushi.mp3",
	"die/zuoci.mp3"
];

export function applyGeneralDeathAudio(pack) {
	for (const [id, files] of Object.entries(generalDeathAudio)) {
		const character = pack[id];
		if (!character || !guozhanRosterCharacterVisible(character, id)) continue;
		character.dieAudios = [...files];
	}
}

export function applyGeneralSkillAudio(skills) {
	for (const [id, files] of Object.entries(generalSkillAudio)) {
		const split = id.lastIndexOf("_");
		const info = skills[id] ?? skills[id.slice(0, split)]?.subSkill?.[id.slice(split + 1)];
		if (!info) throw new Error("Unknown guozhan audio skill: " + id);
		info.audio = [...files];
	}
}

// 复制语音时同步已有本地字幕，避免独立文件名导致将池语音预览丢失。
export const generalVoiceTranslations = {
	"#gz_caocao:die": "霸业未成未成啊！",
	"#gz_simayi:die": "难道真是天意难违？",
	"#gz_xiahoudun:die": "两，两边都看不见了……",
	"#gz_zhangliao:die": "真的没想到……",
	"#gz_xuzhu:die": "冷，好冷啊……",
	"#gz_guojia:die": "咳，咳……",
	"#gz_zhenji:die": "悼良会之永绝兮，哀一逝而异乡……",
	"#gz_xiahouyuan:die": "竟然……比我还……快……",
	"#gz_zhanghe:die": "啊……膝盖……中箭了……",
	"#gz_xuhuang:die": "一顿不吃，饿得慌……",
	"#gz_caoren:die": "长江以南，再无王土矣……",
	"#gz_dianwei:die": "主公，快走！",
	"#gz_xunyu:die": "主公要臣死，臣不得不死……",
	"#gz_caopi:die": "子建，子建……",
	"#gz_yuejin:die": "箭疮发作，吾命休矣……",
	"#gz_liubei:die": "这就是桃园吗？",
	"#gz_guanyu:die": "什么？此地名叫麦城？",
	"#gz_zhangfei:die": "实在是，杀不动了……",
	"#gz_zhugeliang:die": "将星陨落，天命难违……",
	"#gz_zhaoyun:die": "这，就是失败的滋味吗？",
	"#gz_machao:die": "（马蹄声远去……）",
	"#gz_huangyueying:die": "亮……",
	"#gz_huangzhong:die": "不得不服老啦~",
	"#gz_weiyan:die": "谁敢杀我？！呃啊……",
	"#gz_pangtong:die": "看来我命中注定将丧命于此……",
	"#gz_sp_zhugeliang:die": "我的计谋竟被……",
	"#gz_liushan:die": "别打脸，我投降还不行吗？",
	"#gz_menghuo:die": "七纵之恩……来世……再报了……",
	"#gz_zhurong:die": "大王，我……先走一步了……",
	"#gz_ganfuren:die": "请替我照顾好阿斗……",
	"#gz_sunquan:die": "父亲，大哥，仲谋愧矣……",
	"#gz_ganning:die": "二十年后，又是一条好汉……",
	"#gz_lvmeng:die": "被看穿了吗……",
	"#gz_huanggai:die": "失血……过多了……",
	"#gz_zhouyu:die": "既生瑜，何生……",
	"#gz_daqiao:die": "伯符，我去了……",
	"#gz_sunshangxiang:die": "不！还不可以死！",
	"#gz_sunjian:die": "有埋伏！呃……啊！！",
	"#gz_xiaoqiao:die": "公瑾……我先走一步……",
	"#gz_re_taishici:die": "无妄之灾，难以避免……",
	"#gz_zhoutai:die": "敌众我寡，无力回天……",
	"#gz_re_lusu:die": "此联盟已破，吴蜀休矣……",
	"#gz_zhangzhang:die": "竭力尽智，死而无憾……",
	"#gz_dingfeng:die": "这风，太冷了……",
	"#gz_huatuo:die": "医者……不能自医啊……",
	"#gz_lvbu:die": "不可能！",
	"#gz_diaochan:die": "父亲大人，对不起……",
	"#gz_re_yuanshao:die": "老天不助我袁家啊！……",
	"#gz_yanwen:die": "这红脸长须大将是……",
	"#gz_jiaxu:die": "我的时辰也到了……",
	"#gz_pangde:die": "四面都是水，我命休矣……",
	"#gz_zhangjiao:die": "黄天，也死了……",
	"#gz_caiwenji:die": "人生几何时，怀忧终年岁……",
	"#gz_mateng:die": "儿子，为爹报仇啊……",
	"#gz_jiling:die": "额，将军为何咆哮不断……",
	"#gz_tianfeng:die": "不纳吾言而反诛吾心，奈何奈何！！",
	"#gz_panfeng:die": "潘凤又被华雄斩啦……",
	"#gz_zoushi:die": "年老色衰了吗？",
	"#gz_hansui:die": "马侄儿为何……啊！",
	"#gz_han_liuxie:die": "为什么，不把复兴汉室的权力交给我……",
	"#gz_han_liubian:die": "侯非侯，王非王……",
	"#gz_han_zhangrang:die": "臣等殄灭，唯陛下自爱……（跳水声）",
	"#gz_han_hejin:die": "不能遗祸世间……",
	"#gz_han_wangyun:die": "努力谢关东诸公，勤以国家为念！",
	"#gz_han_wangrong:die": "谁能护妾身幼子……",
	"#gz_han_fuhuanghou:die": "陛下为何不救臣妾……",
	"#gz_han_fuwan:die": "后会有期……",
	"#gz_han_dongcheng:die": "九泉之下，我等着你曹贼到来！",
	"#gz_han_tangji:die": "皇天崩兮后土颓……",
	"#gz_han_caiyong:die": "感叹世事，何罪之有？",
	"#gz_han_huangfusong:die": "吾只恨黄巾未平，不能报效朝廷……",
	"#gz_han_liuchong:die": "袁术贼子，折我大汉基业……",
	"#gz_han_liuyao:die": "伯符小儿，还我子义！",
	"#gz_han_jianshuo:die": "郭胜，汝竟下此狠手！",
	"#gz_han_luojun:die": "臣不负忠，虽死如是。",
	"#gz_jiangwan:die": "臣即将一死，辅国之事文伟可继……",
	"#gz_zhanghong:die": "惟愿主公从善如流，老臣去矣……",
	"#gz_guosi:die": "伍习，你……",
	"#gz_cuiyan:die": "尔等，皆是欺世盗名之辈！",
	"#gz_caohong:die": "福兮祸所伏……",
	"#gz_feiyi:die": "臣请告陛下，宦权日盛，必乱社稷也……",
	"#gz_guohuai:die": "姜维小儿，竟然……",
	"#gz_xurong:die": "此生无悔，心中无愧……",
	"#gz_han_zhujun:die": "乞降不受，愿一战！",
	"#gz_han_luzhi:die": "历数有尽，天命有归……",
	"#gz_re_lidian:die": "报国杀敌，虽死犹荣……",
	"#gz_zangba:die": "短刃沉江，负主重托……",
	"#gz_madai:die": "反骨贼已除，丞相放心……",
	"#gz_mifuren:die": "阿斗被救，妾身再无牵挂……",
	"#gz_sunce:die": "内事不决问张昭，外事不决问周瑜……",
	"#gz_chendong:die": "杀身卫主，死而无憾！",
	"#gz_sp_dongzhuo:die": "为何人人皆与我为敌？",
	"#gz_zhangren:die": "本将军败于诸葛，无憾！",
	"#gz_han_jiping:die": "医者，不可使人长生……",
	"#gz_han_liuyu:die": "怀柔之计，终非良策……",
	"#gz_zuoci:die": "腾云跨风，飞升太虚……",
	"#gz_bianfuren:die": "心肝涂地，惊愕断绝……",
	"#gz_xunyou:die": "主公，臣下先行告退……",
	"#gz_lingtong:die": "大丈夫，不惧死亡……",
	"#gz_lvfan:die": "闻主公欲授大司马之职，容臣不能……谢恩了……",
	"#gz_masu:die": "败军之罪，万死难赎！",
	"#gz_lijue:die": "若无内讧，也不至如此……",
	"#gz_shamoke:die": "五溪蛮夷，不可能输！",
	"#gz_han_lingju:die": "主上，对不起……",
	"#gz_han_wuqiongzhongji:die": "人终死，杀贼而亡，可乎！",
	"#gz_yujin:die": "忍辱偷生，无颜以面丞相厚恩！",
	"#gz_wangping:die": "无当飞军，也有困于深林之时……",
	"#gz_fazheng:die": "汉室复兴，我，是看不到了……",
	"#gz_wuguotai:die": "卿等，务必用心辅佐仲谋……",
	"#gz_yuanshu:die": "可恶！就差……一步了……",
	"#gz_zhangxiu:die": "若失文和……吾将何归……",
	"#gz_maojie:die": "废立大事，公不可不慎……",
	"#gz_han_liuhong:die": "权利的滋味，让人沉沦……",
	"#gz_han_caojie:die": "皇天必不祚尔……",
	"#gz_bq_tianchou:die": "吾罪大矣，何堪封侯之荣……",
	"#gz_bq_yuanwei:die": "泰山颓，梁木坏，哲人萎……",
	"#gz_bq_chengyu:die": "此诚报效国家之时，吾却休矣……",
	"#gz_bq_chenqun:die": "吾身虽陨，典律昭昭……",
	"#gz_bq_yangyi:die": "我功勋卓著，只为昏君奸臣所害，唉！",
	"#gz_bq_dongyun:die": "大汉，要亡于宦官之手了……",
	"#gz_bq_chengpu:die": "没，没有酒了……",
	"#gz_bq_guyong:die": "病躯渐重，国事难安……",
	"#gz_bq_gaolan:die": "郭图小辈之计……误军呐！",
	"#gz_bq_caifuren:die": "孤儿寡母，何必赶尽杀绝呢……",
	"#gz_bq_taoqian:die": "悔不该差使小人，招此祸患……",
	"#gz_bq_yangfenghanxian:die": "今兵败城破，唯死而已……",
	"#gz_bq_caochun:die": "银甲在身，竟败于你手！",
	"#gz_bq_caozhen:die": "秋雨凄迷，军心已乱……",
	"#gz_bq_zhangyi:die": "大丈夫当战死沙场，马革裹尸而还。",
	"#gz_bq_zhangyì:die": "唯愿百姓，不受此乱所害，哎……",
	"#gz_bq_heqi:die": "别拿走……我的装备！",
	"#gz_bq_handang:die": "今后，只能靠你了……",
	"#gz_bq_gaoshun:die": "生死有命……",
	"#gz_bq_guanhai:die": "这红脸汉子，为何如此眼熟……",
	"#gz_bq_dongguiren:die": "陛下乃大汉皇帝，不可言乞……",
	"#gz_bq_caorui:die": "悔不该耽于逸乐，至有今日……",
	"#gz_bq_liufeng:die": "父亲，为什么……",
	"#gz_bq_sunhao:die": "命啊！命！",
	"#gz_bq_yuantanyuanxiyuanshang:die": "同室内伐，贻笑大方……",
	"#gz_bc_weizi:die": "敌军势众，速退！",
	"#gz_bc_zhangshipingsushuang:die": "奇货犹在，其人老矣……",
	"#gz_bc_yufan:die": "我枉称东方朔再世……",
	"#gz_bc_yufuluo:die": "胡马依北风，越鸟巢南枝……",
	"#gz_mengda:die": "吾一生寡信，今报应果然来矣……",
	"#gz_zhanglu:die": "但，归置于道，无意凡事争斗……",
	"#gz_shixie:die": "我这一生，足矣……",
	"#gz_bc_yangbiao:die": "未能效死佑汉，只因宗族之重……",
	"#gz_re_xushu:die": "娘……孩儿不孝……向您……请罪……",
	"#gz_wujing:die": "贼寇未除，奈何吾身先丧……",
	"#gz_yanbaihu:die": "严舆吾弟，为兄来陪你了……",
	"#gz_yanrou:die": "寒风折戍矛，铁衣裹枯骨……",
	"#gz_bc_xujing:die": "漂薄风波，绝粮茹草……",
	"#gz_bc_liuji:die": "集毕生之力，保国泰民安……",
	"#gz_bc_gongsunzan:die": "我军将败，我已无颜苟活于世……",
	"#gz_xf_huangquan:die": "魏王厚待于我，降魏又有何错？",
	"#gz_bc_zhugedan:die": "诸葛一氏定会为我复仇！",
	"#gz_bc_caimaozhangyun:die": "丞相，冤枉，冤枉啊！",
	"#gz_bc_haopu:die": "徒做奔臣，死无其所……",
	"#gz_bc_liyan:die": "孔明这一走，我算是没指望了……",
	"#gz_bc_zulang:die": "报应竟来得这么快……",
	"#gz_bc_duangui:die": "咱家忠心可鉴啊！！",
	"#gz_bc_sunziliufang:die": "唉，树倒猢狲散，鼓破众人捶呀……",
	"#gz_bc_huanghao:die": "魏军竟然真杀来了！",
	"#gz_bc_cenhun:die": "我为主上出过力！！！呃啊！",
	"#gz_bc_zhangbaozhangliang:die": "大哥二哥，为何当生而不生，当养所不养……",
	"#gz_bc_baoxin:die": "区区黄巾流寇，如何挡我？呃啊……",
	"#gz_bc_sunlang:die": "为关将军死，无憾……",
	"#gz_bc_liuzan:die": "今病困若此，固命也……",
	"#gz_bc_liubiao:die": "优柔寡断，要不得啊……",
	"#gz_wenqin:die": "天不佑国魏！天不佑族文！",
	"#gz_bc_maridi:die": "失节屈辱忧恚！",
	"#gz_han_niju1": "一招之差，不足决此战胜负！",
	"#gz_han_niju2": "这般身手，也敢来战我？",
	"#gz_hj_beiwu1": "器有九距之备，亦有九攻之变。",
	"#gz_hj_beiwu2": "攻城之机变，于此车皆可解之！",
	"#gz_hj_liuzhu1": "辎重调拨，乃国之要务，岂可儿戏！",
	"#gz_hj_liuzhu2": "府库充盈，民有余财，主公师出有名矣。",
	"#gz_shuishan1": "任凭潮涌，连环无惧！",
	"#gz_shuishan2": "并排横江，可利水战！",
	"#gz_roufu1": "今君困顿，扶援相助。",
	"#gz_roufu2": "恤君之患，以相扶援。",
	"#gz_hj_sidao1": "连发伺动，顺手可得。",
	"#gz_hj_sidao2": "伺机而动，此地可窃。",
	"#gz_hj_yajun1": "君子如珩，缨绂有容！",
	"#gz_hj_yajun2": "仁声未闻，岂可先计后兵！",
	"#gz_hj_tianfu1": "丞相已教我识得此计！",
	"#gz_hj_tianfu2": "哼，有破绽！",
	"#gz_hj_chengzhi1": "天文地理，丞相所教，维铭记于心。",
	"#gz_hj_chengzhi2": "哪怕只有一线生机，我也不会放弃！",
	"#gz_bc_jusang1": "临渊勒马，进退维谷！",
	"#gz_bc_jusang2": "前狼后虎，朝不保夕！",
	"#gz_bc_jieyan1": "舍己以私，援君之危急！",
	"#gz_bc_jieyan2": "身为萤火之光，亦当照于天下！",
	"#gz_bc_raoxi1": "夜深枭啼，亡命夺袭！",
	"#gz_bc_raoxi2": "以夜为幕，纵兵逞凶！",
	"#gz_bc_shili1": "已向尔等陈明利害，奉劝尔等早日归降！",
	"#gz_bc_shili2": "此时归降或可封赏，即至城破必斩无赦！",
	"#gz_bc_guifa1": "赤箓护身，神鬼莫当。",
	"#gz_bc_guifa2": "头裹黄巾，代天征伐。",
	"#gz_bc_yibian1": "雷公助我！",
	"#gz_bc_yibian2": "以我之真气，合天地之造化！",
	"#gz_bc_bingjie1": "秉节传旌，心存丹衷。",
	"#gz_bc_bingjie2": "秉节刚劲，奸佞务尽。",
	"#gz_bc_xuchuan1": "火光虽微，但火种不灭。",
	"#gz_bc_xuchuan2": "此身虽朽，未竟之谋当付来人。"
};
