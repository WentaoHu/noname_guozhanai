# 公开国战武将语音修复清单

阵亡语音全部复制/映射为国战 ID 文件（独立发布库 `assets/guozhan/audio/die`）；原来已有的非 gz_ 文件保留用于其他既有引用。晋及双晋不在范围内，晋语音不能用作替补。

## 实际缺失的阵亡语音

| 武将ID | 本机 Noname 来源 | 发布文件 |
| --- | --- | --- |
| gz_han_liuchong | liuchongluojun.mp3 | gz_han_liuchong.mp3 |
| gz_han_luojun | yuanyin.mp3 | gz_han_luojun.mp3 |
| gz_jiangwan | sp_jiangwan.mp3 | gz_jiangwan.mp3 |
| gz_zhanghong | tw_zhanghong.mp3 | gz_zhanghong.mp3 |
| gz_han_zhujun | zhujun.mp3 | gz_han_zhujun.mp3 |
| gz_han_luzhi | sb_yl_luzhi.mp3 | gz_han_luzhi.mp3 |
| gz_han_jiping | wupu.mp3 | gz_han_jiping.mp3 |
| gz_han_liuyu | liuyu.mp3 | gz_han_liuyu.mp3 |
| gz_han_lingju | lingju.mp3 | gz_han_lingju.mp3 |
| gz_maojie | sp_maojie.mp3 | gz_maojie.mp3 |
| gz_han_liuhong | liuhong.mp3 | gz_han_liuhong.mp3 |
| gz_han_caojie | caojie.mp3 | gz_han_caojie.mp3 |
| gz_bq_yuanwei | clan_yangci.mp3 | gz_bq_yuanwei.mp3 |
| gz_bq_yangfenghanxian | qiaorui.mp3 | gz_bq_yangfenghanxian.mp3 |
| gz_bc_liuji | zhuzhi.mp3 | gz_bc_liuji.mp3 |
| gz_bc_zulang | zhangkai.mp3 | gz_bc_zulang.mp3 |
| gz_bc_duangui | zhaozhong.mp3 | gz_bc_duangui.mp3 |
| gz_bc_zhangbaozhangliang | taipingsangong.mp3 | gz_bc_zhangbaozhangliang.mp3 |
| gz_bc_maridi | mamidi.mp3 | gz_bc_maridi.mp3 |

## 技能缺失或无效音频

| 技能ID | 本机来源 | 发布文件 |
| --- | --- | --- |
| gz_han_niju | twxiayong1/2.mp3 | skill/gz_han_niju1.mp3, skill/gz_han_niju2.mp3 |
| gz_hj_beiwu | mbquchong1/2.mp3 | skill/gz_hj_beiwu1.mp3, skill/gz_hj_beiwu2.mp3 |
| gz_hj_liuzhu | tongduo1/2.mp3 | skill/gz_hj_liuzhu1.mp3, skill/gz_hj_liuzhu2.mp3 |
| gz_shuishan | sblianhuan1/2.mp3 | skill/gz_shuishan1.mp3, skill/gz_shuishan2.mp3 |
| gz_roufu | refuyuan1/2.mp3 | skill/gz_roufu1.mp3, skill/gz_roufu2.mp3 |
| gz_hj_sidao | xinfu_sidao1/2.mp3 | skill/gz_hj_sidao1.mp3, skill/gz_hj_sidao2.mp3 |
| gz_hj_yajun | spyajun1/2.mp3 | skill/gz_hj_yajun1.mp3, skill/gz_hj_yajun2.mp3 |
| gz_hj_tianfu | tianfu1/2.mp3 | skill/gz_hj_tianfu1.mp3, skill/gz_hj_tianfu2.mp3 |
| gz_hj_chengzhi | yizhi1/2.mp3 | skill/gz_hj_chengzhi1.mp3, skill/gz_hj_chengzhi2.mp3 |
| gz_bc_jusang | weipo1/2.mp3 | skill/gz_bc_jusang1.mp3, skill/gz_bc_jusang2.mp3 |
| gz_bc_jieyan | sbhongyuan1/2.mp3 | skill/gz_bc_jieyan1.mp3, skill/gz_bc_jieyan2.mp3 |
| gz_bc_raoxi | dcxiaoxi1/2.mp3 | skill/gz_bc_raoxi1.mp3, skill/gz_bc_raoxi2.mp3 |
| gz_bc_shili | sbshipo1/2.mp3 | skill/gz_bc_shili1.mp3, skill/gz_bc_shili2.mp3 |
| gz_bc_guifa | qinbao1/2.mp3 | skill/gz_bc_guifa1.mp3, skill/gz_bc_guifa2.mp3 |
| gz_bc_yibian | leiji1/2.mp3 | skill/gz_bc_yibian1.mp3, skill/gz_bc_yibian2.mp3 |
| gz_bc_bingjie | bingjie1/2.mp3 | skill/gz_bc_bingjie1.mp3, skill/gz_bc_bingjie2.mp3 |
| gz_bc_xuchuan | olsbxinchuan1/2.mp3 | skill/gz_bc_xuchuan1.mp3, skill/gz_bc_xuchuan2.mp3 |

`gz_hj_daixing` 是静默同步的被动技能，不额外触发声音；备武与恃力对应执行子技能共享其本身的专属文件。

## 已有技能音频别名独立化

另将 175 个既有技能/子技能的外部技能 ID 音频引用固定为国战发布库中的实际 MP3 文件路径（例如龙胆的 `longdan_sha1.mp3`、`longdan_sha2.mp3`），使用原有声音，不重复复制已发布文件；公开武将的已解析变体继续保留。

## 全量阵亡映射

| 武将ID | 原文件 | 新文件 |
| --- | --- | --- |
| gz_caocao | die/caocao.mp3 | gz_caocao.mp3 |
| gz_simayi | die/simayi.mp3 | gz_simayi.mp3 |
| gz_xiahoudun | die/xiahoudun.mp3 | gz_xiahoudun.mp3 |
| gz_zhangliao | die/zhangliao.mp3 | gz_zhangliao.mp3 |
| gz_xuzhu | die/xuzhu.mp3 | gz_xuzhu.mp3 |
| gz_guojia | die/guojia.mp3 | gz_guojia.mp3 |
| gz_zhenji | die/zhenji.mp3 | gz_zhenji.mp3 |
| gz_xiahouyuan | die/xiahouyuan.mp3 | gz_xiahouyuan.mp3 |
| gz_zhanghe | die/zhanghe.mp3 | gz_zhanghe.mp3 |
| gz_xuhuang | die/xuhuang.mp3 | gz_xuhuang.mp3 |
| gz_caoren | die/caoren.mp3 | gz_caoren.mp3 |
| gz_dianwei | die/dianwei.mp3 | gz_dianwei.mp3 |
| gz_xunyu | die/xunyu.mp3 | gz_xunyu.mp3 |
| gz_caopi | die/caopi.mp3 | gz_caopi.mp3 |
| gz_yuejin | die/yuejin.mp3 | gz_yuejin.mp3 |
| gz_liubei | die/liubei.mp3 | gz_liubei.mp3 |
| gz_guanyu | die/guanyu.mp3 | gz_guanyu.mp3 |
| gz_zhangfei | die/zhangfei.mp3 | gz_zhangfei.mp3 |
| gz_zhugeliang | die/zhugeliang.mp3 | gz_zhugeliang.mp3 |
| gz_zhaoyun | die/zhaoyun.mp3 | gz_zhaoyun.mp3 |
| gz_machao | die/machao.mp3 | gz_machao.mp3 |
| gz_huangyueying | die/huangyueying.mp3 | gz_huangyueying.mp3 |
| gz_huangzhong | die/huangzhong.mp3 | gz_huangzhong.mp3 |
| gz_weiyan | die/weiyan.mp3 | gz_weiyan.mp3 |
| gz_pangtong | die/pangtong.mp3 | gz_pangtong.mp3 |
| gz_sp_zhugeliang | die/sp_zhugeliang.mp3 | gz_sp_zhugeliang.mp3 |
| gz_liushan | die/liushan.mp3 | gz_liushan.mp3 |
| gz_menghuo | die/menghuo.mp3 | gz_menghuo.mp3 |
| gz_zhurong | die/zhurong.mp3 | gz_zhurong.mp3 |
| gz_ganfuren | die/ganfuren.mp3 | gz_ganfuren.mp3 |
| gz_sunquan | die/sunquan.mp3 | gz_sunquan.mp3 |
| gz_ganning | die/ganning.mp3 | gz_ganning.mp3 |
| gz_lvmeng | die/lvmeng.mp3 | gz_lvmeng.mp3 |
| gz_huanggai | die/huanggai.mp3 | gz_huanggai.mp3 |
| gz_zhouyu | die/zhouyu.mp3 | gz_zhouyu.mp3 |
| gz_daqiao | die/daqiao.mp3 | gz_daqiao.mp3 |
| gz_luxun | die/gz_luxun.mp3 | gz_luxun.mp3 |
| gz_sunshangxiang | die/sunshangxiang.mp3 | gz_sunshangxiang.mp3 |
| gz_sunjian | die/sunjian.mp3 | gz_sunjian.mp3 |
| gz_xiaoqiao | die/xiaoqiao.mp3 | gz_xiaoqiao.mp3 |
| gz_re_taishici | die/re_taishici.mp3 | gz_re_taishici.mp3 |
| gz_zhoutai | die/zhoutai.mp3 | gz_zhoutai.mp3 |
| gz_re_lusu | die/re_lusu.mp3 | gz_re_lusu.mp3 |
| gz_zhangzhang | die/zhangzhang.mp3 | gz_zhangzhang.mp3 |
| gz_dingfeng | die/dingfeng.mp3 | gz_dingfeng.mp3 |
| gz_huatuo | die/huatuo.mp3 | gz_huatuo.mp3 |
| gz_lvbu | die/lvbu.mp3 | gz_lvbu.mp3 |
| gz_diaochan | die/diaochan.mp3 | gz_diaochan.mp3 |
| gz_re_yuanshao | die/yuanshao.mp3 | gz_re_yuanshao.mp3 |
| gz_yanwen | die/yanwen.mp3 | gz_yanwen.mp3 |
| gz_jiaxu | die/jiaxu.mp3 | gz_jiaxu.mp3 |
| gz_pangde | die/pangde.mp3 | gz_pangde.mp3 |
| gz_zhangjiao | die/zhangjiao.mp3 | gz_zhangjiao.mp3 |
| gz_caiwenji | die/caiwenji.mp3 | gz_caiwenji.mp3 |
| gz_mateng | die/mateng.mp3 | gz_mateng.mp3 |
| gz_jiling | die/jiling.mp3 | gz_jiling.mp3 |
| gz_tianfeng | die/tianfeng.mp3 | gz_tianfeng.mp3 |
| gz_panfeng | die/panfeng.mp3 | gz_panfeng.mp3 |
| gz_zoushi | die/zoushi.mp3 | gz_zoushi.mp3 |
| gz_hansui | die/hansui.mp3 | gz_hansui.mp3 |
| gz_han_liuxie | die/liuxie.mp3 | gz_han_liuxie.mp3 |
| gz_han_liubian | die/liubian.mp3 | gz_han_liubian.mp3 |
| gz_han_zhangrang | die/zhangrang.mp3 | gz_han_zhangrang.mp3 |
| gz_han_hejin | die/hejin.mp3 | gz_han_hejin.mp3 |
| gz_han_wangyun | die/wangyun.mp3 | gz_han_wangyun.mp3 |
| gz_han_wangrong | die/wangrong.mp3 | gz_han_wangrong.mp3 |
| gz_han_fuhuanghou | die/fuhuanghou.mp3 | gz_han_fuhuanghou.mp3 |
| gz_han_fuwan | die/fuwan.mp3 | gz_han_fuwan.mp3 |
| gz_han_dongcheng | die/dongcheng.mp3 | gz_han_dongcheng.mp3 |
| gz_han_tangji | die/tangji.mp3 | gz_han_tangji.mp3 |
| gz_han_caiyong | die/caiyong.mp3 | gz_han_caiyong.mp3 |
| gz_han_huangfusong | die/huangfusong.mp3 | gz_han_huangfusong.mp3 |
| gz_han_liuchong | die/liuchongluojun.mp3 | gz_han_liuchong.mp3 |
| gz_han_liuyao | die/liuyao.mp3 | gz_han_liuyao.mp3 |
| gz_han_jianshuo | die/tw_jianshuo.mp3 | gz_han_jianshuo.mp3 |
| gz_han_luojun | die/yuanyin.mp3 | gz_han_luojun.mp3 |
| gz_jiangwan | die/sp_jiangwan.mp3 | gz_jiangwan.mp3 |
| gz_zhanghong | die/tw_zhanghong.mp3 | gz_zhanghong.mp3 |
| gz_guosi | die/guosi.mp3 | gz_guosi.mp3 |
| gz_cuiyan | die/cuiyan.mp3 | gz_cuiyan.mp3 |
| gz_caohong | die/caohong.mp3 | gz_caohong.mp3 |
| gz_jiangwei | die/gz_jiangwei.mp3 | gz_jiangwei.mp3 |
| gz_xusheng | die/gz_xusheng.mp3 | gz_xusheng.mp3 |
| gz_jiangqing | die/gz_jiangqing.mp3 | gz_jiangqing.mp3 |
| gz_feiyi | die/feiyi.mp3 | gz_feiyi.mp3 |
| gz_yuji | die/gz_yuji.mp3 | gz_yuji.mp3 |
| gz_guohuai | die/guohuai.mp3 | gz_guohuai.mp3 |
| gz_xurong | die/xurong.mp3 | gz_xurong.mp3 |
| gz_han_zhujun | die/zhujun.mp3 | gz_han_zhujun.mp3 |
| gz_han_luzhi | die/sb_yl_luzhi.mp3 | gz_han_luzhi.mp3 |
| gz_re_lidian | die/lidian.mp3 | gz_re_lidian.mp3 |
| gz_zangba | die/zangba.mp3 | gz_zangba.mp3 |
| gz_madai | die/madai.mp3 | gz_madai.mp3 |
| gz_mifuren | die/mifuren.mp3 | gz_mifuren.mp3 |
| gz_sunce | die/sunce.mp3 | gz_sunce.mp3 |
| gz_chendong | die/chendong.mp3 | gz_chendong.mp3 |
| gz_sp_dongzhuo | die/sp_dongzhuo.mp3 | gz_sp_dongzhuo.mp3 |
| gz_zhangren | die/zhangren.mp3 | gz_zhangren.mp3 |
| gz_han_jiping | die/wupu.mp3 | gz_han_jiping.mp3 |
| gz_han_liuyu | die/liuyu.mp3 | gz_han_liuyu.mp3 |
| gz_zuoci | die/zuoci.mp3 | gz_zuoci.mp3 |
| gz_bianfuren | die/ol_bianfuren.mp3 | gz_bianfuren.mp3 |
| gz_xunyou | die/xunyou.mp3 | gz_xunyou.mp3 |
| gz_lingtong | die/lingtong.mp3 | gz_lingtong.mp3 |
| gz_lvfan | die/lvfan.mp3 | gz_lvfan.mp3 |
| gz_masu | die/xin_masu.mp3 | gz_masu.mp3 |
| gz_lijue | die/lijue.mp3 | gz_lijue.mp3 |
| gz_shamoke | die/shamoke.mp3 | gz_shamoke.mp3 |
| gz_han_lingju | die/lingju.mp3 | gz_han_lingju.mp3 |
| gz_han_wuqiongzhongji | die/wufu.mp3 | gz_han_wuqiongzhongji.mp3 |
| gz_yujin | die/ol_yujin.mp3 | gz_yujin.mp3 |
| gz_wangping | die/wangping.mp3 | gz_wangping.mp3 |
| gz_fazheng | die/xin_fazheng.mp3 | gz_fazheng.mp3 |
| gz_wuguotai | die/wuguotai.mp3 | gz_wuguotai.mp3 |
| gz_lukang | die/gz_lukang.mp3 | gz_lukang.mp3 |
| gz_yuanshu | die/yuanshu.mp3 | gz_yuanshu.mp3 |
| gz_zhangxiu | die/zhangxiu.mp3 | gz_zhangxiu.mp3 |
| gz_maojie | die/sp_maojie.mp3 | gz_maojie.mp3 |
| gz_han_liuhong | die/liuhong.mp3 | gz_han_liuhong.mp3 |
| gz_han_caojie | die/caojie.mp3 | gz_han_caojie.mp3 |
| gz_bq_tianchou | die/tianchou.mp3 | gz_bq_tianchou.mp3 |
| gz_bq_yuanwei | die/clan_yangci.mp3 | gz_bq_yuanwei.mp3 |
| gz_bq_chengyu | die/chengyu.mp3 | gz_bq_chengyu.mp3 |
| gz_bq_chenqun | die/chenqun.mp3 | gz_bq_chenqun.mp3 |
| gz_bq_yangyi | die/yangyi.mp3 | gz_bq_yangyi.mp3 |
| gz_bq_dongyun | die/dongyun.mp3 | gz_bq_dongyun.mp3 |
| gz_bq_chengpu | die/chengpu.mp3 | gz_bq_chengpu.mp3 |
| gz_bq_guyong | die/guyong.mp3 | gz_bq_guyong.mp3 |
| gz_bq_gaolan | die/gaolan.mp3 | gz_bq_gaolan.mp3 |
| gz_bq_caifuren | die/caifuren.mp3 | gz_bq_caifuren.mp3 |
| gz_bq_taoqian | die/taoqian.mp3 | gz_bq_taoqian.mp3 |
| gz_bq_yangfenghanxian | die/qiaorui.mp3 | gz_bq_yangfenghanxian.mp3 |
| gz_bq_caochun | die/caochun.mp3 | gz_bq_caochun.mp3 |
| gz_bq_caozhen | die/caozhen.mp3 | gz_bq_caozhen.mp3 |
| gz_bq_zhangyi | die/zhangyi.mp3 | gz_bq_zhangyi.mp3 |
| gz_bq_zhangyì | die/zhangyì.mp3 | gz_bq_zhangyì.mp3 |
| gz_bq_heqi | die/heqi.mp3 | gz_bq_heqi.mp3 |
| gz_bq_handang | die/handang.mp3 | gz_bq_handang.mp3 |
| gz_bq_gaoshun | die/gaoshun.mp3 | gz_bq_gaoshun.mp3 |
| gz_bq_guanhai | die/guanhai.mp3 | gz_bq_guanhai.mp3 |
| gz_bq_dongguiren | die/dongguiren.mp3 | gz_bq_dongguiren.mp3 |
| gz_bq_caorui | die/caorui.mp3 | gz_bq_caorui.mp3 |
| gz_bq_liufeng | die/liufeng.mp3 | gz_bq_liufeng.mp3 |
| gz_bq_sunhao | die/sunhao.mp3 | gz_bq_sunhao.mp3 |
| gz_bq_yuantanyuanxiyuanshang | die/yuantanyuanxiyuanshang.mp3 | gz_bq_yuantanyuanxiyuanshang.mp3 |
| gz_bc_weizi | die/weizi.mp3 | gz_bc_weizi.mp3 |
| gz_bc_zhangshipingsushuang | die/zhangshiping.mp3 | gz_bc_zhangshipingsushuang.mp3 |
| gz_bc_yufan | die/yufan.mp3 | gz_bc_yufan.mp3 |
| gz_bc_yufuluo | die/tw_yufuluo.mp3 | gz_bc_yufuluo.mp3 |
| gz_mengda | die/pe_mengda.mp3 | gz_mengda.mp3 |
| gz_tangzi | die/gz_tangzi.mp3 | gz_tangzi.mp3 |
| gz_zhanglu | die/zhanglu.mp3 | gz_zhanglu.mp3 |
| gz_mifangfushiren | die/mifangfushiren.mp3 | gz_mifangfushiren.mp3 |
| gz_liuqi | die/gz_liuqi.mp3 | gz_liuqi.mp3 |
| gz_shixie | die/shixie.mp3 | gz_shixie.mp3 |
| gz_bc_yangbiao | die/yangbiao.mp3 | gz_bc_yangbiao.mp3 |
| gz_dongzhao | die/dongzhao.mp3 | gz_dongzhao.mp3 |
| gz_re_xushu | die/xushu.mp3 | gz_re_xushu.mp3 |
| gz_wujing | die/wujing.mp3 | gz_wujing.mp3 |
| gz_yanbaihu | die/yanbaihu.mp3 | gz_yanbaihu.mp3 |
| gz_yanrou | die/yanrou.mp3 | gz_yanrou.mp3 |
| gz_bc_xujing | die/xujing.mp3 | gz_bc_xujing.mp3 |
| gz_bc_liuji | die/zhuzhi.mp3 | gz_bc_liuji.mp3 |
| gz_bc_gongsunzan | die/gongsunzan.mp3 | gz_bc_gongsunzan.mp3 |
| gz_xf_huangquan | die/xf_huangquan.mp3 | gz_xf_huangquan.mp3 |
| gz_bc_zhugedan | die/zhugedan.mp3 | gz_bc_zhugedan.mp3 |
| gz_bc_caimaozhangyun | die/caimaozhangyun.mp3 | gz_bc_caimaozhangyun.mp3 |
| gz_bc_haopu | die/haopu.mp3 | gz_bc_haopu.mp3 |
| gz_bc_liyan | die/liyan.mp3 | gz_bc_liyan.mp3 |
| gz_bc_zulang | die/zhangkai.mp3 | gz_bc_zulang.mp3 |
| gz_bc_duangui | die/zhaozhong.mp3 | gz_bc_duangui.mp3 |
| gz_bc_sunziliufang | die/sunziliufang.mp3 | gz_bc_sunziliufang.mp3 |
| gz_bc_huanghao | die/huanghao.mp3 | gz_bc_huanghao.mp3 |
| gz_bc_cenhun | die/cenhun.mp3 | gz_bc_cenhun.mp3 |
| gz_bc_zhangbaozhangliang | die/taipingsangong.mp3 | gz_bc_zhangbaozhangliang.mp3 |
| gz_bc_baoxin | die/tw_baoxin.mp3 | gz_bc_baoxin.mp3 |
| gz_bc_sunlang | die/sunlang.mp3 | gz_bc_sunlang.mp3 |
| gz_bc_liuzan | die/liuzan.mp3 | gz_bc_liuzan.mp3 |
| gz_bc_liubiao | die/liubiao.mp3 | gz_bc_liubiao.mp3 |
| gz_xiahouba | die/gz_xiahouba.mp3 | gz_xiahouba.mp3 |
| gz_wenqin | die/ol_wenqin.mp3 | gz_wenqin.mp3 |
| gz_xuyou | die/gz_xuyou.mp3 | gz_xuyou.mp3 |
| gz_panjun | die/gz_panjun.mp3 | gz_panjun.mp3 |
| gz_pengyang | die/gz_pengyang.mp3 | gz_pengyang.mp3 |
| gz_xf_sufei | die/gz_xf_sufei.mp3 | gz_xf_sufei.mp3 |
| gz_bc_maridi | die/mamidi.mp3 | gz_bc_maridi.mp3 |
| gz_zhuling | die/gz_zhuling.mp3 | gz_zhuling.mp3 |
| gz_liuba | die/gz_liuba.mp3 | gz_liuba.mp3 |
| gz_zhugeke | die/gz_zhugeke.mp3 | gz_zhugeke.mp3 |
| gz_huangzu | die/gz_huangzu.mp3 | gz_huangzu.mp3 |
