# AI-09 已知牌记忆与响应概率

基线 `8f8cf08a2` 含 AI-02B #180、AI-06 #211、AI-07 #221 和 Skill AI 开发线 #222。按 AGENTS.md 与晋维护记录纠正任务书末尾旧的排晋和牌堆模板。未改规则、手动输入、选将评级、联网同步、出牌 order 常数或 SKILL-01 审查文件。

## 查询与数据边界

入口在 [ai/knowledge](../../apps/core/mode/guozhan/src/ai/knowledge/index.js)。一次同步判断需要多次查询时复用同一观察者的视图。牌移动、明暗将变化、技能、血量或事件变化后重新建视图，不跨 await、玩家、回合或嵌套决策传递。

```js
import { response, responseView, estimateResponse } from "./ai/knowledge/index.js";

const view = responseView(viewer);
const dodge = estimateResponse(view, target, "shan", { blocked: directHit, ignoreArmor, incomingColor });
const duel = view.estimate(target, "sha", { type: "respond" });
const save = view.estimate(helper, "tao", { dying: target });
const counter = response(viewer, target, "wuxie");
```

- `pHeld` 只数印刷牌名，`pLegal` 合并已建模的替代与当前限制，`pPlay` 再考虑主动承伤。`expected` 是可用响应资源的估计张数，供决斗、求援和救援使用。自救窗口合计桃酒，济世红桃只数一次。仅展示检查用 pHeld，不计视为。假定额外未知摸牌可传 `extraDraw`，仅适用于未改变其他资源的持牌预测。
- `evidence` 给未知总体 n、实体及可用数 physical / usable、未知手牌 h、已知实体及可用数 held / ready、额外替代机会 substitute、未响应权重 misses 及限制。已知持有看 held，不能从高概率推断已展示。输出冻结，不含玩家、手牌对象、未展示牌名或牌序。无有效样本时相关概率为 null，unknown 为真。非法目标返回 null。单次便捷查询 response 捕获异常并可由测试的 get.guozhanResponseError 记录。原生 mayHaveSha/Shan 无法估计时走原路径，AI-07 保留原分。技能有独立成本和保命门槛。
- 初始化从 main.js 完成配置筛选的清单取牌名和花色频数，在洗牌前结束。汉晋按本局实际开放势力和装备开关重建。每次决策使用本人手牌、其他人的 getKnownCards(viewer)、公开装备与判定、当前弃牌区、仍在处理区的公开用牌或打出材料。实体按引用去重，同名同花色最多扣到零。未扫描摸牌堆、未公开处理区或历史日志。
- 引擎的 showCards、viewCards、gain 和 lose 维护知情者。公开失牌移出已知集，暗失牌清除剩余的旧追踪，交牌人可继续认识交给别人的牌。补牌不抹掉仍可定位的展示牌。额外账本只存公开证据，按玩家对象弱引用。观察 shaHit 而非私有提示是否弹出，另记决斗、南蛮和万箭的公开失败。直击及无法响应不记，得牌、手牌损失、死亡清空该席，洗牌或新局重置全局。不按同时询问无懈时的私下放弃或隐藏求桃提示给个人贴标签。
- 未知手牌按无放回连乘。未响应的先验赔率每次乘 0.65，最多四次。非濒危、有明置遗计、刚烈或放逐时权重取四分之一，出牌倾向乘 0.55。均为启发值。未响应永远不把已知持有改成无牌。实体与转化按可用材料并集，防具按剩余红色比例，只补未命中部分。多张资源只近似首个替代机会，不把同一张材料当两个答案。
- 只按可见武将槽及当前有效技能识别武圣、龙胆、倾国、看破、八阵、济世、恪守、铁脊、卸尾、殿军、纯质、应绶、偏安、卫境、忠勤、破伏，另考虑八卦阵、丈八蛇矛和驺虞幡。调用者负责传入已知窗口和直击、无视防具、来牌颜色等条件。未建模的技能或未公开身份不能用于证明必杀。
- 时间开销为当前在场手牌、公开区域、配置直方图及事件父链长度的线性和。每次建视图分配临时集合，逐个目标只遍历频数桶及可见材料。长期状态与局长无关。移除了 shiRescue 对全局历史的反向搜索。

## 迁移清点

运行 tests/guozhan/public-roster.mjs 的 loadPublicRoster，按 sort、pool 和 group / doubleGroup 核实 238 个公开 ID，含晋 48，武将与主技能关联 433，不同主技能 431。逐包 ID 同 [AI-06 清单](AI-06-migration.md)。以下三个数依次为 ID、含晋 ID 和关联数。全员经效果与战略入口间接受影响。覆盖不代表实战出场或逐个验证了技能质量。

| 分包 | 统计 |
| --- | --- |
| 标准、汉、晋标准 | 60/0/105、15/0/25、15/15/29 |
| 阵、势、变、权 | 12/2/27、12/2/24、12/2/22、12/2/21 |
| 分壁 | 6/1/12 |
| 矢、弩、发 | 12/2/25、12/2/20、6/1/10 |
| 不臣上、中、下 | 21/6/39、21/6/37、22/7/37 |

检索 getKnownCards、knownHandOf、knownCards、unknownHandCount、mayHaveSha/Shan、respondSha/Shan、hiddenCard、救援、转化、手牌张数与生命阈值。以文件、函数和决策目的去重。同一函数中同一选择的多张牌、候选分支和反复调用算一处。规则结算、通用效果委托、历史博物馆和归档不重复计数。路径相对国战 src，武将文件位于 skill/character。

| 分类 | 数目 | 调用和受影响 ID | 处理 |
| --- | ---: | --- | --- |
| 迁移 | 2 | patch/player.js 的 mayHaveSha、mayHaveShan，全池 | 他人响应的赔率、数量、布尔判断共用模型。普通杀和决斗由原生效果链使用，未再对即时收益乘命中率 |
| 迁移 | 2 | ai/strategy/board.js evaluate、ai/strategy/focus.js scoreTarget，全池 | 公开防御和救援识别，按未受阻机会折减原有不确定击杀项。保留 AI-07 的严格必杀判据和 0.3 上限 |
| 迁移 | 3 | commanders.js wantsToPrint、gz_bingzhou 和 ai/commander.js followerView，统领、吕布与张辽翼从及受授者 | 印火攻、酒、杀和决斗的移将成本门槛，决斗从未知数除三改为可用杀估计，招募威胁从手牌数改为可出杀概率 |
| 迁移 | 1 | shiRescue.js rescueEstimate，全池救援 | 去掉固定 0.11、救援历史与济世重复计数，按当前求桃顺序复用同一视图 |
| 迁移 | 2 | han.js duelScore、lianjiSupport，gz_han_wangyun | 连计双方可用杀及已知赠牌、受赠者缺闪或杀。保留决斗先后手修正 |
| 迁移 | 3 | hanjinZhen.js 挑衅、hanExpansions.js 摧破与烈医，gz_jiangwei、gz_han_zhujun、gz_han_jiping | 防多次反杀，确定能闪时保留拆防具及防误伤判断 |
| 迁移 | 3 | hanjinFormationAI.js fireRaid、expedition，bianAI.js copyTrick，gz_qianhong、gz_wanghun、gz_lijue | 高价收割前查闪，挠袭查无懈及公开统领候选，移除向目标询问隐藏可印牌的路径 |
| 迁移 | 2 | quanAI.js dingjunButton、iceSurvival，gz_fazheng、gz_lukang | 已有可靠防守时比较回交，决堰查队友救援。保留扣掉实际素材的本人判断 |
| 迁移 | 1 | bingqingShiAI.js orderScore，gz_bq_yuanwei | 唆令查反击杀和接令者闪，保留已知赠牌与黑牌条件 |
| 迁移 | 4 | buchenXiaAI.js banquetScore、challenge、rush、duwuRisk，gz_bc_liubiao、gz_xiahouba、gz_zhuling、gz_zhugeke | 盛宴查实体杀及已知压顶，豹烈查可用杀，急陷看反噬，黩武看自救 |
| 复用 | 3 | normal.js 烈勇、han.js qiuyuanScore、patch/get.js cacheEffectUse，gz_huangzhong、gz_han_fuhuanghou、全池 | 通过玩家方法和集火委托接入 |
| 复用 | 3 | hanjinShi.js swapFollower、hanExpansions.js 蛊毒、quanAI.js orderValue，gz_zhangren、gz_han_jiping、军令执行者 | 同一救援入口，保留副将交换和军令后果 |
| 特例 | 4 | normal.js 伪溃和铁骑、hanjinZhen.js 屏御、board.js 支援，gz_caoren、gz_machao、gz_guohuai 及全池 | gz_weikui 要求实体闪，gz_tieji 由被判者扣弃牌后自查，gz_guohuai 要求已知多余闪，队友跟杀要求确切牌及可达性 |
| 特例 | 2 | faAI.js safeLink、buchenShangAI.js xingwu，gz_bq_caorui、gz_bc_weizi | 已知属性杀或火攻、已知可交付且可用的伤害牌。普通杀的概率不等价 |
| 无需迁移 | 3 | han.js kannanCompareCardScore、mizhaoScore，buchenShangAI.js yichiTarget，gz_han_liuyao、gz_han_liuxie、gz_bc_yangbiao | 拼点点数与手牌上限，不是响应事件 |
| 缺口 | 2 | ai/knowledge 的多步响应预算和跨席响应意愿 | 见下节 AI-10、SKILL-02 |

合计 40 项，迁移 23，已复用 6，特例 6，无需迁移 3，能力缺口 2，未分类 0。

## 固定输入与校准

两道朱灵急陷都在一血、无自救、无防具且能合法发动时先展示对手唯一的杀，禁用统领，固定种子 521。用未改生产源码的基线构建加载同样的场景和 shownRush 动作，移除对新初始化函数的调用。基线刘备一题发动 0 次，候选发动 1 次，刘备从四血到三血，朱灵不失血。赵云能以龙胆出闪，两版都放弃，双方体力不变。旧错新对 1，保持正确 1，退化和共同错误 0。该对照不衡量胜率。

### 持有

用 `node tests/guozhan/ai09-calibration.mjs` 重跑。各配置按种子 521 的同一确定性随机流，抽 2,000 个窗口，每次先公开 24 张，再取未知手牌 1～5 张，按剩余组成预测四种牌，冻结后标注实际持有。计 24,000/24,000 条，覆盖率 100%。这是均匀抽样的离线检验。以主线角色回合外、无技能、无已知手牌的 mayHaveSha/Shan odds 为对照，在相同输入上离线重算。没有可比的通用桃和无懈旧概率。

| 配置 / 牌数 | 杀旧 → 新 | 闪旧 → 新 | 桃 | 无懈 |
| --- | --- | --- | --- | --- |
| 原版 164 | 0.22737 → 0.21015 | 0.36985 → 0.20744 | 0.15668 | 0.09557 |
| 汉晋势备 160 | 0.22606 → 0.20823 | 0.36037 → 0.20266 | 0.15586 | 0.08707 |
| 汉晋应变 161 | 0.22473 → 0.20787 | 0.35955 → 0.20182 | 0.14759 | 0.09631 |

每个数为 Brier，越低越好。三堆本次配置都有 44 杀、21 闪、12 桃、6 无懈，分母和非响应材料组成不同。各 2,000 个配对样本中，杀单条平方误差变大的分别为 1,265、1,225、1,268，闪为 650、652、650。例如果真有一张闪，降低原先偏高的概率会使这一条变差。脚本输出所有非空等宽分桶，依次给出数量、平均预测和实测比例。原版闪的三个非空桶分别是 408 / 0.12844 / 0.16422、854 / 0.29640 / 0.29508、738 / 0.46999 / 0.44851。真实留牌行为偏离均匀假设，不能外推这些分数。

### 实际出牌

```sh
HARNESS_TRACE=1 node tests/guozhan/run.mjs AI-09 > /tmp/ai09.log
node tests/guozhan/ai09-calibration.mjs /tmp/ai09.log
```

每堆在相同张飞刘备对张辽许褚的无甲、无其他角色、无统领窗口中连续使用三杀，第一张有公开闪，后两次手里只有杀。用牌前冻结预测，结算后按该固定题的伤害结果标注是否出闪，未响应不标成无闪。验明两次未闪的权重、咆哮的额外摸牌、补两牌、再次展示后暗转移及交牌人的知情权。三堆各 3/3 有标签，均出闪一次，原策略重算 Brier 为 0.07407。原版、势备、应变分别为 0.00755、0.00805、0.00795。0～0.2 桶每堆各 2 次，均值 0.10460、0.10802、0.10732，实测均为 0。0.8～1 桶各 1 次，预测与实际均为 1。中间桶无样本。仅验证 1v1 固定响应序列，三次重复配置没有独立留出证据。主动卖血是单元测试，未用这九条数据调参。真实出牌提升未定。

### 能力边界

- AI-10 可直接复用同一合法视图，仍需建模反复决斗、无双的多张门槛、为下一次响应保留素材、跨人无懈链和连续出牌后的再规划。不能把不同响应的边际概率相加。同一红杀既可攻击也可能救援。
- SKILL-02 复核卖血、队友是否愿意支援、主动保留及昂贵印牌的具体政策。统领可印无懈的公开风险保留在高成本判断，未将移将视为必出。未推测暗将技能、未知特殊区材料、所有临时赋技、改判和颜色封禁的联合分布。实际响应受当时规则和玩家意愿制约。未做 AI-02D 八人配对、独立盲评或移动端实测。
