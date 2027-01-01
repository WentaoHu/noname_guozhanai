# AI-12B 本机夜跑

已实现 #290 的单次入口。按 [AI-12](AI-12.md) 安装 Node 24、pnpm 10、依赖和 Edge 或 Chromium。在专用干净工作树根目录操作。先关闭其他构建或写入本树的实验。不要共用 dist。默认只预览，显式执行才写入账本。默认 360 分钟（含构建，最后 60 秒停止派发）、100 局汉晋应变全池、50 组 play、单轴 slashScale 单轮、并发 3，跑完即退出。

```powershell
node tests/guozhan/nightly.mjs --preview
node tests/guozhan/nightly.mjs --run --minutes 360 --grace 60 --games 100 --groups 50
node tests/guozhan/nightly.mjs --run --only auto --games 2 --deck normal --packs public
node tests/guozhan/nightly.mjs --run --only tune --groups 5 --stage draft --axes synergy --rounds 1
```

Cloud 每条加 `--parallel 5`。play 也可 `--axes slashScale,elimination`。汉晋关应变用 `--deck hanjin --no-adaptation --packs public`。预览的 ID 和时间只作示例。若要锁定种子，两次显式传相同的全新 `--seed N`。调参从 N 派生，托管从其后第 groups+1 个开始。保留 test-results/guozhan 下 tuning-seeds 和 nightly/claims 两套登记，失败也不回收。换树先离线比对并无覆盖地迁入两套账本及旧清单，冲突须查明来源。不要在另一工作树同时分配同一实验的种子。

## Windows 手动与可选定时

双击 tests\\guozhan\\nightly.cmd 即执行。日志追加到 test-results\\guozhan\\nightly\\launcher.log。cmd 用自身位置切换目录。默认检查 Program Files 下 nodejs 与用户 npm 目录。自定义安装时在任务用户的环境变量中设 NIGHTLY_NODE 为 node.exe 绝对路径，NIGHTLY_BIN 为 node、pnpm、git 的绝对目录列表（分号分隔）。先在同账户新窗口检查 where.exe node、pnpm、git，确认浏览器已安装。PowerShell 示例用普通权限、当前登录用户，先在临时副本检查路径含空格的启动和注销流程。以下注册必须由用户主动执行。

```powershell
$root = (Resolve-Path 'D:\Guozhan AI').Path
$entry = Join-Path $root 'tests\guozhan\nightly.cmd'
Set-Location $root
node tests/guozhan/nightly.mjs --preview
& $entry --only auto --games 2
$name = 'Guozhan AI nightly'
$action = New-ScheduledTaskAction -Execute "$env:SystemRoot\System32\cmd.exe" -Argument ('/d /s /c ""{0}""' -f $entry) -WorkingDirectory $root
$trigger = New-ScheduledTaskTrigger -Daily -At '23:00'
$settings = New-ScheduledTaskSettingsSet -MultipleInstances IgnoreNew
Register-ScheduledTask -TaskName $name -Action $action -Trigger $trigger -Settings $settings
Get-ScheduledTask -TaskName $name | Select-Object State,Actions,Triggers
Get-ScheduledTaskInfo -TaskName $name
Disable-ScheduledTask -TaskName $name
Unregister-ScheduledTask -TaskName $name -Confirm
```

不会自动唤醒、修改电源设置或上传。睡眠、注销、电池策略可能导致漏跑或中断。查任务历史、LastTaskResult、launcher.log 及各阶段日志。确认工作目录有写权限，至少剩 1 GiB，按实测另留原始文件增长空间。相同工作树只允许一份 run.lock。中断后核对锁内 PID、启动时间、工作目录及其子进程确已退出，再手动移走该锁，保留 claims。Ctrl+C 请求清理本次进程树。强杀主进程、断电后要人工检查残留进程。构建、提交或磁盘检查失败跳过后续，独立托管异常不阻塞环境健康的调参。部分失败返回非零。

## 次日

从 launcher.log 或首行取运行目录 R（本地日历日/完整提交/UUID）。manifest.json 给出原命令、时区、指纹、原目录相对路径与阶段状态。查看 daily-report.md、exceptions.json 和阶段日志。只重建派生日报，不改原局。重复 ID 去重后跨夜汇总输出到标准输出。缺汇总时按已落盘局核对，running 表示当时尚未收尾。留出始终逐实验展示，失败不拼腿。

```sh
node tests/guozhan/nightly.mjs --report "$R"
node tests/guozhan/nightly.mjs --report "$R" "$R2" > nights.json
node tests/guozhan/tune.mjs --replay "$RUN"
```

RUN 是 tune.log 首行相对仓库根的目录。使用原提交复算。日报复核提示词可复制如下。

> 先读这次 daily-report.md，按异常、卡局和分歧选至多十个样例。只按需打开清单及对应局、腿和决策，区分事实、推测与未验项。不要重跑留出，不改权重，不把待审伤害当误伤。按独立实验说明证据与下一步。

夜跑使用 auto 的 --fast 跳过展示延时，--observe 只对启动页查询 Pages 版本的固定 URL 提供本次 dist/web/build-version.json。该离线替身不验证线上发布状态。其他资源失败仍由 stability 拦截。

## 脱敏日报节选

144bee8d6，Cloud Linux，运行 4697705d，184 秒，归档 55,955 字节，外部原始目录共 27,742,585 字节。执行 `node tests/guozhan/nightly.mjs --run --games 2 --groups 5 --seed 120523 --parallel 5 --minutes 60`。此种子已用，只可复算，下一次省略 seed。

- complete，正常 2，异常 0，未出场 206。六项观察通过。训练 3 组×2 候选、验证 1 组×2、留出 1 组×1，共 9 对 18 局。两次 replay 及重复导入结果一致。
- train-tune-8.8-5 / leg-3-{0,1}.json，7 席，决策 679 有分歧。留出 tune-7.2-5 配对差 0，区间 [0,0]，无开发增益、缺安全标签、组数不足，保留基线。
- 先前 120521 在 pnpm 11 依赖预检失败。120522 两局结算但离线版本请求失败，独立实验 9 对仍完成。两次均保留账本。复验用 pnpm 10，离线版本固定。Windows 与整夜未验。
