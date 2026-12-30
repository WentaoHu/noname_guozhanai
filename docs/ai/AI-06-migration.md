# AI-06 暗将身份推断与稳定态度

基线为 `61fe9caa8`，包含 AI-02B 的 #180（`95075c86b`）。初次实现为 `9e8436836`，再同步至 `4c7de1277`（#208），补查勇进和观星。按最新 [晋维护记录](jin-maintenance.md) 和 AGENTS.md 覆盖 14 包 238 个普通武将 ID，包含单晋及含晋多势力 48 个。任务书旧模板排晋的 190 人分母已过时。无新将、评分、牌堆、素材、选将、联机同步或玩家交互变更。

## 行为与边界

- `patch/get.js` 的 `guozhanBelief(viewer, target)` 给出 probabilities、confidence、group、known。本人、明置身份和有效查看结果优先。只在查看对话框确实给出武将牌时，从所见卡的开放势力交集取唯一解。手牌、可选势力仍不唯一、割据、可能有野心家主将的单副将均不确证。按公开人数判断能否仍属该势力。原 `storage.zhibi` 只表示看过，不能用于确认身份。换将、交换和明暗切换共用座位刷新入口，保守清掉该座位的画像，可能同时丢弃仍有用的历史。
- `_guozhan_ai_guess` 只给仍在场的暗将计分。每名观察者只采信自己已知的受益或受损方，推测不作下一条证据。按用牌事件对象和目标去重，牌内伤害、回复不二次计分，另一次用同名牌可追加。主动桃 +2，单体攻击 −1，南蛮、万箭共 −0.2 平分，针对性移除判定区的乐、兵、闪电 +1，拆顺其他区域 −1，取消无损失不计。固定目标响应、他人控制和无法确认自主选择的伤害保守忽略。非用牌伤害只采信有上层选人记录的行为。未做任意技能因果还原，个别自愿响应也会被忽略。
- 本局开放势力给均匀先验，启用野心家时留 ye 概率但不从伤害野心家推断归属。每势力累积分数按个人回合计数 `game.phaseNumber` 衰减，每步乘 0.87，写入截到 ±4。查询减最大值后 softmax。最高概率至少 0.8 且正证据至少 2.5 才输出猜测，否则保留 unknown。即便两方合攻也不能靠排除法确认队友。公开集合外的证据不参与归一化。没有开放类别或可用证据时退回未知。
- 低曝光随机分支改用原截断均匀分布的期望值，未知基础值 −0.18，加上己方概率相对先验的变化并封顶为零，再沿用难度项。推测按置信度折减。保留两席特例、公开结盟、临时忽略、难度及集火系数。没有跨事件态度缓存。分数按目标、观察者弱引用隔离，来源和受影响座位也为弱引用，不写身份、存档或联机状态。重新连接不会重建私有历史。需要回退时可整体撤销实现提交。

## 迁移影响

逐包用 `tests/guozhan/public-roster.mjs` 的 `loadPublicRoster()` 核对 sort、pool、group、doubleGroup 和技能 ID，按 `skill/character/index.js` 最终注册顺序查调用。检索 AI、patch、国战技能和国战卡牌里的提示读写、zhibi、viewCharacter、identity、isUnseen、同势力和敌友函数、Math.random、态度、威胁与效果入口。明置规则、旧版归档和博物馆不产生推断样本。

范围包括下表所有 ID，共用态度链影响 238/238。按文件、函数和判断用途去重，同一函数多次判断敌方只算一处。只统计推断、敌友分类和直接适配边界，普通的 `attitudeOf → context.attitude → get.attitude → rawAttitude` 及 `get.effect` 等数值消费者沿引擎复用，在边界计一次，不重复计算每张牌的正负收益或每次技能调用。共 70 处，已复用 19、本次迁移 39、保留特例 5、无需迁移 7、能力缺口 0、未分类 0。

| 分类 | 文件与符号（相对国战 src） | 计数 | 核查结果 |
| --- | --- | ---: | --- |
| 迁移 | skill/character/rest.js 的 _guozhan_ai_guess，patch/get.js 的 guozhanPublicGroup、guozhanThreat、rawAttitude | 4 | 全局提示与反复抽样改为观察者分布，AI-06-1 至 5 |
| 迁移 | patch/player.js 的 viewCharacter、updateSoldierName，apps/core/card/guozhan.js 的 zhibi.content | 3 | 只记录实际观察，换将失效，AI-06-6 至 6d |
| 迁移 | apps/core/character/refresh/skill.js 的 yongjin.planMoves、normal.js 的 gz_guanxing.arrange | 2 | gz_lingtong、gz_zhugeliang。查看后不再把同势力暗将当作移装来源或敌方下家。仍只向确认队友送装备。AI-06-6f、6g |
| 迁移 | han.js 的 mizhaoScore，hanExpansions.js 的 suifuSide、gudu.check、chujian.check | 4 | gz_han_liuxie、gz_han_liuyu、gz_han_jiping、gz_han_wuqiongzhongji |
| 迁移 | hanjinZhen.js 的 transferScore、beiwu.juedou.ai2、shangyiGain，hanjinShi.js 的 fenmingDiscardScore、fenmingLinkScore、chuanxin.check | 6 | gz_guohuai、gz_jiangwan（分壁）、gz_jiangqing、gz_chendong、gz_zhangren。尚义允许主动探索未判明者 |
| 迁移 | quanAI.js 的 yongsiChoice、yujueCost、shouxiCost、zhengbiTarget、dingjunScore、dingjunButton | 6 | gz_yuanshu、gz_han_liuhong、gz_han_caojie、gz_maojie、gz_fazheng |
| 迁移 | bingqingShiAI.js 的 courageChoice、assaultCost，nuAI.js 的 carriageScore，faAI.js 的 inverseChoice、inverseAttack | 5 | gz_bq_chengyu、gz_bq_gaolan、gz_bq_yangfenghanxian、gz_bq_liufeng |
| 迁移 | buchenZhongAI.js 的 cancelAlliance、attack、allowRaid、raidAnswer、rescueTrick、recommend、pathValue、delivery、removeTarget | 9 | gz_yanrou、gz_bc_gongsunzan、gz_bc_zulang、gz_bc_duangui、gz_bc_sunziliufang、gz_bc_xujing、gz_bc_liyan。以上技能统一使用 queries.isEnemy 与 tactical.enemy |
| 复用 | patch/get.js 的 guozhanCampThreat、guozhanFocusScore、realAttitude，hanjinQuan.js 的 fudiScore | 4 | 通过公共势力与威胁入口读取，保留集火、人数和张绣技能收益 |
| 复用 | ai/context.js 的 publicGroup、attitude，ai/queries.js 的 attitudeOf，ai/tactical.js 的 enemy | 4 | 局部快照不跨决策保留，AI-03 观察者、未知和两席测试 |
| 复用 | jinStandardAI.js 的 opponent、fenbiAI.js 的 jiebingButton、yajunTarget | 3 | 晋标准与分壁已走 tactical.enemy |
| 复用 | buchenXiaAI.js 的 bloodOrder、protect、extraSha、extraTrick、refuseTrick、executeOrder、rush，buchenXia.js 的 xishe | 8 | 已走同一完整视图，含鲍信、孙朗、文钦、彭羕、马日磾、朱灵、黄祖 |
| 特例 | patch/player.js 的 logAi、ai/commander.js 的 followerView、shiRescue.js 的 rescueEstimate、jinDefianceAI.js 的 saveFaction、hanjinFormationAI.js 的 groupPlan | 5 | 分别是曝光度、明将翼从收益、公开救援者、按已声明势力结算的救援及势力分组。若允许未声明者参与对应效果需复查 |
| 无需迁移 | patch/player.js 的 sameIdentityAs、differentIdentityFrom，buchen.js 的 enemy，rest.js 的 gzduwu.filter、filterTarget，ai/context.js 的 publicIdentity、friend | 7 | 规则合法性和已确认关系保持原义，猜测永远不授权选人。技能随机同分、亮将和化身选择不属于随机态度 |

## 固定前缀与性能

运行 `node --test tests/guozhan/ai06.test.mjs`。四势力、已知魏目标、魏观察者。14/14 条离线合成前缀可验证，先做预测再与同一时点标签核对。基线为主线旧提示在该输入上的逐项还原，旧接口没有概率，明确猜测映射为独热分布，未知取均匀分布。该代理与人工出题都限制了外推。误认率以判为队友的次数作分母，未知覆盖率以所有前缀作分母。

| 策略 | 多类 Brier | 误认队友 | 未知 | 魏概率分桶对应的真实魏数（低于 0.5、0.5 至低于 0.8、至少 0.8） |
| --- | ---: | ---: | ---: | --- |
| 旧提示代理 | 0.9107 | 3/5 | 9/14 | 5/9、无样本、2/5 |
| AI-06 | 0.6722 | 1/3 | 11/14 | 4/9、1/2、2/3 |

按测试数组从 1 编号，损失下降 8 条、持平 2 条、上升 4 条。退化包括真实魏首次及连续救魏（2、3），魏群攻波及同伴（8），以及吴先杀后救魏（13）。第 5 条蜀连续救魏仍被误认为友。低置信度减少误认也可能漏认。真实对局提升**未定**，不推导胜率。

Node 24.13 桌面单进程微测，四类循环，每十次一次新来源 −1，每次查询，预热 5,000 次、测 20,000 次。p50 / p95 / 最大为 0.0005 / 0.0016 / 0.382 ms，非有限结果 0/20,000。更新每次按观察人数线性，分布按开放类别线性，拆顺另查当前回合失牌。只测纯模块，包含计时噪声，未做手机实测和旧引擎耗时对比。

## 验收入口

最终生产代码 `b9deb6f99`。在该 worktree 运行 `pnpm install --frozen-lockfile`、`pnpm build:web`，网页 371,000,652 字节。Node 24.13 下运行 `node --test --test-concurrency=1` 加上 tests/guozhan 目录中 ai06、ai03-context、ai03-pilot、ai04、rank、summary、ai02b、ai-report 八份 .test.mjs，50/50 通过。浏览器 `node tests/guozhan/run.mjs "AI-06"` 通过 14/14，详见 [场景脚本](../../tests/guozhan/rules/ai06.test.mjs)。四席或两席，按脚本列出的武将、实体牌和相邻距离，除注明的装备、判定牌和救援外不设其他资源。固定时钟及主动调用的 AI 回调单独说明。

| 场景 | 输入与实际断言 |
| --- | --- |
| 1 | 暗魏两次用手牌桃救回同一濒死魏将。概率连续上升，首次仍未知，第二次仍无规则友方关系 |
| 2 | 连弩两张杀均命中空手邻座，首张只记一次，第二张继续降低魏概率 |
| 3a、3b、3c | 南蛮波及三人只弱降，强制指定唯一目标的杀无权重，过拆移走唯一的乐后提高对应势力概率 |
| 4 | 两名暗将从两侧夹击场上仅有的两名明魏之一，不因此互认为友 |
| 5 | 汉晋应变场景指定汉蜀吴晋，依次杀汉、晋，推进个人回合计数验证旧证据变弱。六势力正负限幅在 Node 单测中验证 |
| 6、6b、6c、6d | 查看主将仅本人获益，换将后失效。知己知彼查看主将与只看手牌结果不同，单看魏晋鲁芝不能推出副将。重复读取引擎态度和原始态度 20 次不变 |
| 6e | 只余两席，未明置对手保持 −5 |
| 6f、6g | 实际查看后直接调用勇进和观星的规划回调。前者不拿同势力暗将的马，后者在自己的两张好牌之后给暗队友留桃 |

整局按本次 PR 的验收记录分批列出。普通牌堆用 `--packs guozhan_default,guozhan_han --deck normal --seed 521` 运行 10 局。另用下表维护范围全部 14 包（显式包含 guozhan_hanjin_jin）及 `--deck hanjin --seed 606` 运行 3 局。共同参数为 `--parallel 3 --verbose --strategy baseline`。baseline@1 是使用当前构建原生评分的实验策略，调用数证明整局启用该路由，不等于身份模块的独立调用数。单局异常、开局牌堆和有效调用分别见本地各批的 summary.json 与 ai-report.json。未将构建或本地运行数据纳入版本库。

## 逐包核查索引

此表为公共推断入口可涉及的 ID，不能据此推定每人都已在整局出场。

| 分包 | 总数 | 含晋 | 国战 ID |
| --- | ---: | ---: | --- |
| `guozhan_default` | 60 | 0 | `gz_caocao`、`gz_simayi`、`gz_xiahoudun`、`gz_zhangliao`、`gz_xuzhu`、`gz_guojia`、`gz_zhenji`、`gz_xiahouyuan`、`gz_zhanghe`、`gz_xuhuang`、`gz_caoren`、`gz_dianwei`、`gz_xunyu`、`gz_caopi`、`gz_yuejin`、`gz_liubei`、`gz_guanyu`、`gz_zhangfei`、`gz_zhugeliang`、`gz_zhaoyun`、`gz_machao`、`gz_huangyueying`、`gz_huangzhong`、`gz_weiyan`、`gz_pangtong`、`gz_sp_zhugeliang`、`gz_liushan`、`gz_menghuo`、`gz_zhurong`、`gz_ganfuren`、`gz_sunquan`、`gz_ganning`、`gz_lvmeng`、`gz_huanggai`、`gz_zhouyu`、`gz_daqiao`、`gz_luxun`、`gz_sunshangxiang`、`gz_sunjian`、`gz_xiaoqiao`、`gz_re_taishici`、`gz_zhoutai`、`gz_re_lusu`、`gz_zhangzhang`、`gz_dingfeng`、`gz_huatuo`、`gz_lvbu`、`gz_diaochan`、`gz_re_yuanshao`、`gz_yanwen`、`gz_jiaxu`、`gz_pangde`、`gz_zhangjiao`、`gz_caiwenji`、`gz_mateng`、`gz_jiling`、`gz_tianfeng`、`gz_panfeng`、`gz_zoushi`、`gz_hansui` |
| `guozhan_han` | 15 | 0 | `gz_han_liuxie`、`gz_han_liubian`、`gz_han_zhangrang`、`gz_han_hejin`、`gz_han_wangyun`、`gz_han_wangrong`、`gz_han_fuhuanghou`、`gz_han_fuwan`、`gz_han_dongcheng`、`gz_han_tangji`、`gz_han_caiyong`、`gz_han_huangfusong`、`gz_han_liuchong`、`gz_han_liuyao`、`gz_han_jianshuo` |
| `guozhan_hanjin_jin` | 15 | 15 | `gz_hanjin_jin_simayan`、`gz_hanjin_jin_simashi`、`gz_hanjin_jin_simazhao`、`gz_hanjin_jin_jiachong`、`gz_hanjin_jin_yanghu`、`gz_hanjin_jin_wangyuanji`、`gz_hanjin_jin_xiahouhui`、`gz_hanjin_jin_simayi`、`gz_hanjin_jin_zhangchunhua`、`gz_hanjin_jin_zhanghuyuechen`、`gz_hanjin_jin_yanghuiyu`、`gz_hanjin_jin_wangjun`、`gz_hanjin_jin_wenyang`、`gz_hanjin_jin_shibao`、`gz_hanjin_jin_zhanghua` |
| `guozhan_zhen` | 12 | 2 | `gz_caohong`、`gz_jiangwei`、`gz_xusheng`、`gz_jiangqing`、`gz_feiyi`、`gz_yuji`、`gz_guohuai`、`gz_xurong`、`gz_hj_duyu`、`gz_hj_malong`、`gz_han_zhujun`、`gz_han_luzhi` |
| `guozhan_shi` | 12 | 2 | `gz_re_lidian`、`gz_zangba`、`gz_madai`、`gz_mifuren`、`gz_sunce`、`gz_chendong`、`gz_sp_dongzhuo`、`gz_zhangren`、`gz_qianhong`、`gz_wanghun`、`gz_han_jiping`、`gz_han_liuyu` |
| `guozhan_bian` | 12 | 2 | `gz_zuoci`、`gz_bianfuren`、`gz_xunyou`、`gz_lingtong`、`gz_lvfan`、`gz_masu`、`gz_lijue`、`gz_xunxu`、`gz_chenqian`、`gz_shamoke`、`gz_han_lingju`、`gz_han_wuqiongzhongji` |
| `guozhan_quan` | 12 | 2 | `gz_yujin`、`gz_wangping`、`gz_fazheng`、`gz_wuguotai`、`gz_lukang`、`gz_yuanshu`、`gz_zhangxiu`、`gz_maojie`、`gz_hj_weiguan`、`gz_jiananfeng`、`gz_han_liuhong`、`gz_han_caojie` |
| `guozhan_fenbi` | 6 | 1 | `gz_han_luojun`、`gz_jiangwan`、`gz_zhanghong`、`gz_hulie`、`gz_guosi`、`gz_cuiyan` |
| `guozhan_bingqing_shi` | 12 | 2 | `gz_bq_tianchou`、`gz_bq_yuanwei`、`gz_bq_chengyu`、`gz_bq_chenqun`、`gz_bq_yangyi`、`gz_bq_dongyun`、`gz_bq_chengpu`、`gz_bq_guyong`、`gz_bq_gaolan`、`gz_bq_caifuren`、`gz_bq_hufen`、`gz_bq_chengjichengcui` |
| `guozhan_bingqing_nu` | 12 | 2 | `gz_bq_taoqian`、`gz_bq_yangfenghanxian`、`gz_bq_caochun`、`gz_bq_caozhen`、`gz_bq_zhangyi`、`gz_bq_zhangyì`、`gz_bq_heqi`、`gz_bq_handang`、`gz_bq_gaoshun`、`gz_bq_guanhai`、`gz_bq_mengguan`、`gz_bq_lixiu` |
| `guozhan_bingqing_fa` | 6 | 1 | `gz_bq_dongguiren`、`gz_bq_caorui`、`gz_bq_liufeng`、`gz_bq_sunhao`、`gz_bq_yuantanyuanxiyuanshang`、`gz_bq_simazhong` |
| `guozhan_buchen_shang` | 21 | 6 | `gz_bc_weizi`、`gz_bc_zhangshipingsushuang`、`gz_bc_yufan`、`gz_bc_yufuluo`、`gz_bc_liuyuan`、`gz_mengda`、`gz_tangzi`、`gz_zhanglu`、`gz_bc_wangji`、`gz_mifangfushiren`、`gz_liuqi`、`gz_bc_qiaozhou`、`gz_shixie`、`gz_bc_wuyan`、`gz_bc_xiangxiu`、`gz_bc_yangbiao`、`gz_dongzhao`、`gz_re_xushu`、`gz_wujing`、`gz_yanbaihu`、`gz_bc_fugu` |
| `guozhan_buchen_zhong` | 21 | 6 | `gz_yanrou`、`gz_bc_xujing`、`gz_bc_liuji`、`gz_bc_gongsunzan`、`gz_bc_liushi`、`gz_xf_huangquan`、`gz_bc_zhugedan`、`gz_bc_caimaozhangyun`、`gz_bc_luzhi`、`gz_bc_haopu`、`gz_bc_liyan`、`gz_bc_luoxian`、`gz_bc_zulang`、`gz_bc_zhouchu`、`gz_bc_ruanji`、`gz_bc_duangui`、`gz_bc_sunziliufang`、`gz_bc_huanghao`、`gz_bc_cenhun`、`gz_bc_zhangbaozhangliang`、`gz_bc_yangjun` |
| `guozhan_buchen_xia` | 22 | 7 | `gz_bc_baoxin`、`gz_bc_sunlang`、`gz_bc_liuzan`、`gz_bc_liubiao`、`gz_bc_huyanshi`、`gz_xiahouba`、`gz_wenqin`、`gz_xuyou`、`gz_bc_simafu`、`gz_panjun`、`gz_pengyang`、`gz_bc_huoyi`、`gz_xf_sufei`、`gz_bc_taohuang`、`gz_bc_liuling`、`gz_bc_maridi`、`gz_zhuling`、`gz_liuba`、`gz_zhugeke`、`gz_huangzu`、`gz_bc_yangyanyangzhi`、`gz_bc_guohuai` |
