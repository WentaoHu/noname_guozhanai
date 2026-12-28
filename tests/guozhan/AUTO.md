# 矢弩发与不臣·上整局托管

在仓库根目录安装依赖后运行 pnpm build:web，然后执行 node tests/guozhan/auto.mjs 10。省略局数默认跑 10 局。已有与当前代码对应的 dist/web 时可直接复用。默认 Windows 使用 Edge，其他系统使用 Chrome，可用 HARNESS_BROWSER 指定 Playwright 的浏览器通道。

每局新开隔离页面。游戏使用原始国战入口，八人双将，开启矢、弩、发、不臣·上。晋将按引擎的将池限制标记为排除。选将前开启游戏内托管，我方和其余七个座位都由引擎随机选将。核对 16 张将牌均来自指定分包且无重复。使用游戏自身的随机选将、牌堆和结算。记录初始座次仅供排查，随机局不能凭座次精准重放。

每局结束或失败后写入 test-results/guozhan/时间戳/game-N.json。文件包含将面、最近 30 个事件、异常堆栈和结果。默认批次结束输出一次简报。需要实时进度时运行 node tests/guozhan/auto.mjs 10 --verbose。该参数会输出开局、选将完成、每约 10 秒的轮数/存活人数/事件数、首次异常和报告保存位置，最后仍输出汇总。有未结算局或脚本、控制台、弹窗异常时退出码为 1。浏览器资源加载错误单独计数，详情在各局报告内。

- finished 表示引擎进入 game.over 且完成结算入口调用。clean 统计正常结算且无脚本、控制台或弹窗异常的局数。
- exception 表示报错后连续 12 秒无新事件。stalled 表示连续 90 秒无新事件。timeout 表示托管超过 15 分钟。failed 包含启动和选将等错误。
- 一次批次按指定次数尝试。失败局保留记录，继续下一局。测试不会自动修改游戏源码。

每局 JSON 的 gameLog 记录游戏侧栏文字，cardHistory 记录使用牌、打出牌、技能及目标事件。可按 eventIndex 对照两份记录和 errors 中的最近出牌位置。卡牌信息包括牌名、花色、点数和实体牌，玩家信息包括座位、主副将 ID，另含目标和父事件。记录会随事件发送到测试进程，页面失去响应时保留已经收到的部分。

网页弹窗的「复制错误信息」全文保存在 exceptionStack 和 errors 中，类型为 gameReport，同时写入 game-N-stack.txt。浏览器原始异常保留在 pageerror，测试器自身异常保留在 runner。页面状态读取超过 30 秒时尝试暂停浏览器，捕获的现场栈保存在 frames。页面卡住时可能没有生成异常弹窗，也可能无法响应调试协议。

## 技能覆盖

标准与不臣三包的六局测试命令如下，每局仍为八人。默认串行，可用 --parallel 指定每组并行局数。各页使用独立浏览器上下文。

```sh
node tests/guozhan/auto.mjs 6 --parallel 6 --packs guozhan_default,guozhan_han,guozhan_buchen_shang,guozhan_buchen_zhong,guozhan_buchen_xia
```

逐局报告的 roster 保存分包名单，skills 按开局武将 ID、技能 ID 记录发动次数 uses 和事件来源 events。托管下可辨认的触发技费用或确认结果计入 offers，明确拒绝的次数计入 declines。未知机会用 null，持续修正、直接技的内部选择及主动技空过可能缺少对应事件。子技能按来源归并，同一事件中的同一技能只计一次。发动表示进入技能结算、使用或记录发动，不保证产生预期效果。

打开报告目录的 summary.html 查看表格。summary.json 的 coverage.rows 按武将列出出场局数 appearances，每个技能包含发动次数 uses、发动局数 games 和上述选择指标。汇总包括异常局停止前已采集的记录。合并同一将池的多批报告时，将输出目录和各批目录依次传给脚本。

```sh
node tests/guozhan/summary.mjs test-results/guozhan/merged test-results/guozhan/批次一 test-results/guozhan/批次二
```

## 新线程用量测量

构建完成后再记录额度，整批完成时立即复查。用脚本内部计时和一次汇总减少上下文。五小时与周额度均为账号共享的整数读数，跨重置点时不能直接相减。浏览器内的游戏 AI 在本机运行，脚本无需任何模型密钥。
