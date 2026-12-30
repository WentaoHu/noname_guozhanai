# 国战测试指南

所有命令均在仓库根目录执行。整局托管用于发现游戏异常、卡局和技能发动覆盖盲区；技能场景测试用于验证具体规则与效果。

## 1. 准备环境

建议使用 Node.js 24 或 25（最低 22.15，覆盖率汇总依赖该版本的模块加载接口）和 pnpm。首次克隆或依赖变更后安装：

```powershell
pnpm install --frozen-lockfile
```

PR 合并后更新主分支并重新构建网页：

```powershell
git switch main
git pull
git rev-parse HEAD
pnpm build:web
```

记录当前 commit SHA，后续只将同一版本的跑局结果用于当前版本验收。修改游戏源码后必须重新构建；只修改测试脚本时，可以复用与当前游戏源码一致的 `dist/web`。

Windows 默认使用 Edge，其他平台默认使用 Chrome。如果没有系统浏览器，可安装 Playwright Chromium：

```powershell
pnpm exec playwright-core install chromium
$env:HARNESS_BROWSER = "chromium"
```

macOS / Linux 使用 `export HARNESS_BROWSER=chromium`。正常情况下无需额外启动 Node.js 游戏服务器。

## 2. 自动托管整局测试

### 常用指令

```powershell
# 默认跑 10 局：矢、弩、发、不臣·上
node tests/guozhan/auto.mjs

# 跑 30 局，显示实时进度
node tests/guozhan/auto.mjs 30 --verbose

# 跑 100 局，每组并行 4 局
node tests/guozhan/auto.mjs 100 --parallel 4 --verbose

# 针对深层递归/栈溢出，保留 500 帧
node tests/guozhan/auto.mjs 5 --deck hanjin --stack-frames 500 --verbose

# package.json 中的等价快捷指令
pnpm test:guozhan:auto 30 --verbose
```

| 参数 | 含义 |
| --- | --- |
| 局数 | 正整数，默认 10 |
| `--packs` | 指定分包 ID，以英文逗号分隔，不加空格 |
| `--parallel` | 每组并行对局数，默认 1；按机器性能调节 |
| `--verbose` | 输出开局、选将、轮数、存活人数、异常和报告保存进度 |
| `--stack-frames` | JS 异常与调试器堆栈最大帧数，默认 100，可设 1–500 |

每局独立浏览器上下文、八人双将、引擎自动托管。出现异常不停止整个批次，保存失败局后继续；批次结束有未结算局或脚本、控制台、弹窗异常时退出码为 1。

### 按分包测试

标准包（含汉标准，两部分共享同一个引擎开关）：

```powershell
node tests/guozhan/auto.mjs 30 --packs guozhan_default,guozhan_han --verbose
```

阵势变权：

```powershell
node tests/guozhan/auto.mjs 30 --packs guozhan_zhen,guozhan_shi,guozhan_bian,guozhan_quan --verbose
```

矢弩发：

```powershell
node tests/guozhan/auto.mjs 30 --packs guozhan_bingqing_shi,guozhan_bingqing_nu,guozhan_bingqing_fa --verbose
```

不臣上、中、下：

```powershell
node tests/guozhan/auto.mjs 30 --packs guozhan_buchen_shang,guozhan_buchen_zhong,guozhan_buchen_xia --verbose
```

标准 + 矢弩发：

```powershell
node tests/guozhan/auto.mjs 50 --packs guozhan_default,guozhan_han,guozhan_bingqing_shi,guozhan_bingqing_nu,guozhan_bingqing_fa --parallel 4 --verbose
```

标准 + 分壁：

```powershell
node tests/guozhan/auto.mjs 30 --packs guozhan_default,guozhan_han,guozhan_fenbi --verbose
```

全公开维护将池：

```powershell
node tests/guozhan/auto.mjs 100 --packs guozhan_default,guozhan_han,guozhan_zhen,guozhan_shi,guozhan_bian,guozhan_quan,guozhan_fenbi,guozhan_bingqing_shi,guozhan_bingqing_nu,guozhan_bingqing_fa,guozhan_buchen_shang,guozhan_buchen_zhong,guozhan_buchen_xia --parallel 4 --verbose
```

当前维护分包 ID：

| 分包 | ID | 公开维护武将数（当前） |
| --- | --- | ---: |
| 标准 | `guozhan_default` | 60 |
| 汉标准 | `guozhan_han` | 15 |
| 阵 | `guozhan_zhen` | 10 |
| 势 | `guozhan_shi` | 10 |
| 变 | `guozhan_bian` | 10 |
| 权 | `guozhan_quan` | 10 |
| 分壁 | `guozhan_fenbi` | 5 |
| 矢 | `guozhan_bingqing_shi` | 10 |
| 弩 | `guozhan_bingqing_nu` | 10 |
| 发 | `guozhan_bingqing_fa` | 5 |
| 不臣·上 | `guozhan_buchen_shang` | 15 |
| 不臣·中 | `guozhan_buchen_zhong` | 15 |
| 不臣·下 | `guozhan_buchen_xia` | 15 |

整局模式固定八人双将，要求至少 16 名不同、可合法配对的武将。因此矢、弩、发、分壁、不臣单篇等小包应搭配其他包跑局；如果只想验证某个武将或技能，建议使用下一节的定向场景测试。以当前源码的公开将池为准，所有单晋及含晋双势力武将均排除，归档、特殊君主和野心家不属于常规覆盖率分母。

## 3. 技能及规则场景回归

场景测试使用预设武将、牌堆、决策和效果断言，适合在修复技能之后先验证具体行为。

```powershell
# 重新构建并运行全部国战技能和规则场景
pnpm test:guozhan

# 重新构建，只运行名称包含“程昱”的场景
pnpm test:guozhan "程昱"

# 已有对应版本的 dist/web，仅运行场景，不重新构建
pnpm test:guozhan:built
pnpm test:guozhan:built "程昱"

# 等价的直接入口；按场景名称筛选
node tests/guozhan/run.mjs "涉猎"
node tests/guozhan/run.mjs "涉猎" --stack-frames 500

# 打印通过场景的事件追踪（PowerShell）
$env:HARNESS_TRACE = "1"
node tests/guozhan/run.mjs "程昱"
Remove-Item Env:HARNESS_TRACE
```

场景用例见 `tests/guozhan/skills/` 和 `tests/guozhan/rules/`。名称筛选是子字符串匹配，不是武将 ID。

其他专项测试：

```powershell
# 将池、启用设置、立绘等专项（需要已构建 dist/web）
node tests/guozhan/roster.mjs

# 音频映射及发布资源检查（需要已构建 dist/web）
pnpm test:guozhan:audio
```

## 4. 查看整局测试结果

自动托管结束后，将结果写入 `test-results/guozhan/<时间戳>/`：

| 文件 | 用途 |
| --- | --- |
| `game-N.json` | 单局座次、状态、错误、出牌记录、技能发动及快照 |
| `game-N-stack.txt` | 兼容旧报告：优先游戏格式化报告，否则原始栈 |
| `game-N-raw-stack.txt` | 首个可用的原始 JS 堆栈，不被格式化报告覆盖 |
| `summary.json` | 该批次所有对局、异常与技能覆盖率汇总，供 Codex 分析 |
| `summary.html` | 可直接用浏览器打开，按分包、武将、技能状态筛选 |

优先检查 `summary.json` 中正常结束局数、异常局数、错误及覆盖率；出现异常时再交给 Codex 对应的 `game-N.json` 和堆栈文件。

`exceptionSnapshots` 保存前 10 次异常发生时同步复制的现场（事件编号、当前技能及父链、最近 30 个事件、座次、武将、体力、手牌、装备、判定牌和目标等）；`exceptionCount` 记录全部捕获次数。最后一次常规轮询的 `state` 不是异常现场。没有可用游戏状态时标明 unavailable，不从事后状态伪造。仅有卡死或格式化错误时不保证存在实时快照。定向场景失败报告写入 `test-results/guozhan/scenarios-时间戳/scenario-N.json`。

覆盖率的分母来自当前全部公开维护武将，而不只是本次指定的分包（当前为 190 名武将、340 个武将—技能组合、338 个全局去重技能 ID）。

| 技能状态 | 含义 |
| --- | --- |
| 有发动记录 | 至少有一次可记录的技能发动 |
| 有机会且零发动 | 已记录选择机会，但未发动 |
| 零发动 | 有效样本中发动次数为 0 |
| 缺少记录 | 有出场证据，但没有完整技能记录；无有效样本时 uses 为 null |
| 归属不明 | 例如主副将同技能，无法确定来源，不计作已覆盖 |
| 未出场 | 该武将在当前公开将池，但此次未参与测试 |

新报告在局中换入、移除、易位时更新技能归属；特别注意，技能有发动记录不代表效果或 AI 选择正确，纯被动修正等需要场景断言验证。

## 5. 跨批次汇总（可选）

常规测试不需要额外操作。每批跑完都会生成新的 `summary.json` 和 `summary.html`。

稳定版本完成多批次跑局后，如果需要看全局覆盖率，使用以下命令（将示例目录名替换为实际时间戳目录）：

```powershell
node tests/guozhan/summary.mjs test-results/guozhan/merged test-results/guozhan/批次一 test-results/guozhan/批次二
```

可以传入两个或更多目录，允许覆盖不同分包，无需启动浏览器或重新跑局。合并脚本读取各目录的原始 `game-N.json`，不是把多个 `summary.json` 简单拼接。输出目录中的 `summary.json` 和 `summary.html` 即合并结果。

**只将同一稳定 commit 的批次合并用于验收。** 修复异常或修改技能后，重新构建、重新跑局；旧版本报告仅作为历史调试线索。报告尚未自动记录或校验 Git commit SHA，请自行记录并确认版本一致。旧版聚合记录中换将归属无法可靠追溯，会标为未核验；旧报告复制到不同路径时需自行避免重复输入。

## 6. 覆盖率汇总器自身的测试

以下命令测试报告合并及技能归属记录器，不启动真实浏览器对局：

```powershell
node --test tests/guozhan/summary.test.mjs tests/guozhan/coverage.test.mjs tests/guozhan/diagnostics.test.mjs

# 需要构建 dist/web：验证真实浏览器的 100/500 帧与现场冻结
node tests/guozhan/diagnostics-browser.mjs
```

使用仓库自带的合成样例生成示范报告：

```powershell
node tests/guozhan/summary.mjs test-results/guozhan/synthetic-coverage tests/guozhan/fixtures/coverage/batch-a tests/guozhan/fixtures/coverage/batch-b
```

合成样例不是真实跑局结果，不可与实际测试报告混合。

## 7. 推荐验收顺序

1. 更新代码，记录 commit SHA，构建网页。
2. 对本次修改的武将或规则运行场景测试。
3. 对相关分包运行整局自动托管，查看异常与技能发动记录。
4. 修复异常后重新构建并重跑，不能用修复前数据证明新版本已通过。
5. 稳定版本需要长期覆盖率盘点时，再汇总同一版本的多个批次。

进一步阅读：[整局托管与覆盖率详细说明](../../tests/guozhan/AUTO.md) · [技能场景测试框架](../TEST_HARNESS_DESIGN.md) · [武将维护范围](../../AGENTS.md)。

## 8. AI-02：可复现实验与决策日志

默认 `auto.mjs` 行为和旧 `summary.json` 消费方式不变。实验必须显式开启，例如：

```powershell
node tests/guozhan/auto.mjs 4 --packs guozhan_default,guozhan_han --deck normal --seed 521 --compare low-positive --parallel 3 --verbose
node tests/guozhan/auto.mjs 1 --packs guozhan_default,guozhan_han --deck hanjin --seed 521 --strategy baseline --trace-ai --verbose
node tests/guozhan/run.mjs "AI-02" --verify-ai-repro
node --test tests/guozhan/ai-report.test.mjs
```

`--compare` 要求偶数局，配对共享开局种子，逐座交换两套测试策略；缺失策略或没有真实调用证据时实验失败。baseline 保留原评分，low-positive 只用于检验注册、路由和日志，不代表改进策略。`--trace-ai` 开启详细候选及评分记录；关闭仍记录轻量动作序列和摘要。每批额外生成 `ai-report.json`，含构建指纹、浏览器、配置、开局、座位/version/调用统计、未知胜负、首个分歧与耗时。日志不是完整跨版本重放；现阶段只支持同构建同输入重跑。旧游戏报告和覆盖率统计不依赖这份文件。

验收时先执行 `pnpm build:web`，运行固定场景、旧覆盖率/汇总测试和三种牌堆各 5 局公开全池回归。使用新的结果目录执行 `node tests/guozhan/verify-ai-report.mjs <结果目录>` 验证两组换座实验。CI 对应 Guozhan AI-02 reproducibility。迁移核查与已知限制见 [AI-02 迁移影响报告](AI-02-migration.md)。
