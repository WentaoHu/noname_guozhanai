# DS-01E 集成与发布验收

[安装和日常操作](../lan.md) · [验收协议](../acceptance.md) · [接口](../contract.md)

**双手机待验。** Windows 浏览器实测与设备试玩分列，DS-01 整阶段仍待真机确认。

## 范围和版本

- 从 `origin/main` 的 `97ab3326223b934aa04431aab4158df050b6be03` 创建 `ds/01e-lan`。已核对 #237、#239、#247、#245、#240、#244。独立工作树为 `D:\Projects\noname-ds01e`。环境为 Windows x64、Node 24.13.0、pnpm 10.32.1、Playwright Core 1.56.1、无头 Edge 159.0.4402.78。
- 本机网页构建 `1297e14c3d26f2a10696361f75c4d5e9826ea502`，主机及双客使用相同 dist/web。第一次构建期间修改了测试，工作区指纹检查拒绝，提交后重建成功。最终入口、回环端口和采样修复见 `7a06ffa01752c4493f9c3f0fafa0a66fb7749238`。后续提交未改网页或游戏逻辑。
- 共享改动仅根 package.json 增加命令。独立包启动一个旧大厅子进程，在一个 Chromium 内按局更换上下文。Runtime 暴露组合终止信号和所持大厅 PID，进程故障中断 Session，避免在失效浏览器上重试。正常终局由 Host 逐席核对结果回执，失败不报 normal。旧服务、引擎、卡牌、默认将池、安装过滤器、锁文件及 CI 工作流无改动。回退时停止新命令即可。
- 专项各阶段串行。#254 更新前的单测保留原并发 2，之后本机 Node 单测使用 `--test-concurrency=3`，固定场景 `--parallel 3`。未使用 Cloud，Actions 维持原并发。以下本机日志位于工作树的 `test-results/`，不发布原始进程与网络信息。

## 五类证据

| 目标 | 证据与范围 |
| --- | --- |
| 完整单机固定场景 | 无引擎或共享游戏行为改动，不计划全量，本地全量执行 0，未作全量通过声明。定向 `node tests/guozhan/run.mjs --parallel 3 "弃牌阶段按手牌上限弃一张指定牌"` 1/1 通过，见 single.log。 |
| Skill AI | 未命中过滤路径，无技能、AI、场景框架改动，未运行子集，未计为通过。 |
| 原联机自然结算 | 同版本 Actions 的 checkout、命令、两端结果、异常数与报告链接在本 PR 验收栏记录。每次更新 head 后以新合并预览为准。另测旧房主退出，见 T16。 |
| 独立专项 | 下表。真实 Edge 客机分别使用独立浏览器上下文，通过 UI 手动选将、响应后开启托管。仅固定局面用主机页面插入引擎事件。 |
| 双手机 | 无两部实机，未运行。合并后记录设备、浏览器版本、局号、退出时机、双方胜负和重建。 |

## 命令与结果

在仓库根目录运行。首次全工作区冻结安装使用本机 pnpm 11，换到 10.32.1 后非交互重建目录被拒。固定 10.32.1 后在独立工作树以 CI 模式重新安装，`npm run setup`、`pnpm --filter @noname/dedicated-server install --frozen-lockfile`、`pnpm test:guozhan:prepare` 均退出 0，见 setup、ds、prep 日志。

```powershell
node --test --test-concurrency=2 tests/guozhan/dedicated/session.test.mjs tests/guozhan/dedicated/e2e.test.mjs
node tests/guozhan/dedicated/e2e.mjs --self-test
node --test tests/guozhan/dedicated/host.test.mjs
node --test --test-concurrency=3 tests/guozhan/dedicated/runtime.test.mjs
node --test --test-concurrency=3 tests/guozhan/dedicated/early.test.mjs
pnpm --filter @noname/dedicated-server lint
```

单测 unit.log 共 30 项，29 通过，跳过仅在正式入口缺失时适用的 1 项。self.log 10 通过，同一项跳过。host.log 4/4。runtime.log 10/10，fixed2.log 1/1，lint 退出 0。三人、断线、隔离、旧模式和停服使用同一网页与入口，复测针对新增的端口预检、进程清理和固定场景。

下表的模式参数接在 `node tests/guozhan/dedicated/e2e.mjs` 后单独执行，例如 `node tests/guozhan/dedicated/e2e.mjs --lan-test`，对应 lan.log。临时端口用于真实游戏隔离，默认监听另外实测。

| 编号 | 观察与结论 |
| --- | --- |
| T01 | --lan-test 首次唯一空房 0/2，等待期无开局事件。Session 假时钟无 AI 推进。 |
| T02 | --lan-test 1/2 退房回 0/2，重新加入。Host 固定局将真实绑定临时标为旁观、重复凭证和未初始化，均未凑数。 |
| T03 | --lan-test 两人补六 AI。--three-test 房 390487c9（下同，UUID 取首段）依次 0/3、1/3、2/3、3/3，开一次补五 AI，三客均完成操作。 |
| T04 | 两局均核对八个唯一席、独立选将和实际响应，自己手牌可见，未公开他人手牌 UI 不可见。Host 核实电脑计入 AI。 |
| T05 | Host 固定局电脑先阵亡，托管及客机操作继续。--disconnect-test 房 3aaaa43f 活人待响应断开，另一席原连接继续响应。单人阵亡退出见下。 |
| T06 | fixed2.log 对应 `ce547f990a9ff82a95af6184a9733a83ccde6354`。真实 Runtime、Host、Session 和两名独立客机。仅测试端在选将后插入摸牌、选择、明置、依次 die 及电脑使用装备。首席离开后存活客机继续收到出牌，两席阵亡后留房客机仍收到出牌，未改写死亡或胜负标志。 |
| T07 | 固定场景房 592836d8 最后一客关页到 allHumansDeadAndLeft 为 40 ms，再过 4717 ms 只见新房 0691daae。旧页已关、旧上下文已替换。--early-test 首次房 1593d268 第 13 回合另一席仍存活且已收到结算，未命中双亡，专项退出 1（early-first.log）。第二次正式入口房 18bfd39f 自然出现双亡，留房观战有新增出牌，最后退房后 **26 ms** 提前结束，再过 **4647 ms** 唯一新房 fa5bc50d 可见，退出 0（early.log）。 --disconnect-test 两个活人离线后等 5 秒复查，仍为原局。 |
| T08 | --lan-test 两局均 normal。Host 固定胜负，扣住一客回执时 finish 不返回，放行后完成，关房后各自保留胜负页。 |
| T09 | 两个原页面退出结算重入，先回一席等待，再满员打完第二局。无沿用旧席，无强拉。耗时见下。 |
| T10 | Session 单测覆盖重复、迟到、同时满足和仲裁期间变化，正常优先，每代清理和后继唯一。 |
| T11 | Session 假时钟 0/2、1/2 各 16 分钟，同房无推进，补齐可开。实测空房采样见下。未另跑 32 分钟墙钟 --idle-test。 |
| T12 | --stop-test 于等待、运行、正常 ended 重建边界分别中断，52044/52045 均复用成功。Windows 专项通过子进程 IPC 转发 SIGINT。另在独立控制台实际发送 Ctrl+C，见下。异常退出专项分别终止本实例大厅和 Chromium，均回收，无伪结算。 |
| T13 | Runtime 核实默认值、显式端口、五种非法值、测试地址优先及临时端口握手。普通旧大厅实际监听 8082。 |
| T14 | Windows 默认网页 8080、8090 同时返回 HTTP 200，大厅 8082、8083 并存。--isolation-test 两套独立进程在临时端口实际建房、操作，彼此列表只见本房。 |
| T15 | 停 51283/51284 后旧服 51281/51282 房 532291492 双方新增 4 条出牌。停旧服 53914/53915 后新服 53916/53917 房 01ac6d3d 双方新增 2 条。房间、原连接和监听归属不变。--conflict-test 分别占用回环 58022 和 58025，均 EADDRINUSE，未就绪，原监听保留。旧局 416865292 继续出牌。 |
| T16 | 旧入口独立启动。--legacy-test 两组旧服实局通过，房 826362292 房主退出后销房、客机断开且大厅留存。单机定向与原联机证据见上。 |

## 双客自然对局与回收

网页 56920，大厅 56921，同一启动器。房号按顺序为 `fa3f3678-5e23-4c83-8d9d-ea77301f1df2`、`13ded465-4c15-40ef-805e-4277f83606d6`、`44aed17a-61c2-45f8-9222-0ca5c7f84c04`。第一局客机一败、二胜，第二局一胜、二败。自 ended 到独立观察页看见唯一新房分别 **4568 ms、4762 ms**，含打开观察页和轮询。第三房 0/2 后停止，进程及端口检查通过。

`DS_SAMPLE=1` 启用启动器资源采样，默认关闭。按 [Runtime 口径](../runtime.md) 记录 Node、所属大厅及 CDP 报告的浏览器进程，单核满载 100%，共享页可能重复。以下五次约 1.85～2.10 秒，涵盖加载和选将开销，每次均为 1 个上下文、1 个页面。

| 状态 | CPU | 工作集 MiB |
| --- | ---: | ---: |
| 首房刚建 | 84.15% | 1063.8 |
| 第一局开局 | 108.40% | 1059.9 |
| 第二房刚建 | 43.96% | 1028.6 |
| 第二局开局 | 107.18% | 1095.2 |
| 第三房刚建 | 40.65% | 1060.6 |

第一局中另按启动器进程树取 12 个 PID，约 15 秒累计 CPU 增加 8.02 秒，约 53%，四次工作集 1207.7、1213.7、1218.7、1140.4 MiB，包含辅助进程，见 group.log。第三房比首房约低 3 MiB。短样本不能推出长期无泄漏或容量。fixed2.log 另测建房后等待 4 秒再采 5.37 秒，空房 10.77% / 965.8 MiB。提前结束重建后采 5.31 秒为 8.83% / 1055.9 MiB。该组使用同一 Node 运行测试与启动器，包含测试代码开销。

## 修复与交接

- 结算后浏览器可能已经删除 game.ws。客机测试保留最后实际 WebSocket 的标识和地址，仅在已结算且连接对象被删除时读取，仍对比原连接。
- Windows 部分渲染进程在枚举和 Get-Process 之间退出，首轮采样非零。拆分读取和输出后重测。异常测试从两次 PID 差集推断大厅时超时，改取本实例直接持有的 PID。
- 首次 --conflict-test 在仅回环占用时未报明确冲突。Windows 通配地址与具体地址可能重叠，增加两个回环地址的绑定预检后通过。早退固定场景首跑等待了可异步完成的选将事件，改为只取布尔值。第二次未及时观察到存活席托管和出牌，调整明置和发牌，允许两条连接异步收到阵亡广播，同时要求原阵亡席保留、另一席存活托管且有新增出牌，复测通过。
- windows.log 在预检空闲后分别于独立控制台执行 `pnpm dev:lan`、`pnpm --filter @noname/server dev`、`pnpm dedicated:lan`。停新服后旧服仍可连接，全部停止后又执行 `pnpm dedicated:lan --humans 3`，确认 0/3。首轮控制台辅助程序继承了忽略 Ctrl+C 的设置，改为每次启动前复位。首轮该实例单独终止所属大厅后记录 error 并释放端口。最终两次新服均收到 Ctrl+C 并记录 stopped，包装层 pnpm 被控制台中断时退出码为 1，直接启动器专项退出 0。8080、8082、8089、8090、8083 全部可重新绑定。
- DS-02 可复用 Runtime、按局 createHost、runSessions 和 DS_EVENT。当前仅单房，身份凭据恢复、邀请和跨网部署未提供。
- 真机补验按 [Windows 指南](../lan.md) 仅启动一次。两机各选将、出牌、响应，核对两局结果和分开重入，再验一人阵亡退出、双亡留房观战、最后退房立即重建。
