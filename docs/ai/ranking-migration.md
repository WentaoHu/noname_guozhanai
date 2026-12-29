# AI-01B 迁移影响与验收

[逐将报告及跨档 ID](ranking-report.md) · [方法](ranking-methodology.md) · [原任务](AI-01B-strategy.md)

## 能力和边界

最初主线 `804fe240d`，同步 AI-01 后主线 `5fdc24037`，下表按同步后源码定位。审计与接入均为 190/190 个公开 ID，标准 75、阵势变权 40、分壁 5、矢弩发 25、不臣 45。全局按 ID 去重，双势力按两侧各计一次做势力分布。没有改规则、选将入口、协同、温度、角色技能、牌堆、素材或设置。

- [开发数据](ranking-data.mjs) 的 oldRank 只作历史对照。生成脚本校验名单、技能及版本后写报告和网页投影，Node 测试逐字校验投影。网页只导入 `baseRatings[id].baseScore` 和 `dimensions`，没有开发文字。七维次序与方法表一致。
- `get.guozhanBaseScore(id)` 只查普通基础分，缺失返回 null。`get.guozhanRank(name, player)` 仍依次处理士兵及翼从 −1、君主 7、已有角色用过限定技时技能数减一、鏖战优先、普通表、未知 0。带 player 查不存在的字符串 ID 时跳过不存在的技能列表。普通表仍为八个数组，原有 91 条其他数据原序保留，190 个公开 ID 在模块初始化时按固定下界各插入一次。普通分桶内部顺序不作为决策依据。
- 直接检索 `apps/core` 内的 `guozhanRank`、`guozhanVisibleRank`、`guozhanThreat`、`guozhanFocusScore`、`rank <= 3`、`< 4`、`> 4`、`removalCost`、`slotValue`、`shouldReplaceVice`、`mayChangeVice`，再追随继承、配将、事件与回调。41 个 get 调用表达式，对同一判断左右两槽与三元分支合并后是 34 处。加普通表派生、注册和兼容读取 3 处，共 **37 = 已复用 23 + 本次迁移 2 + 保留特例 0 + 无需迁移 12 + 能力缺口 0 + 未分类 0**。特殊优先级属于同一个读取入口。间接消费者列在它委托的读点下，避免重复计数。
- 明细中共享表示所有 190 个 ID 均可能作为输入。路径相对 `apps/core/mode/guozhan/src`，技能文件相对其 `skill/character` 子目录。此处只迁移基础数据，所有原有读取者仍需整数档位。

| 位置与数量 | 决策路径、相关 ID | 分类及证据 |
| --- | --- | --- |
| info/rank.js、patch/get.js 的 guozhanRank，各 1 | 共享。静态名单改为派生桶，未知 ID 带玩家时也能回退 | 迁移 2。逐条比对历史档位、保留记录和鏖战，穷举边界 |
| ../index.js:52 | 共享。info.rank.guozhan 注册为 lib.guozhanRank | 复用 1。浏览器换副场景实际取值 |
| patch/get.js:439、443 | 共享。两槽分别明置才计入 visibleRank，双亮才加协同。经 Threat 到 FocusScore 和敌对态度，也经 hanjinQuan.js 的 fudiScore 到 gz_zhangxiu 附敌 | 复用 2。单暗与双亮 Node 对照，附敌按技能名复测 |
| patch/get.js:591 | 共享。AI-01 的 guozhanDraftRules.rank → ai/draft/selection.js 双槽分项 → patch/game.js 的 check 与 patch/content.js 的单机、联机和托管回调 | 复用 1。AI-01 Node 与浏览器用例，人工输入与原随机回退保留 |
| patch/content.js:1393、1445 | 共享。changeVice 候选取高档，mayChangeVice 旧副 ≤3 才同意。含 gz_xunyou 奇策、gz_lvfan 典财、gz_huangzu 袭射 | 复用 2。49/50 与 45/61、典财和技能场景 |
| commanders.js:486、532 | 共享。removalCost → payPrintCost 选统领与移除槽，自有统领 ≤5 或借用 ≤3。wantsToPrint 的火攻按 ≤3 用两花色，否则三花色。保命加价及救援优先保留 | 复用 2。印闪、印火攻、公开印无懈 |
| bianAI.js:18 | shouldReplaceVice → gz_masu 制蛮、gz_zuoci 化形、gz_han_lingju 焚心、gz_bc_huanghao 寝情。先保护未用限定和保命技 | 复用 1。制蛮保涅槃与化形正反例 |
| bingqingShiAI.js:46、63、64 | gz_bq_chengyu 胆戾判低档，脱先算让出成本和救回收益，非救命路径要求成本 ≤3 且净差 ≥3 | 复用 3。脱先明暗对照和胆戾 |
| buchenZhongAI.js:62、71、78 与 buchenZhong.js:337、732 | gz_xf_huangquan 谏疏的 slotValue、swapPlan、候选。gz_bc_sunziliufang 荐极与摄诏的 recommend、主将替换差值 | 复用 5。谏疏、荐极、摄诏 |
| hanExpansions.js:415、normal.js:3456 | gz_han_liuhong 鬻爵双亮后压高档，gz_caiwenji 断肠按敌友与档差选择技能槽 | 复用 2。鬻爵和断肠。原断肠路径有读取双槽的行为，未在这里扩展信息使用或改写可见性 |
| hanjinBian.js:262、267 | gz_zuoci 化形先比旧副，再取高档魂或丢低档魂 | 复用 2。换与不换均有场景 |
| hanjinShi.js:63 | gz_zhangren 穿心以 deputyCost 加协同与保命价值，旁观暗副固定成本 5 | 复用 1。暗副同一翼从、不同本人决定 |
| rest.js:18851 | gz_sp_dongzhuo 的 fake_baoling 继承 baoling 的低血或 ≤3 检查 | 复用 1。已明置的强制结算不会因高档而跳过 |
| rest.js:2958、3129、3175、3209、3234、13591、13614、19023 | fakeshilu、fakehuaiyi、g_jianan、gzduanchang，含 ≤3、>4、动态 4/5/6、两槽差 | 无需迁移 8。非公开直配入口，仍委托旧接口，若改用这些版本则复测 |
| yingbian.js:3363、5102 与 apps/core/character/sp/skill.js:31448、31469 | fakexuanbei、gzxuanbei 及通用 chuanxin 的 ≤3 或 <4 | 无需迁移 4。公开张任使用 gz_hj_chuanxin。保留外部与旧版本代码，不做归档回归 |

## 分歧与回退

新旧档变化 130 人，其中 33 人至少两档。Rank ≤3 有 16 人进入、22 人退出，≤4 共 46 人跨界，≤5 共 45 人跨界。逐个 ID、方向和幅度见[跨档清单](ranking-report.md#所有跨档变化)。这只是静态阈值风险。血线、主副位置、技能是否已用、敌友或可用翼从都会改变实际决定。没有把 38 个跨界 ID 写成 38 场实测。

首次跑旧场景有五项预期与新档不符。逐项核对条件，保留原阵容，并加入反向对照，未为满足断言修改技能或回调。

| 局面 | 原先预期和复核结果 |
| --- | --- |
| 脱先 | 曹操 4→3，张郃 7，差 4 满足让出门槛，明置时换回张郃。主将暗置时只看到五档夏侯渊，差 2，保留曹操。 |
| 穿心暗副 | 张任面对两个暗副都选青州。郭嘉拒换，典韦 5→3，青州价值 4，典韦本人接受。分别断言翼从归属。 |
| 穿心明许褚 | 许褚 1→2，与虎卫同值，严格大于才换，故承两伤保留。暗置时对方改给青州，换副承一伤。 |
| 化形 | 颜良文丑 3→4，曹操 4→3，已无升级，保留颜良文丑。低档潘凤遇高档华佗则换。 |
| 附敌 | 交牌后黄忠孟获的档位和由 9 变为 10，且多一张手牌。黄月英姜维由 12 变为 9，改打前者。第三席换成刘备赵云后合计 13，改打第三席，排除按顺序选择。 |

**风险与回退。** 选将概率、集火、印牌和换将可能变化，特别是低置信记录及阈值两侧。AI-04 再评估细分分值、组合和温度。未用选中率、托管完局或直方图推断实力提高。若需整体回退，撤销本 PR 所有提交，保留 AI-01。单将修订按方法文档改源、递增版本、重生成和逐 ID 校验，禁止手改发布投影。


## 验收记录

在独立工作区安装锁定依赖。以同步 AI-01 后的 `3e29bafab` 为运行时代码复测，随后仅更新测试与开发资料，重新生成的网页评分文件无内容变化。提交前再核对 `c8c5ce149`，主线新增差异只有技能术语文档。

- `node --test tests/guozhan/rank.test.mjs tests/guozhan/draft-selection.test.mjs` 通过 17/17（评分 6、选将 11）。覆盖 1～100、拒绝非法值、特殊优先级、明暗、61 与 69、虚拟新增及共享技能增量。与主线实际比对 190 条旧等级、91 条保留记录和整张鏖战表，全部相符。
- `pnpm build:web` 成功。干净构建 346,392,544 字节。浏览器加载 190 名公开武将，340 项直配技能引用对应 338 个不同技能 ID，均有定义。这项检查只能证明注册成功。
- `node tests/guozhan/run.mjs "AI-01B"` 通过 7/7。连同 AI-01 智能选将、选将、印闪、印火攻、印无懈、换将、换副、胆戾、脱先、谏疏、穿心、化形、制蛮、荐极、摄诏、鬻爵、焚心、寝情、袭射、奇策、军令、附敌，按名称去重后通过 102/102。只统计实际匹配的场景，不代表每种印牌或每条回调都被触发。

### 整局托管

```sh
node tests/guozhan/auto.mjs 10 --packs guozhan_default,guozhan_han,guozhan_zhen,guozhan_shi,guozhan_bian,guozhan_quan,guozhan_fenbi,guozhan_bingqing_shi,guozhan_bingqing_nu,guozhan_bingqing_fa,guozhan_buchen_shang,guozhan_buchen_zhong,guozhan_buchen_xia --verbose
```

同一组分包，指定汉晋牌堆时加 `--deck hanjin`。同步后分别加 `--parallel 4` 与 `--parallel 2`，汉晋补测局数改为 2。并行只用于检查运行情况。

| 代码 | 牌堆 | 完局 | clean | resourceErrors | 退出码 |
| --- | --- | ---: | ---: | ---: | ---: |
| 同步前 | 默认 | 10/10 | 2 | 16 | 1 |
| 同步前 | 汉晋 | 10/10 | 4 | 38 | 1 |
| 同步后 | 默认 | 10/10 | 2 | 26 | 1 |
| 同步后 | 汉晋 | 2/2 | 0 | 12 | 1 |

**严格托管验收未通过。** 32 局均结算，汉晋 12 局牌堆审计均吻合当局势力对应的 160 或 161 张。检查各局 `errors` 非空项均为 `ReferenceError: Cannot find … when parsing die audio.`。表中的资源错误按原始计数单列，未逐条归因。保留原退出码，未忽略控制台错误或改动音频。

在同一构建中禁用 Service Worker，对照组以 `5fdc24037` 的 `patch/get.js` 和 `info/rank.js` 替换页面中这两个模块，实验组加载本分支。国战注册后逐一访问 190 个公开 ID 的 `get.Audio.die({ player: id }).fileList`，两组均复现同样的 11 个查找失败名称，覆盖本次托管中的阵亡解析报错。

`han_zhujun`、`han_luzhi`、`lidian`、`han_jiping`、`han_liuyu`、`han_lingju`、`maojie`、`han_liuhong`、`han_caojie`、`jiangwan`、`zhanghong`。可从 `patch/game.js` 的 `registerGuozhanCharacter` 回退名和 `apps/core/noname/get/audio.ts` 的阵亡解析处复查。此对照用于定位既有报错，未做主线与候选的胜率实验。
