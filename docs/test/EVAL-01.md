# EVAL-01 同宿主 Common AI

主线 `ceb9c51ee`，引擎、牌堆、将池、缔盟修复、难度和 AI-10 均相同。实验从 gameDraw 的物理座次开始，选将不分版本。八人托管逐席验证 bot 归属。普通用 public 190，汉晋应变显式 public-jin 238。禁用晋或应变时不开放含晋将。沿用 [AI-02D](AI-02D.md) 的两腿与开局审计，阵营和策略分配分别记账。

```sh
pnpm test:guozhan:prepare
node --test --test-concurrency=5 tests/guozhan/{eval01,ai02d,ai14,ai02b,ai02c,ai-report}.test.mjs
node tests/guozhan/common-probes.mjs --parallel 5
node tests/guozhan/benchmark.mjs --mode mixed --games 4 --seed 280002 --strategy A0 --compare B1 --timeout 600000 --parallel 5
node tests/guozhan/benchmark.mjs --mode focal --games 4 --seed 280002 --strategy A0 --compare B1 --timeout 600000 --parallel 5 --deck hanjin --packs public-jin
node tests/guozhan/paired-replay.mjs test-results/guozhan/paired-时间戳
```

另交换上面两项的牌堆。自检用 `--strategy A0 --aa` 或 `--strategy B1 --aa`。旧 `--baseline SHA --candidate SHA` 仍只切换 scoreTarget。两套参数互斥。整套禁止 Shadow，不能重放技能。无历史对象须先取完整 Git 历史。

## 实际入口与回退

同宿主 A0 直接装载 `d13a8eddd` 受审的 board、focus、revealBoard 原文件。仁德、统领、求桃新增入口返回原生继续执行所需的 false 或 undefined，保留 relayLastSha 等下游。B1 调用 `b58d7d8ce` 的 AI-14、14B、15（含 field、team、balance）。同一页面各执行一次请求的回调。只对测试页加载的模块加包装。登记表锁 apps/core 树及三个历史 blob，发现新宿主一律拒绝，须复核后来新增的模块并对两套旧组合明确关闭后再登记。禁止给任意提交加载权限。

按当前同步决策上下文路由嵌套估值，直接入口按 viewer、giver、救援者、印牌者或明置者路由。稳定保存开局席位，死亡后不重排。每腿 common.seats 记录 requested、五入口的 actual / calls / applied、模型与决策席不同次数及局势、制衡、双杀、乐不思蜀计数。0 次即未观察到入口，actual 为 null，不能当作拒绝。applied 是回调给出结果，不能替代合法机会、真实选择或收益。异常和内部回退另查 errors。Basic 的总分沿用引擎返回值，不能用旧适配器 changed 推断整套有无作用。阶段一仅审计路由，整套比较关闭正向判定，首次因果分歧另见 EVAL-02。

| 同输入托管 | A0 与同宿主关闭 | B1 |
| --- | --- | --- |
| 331 前座连弩 | 攻后座 | 转火前座并伤害 |
| 濒死空手 AI 队友，救援者一血且面对公开决斗 | 出桃 | 留桃 |
| 真人负一血，后家尚能接救 | 拒绝，后家不足 | 接力救回 |
| 印无懈须失去未用涅槃 | 支付 | 保留庞统 |
| 仁德最后红闪转杀 | 不交，一杀 | 交牌，两杀击杀 |
| 431 第三方有公开反杀 | 未救 | 跨势力出桃且反杀 |
| 332 暗将无进攻牌 | 亮将 | 保留暗将 |
| 321 牵制者可动 | 击杀牵制者 | 留其制衡并伤害另一方 |

以上 8 组 24 次，Cloud 并发 5，seed 521。每组复用原场景断言，并逐席比较 A0 与关闭后的状态、用牌目标和牌堆，8/8 一致。只支持这些输入的等价性。真人为指定归属场景，未复核网络生命周期。无真实局胜负结论。

迁移按评测入口计 8 项。复用分组、开局、离线复算三项，迁移登记、路由、观测、验证四项，单评分 Shadow 保留一项。无需迁移、缺口、未分类各零。生产迁移不适用。停用时不指定 A0/B1，网页无注入，生产源和权重不变。

## 流程实测

上述 39 项 Node 回归通过，架构扫描通过。普通和汉晋应变各跑 mixed、focal 各 2 对，seed 280002，四批各 2/2 核验通过，16 腿离线复算一致。沿用同种子只验流程，不累加样本。另用 seed 521 对旧宿主第 5～8 对作 A/A，4/4 一致，不能据此排除历史漂移。
