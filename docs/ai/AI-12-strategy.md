# AI-12 · 离线调参与发布评估

[路线图](roadmap.md) · [共享架构](architecture.md) · [验收协议](benchmark.md) · [迁移规范](architecture.md#migration) · [复制执行指令](#sol)

**前置依赖**　必须等 AI-05、AI-10、AI-02D 全部合入 main 后再开始。

**交付与后续**　[已合并 #279](https://github.com/WentaoHu/noname_guozhanai/pull/279) · [操作说明](../test/AI-12.md)。本机调度、跨夜归档和日报由 [AI-12B](AI-12B-nightly.md) 负责，沿用本阶段的实验协议和发布门槛。

**当前问题与位置**　tests/guozhan/auto.mjs、summary.mjs 及 AI-02 的报告能观测结果，单靠技能发动次数无法判断新权重是否提升对战质量。

**设计方案**　在 tests/guozhan 下增加离线参数搜索并复用 AI-02D 的配对评估。先做有界局部搜索，按种子分训练、验证和最终留出集。固定开局轮换座位，按独立种子组聚类，分别报告阵营胜负、确定漏杀、误伤、漏救、耗时和置信区间。

**实现范围与非目标**　冻结默认 AI 的版本、难度和规划预算，按相同清单换座配对，两组只改变登记的候选参数。无需 AI-11 接口或性格配置，排除性格权重和难度参数。新旧策略的真实生效参数须可追溯。只产出可复查的候选权重、配置与报告。区分强制行为、合理卖血和自愿失误。选将实验固定候选池，局内实验固定已选阵容。禁止自动覆盖正式权重、引入在线训练或上传对局。

**测试与验收**　用合成记录验证胜负未知、平局、多席同阵营和异常局的分母。完成至少 10 组换座配对的流程验收，重跑相同输入得到相同候选排序。留出集不参与搜索，样本不足标明未定，零提升允许保留基线。另按末尾 Prompt 中的命令完成双堆回归。

## 接口与算法（SHOULD）

`search(bounds, manifest, objective)` 输出版本化配置和评估报告。EXAMPLE 基础权重 damage=3、kill=8、allySurvival=6、cardAdvantage=1.5、factionBalance=4、revealRisk=2。风险作为扣分。先固定评分尺度和规则约束，每次一个维度尝试 ±10%，总范围限制在基线 0.5 到 1.5 倍。

```text
split independent seed groups 60/20/20 before searching
for each round within budget:
  score neighbors on identical training groups
  reject safety or latency regressions
  keep best improvement or halve step
select finalist on validation, freeze config and metric definitions
evaluate once on untouched holdout against frozen baseline
```

对局质量和计算成本先统一量纲。可用胜率差减漏杀、漏救、误伤及延迟惩罚作为训练目标。发布时分别呈现各项，不能用总分掩盖严重退化。后续可比较贝叶斯优化或 CMA-ES，首版无需引入。

## 验收场景（MUST）

下表描述测试条件。构造合法牌局，明确其余目标、防具、距离、响应、救援与技能限制。若某项只能在纯函数层构造，标记为单元测试，另保留真实入口集成用例。

| 用例 | 输入或变化 | 预期行为 |
| --- | --- | --- |
| AI-12-1 | 同组种子有两腿及换座衍生局 | 全部归入同一集合，禁止训练与留出交叉 |
| AI-12-2 | 故意加入高胜率但发生确定误伤的候选 | 关键门槛拦截，记录拒绝理由 |
| AI-12-3 | 两个配置分数相同或区间过宽 | 优先保留基线，禁止将不显著解释为等效 |
| AI-12-4 | 同参数、同清单、相同已存记录重算 | 排名与候选摘要一致，计时噪声单独展示 |
| AI-12-5 | 平局、未知、异常和同阵营重复座位 | 按协议报告分母，不能提高虚假样本量 |
| AI-12-6 | 验证集胜出而留出集退化 | 停止发布，再次调参需更换独立留出集 |
| AI-12-7 | 未安装 AI-11，以当前默认策略运行配对评估 | 能完成基线、搜索和留出复算。混入性格或难度参数时拒绝该候选并记录原因 |

**衡量方式**　独立留出集的配对收益、关键回归数、搜索可复现性。仅用训练与验证组通过 AI-02D 执行开发期同条件对照，事先记录主指标、阈值与对照版本。提交有效分母、变化区间、最差反例和回退条件。若无法证明提升，明确标注未定，不得只凭整局跑通宣称增强。

<a id="sol"></a>

## Sol Prompt

```text
在 WentaoHu/noname_guozhanai 独立完成 AI-12「离线调参与发布评估」。必须等 AI-05、AI-10、AI-02D 全部合入 main 后再开始。
先读 AGENTS.md、docs/ai/tasks.yaml、docs/ai/architecture.md、docs/ai/benchmark.md、docs/ai/AI-12-strategy.md 和 docs/test/README.md。将本章的算法、接口和场景一起作为任务书。核对实际合并状态，若缺前置则列出阻塞，不复制未合并实现。获取最新 origin/main，基于它在主目录外创建独立 worktree 和功能分支。已有本任务 worktree 时先核对进度，保留已有工作。
迁移责任（tooling）　核对参数名、版本、默认值、离线搜索与运行时读取点，报告不可调常量和未消费参数。仅更新离线映射和报告，不自动覆盖正式配置。
只在本任务的测试与数据边界内适配。若无生产调用变化，在报告中写明不适用及核查依据。
PR 附迁移影响报告，列范围、调用位置、已复用、本次迁移、保留特例、无需迁移、能力缺口、未分类数与测试证据。特例说明理由，缺口指定跟进任务，不得遗漏未分类项。
只检查相关国战代码和测试，默认相对 apps/core/mode/guozhan/src，apps/、tests/、docs/ 从仓库根目录算起。按 AGENTS.md 与 docs/ai/jin-maintenance.md 核对已登记晋将和合法开关，跳过归档。保留单机、联机、玩家输入和规则语义。AI 仅使用可见信息。
当前问题与位置　tests/guozhan/auto.mjs、summary.mjs 及 AI-02 的报告能观测结果，单靠技能发动次数无法判断新权重是否提升对战质量。

设计方案　在 tests/guozhan 下增加离线参数搜索并复用 AI-02D 的配对评估。先做有界局部搜索，按种子分训练、验证和最终留出集。固定开局轮换座位，按独立种子组聚类，分别报告阵营胜负、确定漏杀、误伤、漏救、耗时和置信区间。

实现范围与非目标　冻结默认 AI 的版本、难度和规划预算，按相同清单换座配对，两组只改变登记的候选参数。无需 AI-11 接口或性格配置，排除性格权重和难度参数。新旧策略的真实生效参数须可追溯。只产出可复查的候选权重、配置与报告。区分强制行为、合理卖血和自愿失误。选将实验固定候选池，局内实验固定已选阵容。禁止自动覆盖正式权重、引入在线训练或上传对局。

测试与验收　用合成记录验证胜负未知、平局、多席同阵营和异常局的分母。完成至少 10 组换座配对的流程验收，重跑相同输入得到相同候选排序。留出集不参与搜索，样本不足标明未定，零提升允许保留基线。
用 AI-02D 离线有界搜索，保留训练、验证和留出清单。交付候选 JSON 与接受或保留基线的依据。示例常数允许按证据校准。说明算法偏离、失败回退与性能成本。每个用例给出可复现输入和断言，避免仅测自己编写的评分公式。
1. 同组种子有两腿及换座衍生局 → 全部归入同一集合，禁止训练与留出交叉
2. 故意加入高胜率但发生确定误伤的候选 → 关键门槛拦截，记录拒绝理由
3. 两个配置分数相同或区间过宽 → 优先保留基线，禁止将不显著解释为等效
4. 同参数、同清单、相同已存记录重算 → 排名与候选摘要一致，计时噪声单独展示
5. 平局、未知、异常和同阵营重复座位 → 按协议报告分母，不能提高虚假样本量
6. 验证集胜出而留出集退化 → 停止发布，再次调参需更换独立留出集
7. 未安装 AI-11 → 默认策略可完成基线、搜索和留出复算，混入性格或难度参数时拒绝候选并记录原因
主指标为独立留出集的配对收益、关键回归数、搜索可复现性。仅用训练与验证组通过 AI-02D 执行开发期同条件对照，事先记录主指标、阈值与对照版本。提交有效分母、变化区间、最差反例和回退条件。若无法证明提升，明确标注未定，不得只凭整局跑通宣称增强。
在 tests/guozhan/rules 或 skills 增加场景名含 AI-12 的集成测试。纯函数另作 Node 测试并运行。复跑受影响原场景。按测试指南准备依赖，在 worktree 根目录执行以下命令。
pnpm build:web
node tests/guozhan/run.mjs "AI-12"
node tests/guozhan/auto.mjs 5 --packs guozhan_default,guozhan_han,guozhan_zhen,guozhan_shi,guozhan_bian,guozhan_quan,guozhan_fenbi,guozhan_bingqing_shi,guozhan_bingqing_nu,guozhan_bingqing_fa,guozhan_buchen_shang,guozhan_buchen_zhong,guozhan_buchen_xia --deck normal --verbose
node tests/guozhan/auto.mjs 5 --packs guozhan_default,guozhan_han,guozhan_zhen,guozhan_shi,guozhan_bian,guozhan_quan,guozhan_fenbi,guozhan_bingqing_shi,guozhan_bingqing_nu,guozhan_bingqing_fa,guozhan_buchen_shang,guozhan_buchen_zhong,guozhan_buchen_xia --deck hanjin --verbose
node tests/guozhan/auto.mjs 5 --packs guozhan_default,guozhan_han,guozhan_zhen,guozhan_shi,guozhan_bian,guozhan_quan,guozhan_fenbi,guozhan_bingqing_shi,guozhan_bingqing_nu,guozhan_bingqing_fa,guozhan_buchen_shang,guozhan_buchen_zhong,guozhan_buchen_xia --deck hanjin --no-adaptation --verbose
场景完整通过、整局全部正常完成、无新增异常和卡局。验证实际使用的牌堆与策略。报告真实执行数、失败原因、报告路径、指标、性能与局限。未运行或失败的检查要列明。仅提交本项改动，排除构建产物与本地报告，推送并开独立 PR 到 main，返回链接，不自行合并。
```
