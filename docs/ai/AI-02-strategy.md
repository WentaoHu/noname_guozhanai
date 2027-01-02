# AI-02 · 可复现实验与决策日志

[路线图](roadmap.md) · [共享架构](architecture.md) · [验收协议](benchmark.md) · [迁移规范](architecture.md#migration) · [复制执行指令](#sol)

**前置依赖**　没有前置 PR，可独立启动。

**当前问题与位置**　tests/guozhan/auto.mjs 记录整局结果，coverage.mjs 和 summary.mjs 统计覆盖。当前入口没有统一的策略对照、随机种子和评分原因，无法解释一次误杀。

**设计方案**　在测试端扩展可选 seed、策略标识和跟踪开关，区分发牌与 AI 抽样随机流。新增可选记录器和独立 ai-report.json，按座位记录版本、候选、分项、选择、耗时和终局归属。仅用两个测试策略验证按座位切换，保存初始座次、牌序摘要和首个分歧。

**实现范围与非目标**　只动测试工具、独立记录接口及 docs/test 使用说明。保留原 summary 消费方式，不实现胜率对照、影子评分或参数搜索，不改策略和生产随机源，不承诺跨版本逐事件重放。调试全局信息不可传给 AI。

**测试与验收**　同构建同种子重复三次对照开局和固定决策，改变日志开关不得改变结果。不同种子有差异，并发与串行按局索引对应。两组换座记录能按座位读取，缺失胜负标未知。验证旧汇总命令和汉晋 deckAudit 仍通过。另按末尾 Prompt 中的命令完成双堆回归。

## 接口与算法（SHOULD）

`auto.mjs` 的 setupMatch → 安装测试专用随机源和注册表 → 座位查找策略 → 写决策事件 → game.over 后汇总。示例接口 `registerPolicy(id,version,decide)` 和 `resolvePolicy(seat)`，缺少指定策略时实验必须失败，禁止静默让两边都跑默认 AI。

```json
{"schema":1,"build":"example","seed":521,"deck":"hanjin","adaptation":true,"pairId":"p7","leg":1,"round":3,"seat":4,"policy":"B@v2","event":82,"decision":"use_sha","candidates":[{"target":6,"damage":4,"kill":8,"balance":3,"cost":0.2,"score":14.8},{"target":2,"score":5.2}],"choice":6,"elapsedMs":1.3}
```

SHOULD 从主种子、局组、用途、座位和决策序号派生随机流。开局按配对组共享，不能用进程号、日志开关、版本标签或执行先后派生牌序。记录将池、候选、座次、先手、初手与牌序摘要、构建和浏览器版本。回放分两层，同配置重新运行，或读取已保存的输入序列逐步核对。只实现前者时明确标记，随机种子不保证跨版本重放。

## 验收场景（MUST）

下表描述测试条件。构造合法牌局，明确其余目标、防具、距离、响应、救援与技能限制。若某项只能在纯函数层构造，标记为单元测试，另保留真实入口集成用例。

| 用例 | 输入或变化 | 预期行为 |
| --- | --- | --- |
| AI-02-1 | 同构建同种子连续三次，另跑并发四路 | 开局摘要和确定性选择一致，比较时剔除耗时 |
| AI-02-2 | 策略多抽一次随机数但仍返回原动作 | 下一次发牌结果不变 |
| AI-02-3 | 打开详细跟踪、关闭跟踪 | 动作序列一致，不消费额外游戏随机数 |
| AI-02-4 | 第 82 个事件修改一个选择 | 报告首个分歧的座位、候选、分值和上下文，不要求后续牌局一致 |
| AI-02-5 | game.over 只返回单一视角或中途异常 | 其他座位无可靠胜负就标未知，异常保留事件上下文，禁止推算成七人失败 |
| AI-02-6 | 两套固定测试策略交换座位 | 记录实际调用计数与版本，旧 summary 与跨包汇总仍可读 |

**衡量方式**　开局一致率、可定位分歧率、记录器额外耗时。先冻结本项初始输入与基线选择，交 AI-02B 补做前后对照。本项不依赖尚未落地的 Benchmark。

<a id="sol"></a>

## Sol Prompt

```text
在 WentaoHu/noname_guozhanai 独立完成 AI-02「可复现实验与决策日志」。没有前置 PR，可独立启动。
先读 AGENTS.md、docs/ai/tasks.yaml、docs/ai/architecture.md、docs/ai/benchmark.md、docs/ai/AI-02-strategy.md 和 docs/test/README.md。将本章的算法、接口和场景一起作为任务书。核对实际合并状态，若缺前置则列出阻塞，不复制未合并实现。获取最新 origin/main，基于它在主目录外创建独立 worktree 和功能分支。已有本任务 worktree 时先核对进度，保留已有工作。
迁移责任（tooling）　核对测试端种子、版本注册、决策事件和旧报告消费者，复用现有开局与覆盖接口。列出旧格式兼容及实际调用证据，勿借机迁移生产策略。
只在本任务的测试与数据边界内适配。若无生产调用变化，在报告中写明不适用及核查依据。
PR 附迁移影响报告，列范围、调用位置、已复用、本次迁移、保留特例、无需迁移、能力缺口、未分类数与测试证据。特例说明理由，缺口指定跟进任务，不得遗漏未分类项。
只检查相关国战代码和测试，默认相对 apps/core/mode/guozhan/src，apps/、tests/、docs/ 从仓库根目录算起。按 group、doubleGroup 排除所有带晋势力的武将和技能，跳过归档。保留单机、联机、玩家输入和规则语义。AI 仅使用可见信息。
当前问题与位置　tests/guozhan/auto.mjs 记录整局结果，coverage.mjs 和 summary.mjs 统计覆盖。当前入口没有统一的策略对照、随机种子和评分原因，无法解释一次误杀。

设计方案　在测试端扩展可选 seed、策略标识和跟踪开关，区分发牌与 AI 抽样随机流。新增可选记录器和独立 ai-report.json，按座位记录版本、候选、分项、选择、耗时和终局归属。仅用两个测试策略验证按座位切换，保存初始座次、牌序摘要和首个分歧。

实现范围与非目标　只动测试工具、独立记录接口及 docs/test 使用说明。保留原 summary 消费方式，不实现胜率对照、影子评分或参数搜索，不改策略和生产随机源，不承诺跨版本逐事件重放。调试全局信息不可传给 AI。

测试与验收　同构建同种子重复三次对照开局和固定决策，改变日志开关不得改变结果。不同种子有差异，并发与串行按局索引对应。两组换座记录能按座位读取，缺失胜负标未知。验证旧汇总命令和汉晋 deckAudit 仍通过。
落实发牌与策略随机流隔离、逐座策略注册、同构建重跑和首个分歧。给 AI-02B 提供真实版本标识与失败状态。示例常数允许按证据校准。说明算法偏离、失败回退与性能成本。每个用例给出可复现输入和断言，避免仅测自己编写的评分公式。
1. 同构建同种子连续三次，另跑并发四路 → 开局摘要和确定性选择一致，比较时剔除耗时
2. 策略多抽一次随机数但仍返回原动作 → 下一次发牌结果不变
3. 打开详细跟踪、关闭跟踪 → 动作序列一致，不消费额外游戏随机数
4. 第 82 个事件修改一个选择 → 报告首个分歧的座位、候选、分值和上下文，不要求后续牌局一致
5. game.over 只返回单一视角或中途异常 → 其他座位无可靠胜负就标未知，异常保留事件上下文，禁止推算成七人失败
6. 两套固定测试策略交换座位 → 记录实际调用计数与版本，旧 summary 与跨包汇总仍可读
主指标为开局一致率、可定位分歧率、记录器额外耗时。先冻结本项初始输入与基线选择，交 AI-02B 补做前后对照。本项不依赖尚未落地的 Benchmark。
在 tests/guozhan/rules 或 skills 增加场景名含 AI-02 的集成测试。纯函数另作 Node 测试并运行。复跑受影响原场景。按测试指南准备依赖，在 worktree 根目录执行以下命令。
pnpm build:web
node tests/guozhan/run.mjs "AI-02"
node --test tests/guozhan/coverage.test.mjs tests/guozhan/summary.test.mjs
node tests/guozhan/auto.mjs 5 --packs guozhan_default,guozhan_han,guozhan_zhen,guozhan_shi,guozhan_bian,guozhan_quan,guozhan_fenbi,guozhan_bingqing_shi,guozhan_bingqing_nu,guozhan_bingqing_fa,guozhan_buchen_shang,guozhan_buchen_zhong,guozhan_buchen_xia --deck normal --verbose
node tests/guozhan/auto.mjs 5 --packs guozhan_default,guozhan_han,guozhan_zhen,guozhan_shi,guozhan_bian,guozhan_quan,guozhan_fenbi,guozhan_bingqing_shi,guozhan_bingqing_nu,guozhan_bingqing_fa,guozhan_buchen_shang,guozhan_buchen_zhong,guozhan_buchen_xia --deck hanjin --verbose
node tests/guozhan/auto.mjs 5 --packs guozhan_default,guozhan_han,guozhan_zhen,guozhan_shi,guozhan_bian,guozhan_quan,guozhan_fenbi,guozhan_bingqing_shi,guozhan_bingqing_nu,guozhan_bingqing_fa,guozhan_buchen_shang,guozhan_buchen_zhong,guozhan_buchen_xia --deck hanjin --no-adaptation --verbose
场景完整通过、整局全部正常完成、无新增异常和卡局。验证实际使用的牌堆与策略。报告真实执行数、失败原因、报告路径、指标、性能与局限。未运行或失败的检查要列明。仅提交本项改动，排除构建产物与本地报告，推送并开独立 PR 到 main，返回链接，不自行合并。
```
