# ARCH-02 公共 AI 清理与持续检查

## 基线与审计范围

主线基线 `6bca24d0de3d3ff39e44cb3daab799ecbc79937d`。在 GitHub 确认 ARCH-01 #181 已合并，合并提交 `c5f1b9549` 是基线祖先。AI-04～10 对照 #186、#202、#211、#221（补 #228）、#226、#227、#235 的实际实现。SKILL-02 以第六批 #255 为止的批次台账复核，任务清单中的人工状态用于定位历史任务。按当前 AGENTS.md 和晋势力约定执行，ARCH-01 当时的 190 人扩大到当前 238 人。[ARCH-01 审计](ARCH-01-report.md) · [SKILL-02 批次台账](skill-review/batches.md) · [晋势力维护](jin-maintenance.md)

| 公开分包 ID（省略 `guozhan_`） | 武将 | 含晋 | 初始武将与技能关联 |
| --- | ---: | ---: | ---: |
| default | 60 | 0 | 105 |
| han | 15 | 0 | 25 |
| hanjin_jin | 15 | 15 | 29 |
| zhen | 12 | 2 | 27 |
| shi | 12 | 2 | 24 |
| bian | 12 | 2 | 22 |
| quan | 12 | 2 | 21 |
| fenbi | 6 | 1 | 12 |
| bingqing_shi | 12 | 2 | 25 |
| bingqing_nu | 12 | 2 | 20 |
| bingqing_fa | 6 | 1 | 10 |
| buchen_shang | 21 | 6 | 39 |
| buchen_zhong | 21 | 6 | 37 |
| buchen_xia | 22 | 7 | 37 |
| 合计 | 238 | 48 | 433 |

用 `loadPublicRoster()` 和浏览器登记核对每个国战 ID、分包、主势力和多势力。离线清单同当前将池逐条一致，技能关系可按 [逐将归属表](skill-review/owners.jsonl) 复查。433 个关联去重为 431 个初始技能，其中马超、韩遂共享 `gz_mashu`，李傕、郭汜共享 `gz_hj_xiongsuan`。顺着继承、子技能、全局和可识别的临时技能键共得到 671 个技能键，其中 670 个已注册，23 个键带继承。翼从和模式全局入口单独回查，归档、隐藏及历史博物馆排除在 238 人之外。技能数、源代码调用点和整局出场采用各自的分母。[逐将 ID](skill-audit/generals.jsonl) · [审计提取入口](../../tests/guozhan/skill-audit/entry.mjs)

以运行时合并顺序核对 `skill/character/index.js → skill/index.js → mode/guozhan/index.js`。同时回查公共 `ai/`、国战 `patch/`、`commanders.js`、国战牌和引擎继承来源。静态回查使用语法树对照符号绑定、对象中的 AI 回调和源文件路径，并用全仓引用检索复核低引用项，包括测试的动态导入与其他包的消费。运行时另核对 `finishSkill` 的 `inherit`、`group` 与 `subSkill` 展开，以及 `lib.skill[skill]`、`get.info(event.name)`、`set("ai")` 和 `setContent` 的派发。共享入口按定义和用途复查，避免把同一实现按武将数重复计数。

## 删除清单

| 位置 | 旧入口 → 当前接口 | 影响与证据 |
| --- | --- | --- |
| `ai/draft/selection.js`，基线第 36 行 | `scoreDraftPair` → `draftRank` | 删除 1 个冗余导出。旧名从 AI-04 起直接绑定 `draftRank`，全仓运行与测试源码精确检索只命中声明，另有 AI-01 实施报告的历史记载。逐一追查该模块导入路径，命名导入、重导出和浏览器动态导入均取其他具名值。模块命名空间未被传给技能注册、联机序列化或动态分派。旧名消费者 0，直接受影响武将 ID 0。 |

单机 `patch/game.js` 的选将检查和 `patch/content.js` 的托管入口调用 `get.guozhanSelectDraftPair`。联机先通过 `processAI` 使用原选将检查，房主在缺失或不合法的结果上调用同一入口的 `fallback` 模式。三个入口继续进入 `selectDraftPair → scoreDraftPairs → draftRank`。合法直选单独经 `guozhanDraftChoiceValid`。可用 `git grep -n -w scoreDraftPair 6bca24d0d -- apps packages tests scripts` 复查旧名。浏览器场景动态导入 `sampleDraftPair`、`scoreDraftPairs` 和 `selectDraftPair`，配对实验动态导入 `sampleDraftPair`。这几条路径都可覆盖 238 人中的合法候选。

ARCH-01 点名的 `quanAI.hostile` 和 `buchenZhongAI.enemy` 在基线已无定义。现存的征辟、定军及逐塞等入口按任务报告调用 `isEnemy` 或组合评分。另一个实际在用的 `jinDefianceAI.hostile` 有自己的态度、伤害或技能用途，取证时按模块区分。

## 关键调用与保留依据

| 能力 | 当前调用关系 | 保留依据及复查 |
| --- | --- | --- |
| 观察者与身份 | `ai/queries.js → ai/context.js` 连接引擎的已知牌和态度。明置、换将和历史行动经 AI-06 更新身份信念 | `isFriendOf`、`sameIdentityAs`、可能同盟和战略敌人各有调用契约。阵包 `hanjinZhen.sameFaction` 还有已知同身份兜底，矢弩发按需使用规则同身份。待规则契约有等价入口时逐场景核对 |
| 估值与选将 | `get.guozhanDraftRules → ai/draft/selection.js` 计算开局组合。公开战力和移除代价经 `ai/draft/value.js` | 保留 `get.guozhanRank` 为整数、限定技和鏖战回退的兼容入口。让历史和缺分对象迁移前先核对同一将的返回值 |
| 集火与明置 | `get.rawAttitude / realAttitude → board` 读公开局势。`guozhanAttackScore` 先取原有效果，再经 `guozhanFocusScore → evaluate`。明置由 `rest.js → patch/get.js → revealBoard` | `board` 属于态度读取链。明置合法槽位、强制明置及技能专属时机留在原调用点。AI-11 接入后以均衡参数复验这些入口 |
| 救援与响应 | `main.js → startKnowledge` 覆盖单机和联机牌堆。 `skill/index.js` 注册 `_gz_response_memory` 事件观察。标准包无双两条 `skillTagFilter` 经 `get.guozhanDoublePressure` 调 AI-09 | `shiRescue.visibleSkill` 仍由统领、普通、分壁和不臣技能消费，实际实现已在 `ai/knowledge/index.js`。 `publicRevival` 与 `rescueEstimate` 含公开复活、禁救及座次约束。待消费者完成等价迁移并校验已过席、可继续救援及转换牌时再移除兼容出口 |
| 统领与规划 | `commanders.js → ai/commander.js → commanderValue / response` 处理印牌、翼从与换位代价。`patch/get.js → planner/index.js` 提交候选牌顺序和目标修正 | 保留统领限一、合法支付槽与结算顺序。规划器仍复用李秀誓众的装备判定区牌数互异及杜预破竹、三陈的选材保留分。五条已登记反向依赖逐条限定导入绑定、原因、测试与移除条件 |
| 军令事件 | `lib.skill.gzduwu.chooseOrder` 计算军令选择。 `lib.skill.gzduwu.respondOrder` 经 `chooseJunlingControl` 的事件 `ai` 进入应答窗口 | 旧 step 内容编译会重建函数作用域。节钺等其他消费者经自己的事件代价走 `orderValue`。保留使用执行者视角和原阈值 |
| 保牌与技能收益 | `quanAI.keepCost` 和 `buchenZhongAI.material` 复用 `keepBasic`。`buchenXiaAI.bloodOrder/bloodCost` 保留红牌和额外弃牌，`faAI.lastSave` 使用技能允许的 `hs` 牌区 | 一闪与至多一闪、红色收益、手牌以外材料均有固定反例。新增牌区或技能代价时复核 |
| 公开复活特例 | `buchenXiaAI.duwuRisk` 由 `lib.skill.gzduwu` 的实际军令路径调用 | 该评分还有自己无救援、双方一血、目标涅槃或不屈及自救响应条件。直接换成 `publicRevival` 会额外计入心计。保留该技能原语义，待有心计和实际濒死结算的定向对照再复核 |

本次清理候选中，确认无消费者 1、等价迁移 0、未分类 0。已复用路径和保留特例见上表。另登记 5 条既有跨层依赖，每条按导入方、模块和绑定去重。现存未注册的 `niaoxiang_sha` 是 `zhen.js` 和 `rest.js` 保留的全局键，基线及清理版登记相同，交 SKILL-03 按真实鸟翔响应与引擎展开核对。SR-009 结草接手、SR-048 刚烈暗将、SR-053 约俭、SR-063 放逐等策略证据仍按 SKILL-02／AI-07B 继续处理。ARCH-03 与 AI-11 汇合后复查等价接口与上下游交集。[SKILL-02 收尾盘点](skill-review/batches.md#第六批收尾盘点) · [ARCH-03](ARCH-03-audit.md)

## 持续检查与回退

- `node tests/guozhan/check-ai-architecture.mjs` 在仓库根目录检查国战模式和国战牌，共扫描 155 个源码模块。使用锁文件已有的 TypeScript，仅解析语法和符号绑定。检查废弃导出、别名导入、字面量动态导入、资源层反向依赖、态度路径重入和选中公共策略的同语法复制。局部变量同名、注释、技能独有的运算及合法保牌例外照常通过。
- `node --test tests/guozhan/ai-architecture.test.mjs` 在现有 Lint PR 工作流执行，含真实源码及六组正反例。实测重新加入旧导出，独立命令返回 1，定位 `selection.js:118:1` 并提示 `draftRank`，撤回注入后返回 0。其他负例覆盖资源层直接导入和重入、重复实现、缺少测试与失效例外。
- 字面量引用可自动检查。计算产生的键、反射、动态的联机或事件消费者仍要检查运行时注册与实际窗口。复制检查对照 `draftRank` 和 `keepBasic` 的语法体。新增已证实的重复类型时一起补正反例。修改现存例外要同时更新理由、可执行测试路径、复查条件及受影响接口。参见 [仓库维护约定](../../AGENTS.md#公共-ai-架构)。
- 执行时远端尚无可见的 AI-11 分支或 PR，按其任务书界定交集。选将文件只有一行旧导出及相邻空行删除，性格、难度、战略和明置模块均由 AI-11 的独立 PR 管理。合并前复核并行 PR 的 diff 和最新 main 的调用方。需要回退时可单独撤销本 PR，恢复兼容导出与检查入口。

## 验收结果

Cloud Linux，Node 24.22.3、pnpm 10.32.1、Chromium 156。单测、网页构建、浏览器测试及整局分批串行。多文件单测使用 `--test-concurrency=5`，固定题及整局显式使用 `--parallel 5`。基线与候选分别构建网页。浏览器初次未找到 Playwright 默认程序，指定环境自带的 Chromium 后重新运行。清理版只改 ESM 导出表，现有评分函数、参数、引擎回调及注册表仍由相同代码生成。

- 基线相关 Node 固定输入通过 60/60。候选覆盖 ARCH-01、AI-01 选将、AI-03、AI-04～10 和评级等，通过 97/97，含 7 项 ARCH-02 架构测试。动态加载前后模块后逐项比较导出，保留的常量及函数源码一致，旧别名是唯一差异。选将断言涵盖合法方向、对称抽样、玩家直选、同输入联机 `processAI`、主机回退与无效分。
- 网页构建与 `node tests/guozhan/roster.mjs` 通过。候选产物 4,358 个文件，共 372,253,316 字节。两份 `node tests/guozhan/skill-audit/run.mjs index` 生成的 `registry.json` 字节一致。 `node docs/ai/skill-review/check.mjs --frozen-source` 校验 238 名、433 条武将与技能关联、431 个去重主技能、63 个原题、818 条场景索引引用及 6 个校验反例。
- 同一场景筛选分别在基线和候选执行 `node tests/guozhan/run.mjs "<筛选>" --parallel 5`，逐题通过名单一致，共 174/174 对。AI-03 公共决策视图 1、选将及化形 3、不臣上托管 39、不臣中复核 49、不臣托管 34、BCXAI 48。观测内容涵盖选将评分、观察者隔离、军令应答和技能自身成本。此次新增的是架构检查样例，国战托管题库沿用已有场景。

整局使用相同候选网页和原生策略 `baseline@1`，两批均用种子 521。核对每局候选名单、结算、异常、资源错误及策略适配器回退。汉晋应变 3 局的实际牌堆审计均为真。8 局异常、资源错误及适配器回退均为 0。整局用于验证兼容性，技能功能依上述固定输入断言。

| 牌堆与将池 | 正常 / 耗时 | 每局候选 / 含晋 | 首发去重 / 含晋 | 本地报告目录（相对 `test-results/guozhan`） |
| --- | ---: | ---: | ---: | --- |
| 普通，标准、汉、分壁、不臣下 | 5/5 · 385 秒 | 95 / 0 | 54 / 0 | `2026-12-31T19-01-34.914Z` |
| 汉晋应变，含晋全公开池 | 3/3 · 163 秒 | 238 / 48 | 43 / 9 | `2026-12-31T19-08-00.589Z` |

```sh
node tests/guozhan/auto.mjs 5 --packs guozhan_default,guozhan_han,guozhan_fenbi,guozhan_buchen_xia --seed 521 --parallel 5 --verbose
node tests/guozhan/auto.mjs 3 --packs public-jin --deck hanjin --seed 521 --parallel 5 --verbose
```

本地浏览器验收范围为上表与六组固定场景。全量 Skill AI 分片、实际联机双端及其他命中项由既有 PR 工作流验收。
