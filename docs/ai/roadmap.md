# 汉晋国战 AI 升级路线图

基线为 [main · bc9267e](https://github.com/WentaoHu/noname_guozhanai/tree/bc9267ebea3044a2972395ae6cd11bd0ca5eb1e4)。本文只规划后续工作。每个编号对应一个独立 PR，新增目录、接口和参数均为提案。代码位置默认相对 `apps/core/mode/guozhan/src/`，以 `apps/`、`tests/` 或 `docs/` 开头的路径从仓库根目录算起。

**第一批同时启动 AI-01、AI-02、AI-03。** 如果只有一个开发者，按编号执行即可。交给 Sol 时复制对应章节的整个文本块。每个 Prompt 都包含范围、验收和交付要求。

## 排期与合并门槛

下表只列直接依赖。必须等所列 PR 全部合入 main 后再建该项 worktree。批次表示最早可启动时间，同批可并行，无需等待无关项目。例如 AI-09 可以在 AI-02 和 AI-03 合并后立即开始，即使 AI-01 仍在评审。

| 最早批次 | PR | 交付 | 必须已合并 | 验收池 |
| --- | --- | --- | --- | --- |
| 1 | [AI-01](#ai-01) | 智能选将 | 无 | 标准 |
| 1 | [AI-02](#ai-02) | 可复现实验与决策日志 | 无 | 双堆 |
| 1 | [AI-03](#ai-03) | 决策上下文与公共判断 | 无 | 试点 |
| 2 | [AI-04](#ai-04) | 组合协同与动态估值 | AI-01、AI-03 | 全池 |
| 3 | [AI-05](#ai-05) | 统领印牌与翼从分配 | AI-04 | 翼从 |
| 2 | [AI-06](#ai-06) | 暗将身份推断与稳定态度 | AI-03 | 标准 |
| 3 | [AI-07](#ai-07) | 势力平衡与集火 | AI-02、AI-04、AI-06 | 全池 |
| 4 | [AI-08](#ai-08) | 主副将明置时机 | AI-07 | 标准 |
| 2 | [AI-09](#ai-09) | 已知牌记忆与响应概率 | AI-02、AI-03 | 双堆 |
| 4 | [AI-10](#ai-10) | 有限深度出牌规划 | AI-07、AI-09 | 双堆 |
| 5 | [AI-11](#ai-11) | 性格与难度 | AI-01、AI-07、AI-08 | 全池 |
| 6 | [AI-12](#ai-12) | 离线调参与发布评估 | AI-05、AI-10、AI-11 | 双堆 |

### 并行时的文件边界

- 第一批由 AI-01 维护选将调用点，AI-02 独占整局测试入口和日志格式，AI-03 只动公共视图与试点包。选将先注入随机函数，日志接口合并后由 AI-04 适配。
- 第二批 AI-04 和 AI-06 可并行修改 `patch/get.js` 的不同方法。前者负责评分，后者负责身份。避免整文件格式化，后合入的一方更新基线并复跑两组场景。AI-09 单独维护记牌模块。
- AI-05 不依赖身份策略，能与 AI-07 并行。AI-08 和 AI-10 分别负责明置与出牌。AI-11 不修改搜索器，可与尚未完成的 AI-10 并行。AI-12 等三条线的策略固定后才启动。
- 需要改共享接口时先在所属 PR 确定输入、返回值和回退约定。下游不得复制未合并实现。若前置 PR 回退，暂停相应下游并重新核对接口。

## 设计原则

1. **先判断合法，再评分。** 引擎负责可选项与结算。国战战略层给出局势和行动目标，通用战术层评估伤害、资源与风险，武将层修正特殊收益。最终选择前重新检查合法性。
2. **同一收益只算一次。** 记录原有 `get.effect` 已计算的部分。身份模型不调用依赖态度的行动评分，避免 `attitude → threat → effect → attitude` 递归。
3. **人机信息对等。** AI 仅使用本人、公开及按规则获得的信息。测试工具可记录完整真值供离线核对，决策对象不可引用真值。没有数据时沿用原策略，合法空集按原流程返回。
4. **保留可比较的基线。** 将策略选择留在测试入口或可注入接口中。每次只改变本 PR 负责的变量。区分候选分数、实际选择和最终结算，避免把随机未命中当成错误决策。

## 测试约定

沿用[国战测试指南](../test/README.md)。浏览器测试读取 `dist/web`，先构建再跑。新增场景放入 `tests/guozhan/rules` 或 `skills`，场景名包含项目编号，供 `run.mjs` 按名称筛选。每个 PR 的 Prompt 末尾给出可执行命令。

- 标准池验证基础机制，试点池加入分壁和不臣下，翼从池加入阵、势和矢弩发。全池按公开维护分包配置。双堆用全池各跑普通、汉晋、汉晋关闭应变三组。涉及汉晋牌堆时检查实际牌堆审计结果。
- 验收先看确定性场景，再看托管是否全部正常结束、零新增异常、零卡局。记录提交、配置、场景数、完成局数、失败原因和报告路径。失败需复现、修复并重跑，环境阻塞必须如实写明。
- 只统计公开维护武将。技能发动与被动效果分开，覆盖率说明执行范围，不能证明强度提升。小批量对局只做冒烟。策略比较要固定构建、候选或阵容、牌堆与座位轮换方案，单独报告行为指标和不确定性。

## 独立 PR 任务书

<a id="ai-01"></a>

### AI-01 · 智能选将

**前置依赖**　无前置 PR，可立即启动。

**当前问题与位置**　patch/game.js 的 check、patch/content.js 的 chooseCharacterCheck 和非法结果回退都调用 patch/get.js 的 guozhanRandomChoice。合法配对后直接随机，已有协同分未用于开局。

**设计方案**　新增 ai/draft/selection.js。复用合法性判断，对允许的主副顺序比较单将分、现有协同、实际体力和珠联收益，返回分项。按分差做稳定加权抽样，支持注入随机源和原随机回退。

**实现范围与非目标**　只接单机电脑、托管和联机电脑选择，区分超时兜底与主动选将。保留玩家有效选择、候选发放、身份声明及原始势力，不改分表。

**测试与验收**　给关羽、张飞、黄忠等固定候选，验证关张协同生效且只算一次。覆盖空集、唯一合法对、禁用一侧的双势力、主副顺序、玩家直选。相同随机输入下单机与联机选择一致，固定 1000 次抽样高分更常见且有其他合法结果。 另按下方命令完成标准回归。

#### Sol Prompt

```text
在 WentaoHu/noname_guozhanai 完成 AI-01「智能选将」，只交付这个 PR。无前置 PR，可立即启动。
读 AGENTS.md 和 docs/test/README.md。核对合并状态，前置未满足就列出阻塞项并停止。获取最新 origin/main，在主目录外创建独立 worktree 和功能分支。仅查看相关国战模块和测试。按 group、doubleGroup 排除所有含晋武将，跳过归档内容，保持禁用与隐藏规则。
从 apps/core/mode/guozhan/src 开始定位，apps/、tests/ 是仓库根路径。patch/game.js 的 check、patch/content.js 的 chooseCharacterCheck 和非法结果回退都调用 patch/get.js 的 guozhanRandomChoice。合法配对后直接随机，已有协同分未用于开局。
实施：新增 ai/draft/selection.js。复用合法性判断，对允许的主副顺序比较单将分、现有协同、实际体力和珠联收益，返回分项。按分差做稳定加权抽样，支持注入随机源和原随机回退。
边界：只接单机电脑、托管和联机电脑选择，区分超时兜底与主动选将。保留玩家有效选择、候选发放、身份声明及原始势力，不改分表。 仅用当前观察者可见信息，保留引擎合法性和原有回退。
新增名称含 AI-01 的确定性场景，复跑受影响的原有测试。给关羽、张飞、黄忠等固定候选，验证关张协同生效且只算一次。覆盖空集、唯一合法对、禁用一侧的双势力、主副顺序、玩家直选。相同随机输入下单机与联机选择一致，固定 1000 次抽样高分更常见且有其他合法结果。
在 worktree 根目录执行以下命令，依赖缺失时先按测试指南安装。
pnpm build:web
node tests/guozhan/run.mjs "AI-01"
node tests/guozhan/auto.mjs 10 --packs guozhan_default,guozhan_han --deck normal --verbose
场景全通过、托管全部完成、无新增异常或卡局才算通过。提交前检查 diff 只含该任务，排除构建产物和对局报告。推送分支并向 main 发起独立 PR，返回链接、改动、实际测试结果、报告位置、风险和回退方式。未通过或未运行的检查明确说明，不自行合并。
```

<a id="ai-02"></a>

### AI-02 · 可复现实验与决策日志

**前置依赖**　无前置 PR，可立即启动。

**当前问题与位置**　tests/guozhan/auto.mjs 记录整局结果，coverage.mjs 和 summary.mjs 统计覆盖。当前入口没有统一的策略对照、随机种子和评分原因，无法解释一次误杀。

**设计方案**　在测试端扩展可选 seed、策略标识和跟踪开关，区分发牌与 AI 抽样随机流。新增可选记录器和独立 ai-report.json，按座位记录版本、候选、分项、选择、耗时和终局归属。用测试策略做 A/B，保存初始座次、牌序摘要和首个分歧。

**实现范围与非目标**　只动测试工具、独立记录接口及 docs/test 使用说明。保留原 summary 消费方式，不改策略和生产随机源，不承诺跨版本逐事件重放。调试全局信息不可传给 AI。

**测试与验收**　同构建同种子重复三次对照开局和固定决策，改变日志开关不得改变结果。不同种子有差异，并发与串行按局索引对应。两组换座对照可汇总，缺失胜负标未知。验证旧汇总命令和汉晋 deckAudit 仍通过。 另按下方命令完成双堆回归。

#### Sol Prompt

```text
在 WentaoHu/noname_guozhanai 完成 AI-02「可复现实验与决策日志」，只交付这个 PR。无前置 PR，可立即启动。
读 AGENTS.md 和 docs/test/README.md。核对合并状态，前置未满足就列出阻塞项并停止。获取最新 origin/main，在主目录外创建独立 worktree 和功能分支。仅查看相关国战模块和测试。按 group、doubleGroup 排除所有含晋武将，跳过归档内容，保持禁用与隐藏规则。
从 apps/core/mode/guozhan/src 开始定位，apps/、tests/ 是仓库根路径。tests/guozhan/auto.mjs 记录整局结果，coverage.mjs 和 summary.mjs 统计覆盖。当前入口没有统一的策略对照、随机种子和评分原因，无法解释一次误杀。
实施：在测试端扩展可选 seed、策略标识和跟踪开关，区分发牌与 AI 抽样随机流。新增可选记录器和独立 ai-report.json，按座位记录版本、候选、分项、选择、耗时和终局归属。用测试策略做 A/B，保存初始座次、牌序摘要和首个分歧。
边界：只动测试工具、独立记录接口及 docs/test 使用说明。保留原 summary 消费方式，不改策略和生产随机源，不承诺跨版本逐事件重放。调试全局信息不可传给 AI。 仅用当前观察者可见信息，保留引擎合法性和原有回退。
新增名称含 AI-02 的确定性场景，复跑受影响的原有测试。同构建同种子重复三次对照开局和固定决策，改变日志开关不得改变结果。不同种子有差异，并发与串行按局索引对应。两组换座对照可汇总，缺失胜负标未知。验证旧汇总命令和汉晋 deckAudit 仍通过。
在 worktree 根目录执行以下命令，依赖缺失时先按测试指南安装。
pnpm build:web
node tests/guozhan/run.mjs "AI-02"
node --test tests/guozhan/coverage.test.mjs tests/guozhan/summary.test.mjs
node tests/guozhan/auto.mjs 5 --packs guozhan_default,guozhan_han,guozhan_zhen,guozhan_shi,guozhan_bian,guozhan_quan,guozhan_fenbi,guozhan_bingqing_shi,guozhan_bingqing_nu,guozhan_bingqing_fa,guozhan_buchen_shang,guozhan_buchen_zhong,guozhan_buchen_xia --deck normal --verbose
node tests/guozhan/auto.mjs 5 --packs guozhan_default,guozhan_han,guozhan_zhen,guozhan_shi,guozhan_bian,guozhan_quan,guozhan_fenbi,guozhan_bingqing_shi,guozhan_bingqing_nu,guozhan_bingqing_fa,guozhan_buchen_shang,guozhan_buchen_zhong,guozhan_buchen_xia --deck hanjin --verbose
node tests/guozhan/auto.mjs 5 --packs guozhan_default,guozhan_han,guozhan_zhen,guozhan_shi,guozhan_bian,guozhan_quan,guozhan_fenbi,guozhan_bingqing_shi,guozhan_bingqing_nu,guozhan_bingqing_fa,guozhan_buchen_shang,guozhan_buchen_zhong,guozhan_buchen_xia --deck hanjin --no-adaptation --verbose
场景全通过、托管全部完成、无新增异常或卡局才算通过。提交前检查 diff 只含该任务，排除构建产物和对局报告。推送分支并向 main 发起独立 PR，返回链接、改动、实际测试结果、报告位置、风险和回退方式。未通过或未运行的检查明确说明，不自行合并。
```

<a id="ai-03"></a>

### AI-03 · 决策上下文与公共判断

**前置依赖**　无前置 PR，可立即启动。

**当前问题与位置**　skill/character/buchenXiaAI.js 的 friend、enemy、rescue 和 fenbiAI.js 的局部判断各自读取局面。跨技能难以保证相同视角，也容易在评分中重复查询。

**设计方案**　新增 ai/context 和 ai/tactical，构建一次决策有效的只读视图。区分本人、公开、本人已知和未知信息。提取敌友、自救、保牌和已知牌查询，缓存按观察者及决策隔离。函数显式接收视图。

**实现范围与非目标**　只迁移不臣下、分壁中语义一致的调用，保留特例。暂不改 patch/get.js、全局引擎和策略权重。底层查询禁止反调依赖态度的综合评分。

**测试与验收**　迁移前后对照相同场景的选项和分值。替换未公开的对手手牌或暗将后结果不变。两个观察者已知信息不同，换装、掉血、摸牌或明置后的新决策能读到变化。运行两包原有场景，报告重复查询次数。 另按下方命令完成试点回归。

#### Sol Prompt

```text
在 WentaoHu/noname_guozhanai 完成 AI-03「决策上下文与公共判断」，只交付这个 PR。无前置 PR，可立即启动。
读 AGENTS.md 和 docs/test/README.md。核对合并状态，前置未满足就列出阻塞项并停止。获取最新 origin/main，在主目录外创建独立 worktree 和功能分支。仅查看相关国战模块和测试。按 group、doubleGroup 排除所有含晋武将，跳过归档内容，保持禁用与隐藏规则。
从 apps/core/mode/guozhan/src 开始定位，apps/、tests/ 是仓库根路径。skill/character/buchenXiaAI.js 的 friend、enemy、rescue 和 fenbiAI.js 的局部判断各自读取局面。跨技能难以保证相同视角，也容易在评分中重复查询。
实施：新增 ai/context 和 ai/tactical，构建一次决策有效的只读视图。区分本人、公开、本人已知和未知信息。提取敌友、自救、保牌和已知牌查询，缓存按观察者及决策隔离。函数显式接收视图。
边界：只迁移不臣下、分壁中语义一致的调用，保留特例。暂不改 patch/get.js、全局引擎和策略权重。底层查询禁止反调依赖态度的综合评分。 仅用当前观察者可见信息，保留引擎合法性和原有回退。
新增名称含 AI-03 的确定性场景，复跑受影响的原有测试。迁移前后对照相同场景的选项和分值。替换未公开的对手手牌或暗将后结果不变。两个观察者已知信息不同，换装、掉血、摸牌或明置后的新决策能读到变化。运行两包原有场景，报告重复查询次数。
在 worktree 根目录执行以下命令，依赖缺失时先按测试指南安装。
pnpm build:web
node tests/guozhan/run.mjs "AI-03"
node tests/guozhan/auto.mjs 10 --packs guozhan_default,guozhan_han,guozhan_fenbi,guozhan_buchen_xia --deck normal --verbose
场景全通过、托管全部完成、无新增异常或卡局才算通过。提交前检查 diff 只含该任务，排除构建产物和对局报告。推送分支并向 main 发起独立 PR，返回链接、改动、实际测试结果、报告位置、风险和回退方式。未通过或未运行的检查明确说明，不自行合并。
```

<a id="ai-04"></a>

### AI-04 · 组合协同与动态估值

**前置依赖**　等待 AI-01、AI-03 全部合入 main。

**当前问题与位置**　info/rank.js 和 patch/get.js 的 guozhanRank、guozhanPairSynergy、guozhanVisibleRank 共用静态分。限定技使用后直接按技能数减一返回，组合表难以覆盖新包。

**设计方案**　在 ai/draft 分开基础强度、选将、当前战力和移除代价。建立资源供需、互斥、位置标签，人工规则覆盖同一项。当前战力按剩余技能和可见信息修正，移除代价按失去的边际收益计算。

**实现范围与非目标**　接入 AI-01 和明置威胁接口，给 AI-05 导出移除估值。覆盖公开维护池，先标注典型机制，其余用显式基础回退。保留鏖战分表、原接口和珠联规则，不逐对硬编码。

**测试与验收**　按分包导出基础分缺失、标签覆盖、回退与冲突清单，不臣按 45 个公开 ID 核对。验证关张、凌统孙尚香、资源竞争、位置互换、限定技消耗后仍有强技能、暗副将不泄露。人工与标签不重复加分。 另按下方命令完成全池回归。

#### Sol Prompt

```text
在 WentaoHu/noname_guozhanai 完成 AI-04「组合协同与动态估值」，只交付这个 PR。等待 AI-01、AI-03 全部合入 main。
读 AGENTS.md 和 docs/test/README.md。核对合并状态，前置未满足就列出阻塞项并停止。获取最新 origin/main，在主目录外创建独立 worktree 和功能分支。仅查看相关国战模块和测试。按 group、doubleGroup 排除所有含晋武将，跳过归档内容，保持禁用与隐藏规则。
从 apps/core/mode/guozhan/src 开始定位，apps/、tests/ 是仓库根路径。info/rank.js 和 patch/get.js 的 guozhanRank、guozhanPairSynergy、guozhanVisibleRank 共用静态分。限定技使用后直接按技能数减一返回，组合表难以覆盖新包。
实施：在 ai/draft 分开基础强度、选将、当前战力和移除代价。建立资源供需、互斥、位置标签，人工规则覆盖同一项。当前战力按剩余技能和可见信息修正，移除代价按失去的边际收益计算。
边界：接入 AI-01 和明置威胁接口，给 AI-05 导出移除估值。覆盖公开维护池，先标注典型机制，其余用显式基础回退。保留鏖战分表、原接口和珠联规则，不逐对硬编码。 仅用当前观察者可见信息，保留引擎合法性和原有回退。
新增名称含 AI-04 的确定性场景，复跑受影响的原有测试。按分包导出基础分缺失、标签覆盖、回退与冲突清单，不臣按 45 个公开 ID 核对。验证关张、凌统孙尚香、资源竞争、位置互换、限定技消耗后仍有强技能、暗副将不泄露。人工与标签不重复加分。
在 worktree 根目录执行以下命令，依赖缺失时先按测试指南安装。
pnpm build:web
node tests/guozhan/run.mjs "AI-04"
node tests/guozhan/auto.mjs 10 --packs guozhan_default,guozhan_han,guozhan_zhen,guozhan_shi,guozhan_bian,guozhan_quan,guozhan_fenbi,guozhan_bingqing_shi,guozhan_bingqing_nu,guozhan_bingqing_fa,guozhan_buchen_shang,guozhan_buchen_zhong,guozhan_buchen_xia --deck normal --verbose
场景全通过、托管全部完成、无新增异常或卡局才算通过。提交前检查 diff 只含该任务，排除构建产物和对局报告。推送分支并向 main 发起独立 PR，返回链接、改动、实际测试结果、报告位置、风险和回退方式。未通过或未运行的检查明确说明，不自行合并。
```

<a id="ai-05"></a>

### AI-05 · 统领印牌与翼从分配

**前置依赖**　等待 AI-04 全部合入 main。

**当前问题与位置**　commanders.js 的 followerValue 对普通翼从统一给 2 分，removalCost 偏重静态分。skill/character/hanjinShi.js 的穿心已有另一套按局面估值的逻辑。

**设计方案**　抽取 ai/commander 公共估值，区分普通士兵、翼从、保留武将和穿心获得技能。按已知资源、射程、重复技能、生存、限一机会成本评估；印牌比较即时收益、替补增益与移除损失。

**实现范围与非目标**　接入 chooseFollower、payPrintCost、wantsToPrint 和穿心相关判断。保留强制指定翼从、个人选择、座次、限额和结算后复查。不可替队友选择或在强制选择时跳过。

**测试与验收**　覆盖同一候选在有杀与缺杀、残血与健康时的不同选择。验证限一竞争、无合法槽、重复技能、已用限定技、救命印牌和低收益拒绝。复跑 tests/guozhan/rules/soldiers.test.mjs 对应场景及穿心场景。 另按下方命令完成翼从回归。

#### Sol Prompt

```text
在 WentaoHu/noname_guozhanai 完成 AI-05「统领印牌与翼从分配」，只交付这个 PR。等待 AI-04 全部合入 main。
读 AGENTS.md 和 docs/test/README.md。核对合并状态，前置未满足就列出阻塞项并停止。获取最新 origin/main，在主目录外创建独立 worktree 和功能分支。仅查看相关国战模块和测试。按 group、doubleGroup 排除所有含晋武将，跳过归档内容，保持禁用与隐藏规则。
从 apps/core/mode/guozhan/src 开始定位，apps/、tests/ 是仓库根路径。commanders.js 的 followerValue 对普通翼从统一给 2 分，removalCost 偏重静态分。skill/character/hanjinShi.js 的穿心已有另一套按局面估值的逻辑。
实施：抽取 ai/commander 公共估值，区分普通士兵、翼从、保留武将和穿心获得技能。按已知资源、射程、重复技能、生存、限一机会成本评估；印牌比较即时收益、替补增益与移除损失。
边界：接入 chooseFollower、payPrintCost、wantsToPrint 和穿心相关判断。保留强制指定翼从、个人选择、座次、限额和结算后复查。不可替队友选择或在强制选择时跳过。 仅用当前观察者可见信息，保留引擎合法性和原有回退。
新增名称含 AI-05 的确定性场景，复跑受影响的原有测试。覆盖同一候选在有杀与缺杀、残血与健康时的不同选择。验证限一竞争、无合法槽、重复技能、已用限定技、救命印牌和低收益拒绝。复跑 tests/guozhan/rules/soldiers.test.mjs 对应场景及穿心场景。
在 worktree 根目录执行以下命令，依赖缺失时先按测试指南安装。
pnpm build:web
node tests/guozhan/run.mjs "AI-05"
node tests/guozhan/auto.mjs 10 --packs guozhan_default,guozhan_han,guozhan_zhen,guozhan_shi,guozhan_bingqing_shi,guozhan_bingqing_nu,guozhan_bingqing_fa --deck normal --verbose
场景全通过、托管全部完成、无新增异常或卡局才算通过。提交前检查 diff 只含该任务，排除构建产物和对局报告。推送分支并向 main 发起独立 PR，返回链接、改动、实际测试结果、报告位置、风险和回退方式。未通过或未运行的检查明确说明，不自行合并。
```

<a id="ai-06"></a>

### AI-06 · 暗将身份推断与稳定态度

**前置依赖**　等待 AI-03 全部合入 main。

**当前问题与位置**　skill/character/rest.js 的 guozhanGroupHint 限幅遗漏 han。patch/get.js 的 guozhanPublicGroup 达阈值即给势力，rawAttitude 对未知目标反复采样。

**设计方案**　新增 ai/strategy/identity.js，统一势力集合与证据限幅。按观察者汇总主动救援、伤害和被迫行为，用事件来源去重，衰减旧证据，输出归一化置信度及未知状态。同次决策固定态度。

**实现范围与非目标**　保留已明置、合法私有情报、野心家和残局特殊规则。只改变 AI 推断，不向规则层声明身份，不调整集火公式。与 AI-04 同文件时仅改身份相关函数。

**测试与验收**　汉与其他开放势力限幅一致。同一张杀及其伤害不会当作两次独立攻击。比较主动救援、群攻和被迫行为。验证证据衰减、概率和、无证据回退、已知身份优先、同一决策重复读取一致。 另按下方命令完成标准回归。

#### Sol Prompt

```text
在 WentaoHu/noname_guozhanai 完成 AI-06「暗将身份推断与稳定态度」，只交付这个 PR。等待 AI-03 全部合入 main。
读 AGENTS.md 和 docs/test/README.md。核对合并状态，前置未满足就列出阻塞项并停止。获取最新 origin/main，在主目录外创建独立 worktree 和功能分支。仅查看相关国战模块和测试。按 group、doubleGroup 排除所有含晋武将，跳过归档内容，保持禁用与隐藏规则。
从 apps/core/mode/guozhan/src 开始定位，apps/、tests/ 是仓库根路径。skill/character/rest.js 的 guozhanGroupHint 限幅遗漏 han。patch/get.js 的 guozhanPublicGroup 达阈值即给势力，rawAttitude 对未知目标反复采样。
实施：新增 ai/strategy/identity.js，统一势力集合与证据限幅。按观察者汇总主动救援、伤害和被迫行为，用事件来源去重，衰减旧证据，输出归一化置信度及未知状态。同次决策固定态度。
边界：保留已明置、合法私有情报、野心家和残局特殊规则。只改变 AI 推断，不向规则层声明身份，不调整集火公式。与 AI-04 同文件时仅改身份相关函数。 仅用当前观察者可见信息，保留引擎合法性和原有回退。
新增名称含 AI-06 的确定性场景，复跑受影响的原有测试。汉与其他开放势力限幅一致。同一张杀及其伤害不会当作两次独立攻击。比较主动救援、群攻和被迫行为。验证证据衰减、概率和、无证据回退、已知身份优先、同一决策重复读取一致。
在 worktree 根目录执行以下命令，依赖缺失时先按测试指南安装。
pnpm build:web
node tests/guozhan/run.mjs "AI-06"
node tests/guozhan/auto.mjs 10 --packs guozhan_default,guozhan_han --deck normal --verbose
场景全通过、托管全部完成、无新增异常或卡局才算通过。提交前检查 diff 只含该任务，排除构建产物和对局报告。推送分支并向 main 发起独立 PR，返回链接、改动、实际测试结果、报告位置、风险和回退方式。未通过或未运行的检查明确说明，不自行合并。
```

<a id="ai-07"></a>

### AI-07 · 势力平衡与集火

**前置依赖**　等待 AI-02、AI-04、AI-06 全部合入 main。

**当前问题与位置**　patch/get.js 的 guozhanCampThreat 累加人数和牌数，guozhanThreat 又计入个人手牌。guozhanFocusScore 偏重可用杀的角色数，难以区分长期威胁和眼前击杀。

**设计方案**　在 ai/strategy 分开势力胜势、下轮威胁和当下行动收益。考虑行动座次、公开防御、可达性、队友救援和减员后的势力变化。输出目标排序与理由，接入记录器。

**实现范围与非目标**　接入 realAttitude、rawAttitude 与集火判断。可用杀不等于持有杀。复用估值和推断，避免把集火加成同时计入态度与伤害。不改游戏胜负、距离与阵营规则。

**测试与验收**　构造三强一弱、领先势力即将获胜、强敌满血与次敌可确定击杀、卖血反制、队友不可达和两人残局。逐项断言排序反转条件、无重复加分和无递归。提交新旧策略同局面解释对比。 另按下方命令完成全池回归。

#### Sol Prompt

```text
在 WentaoHu/noname_guozhanai 完成 AI-07「势力平衡与集火」，只交付这个 PR。等待 AI-02、AI-04、AI-06 全部合入 main。
读 AGENTS.md 和 docs/test/README.md。核对合并状态，前置未满足就列出阻塞项并停止。获取最新 origin/main，在主目录外创建独立 worktree 和功能分支。仅查看相关国战模块和测试。按 group、doubleGroup 排除所有含晋武将，跳过归档内容，保持禁用与隐藏规则。
从 apps/core/mode/guozhan/src 开始定位，apps/、tests/ 是仓库根路径。patch/get.js 的 guozhanCampThreat 累加人数和牌数，guozhanThreat 又计入个人手牌。guozhanFocusScore 偏重可用杀的角色数，难以区分长期威胁和眼前击杀。
实施：在 ai/strategy 分开势力胜势、下轮威胁和当下行动收益。考虑行动座次、公开防御、可达性、队友救援和减员后的势力变化。输出目标排序与理由，接入记录器。
边界：接入 realAttitude、rawAttitude 与集火判断。可用杀不等于持有杀。复用估值和推断，避免把集火加成同时计入态度与伤害。不改游戏胜负、距离与阵营规则。 仅用当前观察者可见信息，保留引擎合法性和原有回退。
新增名称含 AI-07 的确定性场景，复跑受影响的原有测试。构造三强一弱、领先势力即将获胜、强敌满血与次敌可确定击杀、卖血反制、队友不可达和两人残局。逐项断言排序反转条件、无重复加分和无递归。提交新旧策略同局面解释对比。
在 worktree 根目录执行以下命令，依赖缺失时先按测试指南安装。
pnpm build:web
node tests/guozhan/run.mjs "AI-07"
node tests/guozhan/auto.mjs 10 --packs guozhan_default,guozhan_han,guozhan_zhen,guozhan_shi,guozhan_bian,guozhan_quan,guozhan_fenbi,guozhan_bingqing_shi,guozhan_bingqing_nu,guozhan_bingqing_fa,guozhan_buchen_shang,guozhan_buchen_zhong,guozhan_buchen_xia --deck normal --verbose
场景全通过、托管全部完成、无新增异常或卡局才算通过。提交前检查 diff 只含该任务，排除构建产物和对局报告。推送分支并向 main 发起独立 PR，返回链接、改动、实际测试结果、报告位置、风险和回退方式。未通过或未运行的检查明确说明，不自行合并。
```

<a id="ai-08"></a>

### AI-08 · 主副将明置时机

**前置依赖**　等待 AI-07 全部合入 main。

**当前问题与位置**　skill/character/rest.js 的 _mingzhi1 依赖人数和多处分支概率，_mingzhi2 还需响应特定技能触发。亮哪张将的收益缺少统一比较。

**设计方案**　新增 ai/strategy/reveal.js，枚举合法的不亮、亮主、亮副、双亮。评估首亮、珠联、即时技能、队友协作、集火和野心家风险。先执行规则限制，再用技能偏好修正，近分才抽样。

**实现范围与非目标**　只替换自主明置及可选技能明置的 AI 选择。保留禁止明置、强制明置、玩家交互和双势力声明，不触碰君主机制。

**测试与验收**　覆盖仅剩一张暗将、禁止明置、明置救命、双亮有奖励、暴露核心会被集火、野心家风险和技能拒绝明置。校验返回的 control 对应当前合法选项，强制流程结果不变。 另按下方命令完成标准回归。

#### Sol Prompt

```text
在 WentaoHu/noname_guozhanai 完成 AI-08「主副将明置时机」，只交付这个 PR。等待 AI-07 全部合入 main。
读 AGENTS.md 和 docs/test/README.md。核对合并状态，前置未满足就列出阻塞项并停止。获取最新 origin/main，在主目录外创建独立 worktree 和功能分支。仅查看相关国战模块和测试。按 group、doubleGroup 排除所有含晋武将，跳过归档内容，保持禁用与隐藏规则。
从 apps/core/mode/guozhan/src 开始定位，apps/、tests/ 是仓库根路径。skill/character/rest.js 的 _mingzhi1 依赖人数和多处分支概率，_mingzhi2 还需响应特定技能触发。亮哪张将的收益缺少统一比较。
实施：新增 ai/strategy/reveal.js，枚举合法的不亮、亮主、亮副、双亮。评估首亮、珠联、即时技能、队友协作、集火和野心家风险。先执行规则限制，再用技能偏好修正，近分才抽样。
边界：只替换自主明置及可选技能明置的 AI 选择。保留禁止明置、强制明置、玩家交互和双势力声明，不触碰君主机制。 仅用当前观察者可见信息，保留引擎合法性和原有回退。
新增名称含 AI-08 的确定性场景，复跑受影响的原有测试。覆盖仅剩一张暗将、禁止明置、明置救命、双亮有奖励、暴露核心会被集火、野心家风险和技能拒绝明置。校验返回的 control 对应当前合法选项，强制流程结果不变。
在 worktree 根目录执行以下命令，依赖缺失时先按测试指南安装。
pnpm build:web
node tests/guozhan/run.mjs "AI-08"
node tests/guozhan/auto.mjs 10 --packs guozhan_default,guozhan_han --deck normal --verbose
场景全通过、托管全部完成、无新增异常或卡局才算通过。提交前检查 diff 只含该任务，排除构建产物和对局报告。推送分支并向 main 发起独立 PR，返回链接、改动、实际测试结果、报告位置、风险和回退方式。未通过或未运行的检查明确说明，不自行合并。
```

<a id="ai-09"></a>

### AI-09 · 已知牌记忆与响应概率

**前置依赖**　等待 AI-02、AI-03 全部合入 main。

**当前问题与位置**　skill/character/hanjinShi.js 和 buchenXiaAI.js 使用 getKnownCards，commanders.js 的 wantsToPrint 也需要判断响应风险。现有局部判断没有共享的不确定性模型。

**设计方案**　新增 ai/knowledge，按观察者记录公开展示、已知转移、失去响应机会及后续补牌。用当前配置的牌堆组成与已公开消耗估算闪、杀、桃、无懈，区分实体牌和技能替代。输出概率、证据和不可估计状态。

**实现范围与非目标**　先提供只读 API、测试监听和日志，不改具体出牌优先级。禁止读取未来牌序及未知手牌。未响应只作弱证据，未知转移、洗牌和新局要正确失效。

**测试与验收**　在普通、汉晋、汉晋关闭应变三种配置下，验证已知可用闪、空手无替代、技能替代、故意不闪、重新摸牌与转移。概率在 0 到 1 内，互换暗牌不改变预测，报告各配置预测与实测样本数。 另按下方命令完成双堆回归。

#### Sol Prompt

```text
在 WentaoHu/noname_guozhanai 完成 AI-09「已知牌记忆与响应概率」，只交付这个 PR。等待 AI-02、AI-03 全部合入 main。
读 AGENTS.md 和 docs/test/README.md。核对合并状态，前置未满足就列出阻塞项并停止。获取最新 origin/main，在主目录外创建独立 worktree 和功能分支。仅查看相关国战模块和测试。按 group、doubleGroup 排除所有含晋武将，跳过归档内容，保持禁用与隐藏规则。
从 apps/core/mode/guozhan/src 开始定位，apps/、tests/ 是仓库根路径。skill/character/hanjinShi.js 和 buchenXiaAI.js 使用 getKnownCards，commanders.js 的 wantsToPrint 也需要判断响应风险。现有局部判断没有共享的不确定性模型。
实施：新增 ai/knowledge，按观察者记录公开展示、已知转移、失去响应机会及后续补牌。用当前配置的牌堆组成与已公开消耗估算闪、杀、桃、无懈，区分实体牌和技能替代。输出概率、证据和不可估计状态。
边界：先提供只读 API、测试监听和日志，不改具体出牌优先级。禁止读取未来牌序及未知手牌。未响应只作弱证据，未知转移、洗牌和新局要正确失效。 仅用当前观察者可见信息，保留引擎合法性和原有回退。
新增名称含 AI-09 的确定性场景，复跑受影响的原有测试。在普通、汉晋、汉晋关闭应变三种配置下，验证已知可用闪、空手无替代、技能替代、故意不闪、重新摸牌与转移。概率在 0 到 1 内，互换暗牌不改变预测，报告各配置预测与实测样本数。
在 worktree 根目录执行以下命令，依赖缺失时先按测试指南安装。
pnpm build:web
node tests/guozhan/run.mjs "AI-09"
node tests/guozhan/auto.mjs 5 --packs guozhan_default,guozhan_han,guozhan_zhen,guozhan_shi,guozhan_bian,guozhan_quan,guozhan_fenbi,guozhan_bingqing_shi,guozhan_bingqing_nu,guozhan_bingqing_fa,guozhan_buchen_shang,guozhan_buchen_zhong,guozhan_buchen_xia --deck normal --verbose
node tests/guozhan/auto.mjs 5 --packs guozhan_default,guozhan_han,guozhan_zhen,guozhan_shi,guozhan_bian,guozhan_quan,guozhan_fenbi,guozhan_bingqing_shi,guozhan_bingqing_nu,guozhan_bingqing_fa,guozhan_buchen_shang,guozhan_buchen_zhong,guozhan_buchen_xia --deck hanjin --verbose
node tests/guozhan/auto.mjs 5 --packs guozhan_default,guozhan_han,guozhan_zhen,guozhan_shi,guozhan_bian,guozhan_quan,guozhan_fenbi,guozhan_bingqing_shi,guozhan_bingqing_nu,guozhan_bingqing_fa,guozhan_buchen_shang,guozhan_buchen_zhong,guozhan_buchen_xia --deck hanjin --no-adaptation --verbose
场景全通过、托管全部完成、无新增异常或卡局才算通过。提交前检查 diff 只含该任务，排除构建产物和对局报告。推送分支并向 main 发起独立 PR，返回链接、改动、实际测试结果、报告位置、风险和回退方式。未通过或未运行的检查明确说明，不自行合并。
```

<a id="ai-10"></a>

### AI-10 · 有限深度出牌规划

**前置依赖**　等待 AI-07、AI-09 全部合入 main。

**当前问题与位置**　skill/character/buchenXiaAI.js 的 bloodOrder 是局部顺序修正。apps/core/card/guozhan.js 的 ai.order 等入口按牌评分，国战缺少统一的短序列比较。

**设计方案**　先在国战出牌阶段确认实际排序接入点。在 ai/planner 用纯数据模拟手牌消耗、装备、距离、杀次数和预期伤害。先做深度 2、宽度 4 的束搜索，显式支持酒杀、拆防具接杀、保留藤甲接火杀和铁索属性伤害。只执行第一步，响应后重算。

**实现范围与非目标**　仅在可识别且合法的主动出牌中启用。保留技能优先级和结束出牌选项。未知复杂结算、预算耗尽或状态变化时回退。禁止复制引擎、试执行真实事件或改变其他模式。

**测试与验收**　对四类连招及友方连环误伤、目标离场、无杀次数、超时各建场景。验证模拟无副作用、响应后重算、不会循环。测试固定设备至少 200 次决策，报告 p50、p95、最大耗时和回退率，默认预算 20ms，超预算停止扩展。 另按下方命令完成双堆回归。

#### Sol Prompt

```text
在 WentaoHu/noname_guozhanai 完成 AI-10「有限深度出牌规划」，只交付这个 PR。等待 AI-07、AI-09 全部合入 main。
读 AGENTS.md 和 docs/test/README.md。核对合并状态，前置未满足就列出阻塞项并停止。获取最新 origin/main，在主目录外创建独立 worktree 和功能分支。仅查看相关国战模块和测试。按 group、doubleGroup 排除所有含晋武将，跳过归档内容，保持禁用与隐藏规则。
从 apps/core/mode/guozhan/src 开始定位，apps/、tests/ 是仓库根路径。skill/character/buchenXiaAI.js 的 bloodOrder 是局部顺序修正。apps/core/card/guozhan.js 的 ai.order 等入口按牌评分，国战缺少统一的短序列比较。
实施：先在国战出牌阶段确认实际排序接入点。在 ai/planner 用纯数据模拟手牌消耗、装备、距离、杀次数和预期伤害。先做深度 2、宽度 4 的束搜索，显式支持酒杀、拆防具接杀、保留藤甲接火杀和铁索属性伤害。只执行第一步，响应后重算。
边界：仅在可识别且合法的主动出牌中启用。保留技能优先级和结束出牌选项。未知复杂结算、预算耗尽或状态变化时回退。禁止复制引擎、试执行真实事件或改变其他模式。 仅用当前观察者可见信息，保留引擎合法性和原有回退。
新增名称含 AI-10 的确定性场景，复跑受影响的原有测试。对四类连招及友方连环误伤、目标离场、无杀次数、超时各建场景。验证模拟无副作用、响应后重算、不会循环。测试固定设备至少 200 次决策，报告 p50、p95、最大耗时和回退率，默认预算 20ms，超预算停止扩展。
在 worktree 根目录执行以下命令，依赖缺失时先按测试指南安装。
pnpm build:web
node tests/guozhan/run.mjs "AI-10"
node tests/guozhan/auto.mjs 5 --packs guozhan_default,guozhan_han,guozhan_zhen,guozhan_shi,guozhan_bian,guozhan_quan,guozhan_fenbi,guozhan_bingqing_shi,guozhan_bingqing_nu,guozhan_bingqing_fa,guozhan_buchen_shang,guozhan_buchen_zhong,guozhan_buchen_xia --deck normal --verbose
node tests/guozhan/auto.mjs 5 --packs guozhan_default,guozhan_han,guozhan_zhen,guozhan_shi,guozhan_bian,guozhan_quan,guozhan_fenbi,guozhan_bingqing_shi,guozhan_bingqing_nu,guozhan_bingqing_fa,guozhan_buchen_shang,guozhan_buchen_zhong,guozhan_buchen_xia --deck hanjin --verbose
node tests/guozhan/auto.mjs 5 --packs guozhan_default,guozhan_han,guozhan_zhen,guozhan_shi,guozhan_bian,guozhan_quan,guozhan_fenbi,guozhan_bingqing_shi,guozhan_bingqing_nu,guozhan_bingqing_fa,guozhan_buchen_shang,guozhan_buchen_zhong,guozhan_buchen_xia --deck hanjin --no-adaptation --verbose
场景全通过、托管全部完成、无新增异常或卡局才算通过。提交前检查 diff 只含该任务，排除构建产物和对局报告。推送分支并向 main 发起独立 PR，返回链接、改动、实际测试结果、报告位置、风险和回退方式。未通过或未运行的检查明确说明，不自行合并。
```

<a id="ai-11"></a>

### AI-11 · 性格与难度

**前置依赖**　等待 AI-01、AI-07、AI-08 全部合入 main。

**当前问题与位置**　patch/get.js 的 rawAttitude 有针对 game.me 的难度偏移，skill/character/rest.js 有明置抽样。难度、决策稳定性和风格缺少独立配置。

**设计方案**　新增 ai/personality，提供均衡、进攻、保守、护队四套权重。开局按座位固定性格，难度独立控制选将温度、近分选择和风险容忍度。默认均衡，提供测试配置与日志。

**实现范围与非目标**　仅接选将、战略和明置的评分参数。保留已有难度入口，明确旧偏移的兼容方式，禁止重复叠加。无需新增主页 UI，不依赖规划器，不增加可见信息。

**测试与验收**　相同种子同座位性格稳定。均衡配置复现基线。用固定场景验证进攻偏斩杀、保守偏生存、护队偏救援，所有档位遵守同样的合法性和可见性，必救和确定胜利场景不被随机覆盖。 另按下方命令完成全池回归。

#### Sol Prompt

```text
在 WentaoHu/noname_guozhanai 完成 AI-11「性格与难度」，只交付这个 PR。等待 AI-01、AI-07、AI-08 全部合入 main。
读 AGENTS.md 和 docs/test/README.md。核对合并状态，前置未满足就列出阻塞项并停止。获取最新 origin/main，在主目录外创建独立 worktree 和功能分支。仅查看相关国战模块和测试。按 group、doubleGroup 排除所有含晋武将，跳过归档内容，保持禁用与隐藏规则。
从 apps/core/mode/guozhan/src 开始定位，apps/、tests/ 是仓库根路径。patch/get.js 的 rawAttitude 有针对 game.me 的难度偏移，skill/character/rest.js 有明置抽样。难度、决策稳定性和风格缺少独立配置。
实施：新增 ai/personality，提供均衡、进攻、保守、护队四套权重。开局按座位固定性格，难度独立控制选将温度、近分选择和风险容忍度。默认均衡，提供测试配置与日志。
边界：仅接选将、战略和明置的评分参数。保留已有难度入口，明确旧偏移的兼容方式，禁止重复叠加。无需新增主页 UI，不依赖规划器，不增加可见信息。 仅用当前观察者可见信息，保留引擎合法性和原有回退。
新增名称含 AI-11 的确定性场景，复跑受影响的原有测试。相同种子同座位性格稳定。均衡配置复现基线。用固定场景验证进攻偏斩杀、保守偏生存、护队偏救援，所有档位遵守同样的合法性和可见性，必救和确定胜利场景不被随机覆盖。
在 worktree 根目录执行以下命令，依赖缺失时先按测试指南安装。
pnpm build:web
node tests/guozhan/run.mjs "AI-11"
node tests/guozhan/auto.mjs 10 --packs guozhan_default,guozhan_han,guozhan_zhen,guozhan_shi,guozhan_bian,guozhan_quan,guozhan_fenbi,guozhan_bingqing_shi,guozhan_bingqing_nu,guozhan_bingqing_fa,guozhan_buchen_shang,guozhan_buchen_zhong,guozhan_buchen_xia --deck normal --verbose
场景全通过、托管全部完成、无新增异常或卡局才算通过。提交前检查 diff 只含该任务，排除构建产物和对局报告。推送分支并向 main 发起独立 PR，返回链接、改动、实际测试结果、报告位置、风险和回退方式。未通过或未运行的检查明确说明，不自行合并。
```

<a id="ai-12"></a>

### AI-12 · 离线调参与发布评估

**前置依赖**　等待 AI-05、AI-10、AI-11 全部合入 main。

**当前问题与位置**　tests/guozhan/auto.mjs、summary.mjs 及 AI-02 的报告能观测结果，单靠技能发动次数无法判断新权重是否提升对战质量。

**设计方案**　在 tests/guozhan 下增加离线参数搜索和配对评估。先做有界局部搜索，按种子分训练、验证和最终留出集。固定开局轮换座位，按对局聚类，分别报告阵营胜负、确定漏杀、误伤、漏救、耗时和置信区间。

**实现范围与非目标**　只产出可复查的候选权重、配置与报告。区分强制行为、合理卖血和自愿失误。选将实验固定候选池，局内实验固定已选阵容。禁止自动覆盖正式权重、引入在线训练或上传对局。

**测试与验收**　用合成记录验证胜负未知、平局、多席同阵营和异常局的分母。完成至少 10 组换座配对的流程验收，重跑相同输入得到相同候选排序。留出集不参与搜索，样本不足标明未定，零提升允许保留基线。 另按下方命令完成双堆回归。

#### Sol Prompt

```text
在 WentaoHu/noname_guozhanai 完成 AI-12「离线调参与发布评估」，只交付这个 PR。等待 AI-05、AI-10、AI-11 全部合入 main。
读 AGENTS.md 和 docs/test/README.md。核对合并状态，前置未满足就列出阻塞项并停止。获取最新 origin/main，在主目录外创建独立 worktree 和功能分支。仅查看相关国战模块和测试。按 group、doubleGroup 排除所有含晋武将，跳过归档内容，保持禁用与隐藏规则。
从 apps/core/mode/guozhan/src 开始定位，apps/、tests/ 是仓库根路径。tests/guozhan/auto.mjs、summary.mjs 及 AI-02 的报告能观测结果，单靠技能发动次数无法判断新权重是否提升对战质量。
实施：在 tests/guozhan 下增加离线参数搜索和配对评估。先做有界局部搜索，按种子分训练、验证和最终留出集。固定开局轮换座位，按对局聚类，分别报告阵营胜负、确定漏杀、误伤、漏救、耗时和置信区间。
边界：只产出可复查的候选权重、配置与报告。区分强制行为、合理卖血和自愿失误。选将实验固定候选池，局内实验固定已选阵容。禁止自动覆盖正式权重、引入在线训练或上传对局。 仅用当前观察者可见信息，保留引擎合法性和原有回退。
新增名称含 AI-12 的确定性场景，复跑受影响的原有测试。用合成记录验证胜负未知、平局、多席同阵营和异常局的分母。完成至少 10 组换座配对的流程验收，重跑相同输入得到相同候选排序。留出集不参与搜索，样本不足标明未定，零提升允许保留基线。
在 worktree 根目录执行以下命令，依赖缺失时先按测试指南安装。
pnpm build:web
node tests/guozhan/run.mjs "AI-12"
node tests/guozhan/auto.mjs 5 --packs guozhan_default,guozhan_han,guozhan_zhen,guozhan_shi,guozhan_bian,guozhan_quan,guozhan_fenbi,guozhan_bingqing_shi,guozhan_bingqing_nu,guozhan_bingqing_fa,guozhan_buchen_shang,guozhan_buchen_zhong,guozhan_buchen_xia --deck normal --verbose
node tests/guozhan/auto.mjs 5 --packs guozhan_default,guozhan_han,guozhan_zhen,guozhan_shi,guozhan_bian,guozhan_quan,guozhan_fenbi,guozhan_bingqing_shi,guozhan_bingqing_nu,guozhan_bingqing_fa,guozhan_buchen_shang,guozhan_buchen_zhong,guozhan_buchen_xia --deck hanjin --verbose
node tests/guozhan/auto.mjs 5 --packs guozhan_default,guozhan_han,guozhan_zhen,guozhan_shi,guozhan_bian,guozhan_quan,guozhan_fenbi,guozhan_bingqing_shi,guozhan_bingqing_nu,guozhan_bingqing_fa,guozhan_buchen_shang,guozhan_buchen_zhong,guozhan_buchen_xia --deck hanjin --no-adaptation --verbose
场景全通过、托管全部完成、无新增异常或卡局才算通过。提交前检查 diff 只含该任务，排除构建产物和对局报告。推送分支并向 main 发起独立 PR，返回链接、改动、实际测试结果、报告位置、风险和回退方式。未通过或未运行的检查明确说明，不自行合并。
```
