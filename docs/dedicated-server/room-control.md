# DS-03A 单房控制入口

[公共协议](contract.md#手机管理确认与开局) · [验收记录](results/DS-03A.md) · [手机接线任务](DS-03C.md)

`runSessions({ runtime, options, createHost, signal, emit, profile, onControl })` 继续负责整局生命周期。`profile` 使用 F3 的 `read()` 和 `commit(baseRevision, changes)`。`options.startPolicy` 支持 `auto` 和 `confirm-first`。默认 CLI 使用 `auto`，满员后自动开局。接线方提供 `onControl` 后才能启用 `confirm-first`。命令行开关和真实手机传输由 DS-03C 开放。

## 连接、快照和请求

每个等待房建立并确认配置后，Session 调用 `onControl(adapter, scope)`。同一进程的 `instanceId` 和 `roomKey` 跨局保留，`roomId` 和 `generation` 关联当前浏览器房。受控入口提供两个异步方法。

| 方法 | 返回 |
| --- | --- |
| `adapter.read(seatId)` | `{ ok: true, value: snapshot }`，供当前真人成员读取 |
| `adapter.request(seatId, command)` | `{ ok: true, value: { status?, snapshot } }`，或 `{ ok: false, error, snapshot? }` |

`seatId` 必须由接线层在 owner 页面用实际 `Client` 查询。主机记录已经入座、完成初始化且在线的连接，检查实际座位和连接绑定，排除观察者、重复身份和 AI。优先级按连接有效入座的次序计算。请求里的昵称、连接号、座位号和角色声明均不能作为调用者身份。重入重新取得连接别名，旧别名失效。当前管理员退出时，继任者取仍在线的首位，无人时管理权空置。AI 页面持续持有大厅 owner 和游戏房主身份。

快照含作用域四字段、`phase`、`adminSeatId`、`canManage`、`canEdit`、`confirmed`、`editing`、`saving`、`holdGeneration`、`rejoinRequired`、`revision`、`appliedRevision`、`settings`、`effective`、`restrictions`、`temporaryPaths` 和可能的错误。编辑者可读服务端签发的 `editId`。已提交版本与主机最后确认的应用版本分开记录。等待页的许可序号 `epoch` 供 Session 和 owner 复核，客户端写请求使用 `baseRevision`。

命令须携带 `action`、`instanceId`、`roomKey`、`roomId`、`generation`、`baseRevision` 和 `requestId`。`requestId` 是每连接唯一、最长 128 字符的字符串。当前连接重传相同请求会得到原回执，不会再写盘或再次开局。同 ID 换参数返回 `DUPLICATE`。过期版本返回 `REVISION_CONFLICT` 和当前脱敏快照。旧连接与旧房返回 `FORBIDDEN` 或 `STALE_ROOM`。

| 命令 | 其他字段 | 行为 |
| --- | --- | --- |
| `beginEdit` | — | 等待期锁定开局并签发 `editId` |
| `commit` | `editId`、`changes` | 逐叶校验与原子保存，成功应用视作确认。空草稿可确认已应用版本 |
| `cancel` | `editId` | 丢弃草稿，恢复编辑前的确认要求 |
| `confirm` | — | 确认已应用的等待房，可在满员前完成 |
| `transfer` | `targetSeatId` | 显式移交给仍在线的真人，作废旧编辑权 |
| `holdNext` | `targetGeneration` | 对局进行中或结算等待释放时，确认暂停紧接的一代。目标必须是当前代加一 |

命令排到队首时复核实时连接，先取得保存权的请求可完成落盘。期间离开的连接不能用迟到命令继续管理。丢失编辑权只丢弃草稿。写盘或校验失败保留编辑机会。保存后应用失败会阻止开局，管理员可继续修正。手工编辑磁盘须先停服。

`commit` 只解除明确编辑叶对应的 CLI 临时覆盖。需要重新初始化的字段返回 `rejoinRequired`，当前等待房释放并创建唯一新房。新房按已提交版本实际应用成功后，原保存视作确认。若主机在写盘期间崩溃，下一房在写操作结束后读取有效档，已保存但未完成确认的版本等新管理员重新确认。等待房重建使用 `settings` 事件，并无对局结算。

## DS-03C 接线边界

- 在 owner 的已验证 `Client` 绑定处解析和转发命令。03B 草稿的 `submit` 补上 `action: "commit"`，把成功回执的 `value.status` 映射到 `value.application`，把冲突回执的最新快照交给草稿。草稿的 `release` 使用 `cancel`，由适配器生成 `requestId`。实际回执与受控重入提示的发送和接收由传输层验收。
- 显示保存、应用、重入和失败的不同结果。重入和换代时刷新作用域，销毁旧草稿，忽略迟到回执。`holdNext` 受理后由目标代确认消费，旧房释放后明确告知未受理。
- Session 的 `settings` 事件只含房间标识、局号、状态、版本和脱敏错误码。`waiting`、`started` 和 `ended` 继续使用原有必填字段。需要重入时应使用新房快照，重建不模拟胜负或游戏开局。
