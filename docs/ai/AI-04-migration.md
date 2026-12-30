# AI-04 组合协同与动态估值

[任务书](AI-04-strategy.md) · [AI-01B 评分](ranking-methodology.md) · [AI-02B 验收](../test/AI-02B-migration.md)

基于 `origin/main@95075c86b`，已包含 #160、#167、#180。改动前先按 AI-02B 指南执行 AI-01 冻结候选题和 AI-03 对照，再冻结下列扩展题。Node 24.13.0，Windows，Edge 159.0.4402.78。A 和 B 代表两个隔离构建，实验注册的 baseline@1 始终调用所属构建的原生评分，low-card@1 是选牌负对照。

## 四种数值

- 基础分只有 `get.guozhanBaseScore(id)` 一份。30～100 分取 (分数 − 15) / 10，更低分取 0.5 + 分数 / 30，严格递增。61、69 同为旧五档，现在分别 4.6、5.4。原 ≤3、≤5 估值门槛对应 <3.5、<5.5。鏖战命中分表时优先使用分表，旧整数接口仍可用。旧接口带玩家且已消耗限定技时按剩余比例返回兼容整数。新策略不经整数分桶。
- `ai/draft/selection.js::draftRank` 对每个合法方向分别计基础、位置、协同、初始体力和珠联。主副专属技能错位每项 −1，方向相同收益仍按原偏好破平。保留 T=4、体力权重和珠联 1.25。按无序组合抽一次。非有限值或异常仅排除该方向，全失效时退回原合法随机路径。
- `tags.js` 同时匹配国战 ID 和当前直配技能。供给与消耗按方向匹配，每个 effectKey 只留一次。slot 表示来源槽，0 主 1 副。武圣供杀与咆哮用杀由人工 7 覆盖通用 4。凌统的勇进移动装备触发枭姬，司马懿的鬼才可为洛神改判，均为 5。郭嘉现配 gz_qingzi、遗计，没有旧表所指的天妒，删除该项。武圣和火计争红牌 −2，巧变跳过摸牌与突袭改摸牌 −4。冲突是事前机会成本，按机制估计，不假设知道对手的牌。单张红牌只是验收边界，多张时仍可能高估竞争。
- `value.js::runtimeRank(view, slot)` 只看该槽。按适位直配技能的剩余比例折算基础与位置，消费、禁用、移除的技能退出协同。等权分摊是近似，无法反映每个限定技的真实强度。未标注沿用基础值及通用状态修正。无技能普通士兵 0，带技能翼从暂取 2 再按可用比例折算。无分数取历史兼容分，未知 ID 为 0。
- 公开威胁取两槽当前战力加一次仍有效的协同。`get.guozhanView(player, viewer)` 逐槽先判断可见性，再读 ID。省略观察者只看明置，本人显式传自己。无跨决策缓存，无态度或效果回调。强制比较未知槽时使用固定先验 5，不加入公开威胁。
- `value.js::removalCost(view, slot)` 供 AI-05 使用。当前总战力减去该槽清空后的战力，消去未变的另一槽，等于本槽剩余战力加失去的协同，解除负冲突会降低代价。换入值在保留另一槽的视图上求新将的同一差额。均不重算开局体力、珠联或未来替补收益。救援、限一、保命加价留在具体决策。

## 固定题与量化比较

在 [draft-selection.test.mjs](../../tests/guozhan/draft-selection.test.mjs) 复跑 AI-01 固定题。关羽、张飞、黄忠，LCG 种子 42，同序 1000 次。关张为预先标注的可接受组合。原始随机选择关张 318 次，A 的 AI-01 为 722 次，B 为 734 次（+1.2 个百分点）。关黄 163→156，张黄 115→110。三种组合都出现，非首选合计从 278 降至 266，多样性略降。分层抽样 16 对 15、T=1 仍为 731/269。

补充题由技能机制先标注左项优于右项，每题只比较表中两个有序选择，等分计错。保留两边相同的体力和珠联算法。移除题按保留价值从高到低比较，A 取旧通用 Rank 成本，剥离印牌、救命等专属加价。下表保留改前分数，便于在原提交上复算。八题是定向机制题，不是留出样本。

| 组合题，左优先 | A 左 / 右 | B 左 / 右 |
| --- | --- | --- |
| 关羽 / 黄忠配张飞，供杀 | 23.6 / 16 | 24.4 / 16.6 |
| 凌统配孙尚香 / 吕蒙，装备流转 | 23.35 / 18 | 22.35 / 17.3 |
| 司马懿 / 郭嘉配甄姬，改判 | 21 / 21 | 21.2 / 17 |
| 周瑜配孙尚香 / 小乔，英姿供结姻 | 19.35 / 19.6 | 22.25 / 20.3 |
| 张辽配徐晃 / 张郃，保留摸牌阶段 | 20 / 21 | 20.7 / 16.9 |
| 马超 / 关羽配卧龙，减少红牌竞争 | 19.35 / 19 | 19.25 / 17.4 |
| 周瑜甘宁 / 甘宁周瑜，主将反间 | 19 / 19 | 19.3 / 18.3 |
| 诸葛亮赵云 / 赵云诸葛亮，主将空城 | 20 / 20 | 19.9 / 18.9 |

| 移除题，左侧损失更大 | A 左 / 右 | B 左 / 右 |
| --- | --- | --- |
| 刘备庞统，涅槃未用 / 已用 | 6 / 1 | 5.5 / 2.75 |
| 同上涅槃已用，连环可用 / 禁用 | 1 / 1 | 2.75 / 0 |
| 张飞，搭档关羽 / 黄忠 | 3 / 3 | 10.4 / 3.4 |
| 甄姬，搭档司马懿 / 郭嘉 | 5 / 5 | 9.9 / 4.9 |
| 孙尚香，搭档凌统 / 吕蒙 | 7 / 7 | 11.5 / 6.5 |

组合 3/8→8/8，新增通过 3、4、5、7、8。移除 1/5→5/5，新增通过 2～5。两组新失败与持续失败均为 0。单次评分热身 100 次、七候选 1000 次，首次冻结与候选全套测试 p50 / p95 / 最大耗时分别约 0.989 / 4.208 / 257.094 和 0.917 / 3.806 / 148.261 毫秒，策略回退均 0/1000。候选 p95 低于事先约定的 5 毫秒。单跑补充题时 A 为 0.719 / 2.579 / 92.432 毫秒，进程负载和并发不同，不能据此认定加速。新成本来自每个合法方向匹配两侧活动技能，复杂度与技能数乘积成正比。未测 iPhone PWA。

## 按包核查

[ai04.test.mjs](../../tests/guozhan/ai04.test.mjs) 从 public-roster 读取当前 sort、group 和 doubleGroup，每个 ID 去重，跳过归档。Node 输出的 `AI-04 catalog` 逐包导出 missing、tagged、fallback、conflicts。下表将 ID 省略共同前缀 gz_。190 个公开 ID 中 46 个有至少一项当前技能标签，144 个显式回退（75.8%），无缺分。不臣核查 45/45，标签 6/45。这是静态审计，不代表实战出场或技能已验证。A 仅有组合表，无标签覆盖口径，不能将表内组合换算成旧标签覆盖率。

| 分包 | 标签 / 公开 | 回退率 | 已标注 | 回退 |
| --- | ---: | ---: | --- | --- |
| default | 24 / 60 | 60.0% | `caocao`、`simayi`、`xiahoudun`、`zhangliao`、`xuzhu`、`guojia`、`zhenji`、`zhanghe`、`xunyu`、`caopi`、`yuejin`、`liubei`、`guanyu`、`zhangfei`、`zhugeliang`、`zhaoyun`、`huangyueying`、`sp_zhugeliang`、`sunquan`、`huanggai`、`zhouyu`、`sunshangxiang`、`zhangjiao`、`caiwenji` | `xiahouyuan`、`xuhuang`、`caoren`、`dianwei`、`machao`、`huangzhong`、`weiyan`、`pangtong`、`liushan`、`menghuo`、`zhurong`、`ganfuren`、`ganning`、`lvmeng`、`daqiao`、`luxun`、`sunjian`、`xiaoqiao`、`re_taishici`、`zhoutai`、`re_lusu`、`zhangzhang`、`dingfeng`、`huatuo`、`lvbu`、`diaochan`、`re_yuanshao`、`yanwen`、`jiaxu`、`pangde`、`mateng`、`jiling`、`tianfeng`、`panfeng`、`zoushi`、`hansui` |
| han | 3 / 15 | 80.0% | `han_liuxie`、`han_wangyun`、`han_wangrong` | `han_liubian`、`han_zhangrang`、`han_hejin`、`han_fuhuanghou`、`han_fuwan`、`han_dongcheng`、`han_tangji`、`han_caiyong`、`han_huangfusong`、`han_liuchong`、`han_liuyao`、`han_jianshuo` |
| zhen | 3 / 10 | 70.0% | `jiangwei`、`guohuai`、`han_luzhi` | `caohong`、`xusheng`、`jiangqing`、`feiyi`、`yuji`、`xurong`、`han_zhujun` |
| shi | 1 / 10 | 90.0% | `sunce` | `re_lidian`、`zangba`、`madai`、`mifuren`、`chendong`、`sp_dongzhuo`、`zhangren`、`han_jiping`、`han_liuyu` |
| bian | 2 / 10 | 80.0% | `lingtong`、`lvfan` | `zuoci`、`bianfuren`、`xunyou`、`masu`、`lijue`、`shamoke`、`han_lingju`、`han_wuqiongzhongji` |
| quan | 2 / 10 | 80.0% | `wuguotai`、`lukang` | `yujin`、`wangping`、`fazheng`、`yuanshu`、`zhangxiu`、`maojie`、`han_liuhong`、`han_caojie` |
| fenbi | 1 / 5 | 80.0% | `jiangwan` | `han_luojun`、`zhanghong`、`guosi`、`cuiyan` |
| bingqing_shi | 2 / 10 | 80.0% | `bq_chenqun`、`bq_caifuren` | `bq_tianchou`、`bq_yuanwei`、`bq_chengyu`、`bq_yangyi`、`bq_dongyun`、`bq_chengpu`、`bq_guyong`、`bq_gaolan` |
| bingqing_nu | 1 / 10 | 90.0% | `bq_handang` | `bq_taoqian`、`bq_yangfenghanxian`、`bq_caochun`、`bq_caozhen`、`bq_zhangyi`、`bq_zhangyì`、`bq_heqi`、`bq_gaoshun`、`bq_guanhai` |
| bingqing_fa | 1 / 5 | 80.0% | `bq_sunhao` | `bq_dongguiren`、`bq_caorui`、`bq_liufeng`、`bq_yuantanyuanxiyuanshang` |
| buchen_shang | 2 / 15 | 86.7% | `tangzi`、`re_xushu` | `bc_weizi`、`bc_zhangshipingsushuang`、`bc_yufan`、`bc_yufuluo`、`mengda`、`zhanglu`、`mifangfushiren`、`liuqi`、`shixie`、`bc_yangbiao`、`dongzhao`、`wujing`、`yanbaihu` |
| buchen_zhong | 1 / 15 | 93.3% | `bc_duangui` | `yanrou`、`bc_xujing`、`bc_liuji`、`bc_gongsunzan`、`xf_huangquan`、`bc_zhugedan`、`bc_caimaozhangyun`、`bc_haopu`、`bc_liyan`、`bc_zulang`、`bc_sunziliufang`、`bc_huanghao`、`bc_cenhun`、`bc_zhangbaozhangliang` |
| buchen_xia | 3 / 15 | 80.0% | `panjun`、`xf_sufei`、`zhuling` | `bc_baoxin`、`bc_sunlang`、`bc_liuzan`、`bc_liubiao`、`xiahouba`、`wenqin`、`xuyou`、`pengyang`、`bc_maridi`、`liuba`、`zhugeke`、`huangzu` |

冲突参与者只有标准包张辽（突袭）、张郃（巧变）与关羽（武圣）、卧龙（火计），分属摸牌阶段与红牌。其他包已标注供需或位置，不将未审技能归入冲突覆盖。列举的回退 ID 可供未来补注，AI-04 不重评基础分。

## 迁移影响

审计与相关 ID 均为上表 190 人，所有公开 ID 都可能进入共享选将、换将或明置威胁。另列具体技能发起者。按文件、函数与用途合并左右槽和三元分支，间接调用在同一行列明。相对路径从 `apps/core/mode/guozhan/src` 起，技能文件省略 `skill/character/`。检索 guozhanRank、PairSynergy、VisibleRank、Threat、FocusScore、rank/skillRank、技能数、觉醒数组、removalCost、slotValue、shouldReplaceVice、mayChangeVice、deputyCost 和换将候选，再追随继承和事件回调。与 AI-01B 表的计数差异来自合并双槽明置读点，单列协同、间接威胁、位置与替补特例。

| 入口、影响 ID | 处理和调用路径 | 分类与数量 | 证据或复查条件 |
| --- | --- | --- | --- |
| info/rank.js 派生、../index.js 注册 | 继续由 AI-01B 派生兼容桶，保留鏖战 | 已复用 2 | rank.test.mjs 校验 190 项与兼容表 |
| patch/get.js 的 guozhanRank、guozhanPairSynergy、guozhanVisibleRank、guozhanDraftRules | 兼容限定技按剩余比例，技能表换定向匹配，公开剩余战力，开局连续值 | 本次迁移 4 | AI-04 1～6、rank、draft-selection |
| patch/game.js check、patch/content.js 自选托管与联机 processAI | 通过 guozhanSelectDraftPair → draftRank 间接生效。合法人选与超时回退不变 | 已复用 3 | AI-01 单机和联机 Node 实际回调、开局检查 |
| patch/get.js Threat、FocusScore 和 hanjinQuan.js fudiScore（gz_zhangxiu） | 经公开估值进入敌对态度和附敌，不重复加权 | 已复用 3 | AI-04 5、附敌 |
| patch/get.js guozhanReverse、patch/player.js 初始上限及 perfectPair | 只用于同分偏好、司马懿真实规则和明置奖励 | 保留特例 3 | AI-01 体力、珠联开关、易位 |
| patch/content.js changeVice、mayChangeVice（gz_xunyou、gz_lvfan、gz_huangzu 等） | 换入边际值和移除边际值分别比较 | 本次迁移 2 | AI-01B、AI-04 实际换副 |
| commanders.js removalCost、wantsToPrint | payPrintCost、统领与槽选择及火攻条件读取失将代价，保命加价保留 | 本次迁移 2 | 印闪、印火攻、印无懈 |
| bianAI.js shouldReplaceVice（gz_masu、gz_zuoci、gz_han_lingju、gz_bc_huanghao） | 保命和未耗限定保护后比失将成本 | 本次迁移 1 | 制蛮、化形、焚心、寝情 |
| bingqingShiAI.js courageChoice 和 rescueSwap（gz_bq_chengyu） | 胆戾成本、脱先让出成本及救回收益，保留紧急条件和可见性 | 本次迁移 3 | 胆戾、脱先明暗组 |
| buchenZhongAI.js slotValue、swapPlan、recommend 与 buchenZhong.js 两处候选（gz_xf_huangquan、gz_bc_sunziliufang） | 谏疏由接收方选槽，摄诏的他人视图只含明将，实际替换由本人选 | 本次迁移 5 | 谏疏、荐极、摄诏 |
| hanExpansions.js 鬻爵、normal.js 断肠（gz_han_liuhong、gz_caiwenji） | 对方槽损失，双亮前不窥暗将 | 本次迁移 2 | 鬻爵、断肠 |
| hanjinBian.js 化形（gz_zuoci） | 原副与候选增量比较、选新副，弃魂仅看连续基础 | 本次迁移 2 | 化形正反例 |
| hanjinShi.js deputyCost（gz_zhangren） | 用失将代价替代静态档加协同，不重复加协同，保留阵法与血线修正 | 本次迁移 1 | 穿心明暗副 |
| rest.js baoling 检查（gz_sp_dongzhuo 继承） | 非强制选择改比移除成本，强制结算保持 | 本次迁移 1 | AI-01B 暴凌 |
| commanders.js followerValue 与 hanjinShi.js followerValue | 两种获得方式的后续增益 | 能力缺口 2 | AI-05 统一替补、重复技与限一代价，未纳入本次移除 |
| rest.js 的 fakeshilu、fakehuaiyi、g_jianan、gzduanchang；yingbian.js 的两个旧版选项；apps/core/character/sp/skill.js 通用穿心 | 非公开直配或继承路径，后两文件各 2 处，rest 8 处 | 无需迁移 12 | 若改用这些版本再审，归档不跑逐将回归 |

合计 **48 = 已复用 8 + 本次迁移 23 + 保留特例 3 + 无需迁移 12 + 能力缺口 2 + 未分类 0**。两处下游增益单列，未留下等价失将调用。还原时先撤回调用迁移，再撤公共估值和相应验收预期。

### 并行分支

开工后主线同步到 08684a33c，仅新增武将验收约定。本项没有新增武将。九个技能文件存在公开直接调用，旧签名无法区分观察者、换入槽和移除槽。仅在独立提交修改这些判断，没有移动技能、移植 ARCH-01 或改动结算。以本地 ARCH-01 的 700973a0f 三方预检，十个交集文件中八个可自动合并。合入 ARCH-01 后，提交 c61fb7d2a 在两处冲突中保留了双方的判断。

- bingqingShiAI.js 的 courageChoice 保留 ARCH 的 attitudeOf、ownCount，cheap 用本项 guozhanRemovalCost(player, 1, player) < 3.5。
- buchenZhongAI.js 的 recommend 保留 ARCH 的 isAlly 与明置条件，gain 使用本项 guozhanReplacementValue(x, 0, id, p) 与 slotValue(x, 0, p) 的差。

同步主线至 b228bc208 后重新构建。ARCH-01、AI-04 与相关 Node 测试通过 58/58，浏览器场景通过 64/64，覆盖胆戾、脱先、谏疏、摄诏及主线新增回归。普通开局 8 次选将调用，回退 0 次，实际与预期牌数均为 164。另用 ARCH-01 的测试桩核对胆戾的敌我、持桃状态和 3.5 分界，以及摄诏对明置队友的换入收益和对暗置主将的跳过逻辑。

## 执行与复现

从工作区根目录执行。基线网页在改生产代码前构建。A 的 dirty 标识来自新增的冻结题，B 构建时生产改动尚未提交。按构建指纹区分版本，A 为 `2c63b6d5611a582c08694f61aac9b4fdcab7f13deb627f5c6bf0bc5276a9e606`，B 为 `87980a1e45454999d131b685662291d38c83dfd0cdafe55f9ad133484b4be010`。后续仅调整测试、报告与主线约定，生产代码与重放后的 18501a1fb 一致。

```sh
pnpm install --frozen-lockfile
pnpm build:web
node --test tests/guozhan/draft-selection.test.mjs tests/guozhan/ai03-context.test.mjs tests/guozhan/ai03-pilot.test.mjs
node --test tests/guozhan/ai04.test.mjs tests/guozhan/draft-selection.test.mjs tests/guozhan/rank.test.mjs tests/guozhan/ai03-context.test.mjs tests/guozhan/ai03-pilot.test.mjs tests/guozhan/ai02b.test.mjs tests/guozhan/ai-report.test.mjs
node tests/guozhan/run.mjs "AI-04"
node tests/guozhan/run.mjs "AI-01"
node tests/guozhan/ai04-opening.mjs
node tests/guozhan/benchmark.mjs --mode fixed --seed 521
node tests/guozhan/benchmark.mjs --mode 1v1 --games 20 --seed 521
node tests/guozhan/auto.mjs 10 --packs guozhan_default,guozhan_han,guozhan_zhen,guozhan_shi,guozhan_bian,guozhan_quan,guozhan_fenbi,guozhan_bingqing_shi,guozhan_bingqing_nu,guozhan_bingqing_fa,guozhan_buchen_shang,guozhan_buchen_zhong,guozhan_buchen_xia --deck normal --verbose --parallel 3
```

- 选将基线 Node 19/19，另跑含扩展题的旧选择器 12/12。候选最终 Node 48/48，最后一次七候选 p50 / p95 / 最大值为 0.784 / 2.858 / 41.597 毫秒。新增同势力周泰和陆抗分别搭甘宁，体力、位置、珠联和协同相等时仍选出 69 分的较高值。用抛异常的暗槽属性验证不可读取。
- [AI-04 浏览器场景](../../tests/guozhan/rules/ai04.test.mjs) 9/9。前六项检查真实引擎入口，双方相邻，除竞争题一张红闪外无手牌，无防具、其他目标或响应救援。测试直接禁用、复原或消耗技能，不将其记作自然发动。后三项通过 mayChangeVice 实测保留关张、无武圣换张飞、甄姬选司马懿。初跑 5/8，修正换暗副后的期望 ID 和两处测试框架要求的基础分，再加一项反向对照。
- 相关旧场景按名去重 109/109。逐次给 run.mjs 传 AI-01、AI-03、选将、印闪、印火攻、印无懈、换将、换副、胆戾、脱先、谏疏、穿心、化形、制蛮、荐极、摄诏、鬻爵、焚心、寝情、袭射、奇策、军令、附敌、断肠、暴凌、士兵槽、典财。另跑 AI-02B 七次场景检查（含负对照），脚本通过与题目答对分开计算。
- 预期行为变化有两处旧断言。AI-01B 的张飞 49 分配关羽从愿换变为保留，成本从旧 3 档变成 3.4 + 7。穿心首次 17/18，原来许褚与虎卫同为 2，明许褚现在为 1.7，接受虎卫，余 3 血而非拒绝后余 2 血。保留原场面和暗副、郭嘉、涅槃反例，复跑 18/18。没有证据证明该取舍长期更好。
- 网页构建成功，dist/web 共 362,103,491 字节。[独立开局](../../tests/guozhan/ai04-opening.mjs) 首轮等待超时，按现有托管流程处理确认按钮和加载等待后通过。normal 164/164 张实牌按花色、点数、牌名、属性匹配。原生八席调用 guozhanSelectDraftPair 8 次、guozhanBaseRank 208 次、随机兜底 0。此检查使用同构建同分包，数字只属于该次开局。普通牌堆整局脚本只输出 normal / legacy，不逐张记录。

### 固定出牌题（单列）

每个版本每策略 6 题，12 个输入在 A/B 开局、动作摘要、结算完全相同。baseline@1 为 5/6（93 次有效调用），low-card@1 为 3/6（62 次）。原生新增正确 0，新增错误 0，持续错第 3 题，只出普通杀，未转出第二杀。负对照另错第 1、2 题。未改战术出牌，不能用选将正确率代替出牌结果。

### 普通牌堆 1v1（单列）

X 关羽张飞，Y 曹操郭嘉，双方已亮，原生鏖战未启用。A 与 B 各有 5 组完整四腿，20/20 开局相同，0 平局。B 首轮第 5 组第 0 腿在点击模式时超时，按协议剔除整组，只余 16/20，未与复跑混算。全量复跑后与首轮 19 个成功样本逐项比对，动作摘要和结算均一致。共尝试 60 局。这里比较各构建内原生策略对选牌负对照，不是新旧引擎混战。

| 策略 | 胜 / 20 | 先手 / 10 | 后手 / 10 | X / 10 | Y / 10 | 有效调用 | 改分 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| A 原生 | 13 | 6 | 7 | 7 | 6 | 6460 | 0 |
| B 原生 | 13 | 7 | 6 | 8 | 5 | 6755 | 0 |
| A 负对照 | 7 | 3 | 4 | 4 | 3 | 5784 | 3472 |
| B 负对照 | 7 | 4 | 3 | 5 | 2 | 6072 | 3625 |

原生对敌伤害 / 完成回合 82/108→86/110（0.759→0.782），对敌伤害 / 实体消耗 82/377→86/384（0.218→0.224）。另弃置 117→129，杀被抵消 40→43，生存 13→13。决策计时含日志，样本 2290→2370，p50 / p95 / 最大毫秒 1.8 / 6 / 17.9→1.5 / 6 / 22.9。动作摘要 5/20 不同，另三处不改胜者（组 1 YX 腿 1、组 4 XY 腿 0、组 5 YX 腿 1）。

- 退化样例为组 3，seed 1013904763，XY 腿 0。原生后手曹郭由胜转负，伤害 6→5，弃置 7→13。
- 改善样例为组 4，seed 3668340532，XY 腿 1。原生先手关张由负转胜，伤害 3→7，实体消耗 20→33。
- 用对应种子与 `--games 4` 可复跑。AI-02B 只记录动作摘要，不能从中恢复首次分歧的回合或具体决策。两边的可见估值同时变化，样本少，胜率净变化为 0，实战强弱未定。未做 AI-02D 八人配对、置信区间或跨设备评估。

### 八人托管与报告路径

13 个公开分包、普通牌堆、并发 3。共尝试两批各 10 局，原生托管，无实验策略替换。首批与浏览器专项同时运行，第 9 局在启动时弹出未正常载入提示并选将超时，9/10 正常，退出码 1。独立全量复跑 **10/10 正常完局**，552 秒，4～15 轮，无异常、卡局或资源错误，退出码 0。保留失败批次，不合并分母。

复跑逐席核对均属 190 人公开池。实际出场 101/190，不臣上中下分别 12、6、13，合计 31/45。340 个武将技能组合中 181 个随武将出场，135 个有可核验发动记录（去重技能 135/338），43 个零发动、3 个待复核，159 个未出场。发动统计不能证明被动效果或评价质量，未做逐技能验收。

以下均为本地 `test-results/` 下的相对路径，不随 PR 提交。benchmark 目录的 benchmark.json 含重跑参数与逐局记录，八人目录含 summary.json、summary.html 和 game-N.json。

| 内容 | 本地路径 |
| --- | --- |
| 改前选将及扩展题 | ai04/before.txt、ai04/pairs-before.txt |
| 改后分项与完整分包清单 | ai04/node-final.log |
| 集成与开局 | ai04/scenarios.log、ai04/opening2.log、ai04/strike.log 及各关键词日志 |
| 固定出牌 A、B | guozhan/benchmark-2026-12-30T01-42-34.181Z、guozhan/benchmark-2026-12-30T01-49-50.107Z |
| 单挑 A、B 首轮、B 复跑 | guozhan/benchmark-2026-12-30T01-43-26.789Z、guozhan/benchmark-2026-12-30T01-51-48.186Z、guozhan/benchmark-2026-12-30T01-56-41.885Z |
| 托管首批、独立复跑 | guozhan/2026-12-30T01-47-14.850Z、guozhan/2026-12-30T01-59-17.464Z |
