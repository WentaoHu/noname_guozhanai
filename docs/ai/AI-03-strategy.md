# AI-03 · 决策上下文与公共判断

[路线图](roadmap.md) · [共享架构](architecture.md) · [验收协议](benchmark.md) · [复制执行指令](#sol)

**前置依赖**　没有前置 PR，可独立启动。

**当前问题与位置**　skill/character/buchenXiaAI.js 的 friend、enemy、rescue 和 fenbiAI.js 的局部判断各自读取局面。跨技能难以保证相同视角，也容易在评分中重复查询。

**设计方案**　新增 ai/context 和 ai/tactical，构建一次决策有效的只读视图。区分本人、公开、本人已知和未知信息。提取敌友、自救、保牌和已知牌查询，缓存按观察者及决策隔离。函数显式接收视图。

**实现范围与非目标**　只迁移不臣下、分壁中语义一致的调用，保留特例。暂不改 patch/get.js、全局引擎和策略权重。底层查询禁止反调依赖态度的综合评分。

**测试与验收**　迁移前后对照相同场景的选项和分值。替换未公开的对手手牌或暗将后结果不变。两个观察者已知信息不同，换装、掉血、摸牌或明置后的新决策能读到变化。运行两包原有场景，报告重复查询次数。另按末尾 Prompt 中的命令完成试点回归。

## 接口与算法（SHOULD）

`createAIContext(viewer, decision)` 只返回值对象。`getKnownCards(viewer)` 产生可见牌，另存未知张数。禁止把 Player、事件闭包或原始牌对象交给策略。对照 [架构中的视图](architecture.md#context)。

```text
beginDecision(viewer, event)
  snapshot = readVisibleState(viewer)
  cache = new Map()
  try return evaluate(snapshot, cache)
  finally cache.clear()
```

`isAlly`、`isEnemy`、`hasUsableSave`、`discardCost` 区分确定友方、推测立场与未知。只抽取调用语义一致的逻辑。比如不臣下的 bloodCost 保护桃、低血量酒和最后一闪，红色基本牌的技能替代价值留在本包。

## 验收场景（MUST）

下表描述测试条件。构造合法牌局，明确其余目标、防具、距离、响应、救援与技能限制。若某项只能在纯函数层构造，标记为单元测试，另保留真实入口集成用例。

| 用例 | 输入或变化 | 预期行为 |
| --- | --- | --- |
| AI-03-1 | 自己 2 血只剩一闪，另有低价值杂牌 | 弃牌排序与迁移前一致 |
| AI-03-2 | 未知角色既未合作也未进攻 | 非朋友不能直接推成敌人 |
| AI-03-3 | 甲看过目标手牌，乙没有 | 同事件不同观察者缓存不共享 |
| AI-03-4 | 替换暗副将、未知手牌花色或牌序 | 视图与分值不变 |
| AI-03-5 | 相同候选问三次，随后换装或明置 | 同决策可复用，新决策重新取值 |
| AI-03-6 | 嵌套响应抛出异常 | 清理当前缓存，不污染父决策，态度与效果无循环调用 |

**衡量方式**　相同输入的行为一致率、缓存命中与重算次数。先冻结本项初始输入与基线选择，交 AI-02B 补做前后对照。本项不依赖尚未落地的 Benchmark。

<a id="sol"></a>

## Sol Prompt

```text
在 WentaoHu/noname_guozhanai 独立完成 AI-03「决策上下文与公共判断」。没有前置 PR，可独立启动。
先读 AGENTS.md、docs/ai/architecture.md、docs/ai/benchmark.md、docs/ai/AI-03-strategy.md 和 docs/test/README.md。将本章的算法、接口和场景一起作为任务书。核对实际合并状态，若缺前置则列出阻塞，不复制未合并实现。获取最新 origin/main，基于它在主目录外创建独立 worktree 和功能分支。已有本任务 worktree 时先核对进度，保留已有工作。
只检查相关国战代码和测试，默认相对 apps/core/mode/guozhan/src，apps/、tests/、docs/ 从仓库根目录算起。按 group、doubleGroup 排除所有带晋势力的武将和技能，跳过归档。保留单机、联机、玩家输入和规则语义。AI 仅使用可见信息。
当前问题与位置　skill/character/buchenXiaAI.js 的 friend、enemy、rescue 和 fenbiAI.js 的局部判断各自读取局面。跨技能难以保证相同视角，也容易在评分中重复查询。

设计方案　新增 ai/context 和 ai/tactical，构建一次决策有效的只读视图。区分本人、公开、本人已知和未知信息。提取敌友、自救、保牌和已知牌查询，缓存按观察者及决策隔离。函数显式接收视图。

实现范围与非目标　只迁移不臣下、分壁中语义一致的调用，保留特例。暂不改 patch/get.js、全局引擎和策略权重。底层查询禁止反调依赖态度的综合评分。

测试与验收　迁移前后对照相同场景的选项和分值。替换未公开的对手手牌或暗将后结果不变。两个观察者已知信息不同，换装、掉血、摸牌或明置后的新决策能读到变化。运行两包原有场景，报告重复查询次数。
在不臣下和分壁做兼容迁移。提交两包前后差异表、隐藏信息替换测试、缓存失效和递归保护结果。示例常数允许按证据校准。说明算法偏离、失败回退与性能成本。每个用例给出可复现输入和断言，避免仅测自己编写的评分公式。
1. 自己 2 血只剩一闪，另有低价值杂牌 → 弃牌排序与迁移前一致
2. 未知角色既未合作也未进攻 → 非朋友不能直接推成敌人
3. 甲看过目标手牌，乙没有 → 同事件不同观察者缓存不共享
4. 替换暗副将、未知手牌花色或牌序 → 视图与分值不变
5. 相同候选问三次，随后换装或明置 → 同决策可复用，新决策重新取值
6. 嵌套响应抛出异常 → 清理当前缓存，不污染父决策，态度与效果无循环调用
主指标为相同输入的行为一致率、缓存命中与重算次数。先冻结本项初始输入与基线选择，交 AI-02B 补做前后对照。本项不依赖尚未落地的 Benchmark。
在 tests/guozhan/rules 或 skills 增加场景名含 AI-03 的集成测试。纯函数另作 Node 测试并运行。复跑受影响原场景。按测试指南准备依赖，在 worktree 根目录执行以下命令。
pnpm build:web
node tests/guozhan/run.mjs "AI-03"
node tests/guozhan/auto.mjs 10 --packs guozhan_default,guozhan_han,guozhan_fenbi,guozhan_buchen_xia --deck normal --verbose
场景完整通过、整局全部正常完成、无新增异常和卡局。验证实际使用的牌堆与策略。报告真实执行数、失败原因、报告路径、指标、性能与局限。未运行或失败的检查要列明。仅提交本项改动，排除构建产物与本地报告，推送并开独立 PR 到 main，返回链接，不自行合并。
```
