# 八人国战配对对照与 Shadow 使用指南

本页的命令在仓库根目录依次运行。先冻结题目、版本、样本量和阈值。下面按 Codex Cloud 写出并发 5，本机把 `--parallel 5`、`--test-concurrency=5` 分别换成 3。保留专项串行复现流程。构建结束才能启动浏览器，每条验收命令完成再开始下一条。首次安装和浏览器设置见[测试指南](README.md)。整批配对仅按需运行。

[迁移影响、实测数据与例外](AI-02D-migration.md)

## 快速检查

```sh
pnpm test:guozhan:prepare
node --test --test-concurrency=5 tests/guozhan/ai02d.test.mjs tests/guozhan/ai-report.test.mjs tests/guozhan/ai02b.test.mjs tests/guozhan/ai02c.test.mjs
node tests/guozhan/run.mjs AI-02D --parallel 5
node tests/guozhan/benchmark.mjs --mode focal --games 2 --seed 521 --aa --parallel 5
node tests/guozhan/benchmark.mjs --mode focal --games 20 --seed 521 --parallel 5
node tests/guozhan/benchmark.mjs --mode mixed --games 20 --seed 521 --parallel 5
```

- `--games` 是正偶数局数。20 局只有 10 对，适合验证流程。每局用独立浏览器上下文和真实八人托管入口，省去动画等待与绘制，保留引擎选将、发牌、技能和胜负结算。进程复用网页脚本字节。每个新工作树先 prepare 一次，切换提交、改游戏或依赖后重新准备。
- A 是 `--strategy baseline`，B 默认是 `--compare low-positive`。前者保留引擎分值，后者反排正分目标。另可试 `low-card` 反排正分选牌。两者都是负对照。只有 `--aa` 允许同一实现。A/A 检查两腿动作摘要、剩余牌序和终局，发生漂移时查组内原始记录。
- focal 第一腿全 A，第二腿只换焦点为 B。按组号在物理座位 1 至 8 轮换。mixed 从八席中按种子无放回抽四席给 B，第二腿八席全交换。策略分队与真实势力无关。每组独立确定先手。用 `--offset 4 --games 2` 取第 5 对，保持原始起始种子。默认单局上限 180000 毫秒，可预设 `--timeout`。
- 默认局内实验核对完整主副将、身份选择、初始体力、各席候选、开放势力、先手、初手与牌序摘要。选将实验固定候选和外生输入，允许组合与初始资源自然变化，局内全席回到原生策略。两种实验均不强制分歧后继续同牌。

### 计时与复现

AI-10 在真实负载下可能触及规划时限（[PERF-01](../ai/PERF-01-results.md) 后默认 100 ms，历史宿主 20 ms），导致完全相同的策略和随机输入走不同分支。配对页默认 `plannerClock=frozen`，在每次同步规划的预算判断中固定起始时刻，保留原搜索深度和候选上限。实际决策、规划、Shadow 耗时和整局超时仍用真实时钟。此模式衡量固定搜索条件下的策略。另用 `--wall-clock` 做真实超时回退和负载复测，分开报告。A/A 出现实际动作、终局或余牌摘要漂移时，整对按 `aa-mismatch` 排除。若两腿所有席位都未改分，动作、余牌或终局却不同，程序按 `unexplained-drift` 排除。查 `groups[].drift` 和两腿原始候选，局部按钮编号会随候选改变。生产游戏、托管与普通固定场景仍使用真实时钟。

```sh
node tests/guozhan/run.mjs AI-02 --verify-ai-repro
node tests/guozhan/run.mjs AI-02 --verify-ai-repro --wall-clock
node tests/guozhan/benchmark.mjs --mode focal --games 2 --aa --wall-clock --seed 521 --parallel 5
node tests/guozhan/auto.mjs 5 --packs guozhan_default,guozhan_han --deck hanjin --seed 521 --fast --parallel 5 --verbose
```

前两条是复现专项，保留原协议先串行再五并发，不能额外指定普通并发参数。第一条与 PR 检查相同，默认固定 AI-10 的同步规划预算，兼容原有显式参数 `--freeze-planner-clock`。第二条恢复真实时钟，用于排查负载引起的超时回退。两次都按索引严格比较原题的结果和动作摘要，分别报告。两种时钟选项互斥。

`auto.mjs --fast` 仅在本次手动托管跳过动画等待和绘制，仍按原生时钟执行策略。默认托管不变。慢速 Cloud 启动页可在运行固定场景前设置环境变量 `HARNESS_SPLASH_TIMEOUT_MS=60000`，它仅控制启动页点击等待。旧版 L1 长局可加 `--timeout 300000`，避免网页在对局完成前触发加载保护。长局可在跑批前指定 `--timeout 600000`，重跑命令会带上原值。

## 新旧版本比较

下面比较两个已审核的真实 `scoreTarget` 实现。旧版不确定击杀使用固定概率，新版按当时可见信息估计的无人响应概率修正。宿主规则、合法目标和其他策略保持相同。先做小批流程检查，再用预注册的独立样本评估。命令需要本地有这两个提交对象。

```sh
node tests/guozhan/benchmark.mjs --mode mixed --baseline 8f8cf08a24502c562e954b6755b21db1e7ffd16f --candidate 0b7edfde0d645c60f2e845a2cb758a9f1e27b78f --games 20 --seed 521 --deck hanjin --packs public-jin --parallel 5
node tests/guozhan/benchmark.mjs --mode focal --stage draft --strategy draft-base --compare baseline --games 20 --seed 521 --parallel 5
```

第一条只替换 Basic 评分中与 AI-07 投影完全一致的选敌分。技能额外加分和 AI-10 规划优先级保持不变。查看 `totals.A.projections` 和 `totals.B.projections` 确认真实触发，另看 `changed` 改分数。结论限于此组件，不能推广到两个提交的全部 AI。第二条用当前合法组合及主副顺序，将扣除位置和协同分的试验公式与完整公式配对，复用同一次 softmax 抽样。

`--baseline` 和 `--candidate` 同时提供，启动时解析成完整 SHA。只装载 [paired-refs.mjs](../../tests/guozhan/paired-refs.mjs) 中审核过的独立纯函数文件，按 Git blob 校验。未知版本、同实现异标签、选将和局内接口混用会报错。接入新版本时先查纯函数依赖、输入结构和信息边界，补同输入正反例，再登记 blob。带技能副作用的旧实现只能在隔离构建中另做固定题，不支持任意提交全量混战。

### 实跑示例

以下是势备牌堆的单对流程检查。在宿主 `90b355d78` 上，A、B 各有 36 次选敌投影实际重算。A 在 5 次评分中改变原分，616 个排序窗口都没有改变首选，两侧各有 3/8 席胜出。结论为 **Inconclusive**。分数改变未必改变动作，单对相同胜席数也不足以判定等效。

```sh
node tests/guozhan/benchmark.mjs --mode mixed --games 2 --seed 521 --deck hanjin_shibei --baseline 8f8cf08a24502c562e954b6755b21db1e7ffd16f --candidate 0b7edfde0d645c60f2e845a2cb758a9f1e27b78f --timeout 600000 --parallel 5
```

## 将池与分组

```sh
node tests/guozhan/benchmark.mjs --mode focal --games 20 --seed 521 --deck hanjin_shibei --parallel 5
node tests/guozhan/benchmark.mjs --mode focal --games 20 --seed 521 --deck hanjin --packs public-jin --parallel 5
node tests/guozhan/benchmark.mjs --mode focal --games 20 --seed 521 --deck hanjin --no-adaptation --parallel 5
```

将 `focal` 换成 `mixed` 分别复跑。不同牌堆、开关、模式和阶段独立报告。默认 `normal` 和 `--packs public`。公共名单取自当前维护分包，未开晋时排除单晋和含晋多势力，共 190 名。只有汉晋应变配合显式 `public-jin` 才开晋及对应分包，238 名包含 48 名含晋武将。引擎按局抽取实际开放势力，将池大小与出场数分开。每腿都检查实际牌堆、牌数、标签和模式。

## 阅读与复算

目录为 `test-results/guozhan/paired-时间戳/`。启动前写 `manifest.json`，每腿写 `leg-组号-腿号.json`，汇总在 `benchmark.json`。原始文件含离线核对信息，不能传给策略。以下命令把目录路径替换为控制台打印的实际路径。

```sh
node tests/guozhan/paired-replay.mjs "test-results/guozhan/paired-时间戳" > replay.json
```

重算只读取指定清单和对应原始记录。缺腿、坏文件、超时、异常、未知终局、版本或开局不符整对排除，退出码非零。查 `summary.groups[].failures`、`reason`、`legs[].file` 和 `rerun`。故障重跑用于排查，不把新腿拼回旧组。旧 auto、L0～L3 和其他协议结果缺少相同清单，不能并入。SKILL-03 按组号、腿、回合、座位、决策编号回看分歧。AI-12 按种子整组隔离调参集和留出集。

1. 先看 `validPairs`、`complete`、`missing`、`reasons` 和实际版本调用。局内只计有效 Basic 评分，选将只计选将回调。混编中先阵亡而无机会的席位保留胜负，两种策略每腿均须有实际调用。原生布尔和控制回调不计适配器调用。
2. 查看 `groups[].divergence` 的首个实际分歧。默认同时运行 Shadow，可用 `--no-shadow` 关闭。原回调只执行一次，两个纯策略分别获得可见候选和相同随机状态的副本。每次排序比较首选，最终动作仍由主线执行。多选、强制选择及末次符号检查不能从排名直接推断。查看 `legs[].shadow.examples` 和 `errors`，原始 `decisions` 含分项、实际动作与时长。分歧本身没有优劣标签。
3. `totals`、`bySeat`、`byFirst` 和 `byFaction` 列分母。焦点只取该席，混编按同一座位跨腿作差后在组内平均。阵亡席沿用引擎最终同盟归属，胜 1、平 0.5、负 0。明置按结算前实际明置事件计，救援按他人回复使濒死者脱离濒死计。按当时公开关系分出对敌伤害、待复核友伤和未知伤害。每牌按使用或响应损失的实体牌去重，弃牌另列，每回合按完整个人回合计。零分母输出 null。性能看主决策 p50、p95，影子耗时另记。概率按冻结的身份、持闪、出闪分别校准。
4. 漏杀、漏救、无收益误伤需要独立标注的合法机会，先查 L0～L3 正反例。未出闪不代表无闪。不得把覆盖次数、被迫伤害或有收益配合当作错误率。明细和分层仅供复核。
5. 主指标为 `delta`，即 B 减 A 的配对得分。固定随机源按独立种子组重采样 10000 次，报告 95% 百分位区间。比率每次重算分子分母。硬门槛为 B 决策 p95 超过 100 ms。少于 50 个有效组、缺失超过 5%、两腿缺失率差超过 2 个百分点或策略无法核实，保守报告 Inconclusive。可靠区间上界低于 −2 个百分点或触及硬门槛为 Regression。保护检查通过后，下界超过 2 个百分点为 Improved，区间完全落在 ±1 个百分点内为 Equivalent，其余为 Inconclusive。请事先按目标精度设计样本量，禁止边看结果边停止。
