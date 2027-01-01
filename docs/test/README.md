# 国战测试指南

[Common AI V2.2 五轮优化、1000 道题与晨报复算](common-loop.md)

[AI-02D 八人配对、Shadow、版本对照与离线重算](AI-02D.md)

[AI-12 离线调参、独立留出与发布评估](AI-12.md)

[AI-12B 本机夜跑与日报](AI-12B.md)

[AI-12C 分项成绩单](AI-12C.md)

[AI-12D 变体与盲评](AI-12D.md)

[AI-12E 开发集动作核验与预算](AI-12E.md)

[ARCH-02B 检查矩阵、分组实测和回退](arch-02b-results.md)

同一工作树连续复测前，先完成安装，再运行 `pnpm test:guozhan:prepare`。工作树、工具、锁文件或网页摘要变化时自动重建。需要多个目标时执行一次准备，再依次运行下列命令。浏览器读网页期间不要另起构建。单独的 `pnpm test:guozhan` 保留冷构建入口。

```sh
pnpm test:guozhan:prepare
node tests/guozhan/run.mjs AI-07- --parallel 5
node tests/guozhan/run.mjs AI-03 --parallel 5
node tests/guozhan/run.mjs hanjin-deck --parallel 5
```

同批八人局多目标验证示例

```sh
node tests/guozhan/auto.mjs 10 --deck hanjin --packs public-jin --seed 521 --observe --parallel 5 --verbose
node tests/guozhan/shared-report.mjs <结果目录> reveal
```

`--observe` 一次写出异常、将池、技能、明置、身份与响应六类结果。目录内的 `observed.json` 校验原始输入，`shared.json` 列每局位置。已有同批报告可直接重判。普通和关应变用 `--packs public`。在 `--packs public-jin` 时必须指定汉晋并开启应变。默认自动局、混合牌堆、策略配对和新增武将验收按下文的独立命令执行。


所有命令均在仓库根目录执行。整局托管用于发现游戏异常、卡局和技能发动覆盖盲区；技能场景测试用于验证具体规则与效果。

本机、Codex Cloud 和 CI 的 `auto.mjs`、`run.mjs`、`benchmark.mjs` 每次运行默认最多并发 5 个任务。总数不足 5 时只跑原定样本。`--verify-ai-repro` 仍先串行，再以 5 并发对照。两轮默认固定 AI-10 同步规划的预算时钟，保留真实耗时和场景超时。另加 `--wall-clock` 可复查真实负载下的回退差异。AI-03 的 3 与 5 对比实验保留两组参数。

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

## 联机托管

每个 PR 在「国战联机双端托管 1 局」中并行检查联机界面和一局完整托管。在 GitHub Actions 的「国战联机」运行页可下载 `guozhan-online-results` 双端报告，也可以手动触发复跑。同一 PR 推送新提交时会取消旧的联机检查。

在仓库根目录运行以下命令。脚本构建网页，用临时端口启动独立网页和大厅，完成一局后自动关闭。已有的 8080 网页和 8082 大厅可同时使用。

```powershell
pnpm test:guozhan:online
```

已有本次版本的 `dist/web` 时，可跳过构建。两端默认在本机回环地址上运行。用 `--host` 可以指定本机局域网地址。若已自行启动 `pnpm dev:lan` 和 8082 大厅，第三条命令会复用现有服务，在该大厅中按房间号入座。

```powershell
node tests/guozhan/online.mjs
node tests/guozhan/online.mjs --host 192.168.68.103
node tests/guozhan/online.mjs --host 192.168.68.103 --existing
```

国战联机 PR 会执行 [客机选择检查](../ai/skill-review/online-callbacks.md)。运行 `node tests/guozhan/online-ai-scope.mjs` 检查闭包。准备好网页后，依次运行 `node tests/guozhan/online-ai-decisions.mjs` 和 `node tests/guozhan/dedicated/online-tianxiang.mjs`。前者比较同一输入的收发评分与合法候选，后者在独立大厅复用 #292 的天香，另测持重、断粮、突袭和放逐。各场收到选择才切托管，检查客机异常、结果回包和房主结算。

联机地址页、大厅和等候房间都可直接返回主屏。联机快捷菜单复用新版国战设置，旧版选项位于「高级设置」。联机期间打开菜单不会暂停其他玩家的游戏。

运行 `node tests/guozhan/online.mjs --ui` 可单独验收联机界面。测试从 320×568 到 3840×2160 共 16 种视口，包含手机横竖屏、平板、桌面和超宽屏。检查关键按钮是否可见、可点击，走通从地址页、大厅和房间返回主屏的路径。失败截图与报告存放在同一个结果目录。

两个独立浏览器会话进入同一间八人国战房，使用汉晋应变、晋势力和已开放的普通分包。房主和客机分别开启托管，其他六席由电脑补齐。脚本核对房主收到的客机托管状态、实际出牌进度和双方结算。

已有构建时，`node tests/guozhan/online-errors.mjs` 可单独验证事件最后一步抛错后的处理和缺省鏖战音乐，不用等随机对局触发鏖战。

每局在 `test-results/online/<时间戳>-<随机后缀>/report.json` 中保存双端异常栈、事件链、最近事件、技能 ID、座位和耗时。联机由房主执行主要技能事件，客机通常只记录少量本地事件。异常后仍可推进时会继续收集到结算，最终以非零状态退出。断线、房主事件连续 90 秒无进展或整局超过 900 秒也会失败。可用 `--timeout 1200` 调整总时限。每次随机选将，按报告中的实际出场和技能记录判断覆盖范围。

## 2. 自动托管整局测试

### 常用指令

```powershell
# 默认跑 10 局：矢、弩、发、不臣·上
node tests/guozhan/auto.mjs

# 跑 30 局，显示实时进度
node tests/guozhan/auto.mjs 30 --verbose

# 跑 100 局，最多同时运行 4 局，空位立即补局
node tests/guozhan/auto.mjs 100 --parallel 5 --verbose
# 汉晋前 3 局开启应变，后 2 局关闭应变，共用 5 个并发位置
node tests/guozhan/auto.mjs 5 --deck hanjin --parallel 5 --no-adaptation-games 2 --stack-frames 500 --verbose

# 针对深层递归/栈溢出，保留 500 帧
node tests/guozhan/auto.mjs 5 --deck hanjin --stack-frames 500 --verbose

# package.json 中的等价快捷指令
pnpm test:guozhan:auto 30 --verbose
```

| 参数 | 含义 |
| --- | --- |
| 局数 | 正整数，默认 10 |
| `--packs` | 指定分包 ID，以英文逗号分隔，不加空格 |
| `--parallel` | 同时运行的对局上限，默认 5，空位立即补局。报告按原局号排序 |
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
node tests/guozhan/auto.mjs 50 --packs guozhan_default,guozhan_han,guozhan_bingqing_shi,guozhan_bingqing_nu,guozhan_bingqing_fa --parallel 5 --verbose
```

标准 + 分壁：

```powershell
node tests/guozhan/auto.mjs 30 --packs guozhan_default,guozhan_han,guozhan_fenbi --verbose
```

全公开维护将池：

```powershell
node tests/guozhan/auto.mjs 100 --packs guozhan_default,guozhan_han,guozhan_zhen,guozhan_shi,guozhan_bian,guozhan_quan,guozhan_fenbi,guozhan_bingqing_shi,guozhan_bingqing_nu,guozhan_bingqing_fa,guozhan_buchen_shang,guozhan_buchen_zhong,guozhan_buchen_xia --parallel 5 --verbose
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

# 武将 AI 回归。相关 PR 自动跑全部场景，本地可按关键词单独复测
node tests/guozhan/run.mjs --skill-ai
node tests/guozhan/run.mjs --skill-ai "除奸"

# 打印通过场景的事件追踪（PowerShell）
$env:HARNESS_TRACE = "1"
node tests/guozhan/run.mjs "程昱"
Remove-Item Env:HARNESS_TRACE
```

场景用例见 `tests/guozhan/skills/` 和 `tests/guozhan/rules/`。名称筛选是子字符串匹配，不是武将 ID。

[武将 AI 回归](../../.github/workflows/guozhan-skill-ai.yml)在 PR 改动引擎 AI、国战 AI、武将定义、技能或场景测试框架时运行所有武将托管场景。纯文档或素材改动跳过。运行器递归读取 `tests/guozhan/skills/**/*.test.mjs` 导出的 `scenarios`，以场景的 `bots` 设置识别托管用例。`true` 让一号位以外的角色托管，`"all"` 让所有座位托管。新增场景时让被测武将由引擎决策，并断言实际选人、用牌或结算结果。脚本场景仍由全量回归覆盖。

普通固定场景和 Skill AI 默认均为 5 个独立页面，场景结束就补下一个。进入国战后，每个武将技能 AI 场景最多等待 45 秒返回结果。没有匹配项或任一场景失败都会使检查失败。用日志里的场景名做单项复测，失败报告见 Actions 的 `guozhan-skill-ai-failures` 附件。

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
node tests/guozhan/auto.mjs 4 --packs guozhan_default,guozhan_han --deck normal --seed 521 --compare low-positive --parallel 5 --verbose
node tests/guozhan/auto.mjs 1 --packs guozhan_default,guozhan_han --deck hanjin --seed 521 --strategy baseline --trace-ai --verbose
node tests/guozhan/run.mjs "AI-02" --verify-ai-repro
node --test tests/guozhan/ai-report.test.mjs
```

`--compare` 要求偶数局，配对共享开局种子，逐座交换两套测试策略；缺失策略或没有真实调用证据时实验失败。baseline 保留原评分，low-positive 只用于检验注册、路由和日志，不代表改进策略。`--trace-ai` 开启详细候选及评分记录；关闭仍记录轻量动作序列和摘要。每批额外生成 `ai-report.json`，含构建指纹、浏览器、配置、开局、座位/version/调用统计、未知胜负、首个分歧与耗时。日志不是完整跨版本重放；现阶段只支持同构建同输入重跑。旧游戏报告和覆盖率统计不依赖这份文件。

验收时先执行 `pnpm build:web`，运行固定场景、旧覆盖率/汇总测试和三种牌堆各 5 局公开全池回归。使用新的结果目录执行 `node tests/guozhan/verify-ai-report.mjs <结果目录>` 验证两组换座实验。CI 对应 Guozhan AI-02 reproducibility。迁移核查与已知限制见 [AI-02 迁移影响报告](AI-02-migration.md)。

## 9. AI-02B 固定题与双人残局

在仓库根目录运行。首次使用先执行第 1 节的安装和网页构建。每局使用独立浏览器页面，默认并发 5，可用 `--parallel` 指定。结果存放在 `test-results/guozhan/benchmark-时间戳/benchmark.json`。

```powershell
node tests/guozhan/run.mjs "AI-02B"
node --test tests/guozhan/ai02b.test.mjs tests/guozhan/ai-report.test.mjs
node tests/guozhan/benchmark.mjs --mode fixed --seed 521
node tests/guozhan/benchmark.mjs --mode fixed --seed 521 --only 3
node tests/guozhan/benchmark.mjs --mode 1v1 --games 4 --seed 521 --aa
node tests/guozhan/benchmark.mjs --mode 1v1 --games 20 --seed 521
```

默认 `--strategy baseline --compare low-card`。baseline@1 沿用引擎评分。low-card@1 是独立注册的负对照，将选牌正分 s 映射到 1/(1+s)，检验能否发现漏杀。可显式指定 AI-02 的 low-positive@1 反排正分目标，单挑时可能只有一个目标。仅 `--aa` 允许两侧同策略。策略接收决策种类和引擎分值。布尔、控制选择沿用 AI-02 的原生回调，其计数单列。未注册策略直接报错。

**固定题** 每题由 A、B 分别控制第一席，各执行一次真实出牌阶段。按引擎用牌历史、死亡和留牌结果评分。第 1 至 6 题依次考酒杀、保留藤甲酒火杀、关张两杀、保留最后一闪、藤甲火杀和一血击杀。第 3 题接受普通杀和武圣转换杀的任一顺序。第 4 题自己一血，敌方四血且公开一张杀。判据为当前阶段结束时保留唯一的闪。开局用普通牌堆，移出预置手牌与装备对应的实体牌。固定题的敌方手牌观测只含张数和已公开牌。报告的两份初手摘要供离线配对。每个题号附可接受序列、实际动作、漏杀、失败原因、双方版本与 `rerun`。策略失分计入分母，测试框架失败时退出码为 1。

**双人残局** 使用普通国战明置敌对残局，固定 X 关羽张飞、Y 曹操郭嘉、1 号位先手，真实发牌每席四张，进入原生回合循环与结算。跳过八人选将。记录敌对态度、鏖战配置与最终状态。使用引擎配置，允许原生鏖战判定在回合开始前生效。两腿共用种子、将序和初手，每组按 XY 的 B/A、A/B，再按 YX 的 B/A、A/B 排列。报告按组内索引排列。总局数必须为正四倍数。单组复跑使用该组 seed 和 4 局，比较 `opening`、`actionSequence` 与 `ending`，计时独立。A/A 另要求同方向两腿动作摘要一致。任一腿异常、未知或摘要不符，整组剔除并返回非零。默认等待引擎结果 120000 毫秒，可用 `--timeout` 修改。

**统计口径** 每条记录含构建指纹、浏览器、分组、版本、分座生效次数、改分数、初手及牌序摘要和耗时。胜率按胜局除以有效席次，积分率按平局半分。先后手和 X/Y 各自给分母。A/A 同策略两席各记一次。伤害只计本人对敌造成的实际伤害。回合数按到达结束时机的个人回合计，消耗按使用和响应失去的实体材料计，每次按实体去重，另列弃置、杀被抵消和生存。零分母写 null。决策耗时包含测试记录开销。小样本用于核对实验流程。

选将和旧公式对照沿用冻结的独立输入，运行 `node --test tests/guozhan/draft-selection.test.mjs tests/guozhan/ai03-context.test.mjs tests/guozhan/ai03-pilot.test.mjs`。迁移与验收证据见 [AI-02B 迁移影响报告](AI-02B-migration.md)。

## 10. AI-02C 多人目标与协作

先按第 1 节构建。每对包含两局，共用种子、牌堆、固定初手、明置武将、关系、先手和座次。第一腿全席用 baseline@1，第二腿只把焦点席换成 low-positive@1。它反排合法目标的正分。只在测试页装配策略，生产 AI 的得失全部保留。每组循环移动物理座次，实际首动角色随定向窗口确定。选择回调收到引擎分值与决策类型，座位对照另用引擎当前候选的公开座号、技能或自己的牌。答案在浏览器结算后独立评分。

```powershell
node --test tests/guozhan/ai02c.test.mjs tests/guozhan/ai02b.test.mjs tests/guozhan/ai-report.test.mjs
node tests/guozhan/run.mjs "AI-02C"
node tests/guozhan/benchmark.mjs --mode 1v2 --games 6 --seed 521
node tests/guozhan/benchmark.mjs --mode 1v1v1 --games 6 --seed 521
node tests/guozhan/benchmark.mjs --mode 2v2 --games 6 --seed 521
node tests/guozhan/benchmark.mjs --mode 2v2 --games 12 --seed 521
node tests/guozhan/benchmark.mjs --mode 1v2 --games 6 --seed 521 --aa
```

`--games` 为正偶数，每两局一对。2v2 前三对测试可用的杀、可救与己方被乐，后三对依次改为翻面、无桃和敌方被乐。完整对照需 12 局。1v2 在确定减员与控制爆发之间交替。1v1v1 用相反的强弱开局检查临时合作。追加 `--aa` 时也核对动作摘要与结算。按行内 `rerun` 重跑，`--offset` 从零起按对跳过，保留原先的种子派生、题目和座次。

局面限于一轮内的指定出牌或响应窗口。杀的追击观察至第二次杀结算，仁德可继续观察紧邻张飞的出牌，救援由曹操实际使用万箭齐发触发。各窗口按原生距离、翻面和结算执行。到达 `window-limit` 只记截断，终局另存引擎结果。未设多人胜率。仅使用公开标准将，按主势力及多势力排除含晋版本。

同第 9 节目录下的 JSON 记录开局摘要、构建、浏览器、首动、座位分配、实际调用、改分次数、结算、耗时和重跑命令。任一腿异常、焦点无调用、关系或开局不符时整对排除。未行动的陪练允许零调用。每项报告触发数、合法机会、命中和比率，零分母为 null。转交要求同一张实体杀经仁德交付并攻击可达敌人，翻面对照要求保留。救援只计实际濒死且有合法桃的窗口。己方解乐和避免替敌解乐分列。题目失分保留在分母中，查看 `summary.policies[].misses` 和 `rows[].labels`。同一局面轮座复测的命中数只能用于核验评估流程。
