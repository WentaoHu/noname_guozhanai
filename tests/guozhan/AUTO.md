# 矢弩发与不臣·上整局托管

在仓库根目录安装依赖后运行 pnpm build:web，然后执行 node tests/guozhan/auto.mjs 10。省略局数默认跑 10 局。已有与当前代码对应的 dist/web 时可直接复用。默认 Windows 使用 Edge，其他系统使用 Chrome，可用 HARNESS_BROWSER 指定 Playwright 的浏览器通道。

每局新开隔离页面。游戏使用原始国战入口，八人双将，开启矢、弩、发、不臣·上。含晋单势力和双势力武将按引擎的将池限制排除。选将前开启游戏内托管，我方和其余七个座位都由引擎随机选将。核对 16 张将牌均来自指定分包且无重复。使用游戏自身的随机选将、牌堆和结算。记录初始座次仅供排查，随机局不能凭座次精准重放。

每局结束或失败后写入 test-results/guozhan/时间戳/game-N.json。文件包含将面、最近 30 个事件、异常堆栈和结果。默认批次结束输出一次简报。需要实时进度时运行 node tests/guozhan/auto.mjs 10 --verbose。该参数会输出开局、选将完成、每约 10 秒的轮数/存活人数/事件数、首次异常和报告保存位置，最后仍输出汇总。有未结算局或脚本、控制台、弹窗异常时退出码为 1。浏览器资源加载错误单独计数，详情在各局报告内。

- finished 表示引擎进入 game.over 且完成结算入口调用。clean 统计正常结算且无脚本、控制台或弹窗异常的局数。
- exception 表示报错后连续 12 秒无新事件。stalled 表示连续 90 秒无新事件。timeout 表示托管超过 15 分钟。failed 包含启动和选将等错误。
- 一次批次按指定次数尝试。失败局保留记录，继续下一局。测试不会自动修改游戏源码。

每局 JSON 的 gameLog 记录游戏侧栏文字，cardHistory 记录使用牌、打出牌、技能及目标事件。可按 eventIndex 对照两份记录和 errors 中的最近出牌位置。卡牌信息包括牌名、花色、点数和实体牌，玩家信息包括座位、主副将 ID，另含目标和父事件。记录会随事件发送到测试进程，页面失去响应时保留已经收到的部分。

## 异常诊断

默认在浏览器载入游戏前设定 V8 的 Error.stackTraceLimit 为 100（不是增加 JS 调用栈实际容量）。可用 `--stack-frames` 指定 1–500 的整数，例如：

```sh
node tests/guozhan/auto.mjs 5 --deck hanjin --stack-frames 500 --verbose
node tests/guozhan/run.mjs hanjin-deck --stack-frames 500
```

每局报告独立记录：

- `stackFrames`：本局请求的最大帧数；浅层异常可能少于此值。
- `rawExceptionStack`：首个可用的原始 JS 栈，优先来自浏览器 Error 对象，无法取得时使用 Playwright 的 pageerror 栈。来源见 `rawStackSource`。另存 `game-N-raw-stack.txt`。
- `gameErrorReport`：游戏错误弹窗/事件的格式化文本（可能包含 sourcemap），可能晚于实际异常。兼容保留 `exceptionStack` 和 `game-N-stack.txt`，有格式化文本时为该文本，否则为原始堆栈。
- `exceptionCount` 与 `exceptionSnapshots`：浏览器 error、unhandledrejection 和定向场景 catch 的捕获次数与前 10 次现场。每条记录含异常类型、时间、消息、原始栈及实际帧数；`snapshot` 在异常监听回调内同步复制，包含当时的事件编号、轮/回合、正在结算的事件/技能及最多 30 层父事件、出牌者/来源/目标及牌、存活与阵亡玩家的座次/武将/体力/原始技能列表/手牌/装备/判定/扩展牌，以及最近 30 条事件。后续游戏推进不会修改已捕获的快照。牌区不可读取时为 null，未初始化或采集失败时 availability 为 unavailable。牌名等使用原始字段而非技能修正后的值，避免诊断再次触发同一递归。
- `state` 仍是最后一次常规轮询的状态，不是异常快照；卡死/崩溃可能无法取得 JS 异常。页面状态读取超过 30 秒时尝试暂停浏览器，`frames` 保存至多配置帧数的调试器现场栈。格式化报告单独出现时不伪造异常瞬间快照。资源加载错误不计入 JS 异常。

定向场景失败时，同样的诊断字段保存到 `test-results/guozhan/scenarios-时间戳/scenario-N.json`；异常或断言失败不再仅依赖控制台。测试器自身异常仍记录为 runner 或 runnerError。原始栈可能不足 100/500 帧（例如异常创建于其他 JS realm、引擎限制或错误对象没有栈）。配置不会使已经截断的历史报告恢复。

诊断自测（第二条需要最新构建和 Chromium）：

```sh
node --test tests/guozhan/diagnostics.test.mjs
node tests/guozhan/diagnostics-browser.mjs
```

浏览器自测触发真实 V8 栈溢出，验证 100/500 帧、异常后状态变化不会覆盖现场、Promise rejection 与格式化报告分离。

## 技能覆盖

标准与不臣三包的六局测试命令如下，每局仍为八人。默认串行，可用 --parallel 指定每组并行局数。各页使用独立浏览器上下文。

```sh
node tests/guozhan/auto.mjs 6 --parallel 6 --packs guozhan_default,guozhan_han,guozhan_buchen_shang,guozhan_buchen_zhong,guozhan_buchen_xia
```

逐局报告的 roster 保存分包名单，skills 按实际出现的武将 ID、技能 ID 记录发动次数 uses 和事件来源 events。新版 coverageVersion=2 在事件变化及快照时检查主副将，换入、移除、易位后更新归属；正在结算的原技能与已发出的费用选择保留原归属。若主副将同时持有同一技能且无法确定来源，不虚增任一武将的发动次数，而标记 ambiguous。reportId 唯一标识一局。托管下可辨认的触发技费用或确认结果计入 offers，明确拒绝的次数计入 declines。未知机会用 null，持续修正、直接技的内部选择及主动技空过可能缺少对应事件。子技能按来源归并，同一事件中的同一技能只计一次。发动表示进入技能结算、使用或记录发动，不保证产生预期效果。

打开报告目录的 summary.html 查看全公开维护将池的分包汇总和武将明细。即使部分分包未跑，也从当前源码获取完整分母，而不是依赖第一局的 roster。范围按 AGENTS.md 的标准、阵势变权、分壁、矢弩发、不臣三包，排除含晋、归档及特殊君主/野心家包。当前目录有 190 名武将、340 个武将—技能组合；以后分包调整时以当前源码为准。离线目录读取使用 Node.js 22.15+（仓库 CI 使用 24/25），不需浏览器、构建产物或依赖安装。

summary.json 的 coverage.rows 按武将 ID 去重，按武将 ID 和技能 ID 组合统计；全局唯一技能 ID 另有独立指标。出场局数 appearances 包含局中换入，initial 为开局已有，replacementOnly 为仅在局中出场（按局去重）。sampled 为该武将所有配置技能均有有效记录的局数。技能的 sampled/missing 是各自有效/缺少记录的局数。没有有效样本时 uses=null；已观测但零发动才为 0。部分缺少记录时仍保留已知的次数和标识。机会未知仍为 null；归属不明不算覆盖。发动记录不是技能效果正确性验证，纯 mod 等被动效果需要场景测试。

旧报告兼容合并，旧 cardHistory 可补充换入出场证据，但原按开局绑定的技能聚合不能可靠反推换将归属；旧版次数会标注未核验，单列新版记录覆盖数。旧版本中已移除/更名的技能不计入当前分母，记录在 historicalRemovedSkills 中供核对。异常局已保存的样本保留，不因缺 roster 或 skills 拒绝整个批次。重复输入同一路径或新版 reportId 防重复累计；旧报告复制到不同路径没有可靠唯一 ID，需要自行避免重复输入。标准与汉标准是同一个引擎开关，指定任意一个会同时纳入两部分。

跨包合并时，将输出目录和各批目录依次传给脚本，可任意选择不同包及报告版本。

```sh
node tests/guozhan/summary.mjs test-results/guozhan/merged test-results/guozhan/批次一 test-results/guozhan/批次二
```

离线合成测试（不会启动真实对局）：

```sh
node --test tests/guozhan/summary.test.mjs tests/guozhan/coverage.test.mjs
node tests/guozhan/summary.mjs test-results/guozhan/synthetic-coverage tests/guozhan/fixtures/coverage/batch-a tests/guozhan/fixtures/coverage/batch-b
```

fixtures 中的三份 game-N.json 都明确标为 synthetic，仅验证合并、状态和归属口径，不代表引擎实际跑局结果。合并器禁止合成数据与真实报告混合。

## 新线程用量测量

构建完成后再记录额度，整批完成时立即复查。用脚本内部计时和一次汇总减少上下文。五小时与周额度均为账号共享的整数读数，跨重置点时不能直接相减。浏览器内的游戏 AI 在本机运行，脚本无需任何模型密钥。
