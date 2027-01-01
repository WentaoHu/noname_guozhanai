# EVAL-02 同版复现、归因和分母

依赖 [EVAL-01](EVAL-01.md) #318。主线 ceb9c51ee，父提交 2e46c7cf6。八人 benchmark 的局内模式首版写 config.diagnostics=2，新批默认写 4，适用于整套和单评分。选将、原 AI-12 调参和旧清单沿用原口径，缺少新证据的历史批次不能据此作严格归因。旧的 AI-02D/1 文件仍按其清单复算，不和新数据拼接。

## 复现与证据

1. 每个页面独立初始化，开局、牌堆及洗牌、选将、席位决策用既有命名流。同步 scope 退出即恢复。其他引擎随机数按游戏事件计数隔离。每腿 trace 记录随机事件、流名、抽取后的状态。开局多条独立流可能交错，按流内顺序核对。游戏开始后按抽取顺序核对。保留额外的 ambient 界面记录。
2. 实测 seed 521，普通 B1 同版第 5 对，原始第 1722 个随机记录在一腿是事件 64 的 get.id，另一腿是事件 49 的 randomRemove。进一步取栈看到 optionsMenu 的 visualMenu 消耗 20 次、cardPackMenu 的虚拟牌 get.id 消耗 64 次。onfree 延时加载菜单，两腿有时在不同回合位置初始化。现在把 ui.create.menu 置于单独同步流，事件前的异步载入另走 startup。复核第 6 对菜单分别落在事件 28 和 64，游戏流及实际选择一致。这是实测的漂移机制，不能据此断言 #313 所有旧分歧的根因。
3. 冻结规划搜索的时钟，真实决策、规划耗时和整局超时仍为墙钟。trace.plans 保留实际决策、席位、事件、回退原因、错误与耗时，区分 no-target、优先级、超时和异常。--wall-clock 单列，不能用冻结结果推断手机性能。
4. 对齐事件和父事件序号、技能、席位、决策序号和流。可见摘要覆盖自己和规则已知的手牌、公开武将、体力、装备、判定区、翻面、横置、已选牌及目标。它不证明覆盖全部技能存储。比较首轮候选顺序、评分、符号检查、模块输出与 Basic 的实际选择。军令按语义名称定位，不用回调临时编号判别。无法确认的实体不作可解释改选。另核对 choose 结果及用牌、响应、技能、伤害、回复和阵亡等事件，Basic 改选不直接等同于效果成功结算。

## 阅读报告

- 每组保留分配、种子、rerun、两腿状态、失败原因、计分和 diagnosis。firstModule、firstScore、firstAction 分别定位模块输出、评分和动作变化。无可比输入时当场停止归因。不能把分叉后的改分追认成原因。旧字段 divergence 仅供定位。
- opening-mismatch 是开局不一致。early-drift 是提前漂移，含版本未发生有效干预时的事件、输入、候选、随机或动作差异。explained 要求同输入、不同版本、有对应策略输出改变并真正改选。首次可解释改选后，后续局势、行动和 RNG 可以自然不同。score-only 为改分未改选，module-only 为仅模块输出不同。fallback 为超时或回退干扰。unresolved 表示证据不足。identical 要求完整前缀和结局一致。A/A 不得有策略效果。
- 既有有效配对分母保留无改选、仅改分及可计分未决局。提前漂移整对退出有效分母，保留 reasons 与逐组明细。sensitivity 另取全部已分配且双方可计分的完整对，包含漂移和未通过版本或开局审计者，附 assignedDelta。不能只看 explained 子样本的胜率。超时、缺腿、未知胜负不填零。保护证据未经独立复核时整套不判改善或等效。具体胜负、重采样与门槛见 [AI-02D](AI-02D.md)。
- #313 原始轨迹未在工作区找到。eval02.test.mjs 的第 5 对军令候选变化、第 8 对犷骜先分叉后改分为构造反例。真实 seed 复测只验证当前版。

## 复核

```sh
pnpm test:guozhan:prepare
node --test --test-concurrency=5 tests/guozhan/{eval01,eval02,ai02d,ai14,ai02b,ai02c,ai-report,ai12,budget}.test.mjs
node tests/guozhan/benchmark.mjs --mode mixed --games 4 --seed 521 --offset 4 --strategy A0 --aa --parallel 5 --timeout 600000
node tests/guozhan/benchmark.mjs --mode mixed --games 4 --seed 521 --offset 4 --strategy B1 --aa --parallel 5 --timeout 600000 --deck hanjin --packs public-jin
node tests/guozhan/benchmark.mjs --mode mixed --games 2 --seed 521 --offset 7 --baseline d13a8eddd --candidate b58d7d8ce --parallel 5 --timeout 600000
node tests/guozhan/benchmark.mjs --mode focal --games 2 --seed 521 --strategy A0 --aa --wall-clock --parallel 5 --timeout 600000
node tests/guozhan/paired-replay.mjs test-results/guozhan/paired-时间戳
```

A/A 两种牌堆再各换另一个版本。迁移按工具入口计 7 项，复用原开局、规划时钟、离线复算三项，扩展命名流、记录、诊断与汇总四项。保留特例、无需迁移、缺口、未分类均零。无生产消费者迁移。回退可切回 #318 的独立测试提交，不影响生产策略。

55 个单测和 159 模块架构检查通过。普通、汉晋应变 × A0、B1 固定时钟各 2 对（第 5、6 对），8/8 一致。单评分第 8 对首个改分为第 142 次决策，5 席、事件 1405、父事件 gz_bc_guangao，未改选。以上用于工具复测。真实时钟 focal A0 自检 1 对，0 对通过，完整对敏感性 1 对，得分差 0。规划两腿各超时 7 次（70 与 69 个记录），首次超时为第 156 次决策，首个不同用牌事件 3881 为 2 席同张杀选 5 或 8 席。原记录保留，不补抽。六批逐腿复算，首次运行摘要一致。追加原始事件、随机和回退定位后再次复算，判定不变。独立先导另冻结每版本每牌堆 20 对 A/A。

## 诊断修订与兼容

整套先导冻结在 v2。普通自检的 40 对中 9 对被 v2 判作开局随机不一致，实为首次建堆跨过 gameDraw 记录边界。原始记录、判据和分母保留。按清单版本复算，不能用新默认值覆盖旧报告。对 v2 清单显式调用 `replayBatch(dir, manifest, { auditDeck: true })` 同时返回原始 summary、附加审计 deckAudit 和事后诊断 exploratory。

- v3 只对齐首次 deck 流。检查实体牌数 n，对应 n 次 ID 和 n−1 次洗牌。若已在 opening 中就保持原位，否则仅允许 draws 最初、同一事件、严格早于首个局内决策的完整段移入开局，同步平移决策游标。仍逐项比较流状态、牌序和初手。局内重洗、非 deck 抽取和任何被改写的状态仍受检。附加审计在跨版本批次启动前登记，不能替代首次自检。
- v4 另识别一个事后发现的自愿明置分支。现有 chooseReveal 只在最优分差不超过 0.25 的候选有多个时抽取。要求两腿公共前缀一致、同席不同策略、四个相同且有序的选项，拒绝侧 0 分且无抽取，明置侧选择分数严格大于 0.25，拒绝不可能入选。仅接受该决策私有流按种子应得的第一次抽取，必须同时匹配 reveal 返回、控制项与引擎实际结果。其他抽取差异仍拦截，不能把该例外用于 A/A 或单评分。另查同一决策的多次规划，较早的超时、错误和非法估值不能被最后一次规划成功掩盖。首个可解释改选之后的回退只作追踪。
- 修订的独立检查分配为普通 seed 751011、汉晋应变 seed 751021。每堆每版本 A/A 各 2 对，mixed 和 focal 分别用该堆种子加 1、加 2，各 2 对。每批 4 局，单局 600000 ms，Cloud 并发 5。与先导严格分开，不回填原批。

父版 6aaa4306d 加本次诊断修订，58 个单测通过。独立 32 局 16/16 对通过核验，8 对同版均 identical，8 对跨版本中 3 对可解释改选、4 对仅改分、1 对一致。八批离线重算与在线摘要逐项相同。仅作平台复核，不能据此代替完整先导或正式留出验收。
