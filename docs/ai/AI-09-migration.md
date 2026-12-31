# AI-09 已知牌记忆与响应概率

基线 `8f8cf08a2` 含 AI-02B #180、AI-06 #211、AI-07 #221 和 Skill AI 开发线 #222。已同步 origin/main 的 a416f61d0，含 SKILL-01 #223 与并发调整 #224。按 AGENTS.md 与晋维护记录纠正任务书末尾旧的排晋和牌堆模板。未改规则、手动输入、选将评级、联网同步、出牌 order 常数或 SKILL-01 审查文件。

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
- `evidence` 给未知总体 n、实体及可用数 physical / usable、未知手牌 h、已知实体及可用数 held / ready、额外替代机会 substitute、未响应权重 misses 及限制。已知持有看 held，不能从高概率推断已展示。输出冻结，不含玩家、手牌对象、未展示牌名或牌序。无有效样本时相关概率为 null，unknown 为真。非法目标返回 null。单次便捷查询 response 捕获异常并可由测试的 get.guozhanResponseError 记录。本人 mayHaveSha/Shan 走原生响应路径，他人缺观察者或无法估计时非空手按中性概率 0.5 回退，避免调用会遍历他人暗牌的转化标签，AI-07 保留原分。技能有独立成本和保命门槛。
- 初始化从 main.js 完成配置筛选的清单取牌名和花色频数，在洗牌前结束。汉晋按本局实际开放势力和装备开关重建。每次决策使用本人手牌、其他人的 getKnownCards(viewer)、公开装备与判定、当前弃牌区、仍在处理区的公开用牌或打出材料。实体按引用去重，同名同花色最多扣到零。未扫描摸牌堆、未公开处理区或历史日志。
- 引擎的 showCards、viewCards、gain 和 lose 维护知情者。公开失牌移出已知集，暗失牌清除剩余的旧追踪，交牌人可继续认识交给别人的牌。补牌不抹掉仍可定位的展示牌。额外账本只存公开证据，按玩家对象弱引用。quietTurns 给出本次洗牌以来，距上次补牌、暗失牌或清手的回合数。公开使用一张牌不刷新剩余手牌年龄。观察 shaHit 而非私有提示是否弹出，另记决斗、南蛮和万箭的公开失败。直击及无法响应不记，得牌、手牌损失、死亡清空该席，洗牌或新局重置全局。不按同时询问无懈时的私下放弃或隐藏求桃提示给个人贴标签。
- 未知手牌按无放回连乘。未响应的先验赔率每次乘 0.65，最多四次。非濒危、有明置遗计、刚烈或放逐时权重取四分之一，出牌倾向乘 0.55。均为启发值。未响应永远不把已知持有改成无牌。实体与转化按可用材料并集，防具按剩余红色比例，只补未命中部分。多张资源只近似首个替代机会，不把同一张材料当两个答案。
- 只按可见武将槽及当前有效技能识别武圣、龙胆、倾国、看破、八阵、济世、恪守、铁脊、卸尾、殿军、纯质、应绶、偏安、卫境、忠勤、破伏，另考虑八卦阵、丈八蛇矛和驺虞幡。调用者负责传入已知窗口和直击、无视防具、来牌颜色等条件。未建模的技能或未公开身份不能用于证明必杀。
- 时间开销为当前在场手牌、公开区域、配置直方图及事件父链长度的线性和。每次建视图分配临时集合，逐个目标只遍历频数桶及可见材料。每个观察者视图按需提取被查询者的可见技能，连计多目标、统领火攻和多人救援共用本次的牌池。长期状态与局长无关。移除了 shiRescue 对全局历史的反向搜索。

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
| 迁移 | 2 | apps/core/character/standard/skill.js wushuang1、wushuang2 → patch/get.js，gz_lvbu | 只在国战分支改用合法视图估算双响应门槛 |
| 迁移 | 1 | buchenXia.js、buchenXiaAI.js 观微，gz_panjun | 用引擎的逐观察者已知牌入口检查可用牌，不代用队友视角 |
| 迁移 | 1 | normal.js 伪溃观看后的选牌，gz_caoren | 获得明确观看权限后才估算弃置代价 |
| 复用 | 3 | normal.js 烈勇、han.js qiuyuanScore、patch/get.js cacheEffectUse，gz_huangzhong、gz_han_fuhuanghou、全池 | 通过玩家方法和集火委托接入 |
| 复用 | 3 | hanjinShi.js swapFollower、hanExpansions.js 蛊毒、quanAI.js orderValue，gz_zhangren、gz_han_jiping、军令执行者 | 同一救援入口，保留副将交换和军令后果 |
| 特例 | 4 | normal.js 伪溃发动前和铁骑、hanjinZhen.js 屏御、board.js 支援，gz_caoren、gz_machao、gz_guohuai 及全池 | gz_weikui 要求实体闪，gz_tieji 由被判者扣弃牌后自查，gz_guohuai 要求已知多余闪，队友跟杀要求确切牌及可达性 |
| 特例 | 2 | faAI.js safeLink、buchenShangAI.js xingwu，gz_bq_caorui、gz_bc_weizi | 已知属性杀或火攻、已知可交付且可用的伤害牌。普通杀的概率不等价 |
| 无需迁移 | 3 | han.js kannanCompareCardScore、mizhaoScore，buchenShangAI.js yichiTarget，gz_han_liuyao、gz_han_liuxie、gz_bc_yangbiao | 拼点点数与手牌上限，不是响应事件 |
| 缺口 | 2 | ai/knowledge 的多步响应预算和跨席响应意愿 | 见下节 AI-10、SKILL-02 |

合计 44 项，迁移 27，已复用 6，特例 6，无需迁移 3，能力缺口 2，未分类 0。

## 对接 SKILL-01 #223

以 [复用清单](skill-review/README.md) 与 [问题原文](skill-review/issues.md) 的 16 个编号为分母。前三项为已确认越界，其他为待验证假设。按最小可复现分支，处理 4 项，补证 4 项，另有 8 项属于 SKILL-02 的选择策略。这里的分类不回写冻结审查，不代表对自然局错误率的判断。

| 编号 | 分支 | 处置与复核依据 |
| --- | --- | --- |
| SR-001 | 潘濬观微 | 已修。buchenXia.js 不再在选择前遍历队友暗手。三张均未知时，只替换一张闪为无中生有仍选摸牌。单独让潘濬合法看见无中生有后才选出牌，同色照旧执行两个阶段 |
| SR-002 | 吕布无双杀 | 已修。国战 wushuang1 不再查询真实闪数。双暗手换出第二张闪，标签和杀的目标评分相同。公开双闪后不再估为强压。八卦阵和已知闪并存时保守处理 |
| SR-003 | 吕布无双决斗 | 已修。wushuang2 改估双方可用杀，自己无杀时一张和两张暗杀的标签及目标评分相同。已知双杀才调整。另测第三方评估时不能用吕布的私有视角。两条标签只影响国战 AI，不写直击或响应次数 |
| SR-014 | 伏完谋溃 | SKILL-02。han.js 首选摸牌。核实直击标记后还需比较摸牌、拆装备和未命中反拆损失。响应概率不能代替结算时的直击条件 |
| SR-016 | 张春华伤逝 | 需补证。jinStandard.js 冰杀选材在发动后才强制。需实测无补摸缺口时的可取消窗口及友方受伤获益反例 |
| SR-017 | 张华复礼 | SKILL-02。jinStandard.js 付款牵涉本人整花色后续禁用与送牌受益。单张救援概率不足以比较整组代价 |
| SR-019 | 曹仁伪溃 | 已修看牌后的弃牌选择。normal.js 仅在观看后按敌友和牌值选择。敌方有闪仍走杀，不能用转化闪判定。托管实测敌方两血、首张闪电、次张桃时弃桃。失牌获益的特殊搭配待技能策略复核 |
| SR-022 | 何进谋诛 | SKILL-02。han.js 先选牌种再强制选人，效果入口已接响应估计。改选项还需比较直击、两组合法目标、弃牌惩罚，属于新决策 |
| SR-024 | 管亥诱阙 | SKILL-02。bingqingNu.js 拼点败弃按点数筛选。须计入饵、本人高点保命牌及反打收益，缺少对应的拼点模型 |
| SR-033 | 王元姬识人 | 需补证。jinStandard.js 的暗置声明不授权看牌。需验证声明者、按钮和已知全集在暗置后能否仍对应，缺证时不能按实体排序 |
| SR-034 | 夏侯徽宜室 | SKILL-02。jinStandard.js 为公开弃牌分配，先送后取。需比较双方收益，不能把当前有桃等同于不需要桃 |
| SR-045 | 刘伶忽忽 | 需补证。buchenXia.js 暂存区的 hidden 对话框需要分别验证选牌者、原主和旁观者知情权，再讨论归还成本 |
| SR-049 | 周瑜反间 | SKILL-02。normal.js 送牌花色取决于已知同色损失、送牌价值与目标主动掉血选择。缺少等价的单一响应概率 |
| SR-054 | 荀勖拨律 | SKILL-02。hanjinBian.js 现有自选和重铸成本要与队友明示应变条件配对，涉及后续行动 |
| SR-056 | 曹叡兴宫 | SKILL-02。bingqingFa.js 已横置的重置选择与 faAI.safeLink 的邀友路径独立。按已知属性威胁及队友摸牌重估，不能用普通杀代替火伤 |
| SR-058 | 郭槐遗毒 | 需补证。buchenXia.js 第二项零分。应先验证两张已知同色牌与可点按钮是否可辨，位置隐藏时不能通过 button.link 读取真实颜色 |

三个越界项的旧行为由 #223 冻结回调给出。新断言在 tests/guozhan/ai09.test.mjs、rules/ai09.test.mjs 与 skills/buchenAI.test.mjs。Node 替身禁止按牌名计数和读取他人手牌，浏览器在相同公开状态只替换一张未公开牌，核对观微实际阶段、无双估值标签和标准卡目标评分。后两项未声称在多目标对局中必然换人。原版审查探针针对旧回调及其旧错误输出，留在审查基线复现。

原有勘镇少牌题曾漏发。改按真实牌堆后，展示杀造成伤害的收益不足以覆盖付款，还应计入展示敌方暗牌的信息收益。每张原先未知的手牌加 0.15，最多算两张。原有蛊毒五暗手题曾误发，旧的固定比例高估救援，替换后原门槛对移将风险过于宽松。末张救援资源达到三分之一张期望即保留。对至少三回合未更新的未知手牌，救援风险另加最多 0.12，不改变 pHeld。这些权重按回归题设置，未经留出验证。

SKILL-01 的 check.mjs 和 probe.mjs 在 a416f61d0 上只读复验通过，238 将、433 关联、431 主技能、557 决策点、63 个问题、818 个历史场景、6 个负向检查。新场景追加在文件尾或独立文件。当前分支直接运行旧 check.mjs 会因源码行号变化报“缺少文字依据”，原探针也有意断言修复前的缺陷。按并行工作边界不修改冻结记录。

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
HARNESS_TRACE=1 node tests/guozhan/run.mjs AI-09 --parallel 3 > /tmp/ai09.log
node tests/guozhan/ai09-calibration.mjs /tmp/ai09.log
```

每堆在相同张飞刘备对张辽许褚的无甲、无其他角色、无统领窗口中连续使用三杀，第一张有公开闪，后两次手里只有杀。用牌前冻结预测，结算后按该固定题的伤害结果标注是否出闪，未响应不标成无闪。验明两次未闪的权重、咆哮的额外摸牌、补两牌、再次展示后暗转移及交牌人的知情权。三堆各 3/3 有标签，均出闪一次，原策略重算 Brier 为 0.07407。原版、势备、应变分别为 0.00755、0.00805、0.00795。0～0.2 桶每堆各 2 次，均值 0.10460、0.10802、0.10732，实测均为 0。0.8～1 桶各 1 次，预测与实际均为 1。中间桶无样本。仅验证 1v1 固定响应序列，三次重复配置没有独立留出证据。主动卖血是单元测试，未用这九条数据调参。真实出牌提升未定。

### 能力边界

- AI-10 可直接复用同一合法视图，仍需建模反复决斗、无双多张响应的精确联合分布、为下一次响应保留素材、跨人无懈链和连续出牌后的再规划。不能把不同响应的边际概率相加。同一红杀既可攻击也可能救援。
- SKILL-02 复核卖血、队友是否愿意支援、主动保留及昂贵印牌的具体政策。统领可印无懈的公开风险保留在高成本判断，未将移将视为必出。未推测暗将技能、未知特殊区材料、所有临时赋技、改判和颜色封禁的联合分布。实际响应受当时规则和玩家意愿制约。未做 AI-02D 八人配对、独立盲评或移动端实测。

## PR #227 回归修复

同步 6d6a647ce（#228），保留 AI-07 的 strategyMatrix 和 AI-09 的两个场景入口。两条 CI 均在“分壁AI 皆兵 仅两色闪挡住致命决斗”失败。原场景在 1b52b44bf 构建对应的运行时上复现，朱儁从一血降到零血。标准决斗的两项评分都以出牌者为观察者，导致无懈窗口中的朱儁把自己的四张闪按四张未知牌估算，并可能借用出牌者私有的杀数。

apps/core/card/standard.js 的 duelShaCounts 为上述 mayHaveSha 迁移的调用修正。国战双方共用当前决策者视角，仅当决策者是出牌者时检查本人手中的决斗材料和已选牌。保留非国战估值路径、响应规则和皆兵的支付门槛。

- 原题保持原断言，修复后朱儁用两色四闪转无懈，保留一血。
- 新增 Skill AI 反例“AI-09 皆兵 本人有杀时不耗整手无懈”通过。同场面将一张闪换成杀，朱儁打出杀，留下三闪，空手对手失去一点体力。本 PR 至此共 6 道新增 Skill AI 题。
- Node 140/140 通过，含第三方响应者视角下的双方暗牌替换、获知对手手牌后的分数变化、本人已选材料排除及非国战分支。复跑可用 `node tests/guozhan/run.mjs 皆兵 --skill-ai`。

## 初版验收记录（同步 #228 前）

- Node 24，Chromium 156。pnpm build:web 成功，dist/web 共 373,402,030 字节（du -sb）。运行时提交 e8e263c99，随后 64ef1d24a 仅把三个新增测试移到原场景之后，未改输入、断言或运行时。构建指纹 c8f4dbd09230c9521e9245ce5d1aa5749a0dfa07c08d8b3c376375d6695ae05c。
- `node --test --test-concurrency=1 tests/guozhan/*.test.mjs tests/guozhan/skill-audit/audit.test.mjs` 通过 135/135。除三条差分还覆盖牌序、不可见武将槽和读取完整历史的异常陷阱、观察者私有观看、明失与暗换、死亡、洗牌和新局、转化重叠、禁止响应、故意承伤、缺失标签、查询故障恢复。
- 上述 AI-09 浏览器命令通过 10/10，其中 Skill AI 托管 5 题，规则入口 5 题。核对旧实现的两个朱灵场景及 #223 的三条越界回调。受四核环境并行冷启动限制，固定场景采用 3 并发。另以 `node tests/guozhan/run.mjs AI-09 --skill-ai --parallel 5` 独立复跑新增 PR 场景，5/5 通过。未在本地运行整套 Skill AI CI。
- 1v1 预热 20 次，每堆 200 次新建视图并估计闪，600/600 有效。三页并行，单位毫秒，按 p50 / p95 / 最大值，原版 0.3 / 3.3 / 57.0，汉晋势备 0.3 / 8.0 / 53.3，汉晋应变 0.2 / 4.1 / 25.8。包含调度时间，存在长尾。这里只测查询，不以整局耗时推断单次评分增量。
- 全池按请求每堆 5 局、并发 3、固定种子 521。未用 #224 的默认并发 5。初次并行冷启动达到原 30 秒选将限时，增加可选的 HARNESS_DRAFT_TIMEOUT_MS，默认不变。本次只放宽选将到 120 秒，保留 90 秒停滞和 900 秒对局上限。早期构建完成的 5 局原版和同步 #223 时中止的试运行不计入下表。命令中的 baseline 是原样返回当前引擎评分的策略适配器，未加载其他策略。未采集全局候选追踪。

```sh
export HARNESS_DRAFT_TIMEOUT_MS=120000
packs=guozhan_default,guozhan_han,guozhan_zhen,guozhan_shi,guozhan_bian,guozhan_quan,guozhan_fenbi,guozhan_bingqing_shi,guozhan_bingqing_nu,guozhan_bingqing_fa,guozhan_buchen_shang,guozhan_buchen_zhong,guozhan_buchen_xia
node tests/guozhan/auto.mjs 5 --packs "$packs" --deck normal --no-adaptation --parallel 3 --seed 521 --verbose
node tests/guozhan/auto.mjs 5 --packs "$packs" --deck hanjin_shibei --no-adaptation --parallel 3 --seed 521 --verbose
node tests/guozhan/auto.mjs 5 --packs "$packs,guozhan_hanjin_jin" --deck hanjin --parallel 3 --seed 521 --verbose
```

每堆五局种子依次为 521、2654436290、1013904763、3668340532、2027809005。目录在本地 test-results/guozhan 下，核对 summary.json、ai-report.json、game-1.json 至 game-5.json，不提交运行产物。

| 牌堆 | 正常完成 | 开局牌数（依局号） | 有效策略调用 | 出场不同 ID | 秒 | 报告目录 |
| --- | --- | --- | ---: | ---: | ---: | --- |
| 原版 | 5/5 | 164 × 5 | 9486 | 74 | 1138 | 2026-12-30T23-57-43.858Z |
| 汉晋势备 | 5/5 | 160、159、160、160、159 | 9217 | 74 | 1176 | 2026-12-31T00-16-45.452Z |
| 汉晋应变 | 5/5 | 160、160、160、161、161 | 12056 | 71 | 1198 | 2026-12-31T00-36-26.437Z |

15 局均为八人，异常、卡局、资源错误和策略适配器回退均为零。原版按开局摘要验数量，汉晋两堆共 10 局的 deckAudit.exact 全为真。实际牌数随本局开放势力改变。原版和势备将池各 190 名，无晋将出场。应变 238 名，按 group 和 doubleGroup 含晋的 15 个不同 ID 共 16 次出场，逐局为 6、1、2、7、0。第 2 局含晋双势力按另一势力入场，不能当作声明晋。共 240 个初始武将位置，123 个不同 ID，30,759 次有效策略调用。各配置重用种子，不能以对局数推断独立覆盖率或胜率提升。策略适配器计数不代表概率 API 调用次数。

另对 111 道受影响原题和 10 道新增题做串行复跑，121/121 通过。用临时测试副本按名称正则取并集，本机回环 HTTP 服务提供同一 dist/web，延长页面启动和等待时限，未改题目、AI 或断言。与整局并行时使用低优先级。题目涉及 AI-03、AI-07、AI-09，及急陷、勘镇、蛊毒、屏御、求援、连计、烈戎、遄征、定军、决堰、挑衅、烈医、唆令、黩武、豹烈、挠袭、并州、统领、穿心、摧破、节钺、烈勇、观微、无双、伪溃、千幻的标题匹配。可用 run.mjs 按关键词分别复跑。
