# AI-09 · 已知牌记忆与响应概率

[路线图](roadmap.md) · [共享架构](architecture.md) · [验收协议](benchmark.md) · [迁移规范](architecture.md#migration) · [复制执行指令](#sol)

**前置依赖**　必须等 AI-02B 全部合入 main 后再开始。

**当前问题与位置**　skill/character/hanjinShi.js 和 buchenXiaAI.js 使用 getKnownCards，commanders.js 的 wantsToPrint 也需要判断响应风险。现有局部判断没有共享的不确定性模型。

**设计方案**　新增 ai/knowledge，按观察者记录公开展示、已知转移、失去响应机会及后续补牌。用当前配置的牌堆组成与已公开消耗估算闪、杀、桃、无懈，区分实体牌和技能替代。输出概率、证据和不可估计状态。

**实现范围与非目标**　先提供只读 API、测试监听和日志，不改具体出牌优先级。禁止读取未来牌序及未知手牌。未响应只作弱证据，未知转移、洗牌和新局要正确失效。

**测试与验收**　在普通、汉晋、汉晋关闭应变三种配置下，验证已知可用闪、空手无替代、技能替代、故意不闪、重新摸牌与转移。概率在 0 到 1 内，互换暗牌不改变预测，报告各配置预测与实测样本数。另按末尾 Prompt 中的命令完成双堆回归。

## 接口与算法（SHOULD）

`estimateResponse(view,target,name,window)` 返回 `{pHeld,pLegal,pPlay,evidence,unknown}`。在均匀未知牌假设下，N 为未知牌总数，K 为其中匹配的实体牌数，h 为目标未知手牌数。

```text
P(至少一张) = 1 − C(N−K,h) / C(N,h)
EXAMPLE N=10, K=2, h=2 → 1 − 28/45 = 37.78%
```

SHOULD 用连乘避免组合数溢出。已知牌与未知总体互斥，装备、判定、弃牌和展示牌去重。技能转化与实体牌重叠时不能直接相加。未出闪可用贝叶斯更新，`P(有闪|未出) ∝ P(未出|有闪) × P(有闪)`。禁响应时未出不提供证据。真实响应率还受主动卖血影响。

## 验收场景（MUST）

下表描述测试条件。构造合法牌局，明确其余目标、防具、距离、响应、救援与技能限制。若某项只能在纯函数层构造，标记为单元测试，另保留真实入口集成用例。

| 用例 | 输入或变化 | 预期行为 |
| --- | --- | --- |
| AI-09-1 | 已展示可用闪且仍在手中 | 持有概率为 1，禁响应时可响应概率为 0 |
| AI-09-2 | 空手且无替代，对照有合法防具或转化 | 前者为零，后者单列替代机会 |
| AI-09-3 | 两次未闪，中间未补牌 | 降低推断但不强制归零，主动卖血时降权 |
| AI-09-4 | 随后摸两张或手牌被未知转移 | 重建未知部分，不能继续把旧牌当成已知 |
| AI-09-5 | 普通、汉晋、关闭应变三种配置 | 按实际启用牌堆计数，不读取牌顶和未来序列 |
| AI-09-6 | 被迫无法响应、洗牌、新局、样本缺失 | 区分不可用、证据失效与不可估计，只对有标签事件计分 |

**衡量方式**　响应概率 Brier 分数、预测覆盖率和校准分桶。固定已知牌变化题和 1v1 响应记录分别验证持有与实际出牌。保留同输入基线、有效分母和退化样例。无需等待 AI-02D 的八人配对与置信区间。若无法证明提升，明确标注未定，不得只凭整局跑通宣称增强。

<a id="sol"></a>

## Sol Prompt

```text
在 WentaoHu/noname_guozhanai 独立完成 AI-09「已知牌记忆与响应概率」。必须等 AI-02B 全部合入 main 后再开始。
先读 AGENTS.md、docs/ai/tasks.yaml、docs/ai/architecture.md、docs/ai/benchmark.md、docs/ai/AI-09-strategy.md 和 docs/test/README.md。将本章的算法、接口和场景一起作为任务书。核对实际合并状态，若缺前置则列出阻塞，不复制未合并实现。获取最新 origin/main，基于它在主目录外创建独立 worktree 和功能分支。已有本任务 worktree 时先核对进度，保留已有工作。
迁移责任（capability）　查找用手牌数、已知牌或未响应记录猜测闪、杀、桃和无懈的逻辑。迁移可替代的概率估计，保留规则所需数量判断和确定可见信息。验证补牌后失效。
以公开维护池为范围，查清本能力的直接和间接消费者。在本 PR 迁移所有语义等价调用，禁止把接入推给 ARCH-03。尚无全量清单时自行按分包建立本能力清单。
PR 附迁移影响报告，列范围、调用位置、已复用、本次迁移、保留特例、无需迁移、能力缺口、未分类数与测试证据。特例说明理由，缺口指定跟进任务，不得遗漏未分类项。
只检查相关国战代码和测试，默认相对 apps/core/mode/guozhan/src，apps/、tests/、docs/ 从仓库根目录算起。按 group、doubleGroup 排除所有带晋势力的武将和技能，跳过归档。保留单机、联机、玩家输入和规则语义。AI 仅使用可见信息。
当前问题与位置　skill/character/hanjinShi.js 和 buchenXiaAI.js 使用 getKnownCards，commanders.js 的 wantsToPrint 也需要判断响应风险。现有局部判断没有共享的不确定性模型。

设计方案　新增 ai/knowledge，按观察者记录公开展示、已知转移、失去响应机会及后续补牌。用当前配置的牌堆组成与已公开消耗估算闪、杀、桃、无懈，区分实体牌和技能替代。输出概率、证据和不可估计状态。

实现范围与非目标　先提供只读 API、测试监听和日志，不改具体出牌优先级。禁止读取未来牌序及未知手牌。未响应只作弱证据，未知转移、洗牌和新局要正确失效。

测试与验收　在普通、汉晋、汉晋关闭应变三种配置下，验证已知可用闪、空手无替代、技能替代、故意不闪、重新摸牌与转移。概率在 0 到 1 内，互换暗牌不改变预测，报告各配置预测与实测样本数。
区分持有、能响应、实际响应。按牌堆配置核算可见剩余，验证故意不闪、技能替代与补牌。示例常数允许按证据校准。说明算法偏离、失败回退与性能成本。每个用例给出可复现输入和断言，避免仅测自己编写的评分公式。
1. 已展示可用闪且仍在手中 → 持有概率为 1，禁响应时可响应概率为 0
2. 空手且无替代，对照有合法防具或转化 → 前者为零，后者单列替代机会
3. 两次未闪，中间未补牌 → 降低推断但不强制归零，主动卖血时降权
4. 随后摸两张或手牌被未知转移 → 重建未知部分，不能继续把旧牌当成已知
5. 普通、汉晋、关闭应变三种配置 → 按实际启用牌堆计数，不读取牌顶和未来序列
6. 被迫无法响应、洗牌、新局、样本缺失 → 区分不可用、证据失效与不可估计，只对有标签事件计分
主指标为响应概率 Brier 分数、预测覆盖率和校准分桶。固定已知牌变化题和 1v1 响应记录分别验证持有与实际出牌。保留同输入基线、有效分母和退化样例。无需等待 AI-02D 的八人配对与置信区间。若无法证明提升，明确标注未定，不得只凭整局跑通宣称增强。
在 tests/guozhan/rules 或 skills 增加场景名含 AI-09 的集成测试。纯函数另作 Node 测试并运行。复跑受影响原场景。按测试指南准备依赖，在 worktree 根目录执行以下命令。
pnpm build:web
node tests/guozhan/run.mjs "AI-09" --parallel 5
node tests/guozhan/auto.mjs 5 --packs guozhan_default,guozhan_han,guozhan_zhen,guozhan_shi,guozhan_bian,guozhan_quan,guozhan_fenbi,guozhan_bingqing_shi,guozhan_bingqing_nu,guozhan_bingqing_fa,guozhan_buchen_shang,guozhan_buchen_zhong,guozhan_buchen_xia --deck normal --verbose --parallel 5
node tests/guozhan/auto.mjs 5 --packs guozhan_default,guozhan_han,guozhan_zhen,guozhan_shi,guozhan_bian,guozhan_quan,guozhan_fenbi,guozhan_bingqing_shi,guozhan_bingqing_nu,guozhan_bingqing_fa,guozhan_buchen_shang,guozhan_buchen_zhong,guozhan_buchen_xia --deck hanjin --verbose --parallel 5
node tests/guozhan/auto.mjs 5 --packs guozhan_default,guozhan_han,guozhan_zhen,guozhan_shi,guozhan_bian,guozhan_quan,guozhan_fenbi,guozhan_bingqing_shi,guozhan_bingqing_nu,guozhan_bingqing_fa,guozhan_buchen_shang,guozhan_buchen_zhong,guozhan_buchen_xia --deck hanjin --no-adaptation --verbose --parallel 5
场景完整通过、整局全部正常完成、无新增异常和卡局。验证实际使用的牌堆与策略。报告真实执行数、失败原因、报告路径、指标、性能与局限。未运行或失败的检查要列明。仅提交本项改动，排除构建产物与本地报告，推送并开独立 PR 到 main，返回链接，不自行合并。
```
