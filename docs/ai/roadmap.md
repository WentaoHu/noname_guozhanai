# 汉晋国战 AI 升级路线图

**V2.4 首要目标是减少可验证的错误决策。先做[错误率基线与势力诊断](#quality)，再按证据优化。** V2.3 已[收官](#wave)，继续收集试玩反馈。

以下保留早期分阶段目标。第一阶段只做 AI-01、AI-01B、AI-02、AI-03、AI-02B 和 AI-04。能比较选将与出牌、能复现问题后就实机试玩。多人实验按后续任务需要增加，八人局胜率分析不阻塞前两阶段。

[任务依赖清单](tasks.yaml) · [共享架构](architecture.md) · [分阶段验收协议](benchmark.md) · [国战测试指南](../test/README.md)

[晋势力开发与验收约定](jin-maintenance.md)

## 六个交付阶段

| 阶段 | 玩家能观察到的变化 | 此时做到哪里就停 |
| --- | --- | --- |
| 1 · 选将与个人战斗 | 电脑更常选到协同组合，出牌问题可以复现 | 固定候选题、出牌题、1v1 四局组和 JSON。试玩检查是否总选同一对、是否浪费关键牌 |
| 2 · 队友与目标 | 会选翼从、推测身份、判断该打谁 | 在 AI-07 前补 1v2、1v1v1、2v2。检查是否只盯残血或误伤队友 |
| 3 · 国战实战 | 明置更合理，能记牌、规划连招 | 八人对照和 Shadow 检查迁移。试玩关注长期不亮、集体针对真人、等待时间 |
| 4 · 持续优化 | 用独立留出集筛选新参数 | 用 AI-12B 夜间跑局，次日按报告复核。只有关键决策仍无法解释时才考虑 AI-13 |
| 5 · 国战战略 V2.3 | [规划超时回退、竖屏出牌节奏](AI-14-strategy.md) | 双堆小样复核关键退化，集成验收后冻结功能并交付试玩 |
| 6 · 实战优化 V2.4 | 少漏杀、少漏救、少无收益误伤 | 独立复验目标错误率下降，核对势力异常和实战退化，人工决定是否采用 |

## 独立 PR 与合并依赖

编号是永久 ID，阶段只建议交付节奏。**以 [tasks.yaml](tasks.yaml) 的 `depends_on` 为唯一依赖清单**，下表和各 Prompt 同步展示直接前置。AI-16～19 原编号由对应 B 批 PR 一并验收，其余默认每行一个独立 PR，SKILL-02、SKILL-04 分批提交并以汇总 PR 收尾。架构任务单独排期，不占用第一阶段的交付门槛。

### 怎样判定可以开工

1. 读取任务的 `doc` 和 `depends_on`，核查每个前置 PR 已合入 main 且能力未回退。只关 PR、建立分支或写完代码都不算合并。缺少证据时先核实，不能凭编号推断。
2. 先排除已合并、在途和未单独启用的可选任务。剩余任务全部直接前置已满足即 Ready，否则 Blocked，列明缺失项。若已有其他线程在做，先协调交接。没有自动调度或后台监控。
3. 文件中的 `status` 是分项更新的人工快照，可取 planned、in_progress、merged。开 PR 后登记 `pr` 数字，合并后核实并更新状态和表格。若状态过期，以 GitHub 和主线内容为准。变更依赖时同步任务书和 Prompt。

### 架构维护线

| 任务与执行指令 | 必须先合并 | 主要验收指标 |
| --- | --- | --- |
| [ARCH-01 公共 AI 全量迁移](ARCH-01-migration.md) | AI-03 | 公开 ID 审计覆盖、兼容调用迁移率 · [已合并 #181](https://github.com/WentaoHu/noname_guozhanai/pull/181) |
| [ARCH-02 重复代码清理与持续检查](ARCH-02-cleanup.md) | ARCH-01 | [已合并 #261](https://github.com/WentaoHu/noname_guozhanai/pull/261) · 238 名维护武将，移除 1 个导出别名，合并 0 个评分实现 |
| [ARCH-02B 构建与回归提速](../test/shared-regression-proposal.md) | 无 | PR 等待时间、重复构建次数、运行器分钟、必测目标与漏报 |
| [ARCH-03 全局 AI 架构最终审计](ARCH-03-audit.md) | ARCH-02、AI-05、AI-10 | 按当前默认 AI 的公共能力复查调用链，逐项记录保留理由与同输入验证结果 |

- AI-03 试点合并后，ARCH-01 即可开始。AI-02 也合并时，AI-02B 可与它并行。AI-04 不等 ARCH-01 或 ARCH-02。ARCH-01 只迁移当时已有公共能力，后续新增能力由对应 AI PR 自行接入。
- **ARCH-02B（P1）[已合并 #230](https://github.com/WentaoHu/noname_guozhanai/pull/230)**。同一任务内共享网页，兼容观测从同批报告离线复核。通用含晋十局和跨牌堆 6+2+2 供开发探索，原有 PR 牌堆、关应变和专项验收继续执行。详见[耗时与漏报实测](../test/arch-02b-results.md)。
- [ARCH-02 审计报告](https://github.com/WentaoHu/noname_guozhanai/blob/2a055de9bf49f1c621e66fe24902137aaca87679/docs/ai/ARCH-02-report.md)覆盖 238 名维护武将（含晋 48）。生产代码仅删除无人调用的 `scoreDraftPair` 导出别名，保留 `draftRank` 评分路径。新增架构回归检查并接入 Lint。基线与清理版技能注册表逐字节一致，174 个固定场景两版均通过。
- [ARCH-03 待办](ARCH-03-audit.md#arch-02-followup) 按已合入的公共能力复查。优先选可用相同输入验证的小范围重构，例如先迁移 `shiRescue.visibleSkill` 的调用方。军令动态回调及不同闪数条件先保留。仅当同类重复判断反复造成行为偏差，或依赖环持续妨碍修改，才针对具体问题另立跨模块重构。AI-12B 已合入，ARCH-03 可按原依赖推进。夜报可辅助定位，不增加审计的合并依赖。
- 同时改到同一个 helper 或武将回调时，由能力 PR 定义新契约，架构 PR 保留等价迁移。后合入者更新基线并复测交集，避免覆盖新行为。所有 PR 都按[迁移规范](architecture.md#migration)报告相关影响。

### Skill AI 独立开发线

[长期记忆与记录约定](skill-ai.md) · [AI-02E 试点结果](skill-audit/README.md)

| 任务与执行指令 | 必须先合并 | 主要验收指标 | 状态 |
| --- | --- | --- | --- |
| [SKILL-01 全库技能 AI 语义审查](SKILL-01.md) | AI-02E、AI-07 | 逐项源码依据、决策缺口与复现优先级 | [已合并 #223](https://github.com/WentaoHu/noname_guozhanai/pull/223) |
| [SKILL-02 按机制分批增强技能 AI](SKILL-02.md) | SKILL-01、AI-08、AI-09 | 同输入纠错、合理反例与批次台账 | [merged · 汇总 #273](https://github.com/WentaoHu/noname_guozhanai/pull/273) · [六批合并与阶段收尾](skill-review/batches.md#closeout) |
| [SKILL-03 全池技能 AI 复核](SKILL-03.md) | SKILL-02、AI-10、AI-02D | 逐项复验、八人对照与退化归因 | [已合并 #289](https://github.com/WentaoHu/noname_guozhanai/pull/289) · [审计结果](skill-review/final.md) |
| [SKILL-04 逐将与搭档的实战托管增强](SKILL-04.md) | SKILL-03 | 按维护 ID 记录已实现且验证的打法、真实选择和后续结算 | 进行中 · [评分视角 #303](skill-review/skill04-perspective.md) · [骁逆 #308](skill-review/skill04-xiaoni.md) · [首批已合入 #302](https://github.com/WentaoHu/noname_guozhanai/pull/302) · [吾彦、王濬验收](skill-review/skill04-wuyan-wangjun.md) |

本线与公共 AI 主线并行，不增加 AI-08～11 或 ARCH-03 的前置。SKILL-01 覆盖全部技能，SKILL-02 仅改有证据的问题，SKILL-03 用行为证据复核全池。公共能力 PR 仍负责迁移其适用调用，AI-07B 仍按盲评证据决定是否启动。

#### 下一步怎样得到可核验的改进

- **逐将线按批复验。** [SKILL-04](SKILL-04.md) 已交付吾彦、王濬、韩遂骁逆及评分视角专项。后续先固定旧策略犯错的局面和应当拒绝的反例，再改技能回调。按已验证武将累计，审计覆盖和题量单列。可独立修复的[规则缺陷](skill-review/findings.md)沿原入口处理。
- **Common AI 继续做共享判断。** AI-14～19 已合入，继续验证真实耗时与跨入口决策。复用现有信息、资源、响应、目标和规划入口。ARCH-03 查复用与调用链，多个技能有相同缺口时再按[迁移约定](architecture.md#migration)提取。逐将交付不等夜跑、全量题库或 AI-13。
- **夜跑先回答“改了哪个动作”。** [AI-12 实验](../test/AI-12.md)已合入 #279。复用已合入的 AI-12B～E，让候选从开发题走到独立复验。详见[首夜验收](SKILL-04.md#night)。批次可以给实验提供题和候选，实验工具不负责写生产打法。

### AI 与实验任务

| 阶段 | 项目与执行指令 | 必须先合并 | 主要验收指标 | 状态 / PR |
| --- | --- | --- | --- | --- |
| 1 | [AI-01 智能选将](AI-01-strategy.md) | 无 | 合法组合的抽样分布、独立标注的可接受组合命中率 | [已合并 #160](https://github.com/WentaoHu/noname_guozhanai/pull/160) |
| 1 | [AI-01B 单将基础评分与增量校准](AI-01B-strategy.md) | 无 | 首版 190/190 评价、跨档影响、增量无漂移 | [已合并 #167](https://github.com/WentaoHu/noname_guozhanai/pull/167) |
| 1 | [AI-02 可复现实验与决策日志](AI-02-strategy.md) | 无 | 开局一致率、可定位分歧率、记录器额外耗时 | [已合并 #162](https://github.com/WentaoHu/noname_guozhanai/pull/162) |
| 1 | [AI-03 决策上下文与公共判断](AI-03-strategy.md) | 无 | 相同输入的行为一致率、缓存命中与重算次数 | [已合并 #161](https://github.com/WentaoHu/noname_guozhanai/pull/161) |
| 1 | [AI-02B 基础 Benchmark · 固定场景与 1v1](AI-02B-strategy.md) | AI-02、AI-03 | 定向通过率、先后手胜率、伤害与资源效率 | [已合并 #180](https://github.com/WentaoHu/noname_guozhanai/pull/180) |
| 1 | [AI-04 组合协同与动态估值](AI-04-strategy.md) | AI-01、AI-01B、AI-02B | 独立标注的组合排序正确率、按包回退率、移除排序 | [已合并 #186](https://github.com/WentaoHu/noname_guozhanai/pull/186) |
| 2 | [AI-05 统领印牌与翼从分配](AI-05-strategy.md) | AI-04 | 可用翼从选择正确率、无效牺牲率、救援成功率 | [已合并 #202](https://github.com/WentaoHu/noname_guozhanai/pull/202) |
| 2 | [AI-06 暗将身份推断与稳定态度](AI-06-strategy.md) | AI-02B | 身份概率 Brier 分数、误认队友率、未知覆盖率 | [已合并 #211](https://github.com/WentaoHu/noname_guozhanai/pull/211) |
| 2 | [AI-02C 多人小局 · 目标选择与团队协作](AI-02C-strategy.md) | AI-02B | 目标命中率、救援机会、队友协同 | [已合并 #213](https://github.com/WentaoHu/noname_guozhanai/pull/213) |
| 2 | [AI-02E 技能机会与结算试点](AI-02E-strategy.md) | AI-02B | 可判覆盖、确定失误、反例误报 | [已合并 #218](https://github.com/WentaoHu/noname_guozhanai/pull/218) |
| 2 | [AI-07 势力平衡与集火](AI-07-strategy.md) | AI-04、AI-06、AI-02C | 确定漏杀率、无收益误伤率、战略场景排序 | [已合并 #221](https://github.com/WentaoHu/noname_guozhanai/pull/221) · [扩测与修复 #228](https://github.com/WentaoHu/noname_guozhanai/pull/228) |
| 2 | [AI-07B 技能局势取舍复核](AI-02E-strategy.md) | AI-02E、AI-07 | 留出分歧盲评、重大退化 | 可选，待证据 |
| 3 | [AI-09 已知牌记忆与响应概率](AI-09-strategy.md) | AI-02B | 响应概率 Brier 分数、预测覆盖率和校准分桶 | [已合并 #227](https://github.com/WentaoHu/noname_guozhanai/pull/227) |
| 3 | [AI-08 主副将明置时机](AI-08-strategy.md) | AI-07 | 明置选项正确率、强制流程一致性、无效暴露率 | [已合并 #226](https://github.com/WentaoHu/noname_guozhanai/pull/226) |
| 3 | [AI-10 有限深度出牌规划](AI-10-strategy.md) | AI-07、AI-09 | 连招场景通过率、平均净收益、p95 和回退率 | [已合并 #235](https://github.com/WentaoHu/noname_guozhanai/pull/235) |
| 3 | [AI-02D 八人国战 · 配对对照与 Shadow](AI-02D-strategy.md) | AI-07 | 完整配对率、阵营结果、分歧样例与区间 | [已合并 #257](https://github.com/WentaoHu/noname_guozhanai/pull/257) |
| 4 | [AI-12 离线调参与发布评估](AI-12-strategy.md) | AI-05、AI-10、AI-02D | 独立留出集的配对收益、关键回归数、搜索可复现性 | [已合并 #279](https://github.com/WentaoHu/noname_guozhanai/pull/279) |
| 4 | [AI-12B 无人值守夜间实验](AI-12B-nightly.md) | AI-12 | 本机定时运行、限时收尾、种子防重、跨夜汇总与次日复核 | [已合并 #293](https://github.com/WentaoHu/noname_guozhanai/pull/293) |
| 4 | [AI-13 可选研究 · 真实局面分叉](AI-13-strategy.md) | AI-02D、AI-10 | 重建一致率、有效分支数、失败率与成本 | 可选，前置已齐，待单独立项 |
| 4 | [AI-11 性格与难度](AI-11-strategy.md) | AI-01、AI-07、AI-08 | 行为分布差异、基础场景下限、均衡策略等效 | 可选，延后，须单独启动 |
| 4 | [AI-12C 统一能力成绩单与版本基线](AI-12C-scorecard.md) | AI-02B、AI-02C、AI-02D、AI-12 | 分能力对照、历史兼容性、可复算与证据缺口 | [已合并 #294](https://github.com/WentaoHu/noname_guozhanai/pull/294) |
| 4 | [AI-12D 变体题库与机会评分](AI-12D-variants.md) | AI-12C、AI-02E | 独立题族、合法机会、反例与未见题复核 | [已合并 #295](https://github.com/WentaoHu/noname_guozhanai/pull/295) |
| 4 | [AI-12E 参数有效性与实验预算](AI-12E-budget.md) | AI-12C、AI-12 | 决策分歧、配对精度、标注缺口与预算建议 | [已合并 #296](https://github.com/WentaoHu/noname_guozhanai/pull/296) |
| 4 | [AI-12F V2.2 实验基线与五轮复算](AI-14-strategy.md#ai-12f) | AI-12 | 1000 道开发题、34 项参数、独立复算 | [已合并 #309](https://github.com/WentaoHu/noname_guozhanai/pull/309) |
| 5 | [AI-14 战场局势评估](AI-14-strategy.md#ai-14) | AI-07、AI-09 | 强弱排序、减员受益方及真实选人 | [已合并 #311](https://github.com/WentaoHu/noname_guozhanai/pull/311) |
| 5 | [AI-14B 团队核心与救援取舍（真人队友濒死优先）](AI-14-strategy.md#ai-14b) | AI-14、AI-05 | 真人队友濒死优先救。AI 队友比较救援代价、核心输出和供牌协同 | [已合并 #312](https://github.com/WentaoHu/noname_guozhanai/pull/312) |
| 5 | [AI-15 动态制衡与临时合作](AI-14-strategy.md#ai-15) | AI-14B | [跨势力出桃 80 题](AI-14-strategy.md#cross-peach)、放弃击杀与确定收尾 | [已合并 #313](https://github.com/WentaoHu/noname_guozhanai/pull/313) |
| 5 | [EVAL-01 整套策略按席切换](AI-14-strategy.md#eval-01) | AI-02D、AI-15 | 逐席核验版本和调用 | 已合并 [#318](https://github.com/WentaoHu/noname_guozhanai/pull/318) |
| 5 | [EVAL-02 同版复现与首个分歧诊断](AI-14-strategy.md#eval-02) | EVAL-01 | 拦截先漂移后改分 | 已合并 [#327](https://github.com/WentaoHu/noname_guozhanai/pull/327) |
| 5 | [LOOP-01 限定技回调兼容与历史复算](AI-14-strategy.md#loop-01) | AI-12F | 三技能复算与旧卷隔离 | 已合并 [#319](https://github.com/WentaoHu/noname_guozhanai/pull/319) |
| 5 | [AI-16A 当前意图与目标选择](AI-14-strategy.md#ai-16a) | AI-15 | 威胁、改选及伤害 | 已合并 [#315](https://github.com/WentaoHu/noname_guozhanai/pull/315) |
| 5 | [AI-16B 出牌、响应与连续转向](AI-14-strategy.md#ai-16b) | AI-16A | 连续转向与紧急中断 | 已合并 [#316](https://github.com/WentaoHu/noname_guozhanai/pull/316) |
| 5 | [AI-16 战略意图与切换](AI-14-strategy.md#ai-16) | AI-16B | 两批证据齐全 | 已合并 [#316](https://github.com/WentaoHu/noname_guozhanai/pull/316) |
| 5 | [AI-17A 使用、响应与弃牌的保留成本](AI-14-strategy.md#ai-17a) | AI-16、AI-10 | 同资源跨窗口一致 | 已合并 [#320](https://github.com/WentaoHu/noname_guozhanai/pull/320) |
| 5 | [AI-17B 自然跨轮验证与止损](AI-14-strategy.md#ai-17b) | AI-17A | 正常轮次中兑现或放弃 | 已合并 [#326](https://github.com/WentaoHu/noname_guozhanai/pull/326) |
| 5 | [AI-17 跨回合资源规划](AI-14-strategy.md#ai-17) | AI-17B | 两批证据齐全 | 已合并 [#326](https://github.com/WentaoHu/noname_guozhanai/pull/326) |
| 5 | [AI-18A 拆防、连环与酒杀序列](AI-14-strategy.md#ai-18a) | AI-17 | 失败后停止 | 已合并 [#330](https://github.com/WentaoHu/noname_guozhanai/pull/330) |
| 5 | [AI-18B 群伤、传导与中途改招](AI-14-strategy.md#ai-18b) | AI-18A | 真实敌我损益 | 已合并 [#332](https://github.com/WentaoHu/noname_guozhanai/pull/332) |
| 5 | [AI-18 爆发组合与战略牌](AI-14-strategy.md#ai-18) | AI-18B | 两批证据齐全 | 已合并 [#332](https://github.com/WentaoHu/noname_guozhanai/pull/332) |
| 5 | [AI-19A 实体牌、印牌与移除成本](AI-14-strategy.md#ai-19a) | AI-14B | 合法选项与保留 | 已合并 [#317](https://github.com/WentaoHu/noname_guozhanai/pull/317) |
| 5 | [AI-19B 真实支付、翼从与后续救援](AI-14-strategy.md#ai-19b) | AI-19A | 实际槽位与后续状态 | 已合并 [#323](https://github.com/WentaoHu/noname_guozhanai/pull/323) |
| 5 | [AI-19 不可逆资源与统领印](AI-14-strategy.md#ai-19) | AI-19B | 两批证据齐全 | 已合并 [#323](https://github.com/WentaoHu/noname_guozhanai/pull/323) |
| 5 | [PERF-01 100 ms 规划预算与超时回退](AI-14-strategy.md#perf-01) | AI-18、AI-19 | 冷启动及超时后真实动作 | 已合并 [#338](https://github.com/WentaoHu/noname_guozhanai/pull/338) · [记录](PERF-01-results.md) |
| 5 | [PACE-01 电脑出牌节奏、中央文字条与自动化极速](AI-14-strategy.md#pace-01) | 无 | 人能跟上连招，自动化零新增等待 | 已合并 [#336](https://github.com/WentaoHu/noname_guozhanai/pull/336) · [记录](../test/PACE-01.md) |
| 5 | [EVAL-03 B2 策略登记与先导复核](AI-14-strategy.md#eval-03) | EVAL-02、AI-18、AI-19 | 按席隔离、同版复现与盲评 | 已合并 [#337](https://github.com/WentaoHu/noname_guozhanai/pull/337) · [记录](../test/EVAL-03.md) |
| 6 | [QUALITY-01 决策错误率基线与势力诊断](AI-14-strategy.md#quality-01) | AI-12D、EVAL-03、PERF-01、PACE-01 | 三类错误按机会计分，分势力复算 | V2.4 首项 |
| 6 | [BANK-01 多方局势与救援题](AI-14-strategy.md#bank-01) | AI-16、AI-19、LOOP-01、QUALITY-01 | 1000 道可达题，含救援 100 和跨势力出桃 80 | 基线后按缺口补题 |
| 6 | [BANK-02 组合与不可逆资源题](AI-14-strategy.md#bank-02) | AI-18、AI-19、LOOP-01、QUALITY-01 | 蓄爆 500、统领与限定技 500 | 基线后按缺口补题 |
| 6 | [AI-12G 双牌堆题库与 Loop 3.0](AI-14-strategy.md#ai-12g) | AI-12B、AI-12D、AI-12E、AI-12F、LOOP-01、AI-18、AI-19、BANK-01、BANK-02 | 3000 道开发题与独立复核 | V2.4 合卷与调参 |
| 6 | [AI-12H 八人配对验收](AI-14-strategy.md#ai-12h) | AI-12G、EVAL-02、EVAL-03、PERF-01 | 配对区间与退化 | V2.4 待前置合入 |

<a id="wave"></a>
## V2.3 收官与试玩

以 main `ec4b86a81` 为集成快照。#315～333 已合并。[集成验收](V23-integration.md)分列动作、耗时与未决问题。AI-16～19 已有生产入口，[公共支援](skill-review/common-support.md)覆盖仁德、驰援与救援顺序。后续优先让玩家看清每一步，并减少规划超时造成的错误出牌。暂不新增正式权重。

- [#333 双堆先导](../test/A0-B1-results.md)的 352 局只比较历史 A0/B1，四组均未决。旧宿主有版本保护，集成版另登记 B2。禁止绕过校验或将先导当作 AI-12H。
- [Loop 3.0 工具](../test/loop3.md)由 [#319](https://github.com/WentaoHu/noname_guozhanai/pull/319)、[#321](https://github.com/WentaoHu/noname_guozhanai/pull/321)、[#322](https://github.com/WentaoHu/noname_guozhanai/pull/322)、[#324](https://github.com/WentaoHu/noname_guozhanai/pull/324)、[#325](https://github.com/WentaoHu/noname_guozhanai/pull/325)、[#328](https://github.com/WentaoHu/noname_guozhanai/pull/328)、[#329](https://github.com/WentaoHu/noname_guozhanai/pull/329) 交付。1000 道旧题中汉晋可配 558 道，2000 个新编号仍是预留位。40 个因素有定向动作证据，尚无正式采用结论。

### 真人对局与自动化

- **计算**　将规划器每次排序的默认预算从 20 ms 提至 100 ms。算完即返回，保留节点上限。比较两档下的动作、回退率及低性能设备的卡顿。
- **展示**　升级「显示与操作 → 电脑出牌间隔」。建议新用户默认标准档，先试普通牌约 0.8 秒、关键技能和救援约 1.2 秒、连续出杀约 0.6 秒。间隔从动作可见时算，扣除已有动画和结算，具体值待试玩。保留旧选择，不压缩真人响应时间。
- **竖屏反馈**　在「显示与操作 → 电脑出牌间隔」下方增加「显示中央文字条」开关，默认开启，本机保存，即时生效。同一张牌的响应和结果原位更新，连续同目标出杀合并计数。高亮出牌者和目标，避开真人操作区。暂不做回合摘要和 AI 思路展示。
- **自动化**　固定场景、整局测试、CI、配对与夜跑强制极速，跳过新增展示等待。仍执行相同策略，真实时钟测量与冻结时钟复现分报。

| 持续开发线 | 负责范围 | 合并交接 |
| --- | --- | --- |
| ① PERF-01 | 规划器、计时钩子、超时安全回归 | 交付 100 ms 版和 20 ms 回退对照 |
| ② PACE-01 | 现有速度设置、中央文字条、展示等待、自动化极速入口 | 交付单机和联机节奏及零新增等待证据 |
| ③ EVAL-03 | 配对宿主、策略登记、漂移审计与先导 | 两项生产改动合入后复核最终宿主，保留证据供 V2.4 使用 |

三条线以 #337 合入为交接点。保留[原任务指令](AI-14-strategy.md#prompts)供复核，勿重复启动。收官版本只修复阻塞试玩的问题。遇到卡局、规则错误、信息泄漏或可复现的关键退化，先修复或回退，再单独评估发布。

集成回归 AI-10、17、18 共 69/71。AI-17 响应和弃牌动作正确但回调 p95 超过 5 ms，单独复测通过，整组性能仍未达标。普通与汉晋的 B1/B2 小样只用于诊断，胜率未决。试玩优先反馈低端机卡顿、出牌节奏、联机响应和异常选牌，保留局面、牌堆与操作顺序。

<a id="quality"></a>
## V2.4 怎样判断 AI 变好

1. **先看错在哪。** QUALITY-01 复用现有成绩单、机会评分和整局日志，先交付漏杀、漏救、无收益误伤的可复算基线。每项列出错误数、可判机会数、待审数和具体决策。规则错误和偷看暗牌优先阻断。
2. **再看谁经常吃亏。** 全席同版自对弈，按牌堆、势力与人数分别看错误率、存活和获胜。晋长期落后时先排查选将、人数、亮将和技能机会，再做同条件对照。不要为拉齐胜率给某个势力加分。
3. **最后看改动有没有副作用。** BANK-01、BANK-02 按基线缺口补正反例，AI-12G 合卷、搜索并独立复验。AI-12H 用换席对抗检查过度保守等退化。胜率持平仍可确认局部纠错，胜率上升不能抵消严重错误。

**第一批做到哪里停**　能从冻结清单重跑小样、复算三项分母、定位错误并解释势力差异的证据缺口，就交付基线。允许并行[收集反馈](playtest/README.md)。不等题库填满，不自动开始调参。公共问题交 Common AI，逐将问题交 SKILL-04，规则问题另查。

[每版复测协议](benchmark.md#quality)分开报告固定决策题、全席同版自对弈和新旧换席对抗。后两项完整评估各按 1000 局规划，样本不足时保留未决。三项都不按主机位输赢打分。

目标共 3000 道开发题，包括 V2.2 的 1000 道、八人至三人大局观 1000 道（含团队核心与救援 100、跨势力出桃 80）、连环与蓄爆 500 道、统领印与限定技 500 道。[人数分配、双牌堆和跨夜规则](AI-14-strategy.md)按母局去重，普通与汉晋应变分开判分。复核与最终留出另计。夜跑只保留实验候选，正式权重仍按 AI-12 单独评估。

## 第一阶段的标准 PR 检查

涉及 AI、武将技能或场景测试框架的 PR 自动运行 [`skill-ai` 固定场景回归](../test/README.md#3-技能及规则场景回归)。修复托管错误时，把复现用例与修复一起提交，覆盖应当发动和应当放弃的局面。在 `skills` 下给场景设置 `bots` 即可自动纳入。合并前检查运行结果，失败时按场景名复现。

这项检查复用现有技能测试。它与 [AI-02B](AI-02B-strategy.md) 的固定题和双人对局互补，后续多人对照和发布评估沿用[分阶段验收协议](benchmark.md)。

## PR 如何说明“有提升”

- 每次报告主指标、可复现输入、有效样本数、基线和候选结果、退化案例、性能和未测项。遵守 AGENTS.md 的公开维护范围，按晋势力长期记忆统计当前 238 名，不臣 45 名非晋与 19 名含晋分列。技能发动与被动效果分列。
- 前两阶段用具体验收题和小局数据描述改善范围。八人托管继续检查异常、卡局和兼容性。不能用跑通、覆盖率或单挑胜率断言八人整体更强。
- AI-02D 合并后，综合比较使用 Improved、Equivalent、Inconclusive、Regression 四种结论。规则和信息泄漏回归必须修复。AI-12 仅产出候选权重，启用另开评审。

本目录保留[原路线图 #157](https://github.com/WentaoHu/noname_guozhanai/pull/157) 的项目编号，将详细任务书拆成独立文件。新增入口、算法和参数均为计划，实际支持情况以合入的实现为准。
