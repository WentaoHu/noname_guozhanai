# AI-12D 勇进与观星变体

本工具手动执行，无新增默认 PR 场景。准备完整 Git 历史和干净构建，先跑 [C 成绩单](AI-12C.md) 的单测即可复用其指标和输出。以下各条串行，Cloud 并发 5，本机 3。使用新目录，已有文件不会覆盖。

```sh
pnpm build:web
node tests/guozhan/variants.mjs --dir test-results/d1 --freeze
node tests/guozhan/variants.mjs --dir test-results/d1 --set dev --parallel 5
node tests/guozhan/run.mjs 凌统诸葛亮AI --parallel 5
node tests/guozhan/variants.mjs --dir test-results/d1 --set known --parallel 5
node tests/guozhan/variants.mjs --dir test-results/d1 --set practice --parallel 5
node tests/guozhan/variant-scorecard.mjs --dir test-results/d1 --set dev,known,practice --candidate after --out test-results/d1/post
node tests/guozhan/variant-scorecard.mjs --dir test-results/d1 --set dev,known,practice --candidate current --out test-results/d1/current
node tests/guozhan/variants.mjs --dir test-results/d1 --set dev --id Gorder-1 --parallel 5 --out test-results/d1/replay-Gorder-1
```

freeze.json 绑定构建、判据源码、题目、种子与策略摘要。before 从 61fe9caa8249dd344b5485e415bff018c2f4d5db 提取，after 从 4c7de127703504f4e44cdd4972484f703e44e656 提取。只加载固定 Git blob 中这两个技能的决策及内容，保留宿主注册、公共查询、响应和结算。current 使用构建内实现。不能推断历史整版表现。追踪勇进发动评分和观星内容调用，三臂各开新页。原始数据保留在本机。复算按事件重新提取机会，校验调用、可见局面、来源及记录摘要。只比较共同首窗，后续分支保留各自定位。

| 族 | 两种变化与判据 |
|---|---|
| Yopen | 交换暗将与其他人座位。公开双马与宝物移向己方不同空栏，顺序、受益人可不同。三件是本题任务，少搬只说明未完成指定目标 |
| Ysave | 一血、唯一藤甲，相邻魏将分别用黑桃杀、梅花杀。核对移入本人防具栏、藤甲抵消与剩余体力 |
| Yfriend | 队友仅赤兔，或的卢加宝物。无明确收益，保留限定技 |
| Yslot | 一血，敌方两件防具竞争唯一己方空栏。首件为八卦或白银，另有藤甲。占栏后合理停止 |
| Gorder | 兵乐两种顺序，按实际判定分别留梅花、红桃，同花色或后续摸牌顺序可不同 |
| Gextra | 正常摸牌后再插入一或两张，按实际抽取记录牌位，下家结果不归因 |
| Ghidden | 下家暗置，分别有兵或乐，不按真实身份判敌我 |
| Grejudge | 兵或乐，明置司马懿有改判可能，记录原牌与实判，不判对错 |

新增母题在 variant-cases.mjs 定义唯一 ID、族、独立不变量和动作，补反例和输入去重测试后用新目录重新冻结。每族必须整体在一个集合。dev 仅输出开发题。practice 是明确调用后打开的演练集，访问记入 access.jsonl，已公开的演练题永不作正式留出。known 沿用 #208 的场景断言，单独报告。手工审查只交 blind.json，隐藏版本、固定盐散列按技能最多抽 20 个分歧并交换左右，private-key.json 和原始记录留给组织者。先判左右、均可、均差或证据不足并记录理由，独立提交后再查键。未评保持待审。

## 59a7d0693 实测

冻结题集 dcbd8593253615eb3b5f4f7390dba83cb1ea881852c81a827a7587e5bb497104，见 test-results/d1。共 16 个变体 × 3 臂，48 个合法首窗，无无效题。原回归另跑 8/8，并以三臂另测 24 窗。单题 Gorder-1 三臂回放原始记录逐字节相同。没有新增 CI 场景。

| 题目 | 实测结果 |
|---|---|
| Yopen、Ysave、Yfriend、Yslot | 三版开发 6/6、演练 2/2。Ysave 两题均触发 tengjia3，凌统剩 1 血。Yslot-2 修复版将 1 席八卦移给 2 席，下一步仅余 3 → 1，停止 |
| Gorder | 三版各 2/2，第一题先红桃解乐再梅花解兵，反序题相反。余牌有分歧，均满足不变量 |
| Gextra、Ghidden、Grejudge | 6 个合法不可判首窗。额外摸牌按实际 1 或 2 张记录。Grejudge-1 修复版原顶梅花杀，鬼才换为黑桃杀，兵判 −2，不能归咎观星 |
| 已知 Y1–Y3 | 3/3 → 3/3，当前 3/3。Y2 三版均从 1 席向 2 席依次移动的卢、定澜夜明珠、赤兔。本宿主未复现少搬或空放 |
| 已知 G1–G5 | 2/5 → 5/5，当前 5/5。G2 无红桃，用无中垫乐改为黑桃杀垫乐，两者均梅花解兵，所得黑桃杀与桃变为无中与桃。G4 第三张红桃杀改梅花杀，G5 结束阶段第二张黑桃杀改桃。后两题只断言牌序，未执行下家判定 |

共同可判变体勇进 8/8（4 族），观星 2/8 可判（1 族），可判题均通过，未见新增失败。开发与演练在成绩单各自列示。每组新旧对照有 11 对分歧待审，不把样本重复相加。已知回归的新增通过不作独立泛化证据。见 post、current 下 scorecard.json、blind.json 和各题原始记录。

注入检查见 variants.test.mjs 及 skill-audit/audit.test.mjs。无收益空放报 wasted-limit，漏用报 missed-use，装备去向冲突报 settlement-conflict，可控顺序颠倒报 known-order。上述故障无漏报。单件获益、空栏耗尽、等价摸牌顺序与合理放弃无误报，插入摸牌和强制选择按未知处理。未测全池或独立人工偏好。
