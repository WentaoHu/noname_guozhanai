# ARCH-01 公开调用索引

基线 `4a6eebe66`。行号取迁移后源文件，符号名用于后续定位。 [迁移报告](ARCH-01-report.md) 解释口径、取值边界、案例和回退。

## 武将、注册技能和 AI 入口

技能显示为 `ID@模块:行号·入口`。模块位于 `apps/core/mode/guozhan/src/skill/character/`。共享技能表的角色包名指向 `apps/core/character/<包>/skill.js`。规则表示入口未声明独立评分，注册表示转交继承或引擎，无独立映射的技能同样保留。统领列记录可配置的翼从，不计入武将技能数。C 编号定位下表，跨包共用的物理实现只计一次。

### guozhan_default · 60

| 武将 ID | 技能入口 | 翼从技能 | 相关判断 |
|---|---|---|---|
| gz_caocao | gz_jianxiong@normal:31·set.ai/ai/effect | — | 无独立命中 |
| gz_simayi | gz_langgu@normal:1209·check/ai、gz_guicai@normal:1224·inherit、gz_yingqi@normal:1228·规则 | — | C214 |
| gz_xiahoudun | gz_ganglie@normal:65·check/ai、gz_chizhong@normal:118·ai/check | — | C202 C203 |
| gz_zhangliao | gz_tuxi@normal:147·set.ai/ai | gz_bingzhou | C109 C204 |
| gz_xuzhu | gz_luoyi@normal:233·set.ai | gz_huwei | 无独立命中 |
| gz_guojia | gz_qingzi@normal:1232·set.ai、gz_yiji@normal:317·set.ai/ai/effect | — | C205 C215 |
| gz_zhenji | luoshen@standard:756·注册、qingguo@standard:801·check/ai/order/effect/skillTagFilter | — | 无独立命中 |
| gz_xiahouyuan | gz_shensu@normal:457·set.ai/inherit、gz_shebian@normal:1261·规则 | — | C206 |
| gz_zhanghe | gz_qiaobian@normal:521·set.ai/ai | — | C207 |
| gz_xuhuang | gz_duanliang@normal:650·check/set.ai/ai/order/result、gz_changqu@normal:719·规则 | — | C208 |
| gz_caoren | gz_weikui@normal:1272·ai/order/result、gz_lizhan@normal:1327·set.ai | gz_niujin | C110 C216 C217 |
| gz_dianwei | gz_qiangxi@normal:790·check/ai/order/result | gz_huwei | C209 |
| gz_xunyu | gz_quhu@normal:852·set.ai/ai/order/result、gz_jieming@normal:950·set.ai/ai/effect | — | C210 C211 |
| gz_caopi | gz_xingshang@normal:1025·规则、gz_fangzhu@normal:1042·set.ai/ai/effect | — | C212 |
| gz_yuejin | gz_xiaoguo@normal:1145·set.ai | — | C213 |
| gz_liubei | gz_rende@normal:1343·check/set.ai/ai/order/effect/result | — | C218 |
| gz_guanyu | gz_wusheng@normal:1483·check/ai/skillTagFilter | gz_piganlidan | C105 |
| gz_zhangfei | gz_paoxiao@normal:1565·ai/skillTagFilter | — | 无独立命中 |
| gz_zhugeliang | gz_guanxing@normal:2313·ai、gz_kongcheng@normal:1614·ai/effect | — | 无独立命中 |
| gz_zhaoyun | gz_longdan@normal:1663·check/ai/order/effect/skillTagFilter、gz_tuzhen@normal:1794·set.ai | gz_baima | C106 C219 |
| gz_machao | gz_mashu@normal:1916·规则、gz_tieji@normal:1820·check/set.ai | gz_xiliang | C108 C220 |
| gz_huangyueying | gz_jizhi@normal:1942·ai、gz_cangji@normal:2330·规则 | — | 无独立命中 |
| gz_huangzhong | gz_liegong@normal:1961·set.ai | — | 无独立命中 |
| gz_weiyan | gz_kuanggu@normal:2009·set.ai | — | C221 |
| gz_pangtong | gz_lianhuan@normal:2079·ai/order/result、gz_niepan@normal:2208·ai/order/result/skillTagFilter | — | C222 |
| gz_sp_zhugeliang | huoji@shenhua:6445·check/ai、bazhen@shenhua:6470·注册、gz_kanpo@normal:2349·inherit | — | 无独立命中 |
| gz_liushan | xiangle@shenhua:3930·ai/effect、gz_fangquan@normal:2376·inherit | — | 无独立命中 |
| gz_menghuo | gz_huoshou@normal:2381·inherit、gz_zaiqi@normal:2400·set.ai | — | C224 |
| gz_zhurong | juxiang@shenhua:5456·ai/effect、lieren@shenhua:5500·check | gz_xiangbing | 无独立命中 |
| gz_ganfuren | gz_shushen@normal:2278·set.ai/ai、shenzhi@sp:39550·check | — | C223 |
| gz_sunquan | gz_zhiheng@normal:2424·inherit | — | 无独立命中 |
| gz_ganning | qixi@standard:1520·check | gz_jinfan | 无独立命中 |
| gz_lvmeng | gz_keji@normal:2475·check、gz_mouduan@normal:2502·规则 | — | 无独立命中 |
| gz_huanggai | gz_kurou@normal:2522·ai/order/result、gz_zhaxiang@normal:2838·规则 | — | C225 |
| gz_zhouyu | gz_yingzi@normal:2865·规则、gz_fanjian@normal:2880·check/ai/order/result | — | 无独立命中 |
| gz_daqiao | gz_guose@normal:2911·ai/order/result、liuli@standard:1686·ai/effect | — | C229 |
| gz_luxun | gz_qianxun@normal:2562·规则、gz_duoshi@normal:2583·check/set.ai | — | C226 |
| gz_sunshangxiang | gz_jieyin@normal:2950·set.ai/ai/order/result、gz_xiaoji@normal:2648·inherit | — | C230 |
| gz_sunjian | yinghun@shenhua:5947·ai/effect | — | 无独立命中 |
| gz_xiaoqiao | gz_tianxiang@normal:2665·ai/effect、gz_hongyan@normal:2768·规则 | — | C227 |
| gz_re_taishici | tianyi@shenhua:7069·ai/result/order、gz_hanzhan@normal:2779·规则 | gz_qua | 无独立命中 |
| gz_zhoutai | gz_buqu@normal:2997·set.ai、gz_fenji@normal:3033·set.ai | — | C231 |
| gz_re_lusu | gz_haoshi@normal:3073·inherit、gz_dimeng@normal:3077·set.ai/inherit | — | C232 |
| gz_zhangzhang | gz_zhijian@normal:3104·check/ai/order/result、gz_guzheng@normal:3127·set.ai | — | 无独立命中 |
| gz_dingfeng | gz_duanbing@normal:2800·ai/skillTagFilter/inherit、fenxun@sp:32278·check/ai/result/order/effect | — | C228 |
| gz_huatuo | new_chuli@rest:15515·check/ai/order/result、gz_qun_jishi@qun:19·check/ai/skillTagFilter | — | C278 |
| gz_lvbu | wushuang@standard:1985·注册、gz_qun_xiaomeng@qun:30·set.ai | gz_bingzhou | C109 C270 |
| gz_diaochan | lijian@standard:2110·check/ai/result/order/effect、rebiyue@refresh:15822·注册 | — | 无独立命中 |
| gz_re_yuanshao | gz_luanji@normal:3246·check | — | C234 |
| gz_yanwen | gz_qun_shuangxiong@qun:58·check/set.ai | — | 无独立命中 |
| gz_jiaxu | gz_qun_wansha@qun:107·规则、luanwu@shenhua:6286·ai/result/order/effect、gz_weimu@normal:3381·check/ai/effect | — | C235 |
| gz_pangde | gz_pd_mashu@normal:1936·inherit、gz_qun_menghan@qun:129·check | — | C271 |
| gz_zhangjiao | releiji@shenhua:7479·ai/effect、guidao@shenhua:8699·ai | gz_huangjin_leishi | C107 |
| gz_caiwenji | gz_qun_beige@qun:146·inherit、gz_duanchang@normal:3427·ai/effect | — | C236 |
| gz_mateng | gz_mt_mashu@normal:1931·inherit、xiongyi@sp:39421·ai/result/order | gz_xiliang | C108 |
| gz_jiling | gz_qun_shuangren@qun:157·set.ai | — | C272 |
| gz_tianfeng | gz_qun_sijian@qun:199·set.ai、gz_suishi@normal:3556·check | — | C237 C273 |
| gz_panfeng | gz_qun_kuangfu@qun:216·ai/order/result/inherit | — | C274 |
| gz_zoushi | gz_qun_huoshui@qun:247·check/ai/order/result/skillTagFilter、gz_qun_qingcheng@qun:280·ai/order/result | — | 无独立命中 |
| gz_hansui | gz_mashu@normal:1916·规则、gz_qun_xiaoni@qun:298·set.ai/ai/order/result | gz_xiliang | C108 C275 |

### guozhan_han · 15

| 武将 ID | 技能入口 | 翼从技能 | 相关判断 |
|---|---|---|---|
| gz_han_liuxie | gz_han_tianming@han:318·check、gz_han_mizhao@han:332·check/set.ai/ai/order/result | — | C139 C141 C149 C151 |
| gz_han_liubian | gz_han_shiyuan@han:390·规则、gz_han_dushi@han:405·规则 | — | 无独立命中 |
| gz_han_zhangrang | gz_han_taoluan@han:428·set.ai/ai/order/result | — | C152 |
| gz_han_hejin | gz_han_mouzhu@han:500·ai/order/result、gz_han_gounan@han:517·规则 | — | C153 |
| gz_han_wangyun | gz_han_lianji@han:541·check/ai/order/effect/result、gz_han_dingzhu@han:595·set.ai | — | C141 C143 C144 C145 |
| gz_han_wangrong | gz_han_minsi@han:628·ai/order/result、gz_han_zhuide@han:665·规则 | — | 无独立命中 |
| gz_han_fuhuanghou | gz_han_zhukong@han:692·check、gz_han_qiuyuan@han:717·set.ai | — | C142 C154 |
| gz_han_fuwan | gz_han_moukui@han:760·set.ai | gz_mushun_discard | C155 |
| gz_han_dongcheng | gz_han_chengzhao@han:797·set.ai/ai/skillTagFilter | — | C156 |
| gz_han_tangji | gz_han_aiwu@han:827·set.ai、gz_han_juebie@han:869·set.ai | — | C141 C150 C157 C158 |
| gz_han_caiyong | gz_han_zhudian@han:894·set.ai、gz_han_botong@han:919·check/set.ai/ai/order/result/skillTagFilter | — | C159 |
| gz_han_huangfusong | gz_han_fenyue@han:1017·set.ai/ai/order/result | — | C139 C140 C160 |
| gz_han_liuchong | gz_han_jinnu@han:1079·规则、gz_han_weitun@han:1093·set.ai | — | C161 |
| gz_han_liuyao | gz_han_kannan@han:1182·ai/order/result、gz_han_niju@han:1241·规则 | — | C141 C146 C147 C148 C162 |
| gz_han_jianshuo | gz_han_jibing@han:1278·check | gz_xiyuanjun | C163 C284 |

### guozhan_zhen · 10

| 武将 ID | 技能入口 | 翼从技能 | 相关判断 |
|---|---|---|---|
| gz_caohong | fake_huyuan@zhen:57·set.ai、heyi@zhen:140·规则 | — | C285 |
| gz_jiangwei | gz_hj_tiaoxin@hanjinZhen:132·ai/order/result、gz_hj_tianfu@hanjinZhen:165·规则、gz_hj_chengzhi@hanjinZhen:182·规则 | gz_bazhen | C111 C195 |
| gz_xusheng | gz_hj_yicheng@hanjinZhen:307·共用、gz_hj_pojun@hanjinZhen:335·共用 | — | C191 C198 |
| gz_jiangqing | gz_hj_shangyi@hanjinZhen:277·check/ai/order/result、niaoxiang@zhen:341·规则 | — | C201 |
| gz_feiyi | gz_shengxi@zhen:162·规则、gz_hj_shoucheng@hanjinZhen:195·共用 | — | C196 |
| gz_yuji | gz_hj_qianhuan@hanjinZhen:364·set.ai | — | C199 |
| gz_guohuai | gz_hj_jingce@hanjinZhen:44·规则、gz_hj_pigong@hanjinZhen:56·set.ai、gz_hj_pingyu@hanjinZhen:96·共用 | — | C193 C194 |
| gz_xurong | gz_hj_piaolu@hanjinZhen:404·set.ai、gz_hj_shajue@hanjinZhen:437·规则 | — | C200 |
| gz_han_zhujun | gz_han_cuipo@hanExpansions:60·共用、gz_han_huyi@hanExpansions:93·规则 | — | C166 |
| gz_han_luzhi | gz_han_yongliang@hanExpansions:112·check/ai/order/result、gz_han_beikou@hanExpansions:138·共用、gz_han_xiuti@hanExpansions:164·set.ai | — | C167 C168 C169 |

### guozhan_shi · 10

| 武将 ID | 技能入口 | 翼从技能 | 相关判断 |
|---|---|---|---|
| gz_re_lidian | gz_hj_xunxun@hanjinShi:210·规则、wangxi@refresh:17742·check/ai | — | 无独立命中 |
| gz_zangba | gz_hengjiang@shi:7·set.ai/ai/effect | gz_qingzhou | C280 |
| gz_madai | gz_md_mashu@normal:1926·inherit、gz_hj_qianxi@hanjinShi:221·set.ai | — | C188 |
| gz_mifuren | gz_hj_guixiu@hanjinShi:265·规则、gz_hj_yongjue@hanjinShi:277·ai/order/result | — | C189 |
| gz_sunce | jiang@shenhua:4423·ai/order/effect、yingyang@shi:168·set.ai、gz_hj_hunshang@hanjinShi:341·共用 | — | C187 |
| gz_chendong | gz_hj_duanxie@hanjinShi:401·规则、gz_hj_fenming@hanjinShi:360·check/set.ai/ai/order/result | gz_lujiang | C185 C186 |
| gz_sp_dongzhuo | hengzheng@sp:38897·check/ai/skillTagFilter、fake_baoling@shi:350·inherit | — | 无独立命中 |
| gz_zhangren | gz_hj_chuanxin@hanjinShi:410·check/set.ai、gz_hj_longfei@hanjinShi:439·规则 | — | C183 C184 C190 C281 C282 C283 |
| gz_han_jiping | gz_han_lieyi@hanExpansions:178·check/ai/effect、gz_han_gudu@hanExpansions:216·check | — | C170 C171 C281 C282 C283 |
| gz_han_liuyu | gz_han_suifu@hanExpansions:259·check/set.ai、gz_han_anjing@hanExpansions:280·共用 | — | C164 C165 |

### guozhan_bian · 10

| 武将 ID | 技能入口 | 翼从技能 | 相关判断 |
|---|---|---|---|
| gz_zuoci | gz_hj_huaxing@hanjinBian:235·check/set.ai/ai/order/result | — | C002 |
| gz_bianfuren | gz_hj_wanwei@hanjinBian:41·set.ai、gz_hj_yuejian@hanjinBian:92·共用 | — | C174 C175 |
| gz_xunyou | gz_qice@bian:569·check/ai/order/result、gz_hj_zhiyu@hanjinBian:117·check | — | C001 C003 C174 C282 |
| gz_lingtong | xuanlve@rest:16870·set.ai/ai/effect、yongjin@refresh:8992·ai/result/order/effect | — | C279 |
| gz_lvfan | gz_hj_diaodu@hanjinBian:186·check/set.ai、gz_diancai@bian:821·规则 | — | C006 C174 C178 |
| gz_masu | gz_hj_sanyao@hanjinBian:133·check/ai/order/result、gz_hj_zhiman@hanjinBian:162·check/set.ai | — | C002 C003 C004 C174 C176 C177 C282 |
| gz_lijue | gz_hj_xiongsuan@hanjinBian:300·check/ai/order/result、gz_hj_naoxi@hanjinBian:346·check | gz_feixiong | C005 C174 |
| gz_shamoke | gzjili@sp:29373·ai/effect | — | 无独立命中 |
| gz_han_lingju | gz_han_jieyuan@hanExpansions:289·set.ai、gz_han_fenxin@hanExpansions:320·check | — | C002 C004 C164 C172 C282 |
| gz_han_wuqiongzhongji | gz_han_chujian@hanExpansions:333·check、gz_han_xinji@hanExpansions:373·inherit | — | C173 C282 |

### guozhan_quan · 10

| 武将 ID | 技能入口 | 翼从技能 | 相关判断 |
|---|---|---|---|
| gz_yujin | gz_jieyue@quan:245·set.ai/ai | — | C003 C247 C249 C254 C255 C282 |
| gz_wangping | gz_hj_jianglue@hanjinQuan:188·set.ai/ai/order/result | gz_wudang | C179 C182 |
| gz_fazheng | gz_hj_dingjun@hanjinQuan:128·set.ai、gz_hj_enyuan@hanjinQuan:168·规则 | — | C003 C004 C181 C248 C249 C263 C264 C265 C282 |
| gz_wuguotai | gzbuyi@rest:13022·check/set.ai、ganlu@yijiang:14131·ai/result/order/effect | — | C004 C250 C251 C277 C281 C282 C283 |
| gz_lukang | gz_hj_jueyan@hanjinQuan:241·set.ai、gz_hj_keshou@hanjinQuan:323·check | — | C003 C004 C249 C266 C267 C268 C269 C282 |
| gz_yuanshu | gz_hj_yongsi@hanjinQuan:400·set.ai/ai/order/result、gz_hj_weidi@hanjinQuan:421·inherit | — | C003 C004 C248 C249 C250 C252 C281 C282 C283 |
| gz_zhangxiu | gz_hj_congjian@hanjinQuan:363·规则、gz_hj_fudi@hanjinQuan:373·set.ai | gz_huche | C179 C180 |
| gz_maojie | gz_hj_zhengbi@hanjinQuan:28·set.ai/ai/order/result、gz_fengying@quan:205·ai/order/result | — | C003 C246 C248 C249 C259 C260 C261 C262 C282 |
| gz_han_liuhong | gz_han_yujue@hanExpansions:395·set.ai | — | C003 C004 C248 C249 C250 C253 C281 C282 C283 |
| gz_han_caojie | gz_han_xuanhu@hanExpansions:443·set.ai、gz_han_shouxi@hanExpansions:473·set.ai | — | C003 C164 C248 C249 C256 C257 C258 C282 |

### guozhan_fenbi · 5

| 武将 ID | 技能入口 | 翼从技能 | 相关判断 |
|---|---|---|---|
| gz_han_luojun | gz_han_minze@han:1117·check/ai/order/result、gz_han_jiebing@han:1145·check/ai/order/result | — | C003 C122 C123 C124 C125 C126 C127 C249 C282 |
| gz_jiangwan | gz_hj_beiwu@hanjinZhen:221·ai/check/inherit、gz_hj_liuzhu@hanjinZhen:248·共用 | — | C136 C192 C197 |
| gz_zhanghong | gz_shuishan@normal:3152·ai/order/result、gz_roufu@normal:3171·共用 | — | C003 C122 C128 C129 C130 C131 C132 C233 C249 C282 |
| gz_guosi | gz_hj_xiongsuan@hanjinBian:300·check/ai/order/result、gz_hj_sidao@hanjinBian:362·set.ai | gz_feixiong | C003 C122 C137 C174 C249 C282 |
| gz_cuiyan | gz_hj_yajun@hanjinQuan:73·set.ai、gz_hj_daixing@hanjinQuan:107·共用 | — | C003 C122 C128 C133 C134 C135 C179 C249 C282 |

### guozhan_bingqing_shi · 10

| 武将 ID | 技能入口 | 翼从技能 | 相关判断 |
|---|---|---|---|
| gz_bq_tianchou | gz_bq_fengyin@bingqing:38·共用、gz_bq_jingchu@bingqing:49·set.ai | — | C007 C029 C138 |
| gz_bq_yuanwei | gz_bq_suoling@bingqing:68·set.ai/ai/order/result、gz_bq_qufeng@bingqing:103·set.ai | — | C008 C030 C031 C032 C282 |
| gz_bq_chengyu | gz_bq_danli@bingqing:116·set.ai、gz_bq_tuoxian@bingqing:140·set.ai | — | C007 C033 C034 C138 C282 |
| gz_bq_chenqun | gz_bq_pindi@bingqing:166·check/ai/order/result、gz_bq_faen@bingqing:206·check | — | C009 C010 C018 C035 |
| gz_bq_yangyi | gz_bq_duduan@bingqing:215·set.ai、gz_bq_gufen@bingqing:241·set.ai | — | C007 C011 C138 |
| gz_bq_dongyun | gz_bq_bingzheng@bingqing:256·set.ai、gz_bq_sheyan@bingqing:274·set.ai | — | C012 C013 |
| gz_bq_chengpu | gz_bq_tieji@bingqing:301·check/set.ai/ai/order/skillTagFilter、gz_bq_chunyi@bingqing:329·ai/order/result | — | C007 C014 C138 |
| gz_bq_guyong | gz_bq_mizhong@bingqing:362·ai、gz_bq_bingyi@bingqing:371·check/set.ai | — | C015 |
| gz_bq_gaolan | gz_bq_xizhen@bingqing:390·set.ai、gz_bq_shandi@bingqing:407·set.ai | — | C003 C007 C016 C036 C037 C138 C282 |
| gz_bq_caifuren | gz_bq_qieting@bingqing:420·set.ai、gz_bq_xianzhou@bingqing:446·set.ai/ai/order/result | — | C007 C017 C038 C039 |

### guozhan_bingqing_nu · 10

| 武将 ID | 技能入口 | 翼从技能 | 相关判断 |
|---|---|---|---|
| gz_bq_taoqian | gz_bq_lizhi@bingqingNu:64·共用、gz_bq_zhouyou@bingqingNu:80·ai/check | gz_bq_danyang | C021 C022 C238 |
| gz_bq_yangfenghanxian | gz_bq_bajia@bingqingNu:101·ai/effect | — | C021 C239 C240 |
| gz_bq_caochun | gz_bq_durui@bingqingNu:169·共用 | gz_bq_hubao | C021 |
| gz_bq_caozhen | gz_bq_sizhen@bingqingNu:191·共用 | gz_bq_hubao | C021 |
| gz_bq_zhangyi | gz_bq_yuexian@bingqingNu:203·check/set.ai | gz_bq_wudang | C021 C182 |
| gz_bq_zhangyì | gz_bq_dianjun@bingqingNu:258·check、gz_bq_kangrui@bingqingNu:279·set.ai | — | C245 |
| gz_bq_heqi | gz_bq_shanji@bingqingNu:307·check/set.ai/ai/order/result、gz_bq_huajia@bingqingNu:334·规则 | gz_bq_danyang | C023 C242 |
| gz_bq_handang | gz_bq_gongqi@bingqingNu:342·check/set.ai/ai/order/result、gz_bq_chiyuan@bingqingNu:360·set.ai/ai/order/result | gz_bq_jiefan | C024 C025 C027 C238 C242 C243 C244 |
| gz_bq_gaoshun | gz_bq_xunji@bingqingNu:375·set.ai、gz_bq_huanjia@bingqingNu:388·set.ai | gz_bq_xianzhen | C026 C028 C241 |
| gz_bq_guanhai | gz_bq_xiewei@bingqingNu:415·check/ai/order/result、gz_bq_youque@bingqingNu:451·ai/order/result | gz_bq_qingzhou | 无独立命中 |

### guozhan_bingqing_fa · 5

| 武将 ID | 技能入口 | 翼从技能 | 相关判断 |
|---|---|---|---|
| gz_bq_dongguiren | gz_bq_jinchong@bingqingFa:92·set.ai、gz_bq_shanglian@bingqingFa:126·set.ai | — | C019 C113 C114 C115 |
| gz_bq_caorui | gz_bq_xinggong@bingqingFa:140·set.ai/ai/order/result、gz_bq_huikuo@bingqingFa:171·set.ai | — | C019 C112 C116 |
| gz_bq_liufeng | gz_bq_xiansi@bingqingFa:186·check/set.ai/ai/order/result | — | C112 C113 C117 C118 |
| gz_bq_sunhao | gz_bq_canshi@bingqingFa:242·set.ai、gz_bq_chouhai@bingqingFa:266·规则 | — | C112 C119 C120 |
| gz_bq_yuantanyuanxiyuanshang | gz_bq_neifa@bingqingFa:269·check/set.ai | — | C020 C113 C121 |

### guozhan_buchen_shang · 15

| 武将 ID | 技能入口 | 翼从技能 | 相关判断 |
|---|---|---|---|
| gz_bc_weizi | gz_bc_xingwu@buchen:50·check、gz_bc_liejie@buchen:69·set.ai | — | C042 C050 |
| gz_bc_zhangshipingsushuang | gz_bc_zilei@buchen:96·set.ai、gz_bc_yixie@buchen:128·set.ai/ai/order/result | — | C040 |
| gz_bc_yufan | gz_bc_zongxuan@buchen:139·规则、zhiyan@yijiang:12548·ai | — | 无独立命中 |
| gz_bc_yufuluo | gz_bc_xiaoshi@buchen:165·规则、gz_bc_lidong@buchen:171·规则 | — | 无独立命中 |
| gz_mengda | qiuan@offline:39829·check/ai、gz_bc_liangfan@buchen:193·规则 | — | 无独立命中 |
| gz_tangzi | gz_bc_fuhai@buchen:211·set.ai | — | 无独立命中 |
| gz_zhanglu | gz_bc_mijiao@buchen:222·set.ai/ai/order/result、gz_bc_guian@buchen:237·set.ai | — | C043 C044 C051 |
| gz_mifangfushiren | mffengshi@sp2:16916·effect | — | 无独立命中 |
| gz_liuqi | gz_bc_wenji@buchen:289·set.ai、gz_bc_tunjiang@buchen:317·共用 | — | C003 C040 C041 C045 C052 C249 C282 |
| gz_shixie | gzbiluan@rest:12190·规则、gz_bc_lixia@buchen:351·set.ai | — | C040 C041 |
| gz_bc_yangbiao | gz_bc_rangjie@buchen:454·规则、gz_bc_yichi@buchen:472·ai/order/result | — | C003 C053 C249 C282 |
| gz_dongzhao | gz_bc_fuxiao@buchen:485·set.ai/ai/order/result、gz_bc_daoyun@buchen:505·set.ai/ai/order/result | — | C003 C004 C040 C041 C046 C047 C054 C055 C249 C250 C281 C282 C283 |
| gz_re_xushu | gz_bc_zhuhai@buchen:520·set.ai、gz_bc_xibie@buchen:551·check | — | C003 C040 C048 C056 C249 C282 |
| gz_wujing | gz_bc_heji@buchen:562·规则、gz_bc_fengyang@buchen:578·共用 | — | C040 C041 |
| gz_yanbaihu | gz_bc_zhidao@buchen:594·set.ai、gz_bc_yijili@buchen:622·规则 | — | C049 |

### guozhan_buchen_zhong · 15

| 武将 ID | 技能入口 | 翼从技能 | 相关判断 |
|---|---|---|---|
| gz_yanrou | gz_bc_guixin@buchenZhong:87·check/ai/order/result、gz_bc_dizai@buchenZhong:111·set.ai | — | C087 C089 C091 C282 |
| gz_bc_xujing | gz_bc_xuming@buchenZhong:130·ai/order/result、gz_bc_jingde@buchenZhong:153·规则 | — | C087 C099 |
| gz_bc_liuji | gz_bc_jusang@buchenZhong:166·check、gz_bc_jieyan@buchenZhong:199·check | — | C090 |
| gz_bc_gongsunzan | gz_bc_zhusai@buchenZhong:214·check、gz_bc_yanhang@buchenZhong:233·set.ai | — | C081 C087 C088 C092 C093 |
| gz_xf_huangquan | gz_bc_jianshu@buchenZhong:298·set.ai、gz_bc_zhongqin@buchenZhong:342·规则 | — | C080 C095 C138 |
| gz_bc_zhugedan | gz_bc_gongao@buchenZhong:351·ai、gz_bc_juyi@buchenZhong:364·set.ai | — | C082 |
| gz_bc_caimaozhangyun | gz_bc_zhuliu@buchenZhong:388·规则、gz_bc_dielang@buchenZhong:415·规则 | — | 无独立命中 |
| gz_bc_haopu | gz_bc_weigu@buchenZhong:465·set.ai | — | C088 |
| gz_bc_liyan | gz_bc_duyun@buchenZhong:490·set.ai/ai/order/result、gz_bc_hengzi@buchenZhong:513·set.ai | — | C080 C087 C088 C092 C097 C100 C101 |
| gz_bc_zulang | gz_bc_raoxi@buchenZhong:549·check、gz_bc_shili@buchenZhong:564·ai/order/result | — | C083 C087 C092 |
| gz_bc_duangui | gz_bc_jiejun@buchenZhong:661·check | — | C087 C094 |
| gz_bc_sunziliufang | gz_bc_jianji@buchenZhong:685·规则、gz_bc_shezhao@buchenZhong:715·set.ai | — | C087 C095 C096 |
| gz_bc_huanghao | gz_bc_qinqing@buchenZhong:743·set.ai、gz_bc_huisheng@buchenZhong:765·set.ai | — | C002 C080 C084 C088 C097 C098 |
| gz_bc_cenhun | gz_bc_xingzhu@buchenZhong:779·check/ai/order/result、gz_bc_zhongshi@buchenZhong:823·共用 | — | C080 |
| gz_bc_zhangbaozhangliang | gz_bc_guifa@buchenZhong:834·共用、gz_bc_yibian@buchenZhong:871·check/set.ai | — | C080 C085 C086 |

### guozhan_buchen_xia · 15

| 武将 ID | 技能入口 | 翼从技能 | 相关判断 |
|---|---|---|---|
| gz_bc_baoxin | gz_bc_xuelu@buchenXia:91·set.ai | — | C059 C065 C066 |
| gz_bc_sunlang | gz_bc_juyi_shu@buchenXia:130·check、gz_bc_yingshou@buchenXia:155·共用 | — | C057 C067 |
| gz_bc_liuzan | gz_bc_zhongyi@buchenXia:169·set.ai | — | C068 |
| gz_bc_liubiao | gz_bc_kanzhen@buchenXia:191·set.ai/ai/order/result、gz_bc_pianan@buchenXia:217·ai | — | C069 C070 |
| gz_xiahouba | gz_bc_baolie@buchenXia:279·set.ai | — | C057 C071 |
| gz_wenqin | gz_bc_guangao@buchenXia:319·set.ai | — | C060 C072 |
| gz_xuyou | gz_bc_shicai@buchenXia:358·规则、gz_bc_chenglve@buchenXia:366·共用 | — | C057 |
| gz_panjun | gz_bc_guanwei@buchenXia:423·set.ai、gz_bc_gongqing@buchenXia:448·规则 | — | C058 C061 |
| gz_pengyang | gz_bc_fenao@buchenXia:467·check、gz_bc_jincai@buchenXia:488·set.ai | — | C073 C074 C075 |
| gz_xf_sufei | gz_bc_shujian@buchenXia:570·set.ai | — | C058 |
| gz_bc_maridi | gz_bc_bingjie@buchenXia:716·order、gz_bc_xuchuan@buchenXia:737·set.ai | — | C062 C076 |
| gz_zhuling | gz_bc_jixian@buchenXia:752·set.ai | — | C077 |
| gz_liuba | gz_bc_liuzhuan@buchenXia:768·set.ai、gz_bc_langji@buchenXia:804·规则 | — | C063 C078 |
| gz_zhugeke | aocai@sp:39784·ai/result/order/effect、gzduwu@rest:9935·set.ai/ai/order/result | gz_bq_danyang | C079 C276 |
| gz_huangzu | gz_bc_xishe@buchenXia:815·set.ai | — | C064 |

## 决策用途与反向使用者

模式根目录为 `apps/core/mode/guozhan/src/`。角色技能模块位于 `skill/character/`，目录外入口列出文件名。印牌请求者可来自任一公开 ID，按当时同势力的明置统领与剩余槽位决定。对应行列出启用印牌的统领来源。

| 索引 | 模块与符号 | 源码行 | 分类 | 目的或接口 | 依据 | 武将 ID |
|---|---|---|---|---|---|---|
| C001 | bian.gz_qice | 703 | 复用 | reservePeach | 共用 | gz_xunyou |
| C002 | bianAI.shouldReplaceVice | 16 | 复用 | protectsLife | 共用 | gz_bc_huanghao, gz_han_lingju, gz_masu, gz_zuoci |
| C003 | bianAI.reservePeach | 24 | 复用 | publicRevival | 共用 | gz_bc_yangbiao, gz_bq_gaolan, gz_cuiyan, gz_dongzhao, gz_fazheng, gz_guosi, gz_han_caojie, gz_han_liuhong, gz_han_luojun, gz_liuqi, gz_lukang, gz_maojie, gz_masu, gz_re_xushu, gz_xunyou, gz_yuanshu, gz_yujin, gz_zhanghong |
| C003 | bianAI.reservePeach | 24 | 迁移 | 友方 | M | gz_bc_yangbiao, gz_bq_gaolan, gz_cuiyan, gz_dongzhao, gz_fazheng, gz_guosi, gz_han_caojie, gz_han_liuhong, gz_han_luojun, gz_liuqi, gz_lukang, gz_maojie, gz_masu, gz_re_xushu, gz_xunyou, gz_yuanshu, gz_yujin, gz_zhanghong |
| C003 | bianAI.reservePeach | 23 | 迁移 | 持牌 | M | gz_bc_yangbiao, gz_bq_gaolan, gz_cuiyan, gz_dongzhao, gz_fazheng, gz_guosi, gz_han_caojie, gz_han_liuhong, gz_han_luojun, gz_liuqi, gz_lukang, gz_maojie, gz_masu, gz_re_xushu, gz_xunyou, gz_yuanshu, gz_yujin, gz_zhanghong |
| C004 | bianAI.lethal | 28 | 复用 | publicRevival | 共用 | gz_dongzhao, gz_fazheng, gz_han_lingju, gz_han_liuhong, gz_lukang, gz_masu, gz_wuguotai, gz_yuanshu |
| C005 | bianAI.copyTrick | 52 | 免迁 | get.effect | 综合 | gz_lijue |
| C005 | bianAI.copyTrick | 43 | 迁移 | 已知手牌 | M | gz_lijue |
| C005 | bianAI.copyTrick | 42 | 迁移 | 态度 | M | gz_lijue |
| C006 | bianAI.equipmentPlan | 66 | 复用 | visibleSkill | 共用 | gz_lvfan |
| C006 | bianAI.equipmentPlan | 70 | 迁移 | 友方 | M | gz_lvfan |
| C007 | bingqing.ally | 8 | 免迁 | 规则 | 规则 | gz_bq_caifuren, gz_bq_chengpu, gz_bq_chengyu, gz_bq_gaolan, gz_bq_tianchou, gz_bq_yangyi |
| C008 | bingqing.gz_bq_qufeng | 110 | 迁移 | 态度 | M | gz_bq_yuanwei |
| C009 | bingqing.gz_bq_pindi | 189 | 迁移 | 态度 | M | gz_bq_chenqun |
| C010 | bingqing.gz_bq_faen | 210 | 迁移 | 态度 | M | gz_bq_chenqun |
| C011 | bingqing.gz_bq_gufen | 247 | 迁移 | 态度 | M | gz_bq_yangyi |
| C012 | bingqing.gz_bq_bingzheng | 260,265 | 迁移 | 态度 | M | gz_bq_dongyun |
| C013 | bingqing.gz_bq_sheyan | 286 | 免迁 | get.effect | 综合 | gz_bq_dongyun |
| C014 | bingqing.gz_bq_tieji | 319 | 迁移 | 态度 | M | gz_bq_chengpu |
| C015 | bingqing.gz_bq_bingyi | 385 | 迁移 | 态度 | M | gz_bq_guyong |
| C016 | bingqing.gz_bq_shandi | 414 | 迁移 | 态度 | M | gz_bq_gaolan |
| C017 | bingqing.gz_bq_xianzhou | 460 | 免迁 | get.damageEffect | 综合 | gz_bq_caifuren |
| C018 | bingqing.rankCards | 519 | 迁移 | 态度 | M | gz_bq_chenqun |
| C019 | bingqingFa.ally | 9 | 特例 | 身份 | 身份 | gz_bq_caorui, gz_bq_dongguiren |
| C020 | bingqingFa.gz_bq_neifa | 331 | 免迁 | get.effect | 综合 | gz_bq_yuantanyuanxiyuanshang |
| C020 | bingqingFa.gz_bq_neifa | 294 | 免迁 | get.recoverEffect | 综合 | gz_bq_yuantanyuanxiyuanshang |
| C021 | bingqingNu.ally | 7 | 特例 | 身份 | 身份 | gz_bq_caochun, gz_bq_caozhen, gz_bq_taoqian, gz_bq_yangfenghanxian, gz_bq_zhangyi |
| C022 | bingqingNu.gz_bq_zhouyou | 89 | 迁移 | 态度 | M | gz_bq_taoqian |
| C023 | bingqingNu.gz_bq_shanji | 315 | 迁移 | 持牌 | M | gz_bq_heqi |
| C024 | bingqingNu.gz_bq_gongqi | 351 | 迁移 | 态度 | M | gz_bq_handang |
| C025 | bingqingNu.gz_bq_chiyuan | 369 | 迁移 | 态度 | M | gz_bq_handang |
| C026 | bingqingNu.gz_bq_xunji | 380 | 免迁 | get.effect | 综合 | gz_bq_gaoshun |
| C027 | bingqingNuFollowers.gz_bq_jiefan | 65 | 免迁 | get.recoverEffect | 综合 | gz_bq_handang |
| C028 | bingqingNuFollowers.gz_bq_xianzhen | 78 | 迁移 | 态度 | M | gz_bq_gaoshun |
| C029 | bingqingShiAI.leaveScore | 13 | 免迁 | get.effect | 综合 | gz_bq_tianchou |
| C029 | bingqingShiAI.leaveScore | 9 | 迁移 | 态度 | M | gz_bq_tianchou |
| C030 | bingqingShiAI.orderScore | 24 | 复用 | publicRevival | 共用 | gz_bq_yuanwei |
| C030 | bingqingShiAI.orderScore | 19 | 特例 | 已知手牌 | 颜色 | gz_bq_yuanwei |
| C030 | bingqingShiAI.orderScore | 18 | 迁移 | 态度 | M | gz_bq_yuanwei |
| C031 | bingqingShiAI.orderTarget | 34 | 迁移 | 态度 | M | gz_bq_yuanwei |
| C032 | bingqingShiAI.acceptOrder | 40 | 免迁 | get.effect | 综合 | gz_bq_yuanwei |
| C032 | bingqingShiAI.acceptOrder | 39 | 迁移 | 态度 | M | gz_bq_yuanwei |
| C033 | bingqingShiAI.courageChoice | 48 | 复用 | protectsLife | 共用 | gz_bq_chengyu |
| C033 | bingqingShiAI.courageChoice | 45 | 迁移 | 态度 | M | gz_bq_chengyu |
| C033 | bingqingShiAI.courageChoice | 46 | 迁移 | 持牌 | M | gz_bq_chengyu |
| C034 | bingqingShiAI.rescueSwap | 63 | 复用 | protectsLife | 共用 | gz_bq_chengyu |
| C034 | bingqingShiAI.rescueSwap | 55 | 复用 | publicRevival | 共用 | gz_bq_chengyu |
| C035 | bingqingShiAI.rankScore | 74 | 迁移 | 态度 | M | gz_bq_chenqun |
| C035 | bingqingShiAI.rankScore | 77 | 迁移 | 持牌 | M | gz_bq_chenqun |
| C036 | bingqingShiAI.assaultCost | 85 | 复用 | reservePeach | 共用 | gz_bq_gaolan |
| C036 | bingqingShiAI.assaultCost | 88 | 迁移 | 态度 | M | gz_bq_gaolan |
| C037 | bingqingShiAI.allowDiscard | 96,97 | 迁移 | 持牌 | M | gz_bq_gaolan |
| C038 | bingqingShiAI.listenScore | 102 | 迁移 | 态度 | M | gz_bq_caifuren |
| C039 | bingqingShiAI.provinceScore | 116,121 | 免迁 | get.damageEffect | 综合 | gz_bq_caifuren |
| C039 | bingqingShiAI.provinceScore | 113 | 迁移 | 态度 | M | gz_bq_caifuren |
| C040 | buchen.ally | 7 | 免迁 | 规则 | 规则 | gz_bc_zhangshipingsushuang, gz_dongzhao, gz_liuqi, gz_re_xushu, gz_shixie, gz_wujing |
| C041 | buchen.enemy | 8 | 特例 | 规则敌方 | 规则 | gz_dongzhao, gz_liuqi, gz_shixie, gz_wujing |
| C042 | buchen.gz_bc_liejie | 78 | 迁移 | 保牌 | K | gz_bc_weizi |
| C042 | buchen.gz_bc_liejie | 91 | 迁移 | 态度 | M | gz_bc_weizi |
| C043 | buchen.gz_bc_mijiao | 229 | 免迁 | get.damageEffect | 综合 | gz_zhanglu |
| C043 | buchen.gz_bc_mijiao | 232 | 迁移 | 态度 | M | gz_zhanglu |
| C044 | buchen.gz_bc_guian | 246 | 迁移 | 态度 | M | gz_zhanglu |
| C045 | buchen.gz_bc_wenji | 305 | 复用 | keepCost | 共用 | gz_liuqi |
| C046 | buchen.gz_bc_fuxiao | 500 | 迁移 | 态度 | M | gz_dongzhao |
| C047 | buchen.gz_bc_daoyun | 510 | 复用 | keepCost | 共用 | gz_dongzhao |
| C048 | buchen.gz_bc_xibie | 556 | 迁移 | 态度 | M | gz_re_xushu |
| C049 | buchen.gz_bc_zhidao | 598 | 迁移 | 态度 | M | gz_yanbaihu |
| C050 | buchenShangAI.xingwu | 14 | 特例 | 已知手牌 | 合法 | gz_bc_weizi |
| C050 | buchenShangAI.xingwu | 11,15 | 迁移 | 态度 | M | gz_bc_weizi |
| C051 | buchenShangAI.mijiaoTarget | 40 | 免迁 | get.damageEffect | 综合 | gz_zhanglu |
| C051 | buchenShangAI.mijiaoTarget | 31 | 免迁 | get.recoverEffect | 综合 | gz_zhanglu |
| C051 | buchenShangAI.mijiaoTarget | 32 | 特例 | 已知手牌 | 牌值 | gz_zhanglu |
| C051 | buchenShangAI.mijiaoTarget | 29 | 迁移 | 友方 | M | gz_zhanglu |
| C051 | buchenShangAI.mijiaoTarget | 38 | 迁移 | 态度 | M | gz_zhanglu |
| C052 | buchenShangAI.wenjiTarget | 49 | 复用 | keepCost | 共用 | gz_liuqi |
| C052 | buchenShangAI.wenjiTarget | 46 | 迁移 | 态度 | M | gz_liuqi |
| C053 | buchenShangAI.yichiTarget | 72 | 复用 | keepCost | 共用 | gz_bc_yangbiao |
| C053 | buchenShangAI.yichiTarget | 63 | 特例 | 已知手牌 | 颜色 | gz_bc_yangbiao |
| C053 | buchenShangAI.yichiTarget | 62 | 迁移 | 态度 | M | gz_bc_yangbiao |
| C054 | buchenShangAI.fuxiaoChoice | 80,81 | 迁移 | 友方 | M | gz_dongzhao |
| C055 | buchenShangAI.daoyunTarget | 85 | 免迁 | get.damageEffect | 综合 | gz_dongzhao |
| C055 | buchenShangAI.daoyunTarget | 88,93 | 复用 | keepCost | 共用 | gz_dongzhao |
| C055 | buchenShangAI.daoyunTarget | 94 | 复用 | publicRevival | 共用 | gz_dongzhao |
| C055 | buchenShangAI.daoyunTarget | 94 | 复用 | rescueEstimate | 共用 | gz_dongzhao |
| C056 | buchenShangAI.zhuhaiCost | 103 | 复用 | keepCost | 共用 | gz_re_xushu |
| C057 | buchenXia.ally | 6 | 免迁 | 规则 | 规则 | gz_bc_sunlang, gz_xiahouba, gz_xuyou |
| C058 | buchenXia.supportCost | 66 | 复用 | createDecisionContext | 试点 | gz_panjun, gz_xf_sufei |
| C058 | buchenXia.supportCost | 68 | 复用 | keepBasic | 试点 | gz_panjun, gz_xf_sufei |
| C058 | buchenXia.supportCost | 67 | 复用 | view.attitude | 试点 | gz_panjun, gz_xf_sufei |
| C059 | buchenXia.gz_bc_xuelu | 112 | 复用 | createDecisionContext | 试点 | gz_bc_baoxin |
| C059 | buchenXia.gz_bc_xuelu | 113 | 复用 | friend | 试点 | gz_bc_baoxin |
| C059 | buchenXia.gz_bc_xuelu | 113 | 复用 | view.attitude | 试点 | gz_bc_baoxin |
| C060 | buchenXia.gz_bc_guangao | 351 | 复用 | createDecisionContext | 试点 | gz_wenqin |
| C060 | buchenXia.gz_bc_guangao | 351 | 复用 | friend | 试点 | gz_wenqin |
| C061 | buchenXia.gz_bc_guanwei | 438 | 缺口 | 手牌可用性 | 观微 | gz_panjun |
| C062 | buchenXia.gz_bc_xuchuan | 743 | 复用 | createDecisionContext | 试点 | gz_bc_maridi |
| C062 | buchenXia.gz_bc_xuchuan | 743 | 复用 | friend | 试点 | gz_bc_maridi |
| C063 | buchenXia.gz_bc_liuzhuan | 796 | 复用 | createDecisionContext | 试点 | gz_liuba |
| C064 | buchenXia.gz_bc_xishe | 824 | 免迁 | get.damageEffect | 综合 | gz_huangzu |
| C064 | buchenXia.gz_bc_xishe | 826 | 免迁 | get.effect | 综合 | gz_huangzu |
| C064 | buchenXia.gz_bc_xishe | 824 | 复用 | createDecisionContext | 试点 | gz_huangzu |
| C064 | buchenXia.gz_bc_xishe | 824 | 复用 | enemy | 试点 | gz_huangzu |
| C065 | buchenXiaAI.bloodOrder | 15 | 免迁 | get.effect | 综合 | gz_bc_baoxin |
| C065 | buchenXiaAI.bloodOrder | 12 | 复用 | createDecisionContext | 试点 | gz_bc_baoxin |
| C065 | buchenXiaAI.bloodOrder | 14 | 复用 | enemy | 试点 | gz_bc_baoxin |
| C065 | buchenXiaAI.bloodOrder | 13 | 迁移 | 持牌 | M | gz_bc_baoxin |
| C066 | buchenXiaAI.bloodCost | 19 | 复用 | createDecisionContext | 试点 | gz_bc_baoxin |
| C066 | buchenXiaAI.bloodCost | 20 | 复用 | keepBasic | 试点 | gz_bc_baoxin |
| C067 | buchenXiaAI.protect | 28,29 | 免迁 | get.effect | 综合 | gz_bc_sunlang |
| C067 | buchenXiaAI.protect | 26 | 复用 | createDecisionContext | 试点 | gz_bc_sunlang |
| C067 | buchenXiaAI.protect | 29 | 复用 | enemy | 试点 | gz_bc_sunlang |
| C067 | buchenXiaAI.protect | 28 | 复用 | friend | 试点 | gz_bc_sunlang |
| C068 | buchenXiaAI.convert | 35 | 复用 | createDecisionContext | 试点 | gz_bc_liuzan |
| C068 | buchenXiaAI.convert | 36 | 复用 | rescue | 试点 | gz_bc_liuzan |
| C069 | buchenXiaAI.banquetScore | 57 | 免迁 | get.damageEffect | 综合 | gz_bc_liubiao |
| C069 | buchenXiaAI.banquetScore | 41 | 复用 | createDecisionContext | 试点 | gz_bc_liubiao |
| C069 | buchenXiaAI.banquetScore | 50 | 复用 | knownCards | 试点 | gz_bc_liubiao |
| C069 | buchenXiaAI.banquetScore | 53 | 复用 | unknownCards | 试点 | gz_bc_liubiao |
| C070 | buchenXiaAI.banquet | 63 | 复用 | createDecisionContext | 试点 | gz_bc_liubiao |
| C070 | buchenXiaAI.banquet | 64 | 复用 | view.ownHand | 试点 | gz_bc_liubiao |
| C071 | buchenXiaAI.challenge | 71 | 复用 | createDecisionContext | 试点 | gz_xiahouba |
| C071 | buchenXiaAI.challenge | 72 | 复用 | knownCards | 试点 | gz_xiahouba |
| C072 | buchenXiaAI.extraSha | 84 | 免迁 | get.effect | 综合 | gz_wenqin |
| C072 | buchenXiaAI.extraSha | 80 | 复用 | createDecisionContext | 试点 | gz_wenqin |
| C072 | buchenXiaAI.extraSha | 83 | 复用 | enemy | 试点 | gz_wenqin |
| C072 | buchenXiaAI.extraSha | 82 | 复用 | friend | 试点 | gz_wenqin |
| C072 | buchenXiaAI.extraSha | 81 | 复用 | view.handCount | 试点 | gz_wenqin |
| C073 | buchenXiaAI.convertHand | 88 | 复用 | createDecisionContext | 试点 | gz_pengyang |
| C073 | buchenXiaAI.convertHand | 89 | 复用 | rescue | 试点 | gz_pengyang |
| C073 | buchenXiaAI.convertHand | 89 | 迁移 | 持牌 | M | gz_pengyang |
| C074 | buchenXiaAI.extraTrick | 98 | 免迁 | get.effect | 综合 | gz_pengyang |
| C074 | buchenXiaAI.extraTrick | 94 | 复用 | createDecisionContext | 试点 | gz_pengyang |
| C074 | buchenXiaAI.extraTrick | 96,97 | 复用 | enemy | 试点 | gz_pengyang |
| C074 | buchenXiaAI.extraTrick | 95 | 复用 | friend | 试点 | gz_pengyang |
| C074 | buchenXiaAI.extraTrick | 97 | 复用 | view.handCount | 试点 | gz_pengyang |
| C074 | buchenXiaAI.extraTrick | 97 | 复用 | view.hp | 试点 | gz_pengyang |
| C075 | buchenXiaAI.refuseTrick | 102 | 免迁 | get.effect | 综合 | gz_pengyang |
| C075 | buchenXiaAI.refuseTrick | 103 | 复用 | createDecisionContext | 试点 | gz_pengyang |
| C075 | buchenXiaAI.refuseTrick | 106 | 复用 | enemy | 试点 | gz_pengyang |
| C075 | buchenXiaAI.refuseTrick | 101 | 特例 | 响应者手牌 | 响应 | gz_pengyang |
| C076 | buchenXiaAI.executeOrder | 120 | 免迁 | get.effect | 综合 | gz_bc_maridi |
| C076 | buchenXiaAI.executeOrder | 111 | 复用 | createDecisionContext | 试点 | gz_bc_maridi |
| C076 | buchenXiaAI.executeOrder | 112 | 复用 | enemy | 试点 | gz_bc_maridi |
| C076 | buchenXiaAI.executeOrder | 117 | 复用 | rescue | 试点 | gz_bc_maridi |
| C077 | buchenXiaAI.rush | 125 | 免迁 | get.effect | 综合 | gz_zhuling |
| C077 | buchenXiaAI.rush | 124 | 复用 | createDecisionContext | 试点 | gz_zhuling |
| C077 | buchenXiaAI.rush | 125 | 复用 | enemy | 试点 | gz_zhuling |
| C077 | buchenXiaAI.rush | 126 | 复用 | rescue | 试点 | gz_zhuling |
| C077 | buchenXiaAI.rush | 126,127 | 复用 | view.handCount | 试点 | gz_zhuling |
| C078 | buchenXiaAI.collect | 131 | 复用 | createDecisionContext | 试点 | gz_liuba |
| C078 | buchenXiaAI.collect | 133 | 复用 | friend | 试点 | gz_liuba |
| C079 | buchenXiaAI.duwuRisk | 138 | 复用 | createDecisionContext | 试点 | gz_zhugeke |
| C079 | buchenXiaAI.duwuRisk | 141 | 复用 | knownCards | 试点 | gz_zhugeke |
| C079 | buchenXiaAI.duwuRisk | 139 | 复用 | rescue | 试点 | gz_zhugeke |
| C079 | buchenXiaAI.duwuRisk | 140 | 复用 | visibleSkill | 共用 | gz_zhugeke |
| C080 | buchenZhong.ally | 7 | 免迁 | 规则 | 规则 | gz_bc_cenhun, gz_bc_huanghao, gz_bc_liyan, gz_bc_zhangbaozhangliang, gz_xf_huangquan |
| C081 | buchenZhong.gz_bc_yanhang | 253 | 迁移 | 态度 | M | gz_bc_gongsunzan |
| C081 | buchenZhong.gz_bc_yanhang | 254 | 迁移 | 持牌 | M | gz_bc_gongsunzan |
| C082 | buchenZhong.gz_bc_juyi | 371 | 迁移 | 友方 | M | gz_bc_zhugedan |
| C083 | buchenZhong.gz_bc_shili | 586 | 迁移 | 态度 | M | gz_bc_zulang |
| C084 | buchenZhong.gz_bc_huisheng | 771 | 迁移 | 友方 | M | gz_bc_huanghao |
| C085 | buchenZhong.gz_bc_guifa | 864 | 免迁 | get.damageEffect | 综合 | gz_bc_zhangbaozhangliang |
| C086 | buchenZhong.gz_bc_yibian | 877,881 | 免迁 | get.effect | 综合 | gz_bc_zhangbaozhangliang |
| C087 | buchenZhongAI.enemy | 8 | 特例 | 暗将负态度 | 暗将 | gz_bc_duangui, gz_bc_gongsunzan, gz_bc_liyan, gz_bc_sunziliufang, gz_bc_xujing, gz_bc_zulang, gz_yanrou |
| C087 | buchenZhongAI.enemy | 8 | 迁移 | 友方 | M | gz_bc_duangui, gz_bc_gongsunzan, gz_bc_liyan, gz_bc_sunziliufang, gz_bc_xujing, gz_bc_zulang, gz_yanrou |
| C087 | buchenZhongAI.enemy | 8 | 迁移 | 态度 | M | gz_bc_duangui, gz_bc_gongsunzan, gz_bc_liyan, gz_bc_sunziliufang, gz_bc_xujing, gz_bc_zulang, gz_yanrou |
| C088 | buchenZhongAI.rescue | 10 | 特例 | 救命牌 | 桃酒 | gz_bc_gongsunzan, gz_bc_haopu, gz_bc_huanghao, gz_bc_liyan |
| C089 | buchenZhongAI.cancelAlliance | 17 | 复用 | publicRevival | 共用 | gz_yanrou |
| C089 | buchenZhongAI.cancelAlliance | 16 | 迁移 | 友方 | M | gz_yanrou |
| C090 | buchenZhongAI.intercept | 22 | 免迁 | get.effect | 综合 | gz_bc_liuji |
| C090 | buchenZhongAI.intercept | 21 | 迁移 | 友方 | M | gz_bc_liuji |
| C091 | buchenZhongAI.cover | 28,29 | 复用 | publicRevival | 共用 | gz_yanrou |
| C091 | buchenZhongAI.cover | 27 | 迁移 | 友方 | M | gz_yanrou |
| C092 | buchenZhongAI.attack | 36 | 免迁 | get.effect | 综合 | gz_bc_gongsunzan, gz_bc_liyan, gz_bc_zulang |
| C093 | buchenZhongAI.raidAnswer | 47 | 迁移 | 友方 | M | gz_bc_gongsunzan |
| C094 | buchenZhongAI.rescueTrick | 54 | 免迁 | get.damageEffect | 综合 | gz_bc_duangui |
| C094 | buchenZhongAI.rescueTrick | 55,57 | 免迁 | get.effect | 综合 | gz_bc_duangui |
| C094 | buchenZhongAI.rescueTrick | 53 | 迁移 | 友方 | M | gz_bc_duangui |
| C095 | buchenZhongAI.slotValue | 64 | 复用 | protectsLife | 共用 | gz_bc_sunziliufang, gz_xf_huangquan |
| C096 | buchenZhongAI.recommend | 79 | 迁移 | 友方 | M | gz_bc_sunziliufang |
| C097 | buchenZhongAI.material | 87 | 迁移 | 保牌 | K | gz_bc_huanghao, gz_bc_liyan |
| C098 | buchenZhongAI.recastTarget | 94 | 迁移 | 已知手牌与装备 | M | gz_bc_huanghao |
| C099 | buchenZhongAI.pathValue | 109 | 迁移 | 友方 | M | gz_bc_xujing |
| C100 | buchenZhongAI.delivery | 116,121 | 迁移 | 友方 | M | gz_bc_liyan |
| C101 | buchenZhongAI.removeTarget | 148 | 免迁 | get.effect | 综合 | gz_bc_liyan |
| C101 | buchenZhongAI.removeTarget | 148 | 迁移 | 友方 | M | gz_bc_liyan |
| C102 | commanders.removalCost | 488 | 复用 | protectsLife | 共用 | 全池同势力动态入口 |
| C103 | commanders.unspentSaves | 493 | 免迁 | cardSavable | 合法性 | 全池同势力动态入口 |
| C104 | commanders.wantsToPrint | 500 | 免迁 | cardSavable | 合法性 | 全池同势力动态入口 |
| C104 | commanders.wantsToPrint | 508,537,541,542 | 免迁 | get.effect | 综合 | 全池同势力动态入口 |
| C104 | commanders.wantsToPrint | 520,534 | 复用 | protectsLife | 共用 | 全池同势力动态入口 |
| C104 | commanders.wantsToPrint | 501,506,524,541 | 迁移 | 友方 | M | 全池同势力动态入口 |
| C104 | commanders.wantsToPrint | 538 | 迁移 | 已知手牌 | M | 全池同势力动态入口 |
| C104 | commanders.wantsToPrint | 536,541,542 | 迁移 | 态度 | M | 全池同势力动态入口 |
| C105 | commanders.gz_piganlidan | 717 | 免迁 | get.effect | 综合 | gz_guanyu |
| C105 | commanders.gz_piganlidan | 706 | 迁移 | 态度 | M | gz_guanyu |
| C106 | commanders.gz_baima | 730 | 迁移 | 态度 | M | gz_zhaoyun |
| C107 | commanders.gz_huangjin_leishi | 756 | 迁移 | 态度 | M | gz_zhangjiao |
| C108 | commanders.gz_xiliang | 784 | 迁移 | 态度 | M | gz_hansui, gz_machao, gz_mateng |
| C109 | commanders.gz_bingzhou | 835 | 免迁 | get.damageEffect | 综合 | gz_lvbu, gz_zhangliao |
| C109 | commanders.gz_bingzhou | 831 | 复用 | visibleSkill | 共用 | gz_lvbu, gz_zhangliao |
| C109 | commanders.gz_bingzhou | 828 | 迁移 | 可见牌与数量 | M | gz_lvbu, gz_zhangliao |
| C109 | commanders.gz_bingzhou | 825 | 迁移 | 态度 | M | gz_lvbu, gz_zhangliao |
| C110 | commanders.gz_niujin | 865 | 免迁 | 规则 | 规则 | gz_caoren |
| C111 | commanders.gz_bazhen | 953 | 免迁 | get.effect | 综合 | gz_jiangwei |
| C112 | faAI.friend | 5 | 特例 | 身份 | 身份 | gz_bq_caorui, gz_bq_liufeng, gz_bq_sunhao |
| C113 | faAI.rescue | 6 | 特例 | 救命牌 | 桃酒 | gz_bq_dongguiren, gz_bq_liufeng, gz_bq_yuantanyuanxiyuanshang |
| C114 | faAI.compareSwap | 16 | 迁移 | 态度 | M | gz_bq_dongguiren |
| C115 | faAI.comparePartner | 32 | 迁移 | 可见牌与数量 | M | gz_bq_dongguiren |
| C115 | faAI.comparePartner | 30,31 | 迁移 | 态度 | M | gz_bq_dongguiren |
| C116 | faAI.safeLink | 60 | 特例 | 已知手牌 | 属性 | gz_bq_caorui |
| C116 | faAI.safeLink | 59 | 迁移 | 态度 | M | gz_bq_caorui |
| C117 | faAI.inverseChoice | 103 | 迁移 | 态度 | M | gz_bq_liufeng |
| C118 | faAI.inverseAttack | 136 | 免迁 | get.effect | 综合 | gz_bq_liufeng |
| C118 | faAI.inverseAttack | 135 | 迁移 | 态度 | M | gz_bq_liufeng |
| C119 | faAI.drawReplacement | 141 | 迁移 | 态度 | M | gz_bq_sunhao |
| C120 | faAI.acceptDraw | 169 | 迁移 | 态度 | M | gz_bq_sunhao |
| C121 | faAI.neifaDiscard | 210 | 免迁 | get.effect | 综合 | gz_bq_yuantanyuanxiyuanshang |
| C121 | faAI.neifaDiscard | 200 | 迁移 | 持牌 | M | gz_bq_yuantanyuanxiyuanshang |
| C122 | fenbiAI.protect | 10 | 复用 | keepBasic | 试点 | gz_cuiyan, gz_guosi, gz_han_luojun, gz_zhanghong |
| C122 | fenbiAI.protect | 11 | 复用 | reservePeach | 共用 | gz_cuiyan, gz_guosi, gz_han_luojun, gz_zhanghong |
| C122 | fenbiAI.protect | 11 | 复用 | view.hp | 试点 | gz_cuiyan, gz_guosi, gz_han_luojun, gz_zhanghong |
| C123 | fenbiAI.handAfterGift | 17 | 复用 | view.handCount | 试点 | gz_han_luojun |
| C124 | fenbiAI.minzeCard | 22 | 复用 | createDecisionContext | 试点 | gz_han_luojun |
| C124 | fenbiAI.minzeCard | 28 | 复用 | keepCost | 共用 | gz_han_luojun |
| C125 | fenbiAI.minzeTarget | 32 | 复用 | createDecisionContext | 试点 | gz_han_luojun |
| C125 | fenbiAI.minzeTarget | 33 | 复用 | friend | 试点 | gz_han_luojun |
| C125 | fenbiAI.minzeTarget | 36,37,38 | 复用 | view.handCount | 试点 | gz_han_luojun |
| C125 | fenbiAI.minzeTarget | 37,38 | 复用 | view.hp | 试点 | gz_han_luojun |
| C126 | fenbiAI.canUseJiebing | 44 | 免迁 | 规则 | 规则 | gz_han_luojun |
| C126 | fenbiAI.canUseJiebing | 44 | 复用 | visibleSkill | 共用 | gz_han_luojun |
| C127 | fenbiAI.jiebingButton | 64 | 免迁 | get.effect | 综合 | gz_han_luojun |
| C127 | fenbiAI.jiebingButton | 49 | 复用 | createDecisionContext | 试点 | gz_han_luojun |
| C127 | fenbiAI.jiebingButton | 63 | 复用 | enemy | 试点 | gz_han_luojun |
| C127 | fenbiAI.jiebingButton | 58 | 复用 | friend | 试点 | gz_han_luojun |
| C127 | fenbiAI.jiebingButton | 53 | 复用 | keepCost | 共用 | gz_han_luojun |
| C128 | fenbiAI.chance | 83 | 复用 | friend | 试点 | gz_cuiyan, gz_zhanghong |
| C128 | fenbiAI.chance | 78 | 复用 | knownCards | 试点 | gz_cuiyan, gz_zhanghong |
| C128 | fenbiAI.chance | 79 | 复用 | unknownCards | 试点 | gz_cuiyan, gz_zhanghong |
| C129 | fenbiAI.benefit | 94 | 复用 | view.handCount | 试点 | gz_zhanghong |
| C129 | fenbiAI.benefit | 96 | 复用 | view.hp | 试点 | gz_zhanghong |
| C130 | fenbiAI.shuishanScore | 106 | 复用 | keepCost | 共用 | gz_zhanghong |
| C130 | fenbiAI.shuishanScore | 100 | 复用 | view.handCount | 试点 | gz_zhanghong |
| C131 | fenbiAI.shuishanTarget | 111 | 复用 | createDecisionContext | 试点 | gz_zhanghong |
| C131 | fenbiAI.shuishanTarget | 112 | 复用 | friend | 试点 | gz_zhanghong |
| C132 | fenbiAI.compareCard | 121 | 复用 | createDecisionContext | 试点 | gz_zhanghong |
| C132 | fenbiAI.compareCard | 124 | 复用 | friend | 试点 | gz_zhanghong |
| C132 | fenbiAI.compareCard | 124 | 复用 | keepCost | 共用 | gz_zhanghong |
| C133 | fenbiAI.yajunScore | 144 | 复用 | keepCost | 共用 | gz_cuiyan |
| C133 | fenbiAI.yajunScore | 141,143 | 复用 | view.handCount | 试点 | gz_cuiyan |
| C134 | fenbiAI.yajunTarget | 149 | 复用 | createDecisionContext | 试点 | gz_cuiyan |
| C134 | fenbiAI.yajunTarget | 150 | 复用 | enemy | 试点 | gz_cuiyan |
| C135 | fenbiAI.yajunCard | 157 | 复用 | createDecisionContext | 试点 | gz_cuiyan |
| C135 | fenbiAI.yajunCard | 159 | 复用 | keepCost | 共用 | gz_cuiyan |
| C136 | fenbiAI.liuzhuPlan | 180 | 复用 | createDecisionContext | 试点 | gz_jiangwan |
| C136 | fenbiAI.liuzhuPlan | 186 | 复用 | friend | 试点 | gz_jiangwan |
| C137 | fenbiAI.sidaoScore | 205,211 | 免迁 | get.effect | 综合 | gz_guosi |
| C137 | fenbiAI.sidaoScore | 203 | 复用 | createDecisionContext | 试点 | gz_guosi |
| C137 | fenbiAI.sidaoScore | 214 | 复用 | keepCost | 共用 | gz_guosi |
| C137 | fenbiAI.sidaoScore | 209,213 | 复用 | view.handCount | 试点 | gz_guosi |
| C137 | fenbiAI.sidaoScore | 209 | 复用 | view.hp | 试点 | gz_guosi |
| C137 | fenbiAI.sidaoScore | 210 | 复用 | view.ownCount | 试点 | gz_guosi |
| C138 | generalSwap.offerSwap | 40 | 迁移 | 态度 | M | gz_bq_chengpu, gz_bq_chengyu, gz_bq_gaolan, gz_bq_tianchou, gz_bq_yangyi, gz_xf_huangquan |
| C139 | han.factionCount | 32 | 免迁 | 规则 | 规则 | gz_han_huangfusong, gz_han_liuxie |
| C140 | han.fenyueCardScore | 70,77 | 免迁 | get.effect | 综合 | gz_han_huangfusong |
| C141 | han.giftCost | 119 | 迁移 | 持牌 | M | gz_han_liuxie, gz_han_liuyao, gz_han_tangji, gz_han_wangyun |
| C142 | han.qiuyuanScore | 138,150 | 迁移 | 友方 | M | gz_han_fuhuanghou |
| C142 | han.qiuyuanScore | 137 | 迁移 | 态度 | M | gz_han_fuhuanghou |
| C143 | han.duelScore | 167,168 | 免迁 | get.damageEffect | 综合 | gz_han_wangyun |
| C143 | han.duelScore | 158 | 迁移 | 可见牌与数量 | M | gz_han_wangyun |
| C143 | han.duelScore | 156 | 迁移 | 态度 | M | gz_han_wangyun |
| C144 | han.lianjiSupport | 180,181 | 迁移 | 已知手牌 | M | gz_han_wangyun |
| C144 | han.lianjiSupport | 178 | 迁移 | 态度 | M | gz_han_wangyun |
| C145 | han.lianjiScore | 202 | 免迁 | get.damageEffect | 综合 | gz_han_wangyun |
| C145 | han.lianjiScore | 201 | 免迁 | get.effect | 综合 | gz_han_wangyun |
| C145 | han.lianjiScore | 189 | 迁移 | 态度 | M | gz_han_wangyun |
| C146 | han.kannanShaTargets | 213 | 免迁 | get.effect | 综合 | gz_han_liuyao |
| C146 | han.kannanShaTargets | 212 | 迁移 | 态度 | M | gz_han_liuyao |
| C147 | han.kannanCompareCardScore | 244 | 免迁 | get.damageEffect | 综合 | gz_han_liuyao |
| C147 | han.kannanCompareCardScore | 239 | 迁移 | 可见牌与数量 | M | gz_han_liuyao |
| C147 | han.kannanCompareCardScore | 231 | 迁移 | 态度 | M | gz_han_liuyao |
| C148 | han.kannanTargetScore | 262 | 迁移 | 态度 | M | gz_han_liuyao |
| C149 | han.mizhaoScore | 277,278,285 | 免迁 | get.damageEffect | 综合 | gz_han_liuxie |
| C149 | han.mizhaoScore | 273 | 迁移 | 可见牌与数量 | M | gz_han_liuxie |
| C149 | han.mizhaoScore | 267,268 | 迁移 | 态度 | M | gz_han_liuxie |
| C150 | han.aiwuBudget | 293 | 免迁 | get.recoverEffect | 综合 | gz_han_tangji |
| C151 | han.gz_han_mizhao | 349,368 | 迁移 | 态度 | M | gz_han_liuxie |
| C152 | han.gz_han_taoluan | 471 | 迁移 | 态度 | M | gz_han_zhangrang |
| C153 | han.gz_han_mouzhu | 513 | 免迁 | 规则 | 规则 | gz_han_hejin |
| C154 | han.gz_han_zhukong | 696 | 迁移 | 友方 | M | gz_han_fuhuanghou |
| C154 | han.gz_han_zhukong | 696 | 迁移 | 态度 | M | gz_han_fuhuanghou |
| C155 | han.gz_han_moukui | 768 | 迁移 | 态度 | M | gz_han_fuwan |
| C156 | han.gz_han_chengzhao | 804 | 迁移 | 态度 | M | gz_han_dongcheng |
| C157 | han.gz_han_aiwu | 835,856 | 迁移 | 态度 | M | gz_han_tangji |
| C158 | han.gz_han_juebie | 873,878 | 免迁 | 规则 | 规则 | gz_han_tangji |
| C158 | han.gz_han_juebie | 881 | 迁移 | 态度 | M | gz_han_tangji |
| C159 | han.gz_han_botong | 998 | 免迁 | cardSavable | 合法性 | gz_han_caiyong |
| C159 | han.gz_han_botong | 974 | 迁移 | 态度 | M | gz_han_caiyong |
| C159 | han.gz_han_botong | 986,996 | 迁移 | 持牌 | M | gz_han_caiyong |
| C160 | han.gz_han_fenyue | 1073 | 迁移 | 态度 | M | gz_han_huangfusong |
| C161 | han.gz_han_weitun | 1105 | 迁移 | 态度 | M | gz_han_liuchong |
| C162 | han.gz_han_kannan | 1206,1215,1217 | 迁移 | 态度 | M | gz_han_liuyao |
| C163 | han.gz_han_jibing | 1284,1290 | 免迁 | 规则 | 规则 | gz_han_jianshuo |
| C163 | han.gz_han_jibing | 1283 | 迁移 | 持牌 | M | gz_han_jianshuo |
| C164 | hanExpansions.sameSide | 9 | 免迁 | 规则 | 规则 | gz_han_caojie, gz_han_lingju, gz_han_liuyu |
| C165 | hanExpansions.suifuSide | 38 | 迁移 | 友方 | M | gz_han_liuyu |
| C165 | hanExpansions.suifuSide | 39 | 迁移 | 态度 | M | gz_han_liuyu |
| C166 | hanExpansions.gz_han_cuipo | 70 | 免迁 | get.effect | 综合 | gz_han_zhujun |
| C166 | hanExpansions.gz_han_cuipo | 69 | 迁移 | 已知手牌 | M | gz_han_zhujun |
| C166 | hanExpansions.gz_han_cuipo | 68 | 迁移 | 态度 | M | gz_han_zhujun |
| C167 | hanExpansions.gz_han_yongliang | 131 | 特例 | 已知手牌 | 牌类 | gz_han_luzhi |
| C167 | hanExpansions.gz_han_yongliang | 129 | 迁移 | 友方 | M | gz_han_luzhi |
| C168 | hanExpansions.gz_han_beikou | 155 | 迁移 | 态度 | M | gz_han_luzhi |
| C169 | hanExpansions.gz_han_xiuti | 172 | 迁移 | 态度 | M | gz_han_luzhi |
| C170 | hanExpansions.gz_han_lieyi | 199 | 免迁 | 规则 | 规则 | gz_han_jiping |
| C170 | hanExpansions.gz_han_lieyi | 182 | 迁移 | 友方 | M | gz_han_jiping |
| C170 | hanExpansions.gz_han_lieyi | 202 | 迁移 | 已知手牌 | M | gz_han_jiping |
| C171 | hanExpansions.gz_han_gudu | 224 | 复用 | publicRevival | 共用 | gz_han_jiping |
| C171 | hanExpansions.gz_han_gudu | 230,231 | 复用 | rescueEstimate | 共用 | gz_han_jiping |
| C171 | hanExpansions.gz_han_gudu | 223 | 迁移 | 友方 | M | gz_han_jiping |
| C171 | hanExpansions.gz_han_gudu | 223 | 迁移 | 态度 | M | gz_han_jiping |
| C172 | hanExpansions.gz_han_jieyuan | 299,300,301 | 复用 | lethal | 共用 | gz_han_lingju |
| C172 | hanExpansions.gz_han_jieyuan | 298 | 迁移 | 友方 | M | gz_han_lingju |
| C172 | hanExpansions.gz_han_jieyuan | 301 | 迁移 | 态度 | M | gz_han_lingju |
| C173 | hanExpansions.gz_han_chujian | 344 | 复用 | publicRevival | 共用 | gz_han_wuqiongzhongji |
| C173 | hanExpansions.gz_han_chujian | 339 | 迁移 | 友方 | M | gz_han_wuqiongzhongji |
| C173 | hanExpansions.gz_han_chujian | 341 | 迁移 | 态度 | M | gz_han_wuqiongzhongji |
| C174 | hanjinBian.sameFaction | 37 | 免迁 | 规则 | 规则 | gz_bianfuren, gz_guosi, gz_lijue, gz_lvfan, gz_masu, gz_xunyou |
| C175 | hanjinBian.gz_hj_wanwei | 59 | 特例 | 已知手牌 | 实体 | gz_bianfuren |
| C175 | hanjinBian.gz_hj_wanwei | 69 | 迁移 | 持牌 | M | gz_bianfuren |
| C176 | hanjinBian.gz_hj_sanyao | 144,159 | 复用 | lethal | 共用 | gz_masu |
| C176 | hanjinBian.gz_hj_sanyao | 145 | 复用 | reservePeach | 共用 | gz_masu |
| C176 | hanjinBian.gz_hj_sanyao | 142 | 迁移 | 态度 | M | gz_masu |
| C176 | hanjinBian.gz_hj_sanyao | 141 | 迁移 | 持牌 | M | gz_masu |
| C177 | hanjinBian.gz_hj_zhiman | 171 | 免迁 | get.damageEffect | 综合 | gz_masu |
| C177 | hanjinBian.gz_hj_zhiman | 169 | 复用 | lethal | 共用 | gz_masu |
| C178 | hanjinBian.gz_hj_diaodu | 190 | 迁移 | 友方 | M | gz_lvfan |
| C179 | hanjinQuan.sameFaction | 9 | 免迁 | 规则 | 规则 | gz_cuiyan, gz_wangping, gz_zhangxiu |
| C180 | hanjinQuan.fudiScore | 20 | 免迁 | get.damageEffect | 综合 | gz_zhangxiu |
| C180 | hanjinQuan.fudiScore | 21 | 迁移 | 态度 | M | gz_zhangxiu |
| C181 | hanjinQuan.gz_hj_dingjun | 137,164 | 复用 | keepCost | 共用 | gz_fazheng |
| C182 | hanjinQuan.gz_wudang | 500 | 迁移 | 态度 | M | gz_bq_zhangyi, gz_wangping |
| C183 | hanjinShi.followerValue | 77 | 复用 | visibleSkill | 共用 | gz_zhangren |
| C183 | hanjinShi.followerValue | 81,84 | 迁移 | 友方 | M | gz_zhangren |
| C183 | hanjinShi.followerValue | 73 | 迁移 | 已知手牌 | M | gz_zhangren |
| C184 | hanjinShi.swapFollower | 97,99 | 复用 | publicRevival | 共用 | gz_zhangren |
| C184 | hanjinShi.swapFollower | 100 | 复用 | rescueEstimate | 共用 | gz_zhangren |
| C185 | hanjinShi.fenmingDiscardScore | 158 | 迁移 | 友方 | M | gz_chendong |
| C185 | hanjinShi.fenmingDiscardScore | 159 | 迁移 | 态度 | M | gz_chendong |
| C186 | hanjinShi.fenmingLinkScore | 164 | 迁移 | 友方 | M | gz_chendong |
| C186 | hanjinShi.fenmingLinkScore | 164 | 迁移 | 态度 | M | gz_chendong |
| C187 | hanjinShi.yinghunEffect | 185,196 | 迁移 | 友方 | M | gz_sunce |
| C187 | hanjinShi.yinghunEffect | 184,196 | 迁移 | 态度 | M | gz_sunce |
| C188 | hanjinShi.gz_hj_qianxi | 237 | 迁移 | 友方 | M | gz_madai |
| C188 | hanjinShi.gz_hj_qianxi | 238 | 迁移 | 态度 | M | gz_madai |
| C189 | hanjinShi.gz_hj_yongjue | 294 | 迁移 | 友方 | M | gz_mifuren |
| C190 | hanjinShi.gz_hj_chuanxin | 418 | 迁移 | 友方 | M | gz_zhangren |
| C190 | hanjinShi.gz_hj_chuanxin | 418 | 迁移 | 态度 | M | gz_zhangren |
| C191 | hanjinZhen.factionCount | 13 | 免迁 | 规则 | 规则 | gz_xusheng |
| C192 | hanjinZhen.sameFaction | 14 | 特例 | 同势力 | 势力 | gz_jiangwan |
| C193 | hanjinZhen.transferScore | 25 | 迁移 | 友方 | M | gz_guohuai |
| C193 | hanjinZhen.transferScore | 25 | 迁移 | 态度 | M | gz_guohuai |
| C194 | hanjinZhen.gz_hj_pingyu_shan | 109,113 | 免迁 | 规则 | 规则 | gz_guohuai |
| C194 | hanjinZhen.gz_hj_pingyu_shan | 119 | 迁移 | 已知手牌 | M | gz_guohuai |
| C195 | hanjinZhen.gz_hj_tiaoxin | 150 | 迁移 | 友方 | M | gz_jiangwei |
| C195 | hanjinZhen.gz_hj_tiaoxin | 155 | 迁移 | 已知手牌 | M | gz_jiangwei |
| C196 | hanjinZhen.gz_hj_shoucheng | 199 | 免迁 | 规则 | 规则 | gz_feiyi |
| C197 | hanjinZhen.gz_hj_beiwu | 234 | 迁移 | 态度 | M | gz_jiangwan |
| C198 | hanjinZhen.gz_hj_yicheng | 310 | 免迁 | 规则 | 规则 | gz_xusheng |
| C199 | hanjinZhen.gz_hj_qianhuan | 394 | 免迁 | get.effect | 综合 | gz_yuji |
| C199 | hanjinZhen.gz_hj_qianhuan | 376,390 | 免迁 | 规则 | 规则 | gz_yuji |
| C200 | hanjinZhen.gz_hj_piaolu | 411 | 免迁 | get.damageEffect | 综合 | gz_xurong |
| C201 | hanjinZhen.shangyiGain | 637 | 特例 | 已知手牌 | 花色 | gz_jiangqing |
| C201 | hanjinZhen.shangyiGain | 635 | 迁移 | 友方 | M | gz_jiangqing |
| C201 | hanjinZhen.shangyiGain | 635 | 迁移 | 态度 | M | gz_jiangqing |
| C201 | hanjinZhen.shangyiGain | 640 | 迁移 | 未知手牌数 | M | gz_jiangqing |
| C202 | normal.gz_ganglie | 84 | 迁移 | 态度 | M | gz_xiahoudun |
| C203 | normal.gz_chizhong | 138 | 迁移 | 态度 | M | gz_xiahoudun |
| C204 | normal.gz_tuxi | 179 | 迁移 | 态度 | M | gz_zhangliao |
| C205 | normal.gz_yiji | 370,433 | 迁移 | 态度 | M | gz_guojia |
| C206 | normal.gz_shensu | 489 | 免迁 | get.effect | 综合 | gz_xiahouyuan |
| C207 | normal.gz_qiaobian | 564,581,629 | 迁移 | 态度 | M | gz_zhanghe |
| C208 | normal.gz_duanliang | 711 | 迁移 | 态度 | M | gz_xuhuang |
| C209 | normal.gz_qiangxi | 839 | 免迁 | get.damageEffect | 综合 | gz_dianwei |
| C210 | normal.gz_quhu | 882,903 | 免迁 | get.damageEffect | 综合 | gz_xunyu |
| C210 | normal.gz_quhu | 895,928 | 迁移 | 态度 | M | gz_xunyu |
| C211 | normal.gz_jieming | 972,1000 | 迁移 | 态度 | M | gz_xunyu |
| C212 | normal.gz_fangzhu | 1067,1120,1123,1128 | 迁移 | 态度 | M | gz_caopi |
| C213 | normal.gz_xiaoguo | 1178 | 免迁 | get.damageEffect | 综合 | gz_yuejin |
| C213 | normal.gz_xiaoguo | 1181 | 迁移 | 态度 | M | gz_yuejin |
| C213 | normal.gz_xiaoguo | 1179 | 迁移 | 持牌 | M | gz_yuejin |
| C214 | normal.gz_langgu | 1216 | 迁移 | 态度 | M | gz_simayi |
| C215 | normal.gz_qingzi | 1236,1239 | 免迁 | 规则 | 规则 | gz_guojia |
| C215 | normal.gz_qingzi | 1241 | 复用 | visibleSkill | 共用 | gz_guojia |
| C216 | normal.gz_weikui | 1305 | 免迁 | get.damageEffect | 综合 | gz_caoren |
| C216 | normal.gz_weikui | 1308 | 迁移 | 已知手牌 | M | gz_caoren |
| C216 | normal.gz_weikui | 1306 | 迁移 | 态度 | M | gz_caoren |
| C217 | normal.gz_lizhan | 1334 | 迁移 | 态度 | M | gz_caoren |
| C218 | normal.gz_rende | 1380,1462 | 迁移 | 态度 | M | gz_liubei |
| C219 | normal.gz_tuzhen | 1810 | 迁移 | 态度 | M | gz_zhaoyun |
| C220 | normal.gz_tieji | 1829 | 迁移 | 态度 | M | gz_machao |
| C221 | normal.gz_kuanggu | 2023 | 免迁 | get.recoverEffect | 综合 | gz_weiyan |
| C222 | normal.gz_lianhuan | 2177,2199 | 免迁 | get.effect | 综合 | gz_pangtong |
| C223 | normal.gz_shushen | 2290 | 免迁 | get.effect | 综合 | gz_ganfuren |
| C223 | normal.gz_shushen | 2300 | 免迁 | get.recoverEffect | 综合 | gz_ganfuren |
| C224 | normal.gz_zaiqi | 2408,2416 | 迁移 | 态度 | M | gz_menghuo |
| C225 | normal.gz_kurou | 2537 | 迁移 | 态度 | M | gz_huanggai |
| C226 | normal.gz_duoshi | 2610 | 免迁 | get.effect | 综合 | gz_luxun |
| C227 | normal.gz_tianxiang | 2692 | 免迁 | get.damageEffect | 综合 | gz_xiaoqiao |
| C227 | normal.gz_tianxiang | 2686 | 迁移 | 态度 | M | gz_xiaoqiao |
| C228 | normal.gz_duanbing | 2829 | 迁移 | 已知手牌 | M | gz_dingfeng |
| C229 | normal.gz_guose | 2944 | 迁移 | 友方 | M | gz_daqiao |
| C230 | normal.gz_jieyin | 2987 | 迁移 | 态度 | M | gz_sunshangxiang |
| C231 | normal.gz_fenji | 3040 | 迁移 | 态度 | M | gz_zhoutai |
| C232 | normal.gz_dimeng | 3087 | 迁移 | 态度 | M | gz_re_lusu |
| C233 | normal.gz_roufu | 3174 | 免迁 | 规则 | 规则 | gz_zhanghong |
| C234 | normal.gz_luanji | 3272 | 免迁 | get.effect | 综合 | gz_re_yuanshao |
| C234 | normal.gz_luanji | 3338 | 免迁 | 规则 | 规则 | gz_re_yuanshao |
| C235 | normal.gz_weimu | 3391 | 免迁 | get.effect | 综合 | gz_jiaxu |
| C236 | normal.gz_duanchang | 3461 | 迁移 | 态度 | M | gz_caiwenji |
| C237 | normal.gz_suishi | 3571,3587 | 免迁 | 规则 | 规则 | gz_tianfeng |
| C238 | nuAI.aidNeed | 6 | 迁移 | 态度 | M | gz_bq_handang, gz_bq_taoqian |
| C239 | nuAI.carriageScore | 17 | 迁移 | 态度 | M | gz_bq_yangfenghanxian |
| C240 | nuAI.carriageReplacement | 31 | 特例 | 身份 | 身份 | gz_bq_yangfenghanxian |
| C241 | nuAI.borrowScore | 45,58 | 迁移 | 态度 | M | gz_bq_gaoshun |
| C242 | nuAI.discardGain | 71 | 迁移 | 态度 | M | gz_bq_handang, gz_bq_heqi |
| C243 | nuAI.bowCost | 91 | 免迁 | get.effect | 综合 | gz_bq_handang |
| C243 | nuAI.bowCost | 94 | 特例 | 救命牌 | 桃酒 | gz_bq_handang |
| C243 | nuAI.bowCost | 89 | 迁移 | 态度 | M | gz_bq_handang |
| C243 | nuAI.bowCost | 94 | 迁移 | 持牌 | M | gz_bq_handang |
| C244 | nuAI.reliefScore | 103 | 迁移 | 态度 | M | gz_bq_handang |
| C245 | nuAI.kangruiChoice | 112 | 特例 | 身份 | 身份 | gz_bq_zhangyì |
| C245 | nuAI.kangruiChoice | 116 | 迁移 | 态度 | M | gz_bq_zhangyì |
| C246 | quan.gz_fengying | 230 | 免迁 | 规则 | 规则 | gz_maojie |
| C247 | quan.gz_jieyue | 303 | 迁移 | 态度 | M | gz_yujin |
| C248 | quanAI.hostile | 7 | 特例 | 暗将负态度 | 暗将 | gz_fazheng, gz_han_caojie, gz_han_liuhong, gz_maojie, gz_yuanshu |
| C248 | quanAI.hostile | 7 | 迁移 | 友方 | M | gz_fazheng, gz_han_caojie, gz_han_liuhong, gz_maojie, gz_yuanshu |
| C248 | quanAI.hostile | 7 | 迁移 | 态度 | M | gz_fazheng, gz_han_caojie, gz_han_liuhong, gz_maojie, gz_yuanshu |
| C249 | quanAI.keepCost | 11 | 复用 | reservePeach | 共用 | gz_bc_yangbiao, gz_cuiyan, gz_dongzhao, gz_fazheng, gz_guosi, gz_han_caojie, gz_han_liuhong, gz_han_luojun, gz_liuqi, gz_lukang, gz_maojie, gz_re_xushu, gz_yuanshu, gz_yujin, gz_zhanghong |
| C249 | quanAI.keepCost | 12 | 迁移 | 保牌 | K | gz_bc_yangbiao, gz_cuiyan, gz_dongzhao, gz_fazheng, gz_guosi, gz_han_caojie, gz_han_liuhong, gz_han_luojun, gz_liuqi, gz_lukang, gz_maojie, gz_re_xushu, gz_yuanshu, gz_yujin, gz_zhanghong |
| C250 | quanAI.orderValue | 23 | 免迁 | get.damageEffect | 综合 | gz_dongzhao, gz_han_liuhong, gz_wuguotai, gz_yuanshu |
| C250 | quanAI.orderValue | 22 | 复用 | lethal | 共用 | gz_dongzhao, gz_han_liuhong, gz_wuguotai, gz_yuanshu |
| C250 | quanAI.orderValue | 19 | 复用 | publicRevival | 共用 | gz_dongzhao, gz_han_liuhong, gz_wuguotai, gz_yuanshu |
| C250 | quanAI.orderValue | 19,22 | 复用 | rescueEstimate | 共用 | gz_dongzhao, gz_han_liuhong, gz_wuguotai, gz_yuanshu |
| C251 | quanAI.buyiChoice | 32 | 免迁 | get.recoverEffect | 综合 | gz_wuguotai |
| C252 | quanAI.yongsiChoice | 41 | 复用 | keepCost | 共用 | gz_yuanshu |
| C253 | quanAI.yujueCost | 58 | 复用 | keepCost | 共用 | gz_han_liuhong |
| C254 | quanAI.jieyueCost | 72 | 复用 | keepCost | 共用 | gz_yujin |
| C255 | quanAI.jieyueTarget | 80 | 迁移 | 友方 | M | gz_yujin |
| C256 | quanAI.xuanhuDiscard | 94 | 复用 | keepCost | 共用 | gz_han_caojie |
| C257 | quanAI.xuanhuTarget | 98 | 迁移 | 友方 | M | gz_han_caojie |
| C257 | quanAI.xuanhuTarget | 98 | 迁移 | 态度 | M | gz_han_caojie |
| C258 | quanAI.shouxiCost | 111 | 复用 | keepCost | 共用 | gz_han_caojie |
| C258 | quanAI.shouxiCost | 106 | 迁移 | 友方 | M | gz_han_caojie |
| C259 | quanAI.fengyingBenefit | 117 | 复用 | keepCost | 共用 | gz_maojie |
| C259 | quanAI.fengyingBenefit | 119 | 迁移 | 友方 | M | gz_maojie |
| C260 | quanAI.zhengbiTarget | 129 | 复用 | keepCost | 共用 | gz_maojie |
| C261 | quanAI.zhengbiGift | 136 | 复用 | keepCost | 共用 | gz_maojie |
| C262 | quanAI.zhengbiReturn | 141,146 | 复用 | keepCost | 共用 | gz_maojie |
| C263 | quanAI.dingjunScore | 154 | 免迁 | get.effect | 综合 | gz_fazheng |
| C263 | quanAI.dingjunScore | 156 | 复用 | lethal | 共用 | gz_fazheng |
| C263 | quanAI.dingjunScore | 156 | 迁移 | 已知手牌 | M | gz_fazheng |
| C264 | quanAI.dingjunRecipient | 166 | 迁移 | 友方 | M | gz_fazheng |
| C265 | quanAI.dingjunButton | 175 | 免迁 | get.effect | 综合 | gz_fazheng |
| C265 | quanAI.dingjunButton | 180 | 复用 | keepCost | 共用 | gz_fazheng |
| C265 | quanAI.dingjunButton | 183 | 复用 | lethal | 共用 | gz_fazheng |
| C265 | quanAI.dingjunButton | 179 | 迁移 | 已知手牌 | M | gz_fazheng |
| C266 | quanAI.iceSurvival | 190,195 | 免迁 | canSaveCard | 合法性 | gz_lukang |
| C266 | quanAI.iceSurvival | 191 | 复用 | lethal | 共用 | gz_lukang |
| C266 | quanAI.iceSurvival | 195 | 特例 | 已知手牌 | 可救 | gz_lukang |
| C266 | quanAI.iceSurvival | 194 | 迁移 | 友方 | M | gz_lukang |
| C267 | quanAI.jueyanCard | 202 | 免迁 | get.effect | 综合 | gz_lukang |
| C267 | quanAI.jueyanCard | 205 | 复用 | keepCost | 共用 | gz_lukang |
| C268 | quanAI.jueyanSource | 215 | 迁移 | 友方 | M | gz_lukang |
| C269 | quanAI.keshouCard | 229 | 复用 | lethal | 共用 | gz_lukang |
| C269 | quanAI.keshouCard | 230 | 迁移 | 持牌 | M | gz_lukang |
| C270 | qun.gz_qun_xiaomeng | 50 | 免迁 | get.effect | 综合 | gz_lvbu |
| C270 | qun.gz_qun_xiaomeng | 38 | 免迁 | 规则 | 规则 | gz_lvbu |
| C271 | qun.gz_qun_menghan | 133 | 迁移 | 态度 | M | gz_pangde |
| C272 | qun.gz_qun_shuangren | 178 | 免迁 | get.effect | 综合 | gz_jiling |
| C272 | qun.gz_qun_shuangren | 164 | 迁移 | 态度 | M | gz_jiling |
| C273 | qun.gz_qun_sijian | 209 | 迁移 | 态度 | M | gz_tianfeng |
| C274 | qun.gz_qun_kuangfu | 225 | 迁移 | 友方 | M | gz_panfeng |
| C275 | qun.gz_qun_xiaoni | 321 | 免迁 | get.effect | 综合 | gz_hansui |
| C275 | qun.gz_qun_xiaoni | 304 | 免迁 | 规则 | 规则 | gz_hansui |
| C275 | qun.gz_qun_xiaoni | 316 | 迁移 | 态度 | M | gz_hansui |
| C276 | rest.gzduwu | 9937,9996 | 免迁 | get.damageEffect | 综合 | gz_zhugeke |
| C276 | rest.gzduwu | 9998 | 免迁 | get.effect | 综合 | gz_zhugeke |
| C276 | rest.gzduwu | 9967,9984 | 特例 | 敌方 | 敌方 | gz_zhugeke |
| C276 | rest.gzduwu | 10059 | 迁移 | 友方 | M | gz_zhugeke |
| C276 | rest.gzduwu | 9997 | 迁移 | 态度 | M | gz_zhugeke |
| C277 | rest.gzbuyi | 13029 | 免迁 | 规则 | 规则 | gz_wuguotai |
| C277 | rest.gzbuyi | 13032 | 迁移 | 态度 | M | gz_wuguotai |
| C278 | rest.new_chuli | 15524 | 免迁 | 规则 | 规则 | gz_huatuo |
| C279 | rest.xuanlve | 16888 | 免迁 | get.effect | 综合 | gz_lingtong |
| C280 | shi.gz_hengjiang | 24 | 迁移 | 态度 | M | gz_zangba |
| C281 | shiRescue.rescueValue | 43,44,49 | 免迁 | canSaveCard | 合法性 | gz_dongzhao, gz_han_jiping, gz_han_liuhong, gz_wuguotai, gz_yuanshu, gz_zhangren |
| C281 | shiRescue.rescueValue | 54 | 复用 | visibleSkill | 共用 | gz_dongzhao, gz_han_jiping, gz_han_liuhong, gz_wuguotai, gz_yuanshu, gz_zhangren |
| C281 | shiRescue.rescueValue | 46 | 特例 | 已知手牌 | 可救 | gz_dongzhao, gz_han_jiping, gz_han_liuhong, gz_wuguotai, gz_yuanshu, gz_zhangren |
| C282 | shiRescue.publicRevival | 62,63 | 复用 | visibleSkill | 共用 | gz_bc_yangbiao, gz_bq_chengyu, gz_bq_gaolan, gz_bq_yuanwei, gz_cuiyan, gz_dongzhao, gz_fazheng, gz_guosi, gz_han_caojie, gz_han_jiping, gz_han_lingju, gz_han_liuhong, gz_han_luojun, gz_han_wuqiongzhongji, gz_liuqi, gz_lukang, gz_maojie, gz_masu, gz_re_xushu, gz_wuguotai, gz_xunyou, gz_yanrou, gz_yuanshu, gz_yujin, gz_zhanghong, gz_zhangren |
| C283 | shiRescue.rescueEstimate | 67 | 缺口 | 救援预测 | 救援 | gz_dongzhao, gz_han_jiping, gz_han_liuhong, gz_wuguotai, gz_yuanshu, gz_zhangren |
| C283 | shiRescue.rescueEstimate | 73 | 迁移 | 友方 | M | gz_dongzhao, gz_han_jiping, gz_han_liuhong, gz_wuguotai, gz_yuanshu, gz_zhangren |
| C284 | xiyuan.gz_xiyuanjun | 30 | 迁移 | 态度 | M | gz_han_jianshuo |
| C285 | zhen.fake_huyuan | 126 | 免迁 | get.effect | 综合 | gz_caohong |
| C285 | zhen.fake_huyuan | 87 | 迁移 | 态度 | M | gz_caohong |
| P01 | patch/get.js · junlingEffect | 39,40 | 免迁 | 军令综合评价 | 综合 | 全池军令参与者 |
