# AI-12C 分项成绩单

离线比较一次冻结的同宿主实验。工具只读输入。先按 [准备说明](README.md) 构建干净提交，浏览器版本用本机实际值。冻结后不换代码、不改命令。以下按 Cloud 并发 5，本机改 3。路径相对于仓库根，输出须用新目录。

```sh
mkdir -p test-results/card
node tests/guozhan/scorecard-freeze.mjs --baseline low-card --candidate baseline --browser 156.0.8078.79 --parallel 5 --seed 521 --experiment "$RUN" --observe "$AUTO" --out test-results/card/scope.json
# 按打印顺序执行六条命令，保留各自的 benchmark.json 路径
node tests/guozhan/scorecard.mjs --baseline low-card --candidate baseline --manifest test-results/card/scope.json --out test-results/card/result "$FIXED" "$DUEL" "$TWO" "$THREE" "$TEAM" "$MIXED"
```

可省略 --experiment 和 --observe。两者分别接 AI-12 实验目录、auto --observe 目录，独立保存来源版本。无需 nightly。用 --modes fixed,2v2 等缩小预先声明的范围。A/A 指定相同策略并排除引擎不支持 A/A 的 fixed。负对照 low-card@1 反排正分牌，baseline@1 使用原引擎评分。版本名称按 A、B 顺序解释。此对照衡量评测工具能否发现已知弱点。

## 历史兼容性

| 修订 | 可确认范围 | 限制 |
|---|---|---|
| ai-v1.0.0 · 804fe240d0653650acd8b722fa6b16513bf56c8a | #163，普通公开 190，auto 与 run | 无版本决策报告、benchmark、同宿主 scoreTarget 适配器 |
| ai-v1.5.0 · c5f1b9549114bf01b50633d36dfd593374a0b6d8 | #181，普通公开 190，有 AI-02、fixed 和 1v1 | 无当前多人、配对、调参和 scoreTarget 模块。题目执行器、策略日志已变 |
| 实验 main · a8fe519c8887aa352208400c2bf6cf3ee6493f77 | L0 至 L4、调参，普通 190，汉晋应变含晋 238 | 仅比较同构建、同规则、同观察者、同将池和输入。禁止跨版本拼接 |

核对 `git ls-remote origin 'refs/tags/ai-v1.*'`、`git ls-tree -r TAG tests/guozhan` 和 `git show TAG:tests/guozhan/benchmark.mjs`。两个标签均不在 paired-refs 的审核模块范围。历史整体成绩未知。首份 scope 记录实验提交与实际浏览器，不自动追踪 main。

## 复算与扩展

用输出的 manifest.json 替换 --manifest，更换 --out，按 scorecard.json 中 sources 的键传原始文件。sources 保存内容摘要。缺失或越界列 excluded，缺腿、单侧题、版本或题目不匹配列 coverage.issues。重复文件去重，同模式冲突拒绝。L0 对实际行为按冻结答案重判，增退都列，不给区间。L1 每四局一组，L2/L3 每两局只替换焦点，按合法机会分别统计。L4 从 manifest 与原腿重建，沿用 AI-02D 结论。AI-12 单独复算，不把排名和八人对照混用。普通托管单列稳定、覆盖、超时和延迟。

新增指标用 metric(id, rows, options)，行内 A/B 分别填写分子 value 和合法分母 n，cluster 为独立种子或母题族，example 保留局号、席位、重放入口。错误率指定 lower，原差仍为 B−A。随机项按组重抽 10000 次，区间按协议方向判定，少于 50 组不推断，零机会不记通过。按机制分列，不加权合成总分。安全证据缺失时按 [AI-12 复核协议](AI-12.md) 补判。

## 首份实测基线

提交 dcdbe1914，Chromium 156.0.8078.79，Cloud 并发 5，普通牌堆，seed 521。scope 摘要见 scorecard.json 的 freeze，原始输出位于 test-results/card/verified。先前 570a790d9 的网页提交未同步，首轮固定 12 窗、单挑 4 局、小局 20 窗另存，八人入口拒绝，未计入。已在冻结入口提前拦截，重新构建后按原参数全跑。

- L0 同 6 题共 12 窗，4/6 → 6/6，无退化。第 1 题单杀留下 1 血 → 酒杀击杀。第 2 题先火杀再过拆 → 酒火杀击杀。可验证漏杀 2/5 → 0/5。
- L1 仅 1 组 4 局，3/4 → 1/4。L2 两模式各 4 窗，1v2 目标命中 1/2 → 2/2，追击只有 B 见到且未命中，列 oneSided。1v1v1 两侧均 2/2。L3 共 12 窗，转交 2/2、救援 1/1、解乐 1/1、不帮敌解乐 1/1，两侧相同。
- L4 mixed 1 对，双方 3/8，差 0。查 paired-2027-01-01T04-45-53.105Z 两腿第 1 组 8 席决策 10，腿 0 选择梅花 3 知己知彼，腿 1 未选。改动不能推断胜率。AI-12 独立留出 1 组，保留基线。托管 2 局覆盖 32/238，未启用详细计时。
