# V2.3 第二轮集成验收

本轮合入 #315～333。集成试验先在独立工作树从 `ceb9c51ee` 合入四条分支端点，再与 main `ec4b86a81` 核对完整 Git 树 `5de5293908c29029fe6d2d4b317f10a827836c6e`。相同输入文件下复用这次构建，保留所有首次失败。环境为 Cloud Linux、Node 24.22.3、pnpm 10.32.1、Chromium 156.0.8078.79，构建和各轮验收串行。

| 线路 | 按依赖合入 | 集成关注点 |
| --- | --- | --- |
| 战略 | #315、316、320、326、330、332 | 意图、保留和规划在同一出牌入口的动作与耗时 |
| 支援 | #317、323、331 | 合法支付、移除后救援、仁德与驰援，复核共同使用的 board 和场景入口 |
| 评测 | #318、327、333 | 分歧和版本隔离，原先导的适用范围 |
| 夜跑 | #319、321、322、324、325、328、329 | 限定技回调、双堆适配、母局分卷、复算与晨报 |

## 本轮复测

```sh
node tests/guozhan/check-ai-architecture.mjs
node --test --test-concurrency=5 tests/guozhan/{ai07,ai07-properties,ai10,ai14,ai18,ai02d,ai12,ai-architecture,eval01,eval02,support,common-loop,common-pilot}.test.mjs tests/guozhan/loop3/*.test.mjs
pnpm build:web
node tests/guozhan/online-ai-scope.mjs
for name in AI-10 AI-16 AI-17 AI-18 AI-19 CommonSupport AI-14 AI-15; do
    node tests/guozhan/run.mjs "$name" --parallel 5
done
```

架构 163 个模块、单测 91/91、网页构建和联机回调作用域 815 项通过。

| 固定场景 | 首轮通过 / 执行 | 观察 |
| --- | --- | --- |
| AI-10 | 10/12 | 先拆藤甲再普杀 44.6 ms、横置队友避免误伤 28.1 ms，均超 20 ms 后回退。前者实际先拆后杀，后者实际选择普通杀，未造成传导友伤 |
| AI-16 | 11/11 | 含关闭回退与连续转向 |
| AI-17 | 24/26 | hold、respond 的动作断言成立，热身后 50 次测量的 p95 分别为 5.1、5.3 ms，超过 5 ms |
| AI-18 | 32/33 | finish 58.8 ms 超时，已算出的省酒选择未采用，回到原排序先酒后杀。击杀成功，多消耗一张酒 |
| AI-19 | 26/26 | 包括印牌和救援的实际支付 |
| CommonSupport | 11/11 | 仁德、驰援及溢出 |
| AI-14、14B | 32/32 | 局势、供牌与真人救援 |
| AI-15 | 48/48 | 制衡、跨势力出桃和藏将 |

合计首轮 194/199。用相同构建、原断言、HARNESS_TRACE=1 和 --parallel 5 分别按上述五个失败场景全名筛选，均通过（另含两次回退）。hold、respond 的 p95 分别为 1.9、0.4 ms。finish 用时 6.2 ms，直接出杀并保住酒。

按同样并发和原命令再次整组运行 AI-10、17、18。AI-10 为 9/12。保留藤甲酒火杀首次判断 67.3 ms，超时后先拆藤甲再酒火杀，目标四血降到两血，失去藤甲加伤。先拆藤甲再普杀 20.4 ms、双敌铁索火杀 31.6 ms 也触发回退，实际均按可接受序列行动。AI-17 为 24/26，respond 和 control 动作正确，回调 p95 分别为 6.4、25.6 ms。AI-18 为 33/33，finish 通过。三组复测共 66/71，不并入首轮分母。

**性能验收未通过。** 保留已合入能力及其回退入口。不能从单次动作或总通过数判定新旧性能差距。先复核原预算到期时已经计算的行动限制能否继续生效，独立测量实际调度和评分开销，再用相同负载复查。

`node tests/guozhan/loop3/check-decks.mjs test-results/v23-decks 5` 的五个应变窗口断言通过，普通和汉晋各执行四题，零权重各答对 3/4。两副 Q101 均选有明闪的一血目标，未取得预期伤害。三道限定技题均通过。这里只查当前构建的窗口与结算，不是完整题库复算。

`node tests/guozhan/dedicated/diagnostics-browser.mjs` 在集成树上通过，复核实时写入、客机手牌角标差异、竖屏导出与回放。

## 证据边界

- #327 [原联机作业](https://github.com/WentaoHu/noname_guozhanai/actions/runs/53178918397/job/164677903993)中主客机均结算 21 回合、零异常。其后独立的知己知彼界面检查在 `diagnostics-browser.mjs:79` 等待手牌对话框 30 秒超时。相同提交[复测](https://github.com/WentaoHu/noname_guozhanai/actions/runs/53178918397/job/164711776816)通过，根因未确定。
- 目前 [common-refs.mjs](../../tests/guozhan/common-refs.mjs) 固定历史宿主 `27818223`，新生产树 `3171d39f` 不符合该登记。保留拒绝未审宿主的保护，不将 #333 的 [352 局](../test/A0-B1-results.md)冒充 B2 对照。当前集成没有重新测量八人胜率、真人席永久替换或最终留出。真实时钟失败、同版漂移和盲评缺口交给 PERF-01、EVAL-03。
- [Loop 3.0](../test/loop3.md) 的小卷和已登记因素用于验证工具。预留编号、同题双堆执行及回退均不增加独立题数。BANK-01 与 BANK-02 补齐可达局面后再由 AI-12G 合卷，AI-12H 按新宿主验证。本轮未启用实验权重。
