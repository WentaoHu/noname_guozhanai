# AI-02 迁移影响报告

基线：`ee66cfcdd3062db3b8fb6e808d6e74db7be3d70c`（PR #159）。范围：国战测试工具、实验数据协议和消费者；不修改生产代码，不逐将迁移，生产武将 ID 审计不适用。公开全池按 AGENTS.md 排除单晋、含晋双势力与归档；覆盖率测试确认分母 190。复用现有开局、覆盖和引擎评分入口，调试信息不交给策略。

去重调用点/协议消费者共 15：已复用 4、本次迁移 8、保留特例 1、无需迁移 1、能力缺口 1、未分类 0。

| 入口 / 消费者 | 文件与函数 | 旧判断 → 新接口 | 分类 | 理由或跟进 | 证据 |
| --- | --- | --- | --- | --- | --- |
| 自动跑局种子 | auto.mjs / setupMatch、page.addInitScript | 默认随机 → 可选 test RNG | 本次迁移 | 无实验参数仍旧行为 | AI-02-1/2/3 |
| 随机流 | harness/ai-experiment.mjs / createRandomStreams | 共享随机 → 开局、牌堆、逐座逐决策流 | 本次迁移 | 测试作用域同步恢复 | AI-02-1/2/3 |
| 开局入口随机隔离 | harness/browser.mjs、opening-hooks.mjs | 测试服务实际引擎选将/先手/势力随机调用 → 独立 opening stream | 本次迁移 | 只在实验浏览器内替换同步入口；原代码和规则不变，缺匹配报错 | 首轮 2/2，一次复验 1/2；针对 world 随机干扰修正并重测 |
| 牌堆创建及洗牌 | ui.create.cards / game.washCard | 既有引擎 → 原方法外层隔离 | 已复用 | 不改规则 | AI-02-2、deckAudit |
| 武将候选与开局 | gameDraw、chooseCharacter、phaseLoop | 原选将发牌 → 只读快照 | 已复用 | 原选将接口 | AI-02-1 |
| Basic 评分 | ai.basic.chooseButton/Card/Target | 原回调 → 按座位注册策略 | 本次迁移 | baseline 保留原评分 | AI-02-6、真实 Basic.chooseTarget 单测 |
| 直接选择 | chooseBool/chooseControl/chooseCharacter | 原 AI 回调 → 决策计数与结果 | 本次迁移 | 原合法选择约束 | AI-02 集成 |
| 实验运行计划 | ai-report.mjs / gameExperiment | 单批索引 → 配对组、换座、版本 | 本次迁移 | 不依赖并发顺序 | AI-02-1/6 |
| 终局与异常 | auto.mjs / game.over、pageerror | 原整局信息 → 逐座已知/未知及冻结上下文 | 本次迁移 | 不推算缺失胜负 | AI-02-5 |
| 决策报告 | ai-report.mjs / firstDivergence、report | 无独立报告 → ai-report.json | 本次迁移 | 防止污染旧格式 | AI-02-4/5/6 |
| 旧覆盖率 | coverage.mjs | 原逻辑不变 | 已复用 | 原 190 ID 范围 | coverage.test |
| 旧跨包合并 | summary.mjs、game-N.json、summary.json | 原格式不变 | 已复用 | 独立实验报告 | summary.test、合并 fixture |
| 固定场景 | harness/game.mjs、run.mjs | 原确定性固定场景 → 仅 AI-02 挂载实验 | 保留特例 | 其他技能场景保留原 LCG 和固定牌堆 | AI-02-1/2/3 |
| 生产策略 | apps/core/mode/guozhan/src 与引擎生产调用 | 无生产调用变化 | 无需迁移 | 本项 tooling 不迁移策略 | diff 仅 tests/docs/CI |
| 引擎外独立技能决策路径 | 非 Basic 与非已包装事件的 processAI 等 | 尚未统一记录分项/随机作用域 | 能力缺口 | AI-02B/AI-02D 在真实策略和 shadow 接入时补审计；当前不宣称全事件重放 | 报告注明仅已接入路径 |

## 实现约束

- 测试策略 low-positive 只调整正目标评分。缺注册、缺真实调用均视为失败；非法适配返回值保留原评分且记 fallback。禁止将额外调试信息用于 AI。
- 仅同构建重跑，不支持跨版本逐步重放；引擎未接入的内部路径不承诺完全随机流隔离。详细记录有上限，并记录截断；耗时指标为记录器内部测量，不是完整引擎开销。未执行胜率分析。
- 记录单位为已接入的决策事件，事件索引用于定位第一个分歧；只有原评分时不虚构伤害/击杀等分项。

## 验收证据

独立测试副本本地执行：AI-02 Node 单元 7 项、旧 coverage/summary/hanjin-pile 14 项均通过；包含真实 Basic.chooseTarget 入口断言和旧跨包 fixture 汇总。浏览器集成、构建、15 局三堆全公开池回归、四局实际换座实验须由 CI 执行，本机 Git 元数据写入受限且浏览器启动受限，已有构建产物不是本次构建，不作通过证据。工作目录保持 main 干净；远端独立分支以该基线建立。本地完整验收未完成前不得宣称通过。

CI 报告路径：`test-results/guozhan/<批次>/ai-report.json`、`summary.json`、`game-N.json`；固定场景及三牌堆回归上传各自 artifact。PR 中报告实际结果。

## CI 反馈及复验

首轮实际对照 4/4 局 clean，2/2 开局一致、2/2 分歧定位（2718 个决策，内部记录 p95 0.1ms）。第二轮 4/4 clean 但开局一致仅 1/2，因此新增测试服务的显式开局随机作用域（势力、自动选将、先手），避免异步 UI 随机流扰动；必须重跑真实验收，禁止将首轮成功替代复验。全池无实验参数的汉晋与关闭应变批次均完成 5/5 局但存在生产阵亡音频 ReferenceError，需独立音频修复 PR；本任务不屏蔽错误，不修改生产代码。
