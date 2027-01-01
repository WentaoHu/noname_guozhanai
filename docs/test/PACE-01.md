# PACE-01 国战出牌节奏验收

父提交 `13958a80d`（#335）。在「显示与操作」或对局「操作设置」里使用原有的「电脑出牌间隔」。表内是动作可见到允许继续的最短时间，单位为毫秒。动画、结算或等待玩家已用掉的时间不再追加。

| 档位 | 普通牌 | 主动技、明置、救援 | 同目标连续出杀 |
| --- | ---: | ---: | ---: |
| 慢速 | 1200 | 1800 | 900 |
| 标准（新用户默认） | 800 | 1200 | 600 |
| 快速 | 400 | 600 | 300 |
| 极速 | 0 | 0 | 0 |

旧选项保留原值和入口。`off` 跟随游戏速度，`short/medium/long` 仅在出牌阶段一次选择结算后额外等待 500/1000/2000 毫秒。恢复旧节奏可选回原档并关闭「显示中央文字条」。它默认开启，开关只写本机配置。关闭时仍显示出牌者金色轮廓、攻击和支援目标的红绿轮廓，保留原指线与出牌提示。

国战的完整文字记录在「☰ → 记录」中查看。牌桌不再叠放历史记录，即使旧存档选过「历史记录栏 → 居中」也无需更改设置。关闭中央文字条不会影响记录的保存或查看。

## 验收方法

在同一工作树串行执行。录屏需要 Playwright 的 FFmpeg，省略 `--record` 可只跑断言。

```sh
node --test --test-concurrency=5 tests/guozhan/{pace,common-loop,nightly,loop3/night,loop3/morning}.test.mjs
node tests/guozhan/check-ai-architecture.mjs
node tests/guozhan/online-ai-scope.mjs
pnpm build:web
node tests/guozhan/quick-settings.mjs
node tests/guozhan/crash-report.mjs
node tests/guozhan/pace.mjs --record
node tests/guozhan/online.mjs --pace
node tests/guozhan/online.mjs --commander-payment
node tests/guozhan/dedicated/online-bazhen.mjs
node tests/guozhan/run.mjs AI-14B --parallel 5
node tests/guozhan/auto.mjs 1 --fast --packs guozhan_default,guozhan_han --deck normal --seed 521 --parallel 5 --verbose
node tests/guozhan/benchmark.mjs --mode mixed --games 2 --seed 521 --strategy baseline --aa --parallel 5 --timeout 600000
node tests/guozhan/online.mjs
```

- 单机用种子 521 设置八席、手牌和出牌次序，响应和结算走引擎。390×844 触屏 Chromium 采样检查头像、牌、操作区和弹窗避让、两行完整显示及点击穿透。录屏保存在 `test-results/pace/`。末尾用模拟通知测试关掉后到达的旧结果与新动作替换。
- 张飞杀张辽，张辽出闪，张飞再杀同目标并换到张郃。标准档连续三个标题到下一标题的实测间隔为 817、622、828 毫秒。万箭齐发跟随实际结算座次 4、5、6、7、8、1、2。刘备明置魏延、仁德交牌、出桃救王平的间隔为 1211、1283、1330 毫秒。另验王平在出牌阶段对自己用桃和火杀传导至孙权。切回自动化后保留刷新前存的慢速，新增等待 0 次，八席用牌与最终体力一致。
- 联机固定场景沿用 AI-19B 八席开局，跳过自由出牌，按首回合流程发送大厅可重入标记。客机王平关闭文字条、存慢速，重载再进原席，双方交换开关。主机赵云三次杀张辽，用牌到返回分别为 910、690、688 毫秒。随后客机响应杀，操作闪后手牌耗尽且体力仍为 1。双端超时配置不变。汉晋双端托管 10 轮、30 回合，双方均已结算且异常为零。
- 常规自动化由 `serveGuozhan` 和联机测试页面的初始化脚本强制跳过展示入口。专用主机只在测试进程设置 `NONAME_TEST_INSTANT=1` 时注入同一标记。标记随页面初始化，不写存档。配对、Common Loop 和夜跑子进程共用这些入口。只有上述展示专项显式恢复真人路径。
- 定时、Common Loop、夜跑及恢复相关单测 32 项，AI-14B 固定场景 22 项，九视口快捷菜单、联机统领支付、专用主机八阵兵均通过。普通托管 1 局正常结束，测试页按原设置拦截站外版本查询。普通同版 mixed 完整 1 对，仅验证流程。未修改搜索时钟、预算、节点上限、随机源或策略登记。

## 牌桌记录回归

在 `065f39922` 上选择历史记录栏居中，火杀传导后牌桌仍有 22 条记录。修复后用同一场景逐帧采样，牌桌历史记录为 0 条，黑底提示仍显示张郃对刘备使用火杀及孙权受到的连环伤害。通过快捷菜单打开「记录」，核对火杀、孙权解除连环和火属性伤害，关闭记录后返回牌桌。房主和重连客机均保留赵云出杀的记录，牌桌历史条目均为 0。复制最近 60 条和异常现场快照回归通过。

## 交接

EVAL-03 合入前按最终宿主重新核对两堆的极速标记和策略版本，另验真实与冻结时钟。未做真人主观试玩、真机低端设备、安装版 PWA 或自然整夜运行。上述录屏和耗时来自云端浏览器，无法代表这些环境。
