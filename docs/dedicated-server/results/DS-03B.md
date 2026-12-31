# DS-03B · 手机设置菜单与草稿

基线为 `d7894a4f2923e72d0801ff4fbf0fc577d42a9fd4`。[#268](https://github.com/WentaoHu/noname_guozhanai/pull/268) 和 [#269](https://github.com/WentaoHu/noname_guozhanai/pull/269) 提供 [F1 字段矩阵](../config-matrix.md)、配置协议及共享样例。

## 03C 挂载接口

等待区协商到真实配置能力后，可把打开函数传给 `ui.create.roomInfo(openDedicatedSettings)`。回调按连接读取最新房间快照，管理员先取得 `editId`，再用 `ui.create.dedicatedSettingsMenu(options)` 挂载。普通真人使用同一菜单和 `canEdit: false` 的快照。当前调用方继续使用无参 `roomInfo()`。

| 参数或事件 | 约定 |
| --- | --- |
| `projection` | F1 的 `{ fields, catalogs, defaults, aliases }`，菜单取字段的可写性、允许值、目录和原因。标签与可选项沿用国战联机模式、将池及卡牌目录 |
| `snapshot` | F1 的 `{ settings, effective, restrictions, temporaryPaths, revision, appliedRevision, canEdit }`。草稿从偏好深复制，房间有效值和保存状态按快照展示 |
| `context` | `{ instanceId, roomKey, roomId, generation, editId }`。编辑令牌取自 `beginEdit`，只读无需令牌 |
| `createRequestId()` | 为每次新提交生成唯一请求 ID。传输中断且草稿未再改动时，重试沿用原请求 |
| `submit(request)` | 返回 `Promise<Result>`。成功值为 `{ snapshot, application: "applied" \| "rejoinRequired" }`。冲突用 `error.revision` 提示最新版本，可随 `value.snapshot` 更新面板的房间状态 |
| `release(request)` | 关闭或取消时释放仍持有的编辑令牌。参数为房间标识、代号、`baseRevision` 和 `editId`。03C 负责为取消消息加请求 ID 并发往关联连接 |
| `onClose(releaseError?)` | 面板已卸载，取消回执已返回或释放失败。03C 可在等待区展示释放失败并跟进 |
| `handle.update(snapshot, context?)` | 向当前面板推送新快照。版本变更提示冲突并保留草稿供核对，失权丢弃草稿并转只读，房间标识或代号变化卸载面板 |
| `handle.close()` | 卸载面板并取消本次编辑。退出等待区时调用。重开用当前连接重新读快照和取得编辑令牌 |

`roomSettingsDraft.js` 可脱离 DOM 使用，提供 `get(path)`、`set(path, value)`、`commit()`、`cancel()`。校验和配将依照 [F1 协议](../contract.md#f1-字段投影和草稿)由服务端最终判定。组件用现有将池函数预览晋的牌堆、应变与分包条件。历史博物馆只展示，单机本地的自由编辑牌堆、整包点将限制等操作仅保留在原菜单路径。

势包关闭且禁将清空时，提交事件与 [F1 样例](../../../tests/guozhan/dedicated/config/samples.mjs) 一致。未编辑的临时矢包未出现在请求里。

```json
{"instanceId":"server-a","roomKey":"default","roomId":"room-a","generation":2,"baseRevision":3,"requestId":"r1","editId":"e1","changes":{"guozhanPool.packs.guozhan_shi":false,"banned":[]}}
```

03C 接线范围含可信连接鉴权、编辑和开局互斥、主机应用及真实重入。在 UI 中将限制与有效值来源区分开。客户端留在菜单内可以阅读成功返回的快照，重建需要玩家重新加入时显示提示。版本冲突后重新打开取得新快照和锁；旧请求和迟到回执只属于原草稿。

## 回退

回退本 PR 即可移除独立挂载入口、三个设置页的注入分支和专用样式。组件无配置迁移。传统模式仍由原来的本机键、建房和应用流程处理。

## 专项验收

Cloud 使用 Node 24、pnpm 和系统 Chromium。仓库根目录按构建和验收阶段串行执行：

```sh
pnpm install --frozen-lockfile
node --test --test-concurrency=5 tests/guozhan/dedicated/config/draft.test.mjs
node tests/guozhan/dedicated/config/baseline.mjs
pnpm test:guozhan:prepare
HARNESS_BROWSER=chromium node tests/guozhan/dedicated/config/menu.mjs
```

浏览器专项用独立旧网页与旧大厅临时端口。每次运行在 `test-results/dedicated/menu-*/` 记录版本、视口和截图。竖屏为 390×844，横屏为 844×390。横屏以 Chromium 触控事件打开选项、切页、切换分包和取消。PR 记录所用提交 SHA、相关 Actions 及旧联机自然结算证据。

| 验收项 | 证据范围 |
| --- | --- |
| T20 和 T23 界面 | 以传统定义生成模式项和三个设置页。核对晋偏好、切势备再切回、关闭应变和分包、含晋双势力武将、装备禁用、固定牌堆禁卡说明、临时覆盖 |
| T28 界面 | 打开取房间快照，使用与本机不同的设置。修改后取消并重开，从共享样例实际产生“关闭势包、清空禁将”请求。模拟保存结果显示未应用和需重入，校验错误保留草稿 |
| T29 界面 | 普通玩家只读、保存按钮隐藏、直接触发禁将控件无效，模拟版本冲突、失权和换代，单测核对迟到回执 |
| T33 和 T13 受影响部分 | 实际操作旧单机传统菜单，保存其牌堆和将池偏好。用原入口创建隔离旧房并加入，验证手机草稿前后的旧房及本机设置，再经原房主入口应用预设，核对双端回读 |
| T16 | 专项覆盖旧单机菜单、传统联机建房与应用、房主退出后客机离开原房。自然结算使用原联机目标。F1 的对照版本为 `06ab4ad1`。[F1 双端联机](https://github.com/WentaoHu/noname_guozhanai/actions/runs/53042873955/job/164246322663) |
| T13 其余部分、T14、T15 | 大厅默认端口与非法端口处理、服务隔离和停止回滚沿用 DS-01E。实际改动只涉及菜单、样式、组件测试及文档，专项用独立进程和临时端口验证传统入口。[DS-01E 验收](DS-01E.md) |

03C 接手真实保存、权限、重建与重入、双手机以及跨局配置证据。全量单机和 Skill AI 未在 Cloud 专项运行。
