# ARCH-01 · 公共 AI 全量迁移

[路线图](roadmap.md) · [任务清单](tasks.yaml) · [迁移规范](architecture.md#migration) · [测试指南](../test/README.md) · [复制执行指令](#sol)

**前置依赖**　必须等 AI-03 全部合入 main 后再开始。

## 当前问题与位置

AI-03 只在不臣下与分壁试点。其余包的局部 friend、enemy、自救与保牌判断可能重复实现同一能力。沿 apps/core/mode/guozhan/src/character/sort.js 和 pool.js 找公开定义，再从角色技能追到 skill/character/ 的入口、共用技能和分包 AI。以 AI-03 合入后的实际导出为准。

## 设计方案

建立逐包清单，每个 ID 关联实际技能、AI 回调、可见性和公共接口。先冻结旧选择和分项，再按语义迁移。一个共享技能只改一处，反向列出所有受影响 ID。复核试点两包，未试点包按标准、阵势变权、兵情篇、不臣拆小批次核对。保留原接口兼容层。

## 实现范围与非目标

只迁移当前已经存在且等价的公共能力。不要提前实现动态 Rank、身份概率、规划器或修改技能、权重、通用引擎。没有独立判断的武将也要记录。缺失能力须写明原路径、原因与接手任务，不得把它算成迁移成功。

## 测试与验收

按 75、40、5、25、45 分组核对 190 个公开 ID，不臣三包分别 15。所有当前可等价替换的调用完成迁移。每个改动包给出迁移前后同输入选择、分值和回退对照。如差异无法解释，保留原逻辑并报告。为后续 ARCH-02 保存可搜索的调用清单和例外原因。

| 情形 | 预期处理 |
| --- | --- |
| 同一武将的敌友判断可复用，但弃红牌有技能收益 | 迁移敌友查询，技能价值保留在包内，两个调用分别归类 |
| 目标身份未知 | 没有确认友方不能直接改写成确定敌人。比较旧语义，存在差异则保留特例并测试 |
| 同一个技能由多个公开 ID 引用 | 列全使用者，只计一次物理调用点，逐包验证 |
| 暗副将替换、不同观察者、换装后嵌套响应 | 同视角同输入结果一致，合法新增情报能生效，不复用过期缓存 |
| 无独立 AI 或已经经由引擎委托公共接口 | 给出调用链证据，不为凑数改文件 |
| 某包还没有需要的公共能力 | 登记缺口、复查任务和触发条件，未分类为零 |

**主要指标**　公开 ID 审计覆盖、兼容调用迁移率。区分公开武将 ID 与去重后的调用点。按共享规范交付证据，批量对局只验证兼容性。

<a id="sol"></a>

## Sol Prompt

```text
在 WentaoHu/noname_guozhanai 独立完成 ARCH-01「公共 AI 全量迁移」。必须等 AI-03 全部合入 main 后再开始。
先读 AGENTS.md、docs/ai/tasks.yaml、docs/ai/architecture.md、docs/ai/ARCH-01-migration.md 和 docs/test/README.md。核对 GitHub 合并证据、main 内容和在途分支，缺依赖则列出阻塞并停止。基于最新 origin/main 在主目录外开独立 worktree 和分支。只检查汉晋国战相关模块。按 group、doubleGroup 排除任何含晋武将和技能，跳过归档，不改公开范围。
AI-03 只在不臣下与分壁试点。其余包的局部 friend、enemy、自救与保牌判断可能重复实现同一能力。沿 apps/core/mode/guozhan/src/character/sort.js 和 pool.js 找公开定义，再从角色技能追到 skill/character/ 的入口、共用技能和分包 AI。以 AI-03 合入后的实际导出为准。
迁移责任　建立逐包清单，每个 ID 关联实际技能、AI 回调、可见性和公共接口。先冻结旧选择和分项，再按语义迁移。一个共享技能只改一处，反向列出所有受影响 ID。复核试点两包，未试点包按标准、阵势变权、兵情篇、不臣拆小批次核对。保留原接口兼容层。
只迁移当前已经存在且等价的公共能力。不要提前实现动态 Rank、身份概率、规划器或修改技能、权重、通用引擎。没有独立判断的武将也要记录。缺失能力须写明原路径、原因与接手任务，不得把它算成迁移成功。
1. 同一武将的敌友判断可复用，但弃红牌有技能收益 → 迁移敌友查询，技能价值保留在包内，两个调用分别归类
2. 目标身份未知 → 没有确认友方不能直接改写成确定敌人。比较旧语义，存在差异则保留特例并测试
3. 同一个技能由多个公开 ID 引用 → 列全使用者，只计一次物理调用点，逐包验证
4. 暗副将替换、不同观察者、换装后嵌套响应 → 同视角同输入结果一致，合法新增情报能生效，不复用过期缓存
5. 无独立 AI 或已经经由引擎委托公共接口 → 给出调用链证据，不为凑数改文件
6. 某包还没有需要的公共能力 → 登记缺口、复查任务和触发条件，未分类为零
按 75、40、5、25、45 分组核对 190 个公开 ID，不臣三包分别 15。所有当前可等价替换的调用完成迁移。每个改动包给出迁移前后同输入选择、分值和回退对照。如差异无法解释，保留原逻辑并报告。为后续 ARCH-02 保存可搜索的调用清单和例外原因。
PR 附迁移影响报告，列明扫描基线、分包与 ID、符号和路径、前后接口、分类数量、例外理由、缺口责任任务及回归证据。合并前同步 main，重查并行 PR 触及的相同调用。不得用覆盖次数替代行为验收。
依测试指南准备环境，在 worktree 根目录执行下列命令。另运行相关 Node 测试、现有分包场景和已合并的架构检查，记录实际命令与结果。核对 roster 输出时先过滤维护范围。
pnpm build:web
node tests/guozhan/roster.mjs
node tests/guozhan/auto.mjs 5 --packs guozhan_default,guozhan_han --verbose
node tests/guozhan/auto.mjs 5 --packs guozhan_zhen,guozhan_shi,guozhan_bian,guozhan_quan --verbose
node tests/guozhan/auto.mjs 5 --packs guozhan_default,guozhan_han,guozhan_fenbi --verbose
node tests/guozhan/auto.mjs 5 --packs guozhan_bingqing_shi,guozhan_bingqing_nu,guozhan_bingqing_fa --verbose
node tests/guozhan/auto.mjs 5 --packs guozhan_buchen_shang,guozhan_buchen_zhong,guozhan_buchen_xia --verbose
失败、未执行项和遗留风险如实报告。仅提交本任务变更与可复查清单，不提交原始对局产物。推送分支并向 main 开独立 PR，返回链接、结果和回退方式，不自行合并。
```
