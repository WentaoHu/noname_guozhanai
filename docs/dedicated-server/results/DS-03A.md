# DS-03A · 单房管理员与开局控制验收

基线为 `d980768f7e42295bddf64377030550dca4bfbb18`。Cloud 测试使用生产和测试提交 `53adf0fb97544eb16c3382c4d17523c093ed829f`，以及该提交构建的网页。环境为 Linux x64、Node 24.22.3、pnpm 10.32.1、Chromium 156.0.8078.79。两个前置已合入。[DS-01F3 #275](https://github.com/WentaoHu/noname_guozhanai/pull/275) · [DS-03B #272](https://github.com/WentaoHu/noname_guozhanai/pull/272)

生产改动限于独立主机包，复用同版引擎与原大厅。[管理员](../../../packages/dedicated-server/roles/index.mjs) · [Session](../../../packages/dedicated-server/session/index.mjs) · [主机页](../../../packages/dedicated-server/host/page.mjs) · [F3 配置服务](../../../packages/dedicated-server/config/room.mjs)

## 专项结果

| 验收 | 证据 |
| --- | --- |
| T27 | 临时目录复用 F2 存储与备份测试，覆盖损坏、缺失、旧版、未来版、非法字段、并发冲突和写失败。受控测试覆盖保存失败、应用失败后阻止开局、修正后启动、崩溃前后持久提交和迟到回执。逐叶保存只解除对应 CLI 临时覆盖。 |
| T29 | 普通真人只读，拒绝观察者、旧连接、旧实例、跨房和自报管理员。独立执行 owner 页面入口，验证旧房主命令和伪造开局许可无效。Chromium 双客另验证管理员无法经旧消息启动、重开、改配置或改座位。 |
| T30 | 首名有效真人取得管理权，允许显式移交。覆盖保存中移交与退房、编辑作废、无人和重入。Chromium 中管理员离开后原房保留，重入使用新连接，两个客端仍为普通玩家。 |
| T31 | 假时钟和受控异步覆盖编辑中满员、保存待回执、锁取消、满员后确认、确认后满员、首局确认和指定下一局暂停。Chromium 验证在满员人数不变时将候选数从 7 保存为 8，主机回读 revision 1 后仅开局一次，双客均获实际选将与新配置。 |
| T32 | 同一请求只写一次，旧版本返回最新快照。等待房重建在新主机回读后恢复，失败不重试。独立 owner 页面在同一任务内检查许可代号、锁、版本、配置和席位，临界退座返回等待。 |
| T03、T07–T11 | Session 受控复核两人与三人门槛、正常优先、终局去重、两条重建路径、旧事件和假时钟空等。浏览器的对局回归见下表。 |

## 实际命令

从仓库根目录按序执行。依赖沿用仓库冻结安装。浏览器使用 `HARNESS_BROWSER=chromium` 和 `PLAYWRIGHT_BROWSERS_PATH` 指向系统 Chromium，客机、大厅、端口、配置和浏览器上下文均为测试专用。

| 命令 | 结果与覆盖 |
| --- | --- |
| `node --test tests/guozhan/dedicated/roles/control.test.mjs` | 14 通过。直接执行 owner 页面代码，同时复核 Session 与 F3 存储入口。 |
| `node --test --test-concurrency=5 tests/guozhan/dedicated/{session,e2e,diagnostics,config/store,config/draft}.test.mjs` | 44 通过，1 个仅适用于缺少启动器时的分支跳过。 |
| `pnpm --filter @noname/dedicated-server lint`、`pnpm test:guozhan:prepare` | 通过。Cloud 通过 `npx --yes pnpm@10.32.1` 调用。 |
| `node tests/guozhan/dedicated/config/host.mjs roles` | 2 通过，7 个非本筛选用例跳过。使用真实 owner 与客机，管理命令通过受控 Node 入口。 |
| `node --test tests/guozhan/dedicated/host.test.mjs` | 4 通过。两席与三席门槛、冻结后断线、主机中断、正常结算和逐客回执。 |
| `node --test tests/guozhan/dedicated/runtime.test.mjs` | 10 通过。T13 旧默认端口 8082、显式覆盖、非法端口和测试临时端口。T14–T15 两套网页和大厅的同名房隔离、端口冲突和双向停服。T16 另核实旧 owner 退房会清除旧房，以及旧入口可独立安装和启动。 |
| `node tests/guozhan/dedicated/config/host.mjs apply` | 2 通过，7 个非本筛选用例跳过。真实主机回读等待区变更，重建字段阻止旧房启动。 |
| `node tests/guozhan/dedicated/config/host.mjs errors` | 2 通过，7 个非本筛选用例跳过。旧格式迁移、非法档、参数错误、写入失败，以及注入开局应用错误后保留已保存版本。 |
| `node tests/guozhan/dedicated/config/host.mjs normal` | 2 通过，7 个非本筛选用例跳过。两个客机收到引擎结算后回到原大厅，第二局复核 revision 3、应变牌堆和八人各 8 名候选。停服后去掉临时参数，读取原档并恢复怀旧牌堆。 |
| `node tests/guozhan/dedicated/config/host.mjs allHumansDeadAndLeft` | 2 通过，7 个非本筛选用例跳过。真人阵亡后仍可留房，最后离房只触发一次提前结束与重建。临时档两局应用 revision 3，显式保存档两局应用 revision 4，备份和保存内容逐字节核对。 |

## 兼容性和交接

T13–T15 及旧 owner 离房采用同提交上的运行时测试。T16 原联机自然结算采用本 PR 的同版本 Actions，实际 checkout 与运行结果在 PR 验收栏记录。浏览器专项以受控事件推进结算和死亡，证据与传统联机自然结算分开。Cloud 验收集中于独立主机相关路径。

首次 Cloud 试跑发现系统只有 Chromium，默认 Chrome channel 无法启动。切换到系统 Chromium 后，双客断言完成，但测试清理向 `closeClients` 传入了集合。改成数组并在上面列出的提交重新验证。

手机真实消息、手机界面接线和 Windows 双手机证据归 DS-03C。多房间隔离归 DS-02 和 DS-03D。[接线入口](../room-control.md)

需要回退时先停服，再回退 DS-03A 提交，用 F3 启动。保存的配置仍使用同一 schema。若需恢复先前偏好，停服后按局域网指南校验并恢复备份。[恢复方法](../lan.md)
