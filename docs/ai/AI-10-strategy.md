# AI-10 · 有限深度出牌规划

[路线图](roadmap.md) · [共享架构](architecture.md) · [验收协议](benchmark.md) · [迁移规范](architecture.md#migration) · [复制执行指令](#sol)

**前置依赖**　必须等 AI-07、AI-09 全部合入 main 后再开始。

**当前问题与位置**　skill/character/buchenXiaAI.js 的 bloodOrder 是局部顺序修正。apps/core/card/guozhan.js 的 ai.order 等入口按牌评分，国战缺少统一的短序列比较。

**设计方案**　先在国战出牌阶段确认实际排序接入点。在 ai/planner 用纯数据模拟手牌消耗、装备、距离、杀次数和预期伤害。先做深度 2、宽度 4 的束搜索，显式支持酒杀、拆防具接杀、保留藤甲接火杀和铁索属性伤害。只执行第一步，响应后重算。

**实现范围与非目标**　仅在可识别且合法的主动出牌中启用。保留技能优先级和结束出牌选项。未知复杂结算、预算耗尽或状态变化时回退。禁止复制引擎、试执行真实事件或改变其他模式。

**测试与验收**　对四类连招及友方连环误伤、目标离场、无杀次数、超时各建场景。验证模拟无副作用、响应后重算、不会循环。测试固定设备至少 200 次决策，报告 p50、p95、最大耗时和回退率，[PERF-01](PERF-01-results.md) 后默认预算 100 ms，历史对照 20 ms，搜索上限 768 节点。超预算停止扩展，仅保留本轮已确认的禁止动作。另按末尾 Prompt 中的命令完成双堆回归。

## 接口与算法（SHOULD）

`plan(view,legalActions,budget)` 返回首步、解释、展开节点数与回退原因。模拟只保存体力、资源、距离、装备、属性、连环、杀次数和阶段限制。用 AI-09 估响应分支，`Q = sum(p × (即时净收益 + γ × 后续价值))`，重复成本只记一次。

```text
beam = [root]
for depth in 1..2:
  expand legal actions including STOP, checking deadline before each node
  reject illegal, repeated or unsupported states
  retain best 4 distinct prefixes by expected return
return best completed prefix's first legal action or legacy fallback
```

EXAMPLE 过拆、酒、火杀、普杀、桃对 2 血藤甲敌。若对方无响应，酒加火杀能击杀，拆藤甲会丢失火伤加成。能拆手牌时需比较降低闪概率与额外成本。深度 2 只验证酒火杀，拆手、酒、火杀需深度 3 或合法宏动作，不宣称两步搜索覆盖三步。

## 验收场景（MUST）

下表描述测试条件。构造合法牌局，明确其余目标、防具、距离、响应、救援与技能限制。若某项只能在纯函数层构造，标记为单元测试，另保留真实入口集成用例。

| 用例 | 输入或变化 | 预期行为 |
| --- | --- | --- |
| AI-10-1 | 敌方藤甲可放大火伤且无反制 | 不机械先拆藤甲，优先比较酒火杀与直接火杀的资源差 |
| AI-10-2 | 普通杀被防具挡住，过拆后可达且有杀次数 | 先拆后杀，若拆后仍不可达则放弃 |
| AI-10-3 | 铁索后火伤能波及两敌或改为波及濒死队友 | 比较两种净收益，后者可以停手 |
| AI-10-4 | 低价值锦囊可能骗无懈 | 只在响应概率和后续净收益支持时尝试，不假定对方必出 |
| AI-10-5 | 先摸牌、目标离场、意外出闪或杀次数变化 | 丢弃旧序列，按实际局面重新规划 |
| AI-10-6 | 仅剩桃且无有益操作、节点超时或不支持复杂技能 | 停止或回退，不执行模拟副作用，不重复触发 |

**衡量方式**　连招场景通过率、平均净收益、p95 和回退率。用 1v1 与 1v2 对比连招和候选目标，记录搜索超时。保留同输入基线、有效分母和退化样例。无需等待 AI-02D 的八人配对与置信区间。若无法证明提升，明确标注未定，不得只凭整局跑通宣称增强。

<a id="sol"></a>

## Sol Prompt

```text
在 WentaoHu/noname_guozhanai 独立完成 AI-10「有限深度出牌规划」。必须等 AI-07、AI-09 全部合入 main 后再开始。
先读 AGENTS.md、docs/ai/tasks.yaml、docs/ai/architecture.md、docs/ai/benchmark.md、docs/ai/AI-10-strategy.md 和 docs/test/README.md。将本章的算法、接口和场景一起作为任务书。核对实际合并状态，若缺前置则列出阻塞，不复制未合并实现。获取最新 origin/main，基于它在主目录外创建独立 worktree 和功能分支。已有本任务 worktree 时先核对进度，保留已有工作。
迁移责任（capability）　审查 ai.order、技能优先级、连续出牌与强制顺序。可组合动作接入公共规划，列出必须由技能处理或回退的序列，验证中断重算及无重复执行。
以公开维护池为范围，查清本能力的直接和间接消费者。在本 PR 迁移所有语义等价调用，禁止把接入推给 ARCH-03。尚无全量清单时自行按分包建立本能力清单。
PR 附迁移影响报告，列范围、调用位置、已复用、本次迁移、保留特例、无需迁移、能力缺口、未分类数与测试证据。特例说明理由，缺口指定跟进任务，不得遗漏未分类项。
只检查相关国战代码和测试，默认相对 apps/core/mode/guozhan/src，apps/、tests/、docs/ 从仓库根目录算起。按 group、doubleGroup 排除所有带晋势力的武将和技能，跳过归档。保留单机、联机、玩家输入和规则语义。AI 仅使用可见信息。
当前问题与位置　skill/character/buchenXiaAI.js 的 bloodOrder 是局部顺序修正。apps/core/card/guozhan.js 的 ai.order 等入口按牌评分，国战缺少统一的短序列比较。

设计方案　先在国战出牌阶段确认实际排序接入点。在 ai/planner 用纯数据模拟手牌消耗、装备、距离、杀次数和预期伤害。先做深度 2、宽度 4 的束搜索，显式支持酒杀、拆防具接杀、保留藤甲接火杀和铁索属性伤害。只执行第一步，响应后重算。

实现范围与非目标　仅在可识别且合法的主动出牌中启用。保留技能优先级和结束出牌选项。未知复杂结算、预算耗尽或状态变化时回退。禁止复制引擎、试执行真实事件或改变其他模式。

测试与验收　对四类连招及友方连环误伤、目标离场、无杀次数、超时各建场景。验证模拟无副作用、响应后重算、不会循环。测试固定设备至少 200 次决策，报告 p50、p95、最大耗时和回退率，[PERF-01](PERF-01-results.md) 后默认预算 100 ms，历史对照 20 ms，搜索上限 768 节点。超预算停止扩展，仅保留本轮已确认的禁止动作。
实现有预算的深度 2 宽度 4 搜索。覆盖藤甲酒火杀、先拆后杀、铁索、骗无懈和主动停止，提交性能对照。示例常数允许按证据校准。说明算法偏离、失败回退与性能成本。每个用例给出可复现输入和断言，避免仅测自己编写的评分公式。
1. 敌方藤甲可放大火伤且无反制 → 不机械先拆藤甲，优先比较酒火杀与直接火杀的资源差
2. 普通杀被防具挡住，过拆后可达且有杀次数 → 先拆后杀，若拆后仍不可达则放弃
3. 铁索后火伤能波及两敌或改为波及濒死队友 → 比较两种净收益，后者可以停手
4. 低价值锦囊可能骗无懈 → 只在响应概率和后续净收益支持时尝试，不假定对方必出
5. 先摸牌、目标离场、意外出闪或杀次数变化 → 丢弃旧序列，按实际局面重新规划
6. 仅剩桃且无有益操作、节点超时或不支持复杂技能 → 停止或回退，不执行模拟副作用，不重复触发
主指标为连招场景通过率、平均净收益、p95 和回退率。用 1v1 与 1v2 对比连招和候选目标，记录搜索超时。保留同输入基线、有效分母和退化样例。无需等待 AI-02D 的八人配对与置信区间。若无法证明提升，明确标注未定，不得只凭整局跑通宣称增强。
在 tests/guozhan/rules 或 skills 增加场景名含 AI-10 的集成测试。纯函数另作 Node 测试并运行。复跑受影响原场景。按测试指南准备依赖，在 worktree 根目录执行以下命令。
pnpm build:web
node tests/guozhan/run.mjs "AI-10"
node tests/guozhan/auto.mjs 5 --packs guozhan_default,guozhan_han,guozhan_zhen,guozhan_shi,guozhan_bian,guozhan_quan,guozhan_fenbi,guozhan_bingqing_shi,guozhan_bingqing_nu,guozhan_bingqing_fa,guozhan_buchen_shang,guozhan_buchen_zhong,guozhan_buchen_xia --deck normal --verbose
node tests/guozhan/auto.mjs 5 --packs guozhan_default,guozhan_han,guozhan_zhen,guozhan_shi,guozhan_bian,guozhan_quan,guozhan_fenbi,guozhan_bingqing_shi,guozhan_bingqing_nu,guozhan_bingqing_fa,guozhan_buchen_shang,guozhan_buchen_zhong,guozhan_buchen_xia --deck hanjin --verbose
node tests/guozhan/auto.mjs 5 --packs guozhan_default,guozhan_han,guozhan_zhen,guozhan_shi,guozhan_bian,guozhan_quan,guozhan_fenbi,guozhan_bingqing_shi,guozhan_bingqing_nu,guozhan_bingqing_fa,guozhan_buchen_shang,guozhan_buchen_zhong,guozhan_buchen_xia --deck hanjin --no-adaptation --verbose
场景完整通过、整局全部正常完成、无新增异常和卡局。验证实际使用的牌堆与策略。报告真实执行数、失败原因、报告路径、指标、性能与局限。未运行或失败的检查要列明。仅提交本项改动，排除构建产物与本地报告，推送并开独立 PR 到 main，返回链接，不自行合并。
```
