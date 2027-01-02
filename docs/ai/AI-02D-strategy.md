# AI-02D · 八人国战 · 配对对照与 Shadow

[路线图](roadmap.md) · [共享架构](architecture.md) · [分阶段实验协议](benchmark.md) · [迁移规范](architecture.md#migration) · [复制执行指令](#sol)

**前置依赖**　必须等 AI-07 全部合入 main 后再开始。

**当前问题与位置**　AI-02C 的小局控制了阵营，无法确认标准国战暗将、多方互动和不同座位的综合表现。auto.mjs 现有八人托管可作真实对局入口。

**设计方案**　扩展 tests/guozhan/benchmark.mjs 和报告层。复用日志与策略适配器，在同一构建做 focal 1v7、mixed 4v4、只读 Shadow 及按种子组配对统计。

**实现范围与非目标**　只改测试与报告。禁止反复执行真实技能、泄露暗牌或改正式结算。分叉推演留给可选 AI-13。

**测试与验收**　评估器必须能区分已知正确和错误的测试策略。真实 AI 未通过某道题应留作基线，禁止顺手修 AI 或删除难题。两种八人模式分别至少 10 对流程测试，覆盖普通、汉晋及关闭应变，另用合成数据覆盖四种判定。回归 L0～L3，不要求前期 PR 重新开发。

## 接口与算法（SHOULD）

`assignmentsForMode` 依据实验模式生成两腿。焦点模式只换一个席位，其他七席固定基线。混编模式交换所有座位的策略。Shadow 比较主策略与副本评分，不改变主策略随机流。按 [实验协议](benchmark.md) 核对全部观测条件。

```text
fixture = freeze(group)
first, second = assignmentsForMode(group)
left = run(copy(fixture), first)
right = run(copy(fixture), second)
if comparable(left,right): collectPair(group,left,right)
else: reportMismatch(group)
```

## 验收场景（MUST）

| 用例 | 输入或变化 | 预期行为 |
| --- | --- | --- |
| AI-02D-1 | A/A 同版本同随机输入 | 没有虚假决策差异，不宣布提升 |
| AI-02D-2 | 4v4 每席各用 A、B 一次 | 组内先配对，不把八个座位当八个独立样本 |
| AI-02D-3 | 1v7 焦点轮换 | 确认其余七席版本和初始外生条件相同 |
| AI-02D-4 | 一腿超时、未知终局或牌堆不匹配 | 保留坏样本、报告缺失，排除无效整对 |
| AI-02D-5 | 影子策略抛错或消耗额外随机数 | 主线动作与牌序不变，单报影子错误 |
| AI-02D-6 | 选将与局内实验分别重跑 | 前者固定候选，后者固定已选阵容 |
| AI-02D-7 | 置入已知正向、负向、等效及过宽区间 | 四种报告判定与预注册条件相符 |

**衡量方式**　完整配对率、阵营结果、分歧样例与区间。报告实际触发次数、无效样本和分母，禁止把覆盖次数当作质量提升。

<a id="sol"></a>

## Sol Prompt

```text
在 WentaoHu/noname_guozhanai 独立完成 AI-02D「八人国战 · 配对对照与 Shadow」。必须等 AI-07 全部合入 main 后再开始。
先读 AGENTS.md、docs/ai/tasks.yaml、docs/ai/architecture.md、docs/ai/benchmark.md、docs/ai/AI-02D-strategy.md 和 docs/test/README.md。只实施本阶段的内容。若前置未合入，列出阻塞并停止。获取最新 origin/main，在主目录外创建独立 worktree 和功能分支。仅查看相关国战代码和测试。按 group 与 doubleGroup 排除所有含晋武将及其技能，跳过归档，禁止开放隐藏内容。
迁移责任（tooling）　复用小局配置、真实策略注册与隔离视图，核对八人入口、Shadow 和离线统计消费者。确认无额外正式随机消耗，报告旧数据能否比较。
只在本任务的测试与数据边界内适配。若无生产调用变化，在报告中写明不适用及核查依据。
PR 附迁移影响报告，列范围、调用位置、已复用、本次迁移、保留特例、无需迁移、能力缺口、未分类数与测试证据。特例说明理由，缺口指定跟进任务，不得遗漏未分类项。
AI-02C 的小局控制了阵营，无法确认标准国战暗将、多方互动和不同座位的综合表现。auto.mjs 现有八人托管可作真实对局入口。
扩展 tests/guozhan/benchmark.mjs 和报告层。复用日志与策略适配器，在同一构建做 focal 1v7、mixed 4v4、只读 Shadow 及按种子组配对统计。
只改测试与报告。禁止反复执行真实技能、泄露暗牌或改正式结算。分叉推演留给可选 AI-13。
真实 AI 答错只记录为基线，验收评估器本身要用已知正反例。按任务书的算法与场景实现，示例参数允许校准。只读合法可见信息，完整真值仅供离线核对。用实际调用计数确认策略生效，不能用不同标签指向同一实现冒充 A/B。
1. A/A 同版本同随机输入 → 没有虚假决策差异，不宣布提升
2. 4v4 每席各用 A、B 一次 → 组内先配对，不把八个座位当八个独立样本
3. 1v7 焦点轮换 → 确认其余七席版本和初始外生条件相同
4. 一腿超时、未知终局或牌堆不匹配 → 保留坏样本、报告缺失，排除无效整对
5. 影子策略抛错或消耗额外随机数 → 主线动作与牌序不变，单报影子错误
6. 选将与局内实验分别重跑 → 前者固定候选，后者固定已选阵容
7. 置入已知正向、负向、等效及过宽区间 → 四种报告判定与预注册条件相符
验收时，两种八人模式分别至少 10 对流程测试，覆盖普通、汉晋及关闭应变，另用合成数据覆盖四种判定。回归 L0～L3，不要求前期 PR 重新开发。报告完整配对率、阵营结果、分歧样例与区间，记录种子、构建、策略版本、有效分母、失败重跑命令和耗时。
按测试指南准备依赖，新增带 AI-02D 名称的集成场景和独立 Node 测试，运行新增与受影响的原有测试。以下命令从仓库根目录运行，benchmark 为拟议接口，配置中应明确两个策略及实际生效版本。若参数变化，更新测试指南并给出等价实跑命令。
pnpm build:web
node tests/guozhan/run.mjs "AI-02D"
node tests/guozhan/benchmark.mjs --mode focal --games 20 --seed 521
node tests/guozhan/benchmark.mjs --mode mixed --games 20 --seed 521
node tests/guozhan/auto.mjs 5 --packs guozhan_default,guozhan_han --verbose
另用 --deck hanjin 及 --deck hanjin --no-adaptation 分组重跑，核对牌堆审计。托管只验证兼容性。未通过或未运行的检查如实列明。检查 diff 仅含本项，不提交测试产物或个人信息。推送分支，向 main 发起独立 PR，返回链接、实测结果与回退方式，不自行合并。
```
