# DS-03C 单房手机设置验收

[执行书](../DS-03C.md) · [Windows 双手机步骤](../lan.md#Windows-双手机设置与试玩) · [单房管理协议](../room-control.md)

## 交付与边界

从 `origin/main` 的 `a8fe519c8887aa352208400c2bf6cf3ee6493f77` 创建 `ds/03c-settings`，含 #275、#272、#285。专用启动器读取同版本引擎投影，沿用 F3 的读档、预检、逐字段提交和重建，沿用 03A 的权限队列和最终开局门闩。大厅只做转发。DS-04 可复用下述入口和双客场景，成员准入和跨网恢复仍需另验。

- `packages/dedicated-server/main.mjs` 从 Session 的 `onControl(adapter, scope, host)` 接入。owner 页从实际 Client 与在座连接取本代别名，进程通过私有 Playwright 句柄取消息，调用 `read` 和 `request`。每个接收方单独取快照，所有真人可以读取版本、偏好和生效限制，只有获授权的连接能提交。首包附 03B 所需的字段和目录。等待席位回收时刷新管理权和编辑状态。
- `apps/core/noname/ui/create/menu/roomControl.js` 收到独立房首包才替换房间入口。沿原游戏连接发 `dsSettings`。草稿的 submit 对应 commit，release 对应 cancel，回执 status 转为 application。下局暂停绑定目标代号。重建回执由两端显示，主机有界等待确认后回收等待房。断连清理未完成请求和菜单。保留旧菜单和独立主机对四条旧控制消息的拦截。
- 回退时停服，退回本项合入前版本，重建并刷新网页。沿用同一 schema 的偏好档。取消启动临时覆盖时省略相关命令参数。需要退回旧偏好时按 [LAN 备份步骤](../lan.md)停服恢复。

## 环境与复测

Windows x64，Node 24.13.0，pnpm 10.32.1，Chromium 159.0.4402.78。专项提交 `70859899965303960028907277bf66f68c1d67de`。组件、端口和隔离手测的生产代码为 `ae3e7eb7c99c42be21ce197996a118110c62bf2c`，后续仅调整专项断言、Windows 清理和全局声明注释。安装用 `npm run setup`、`npx --yes pnpm@10.32.1 --filter @noname/dedicated-server install --frozen-lockfile`，网页构建用 `npx --yes pnpm@10.32.1 test:guozhan:prepare`。端口、配置与浏览器上下文由夹具隔离。未本机运行全量单机和 Skill AI。专项从根目录串行执行。串行命令输出重定向到 `dist/ds03c-*.log`，同名复测或 ESLint 会覆盖。下表摘录运行结果。

```sh
node --test --test-concurrency=3 tests/guozhan/dedicated/runtime.test.mjs tests/guozhan/dedicated/roles/control.test.mjs tests/guozhan/dedicated/session.test.mjs tests/guozhan/dedicated/config/draft.test.mjs tests/guozhan/dedicated/config/store.test.mjs
pnpm test:guozhan:prepare
node tests/guozhan/dedicated/config/integration.mjs
node tests/guozhan/dedicated/config/host.mjs roles
node tests/guozhan/dedicated/config/host.mjs games
node tests/guozhan/dedicated/config/host.mjs rules
node tests/guozhan/dedicated/config/host.mjs errors
node tests/guozhan/dedicated/config/host.mjs apply
node tests/guozhan/dedicated/config/host.mjs normal
node tests/guozhan/dedicated/config/menu.mjs
node tests/guozhan/dedicated/e2e.mjs --conflict-test
node tests/guozhan/dedicated/e2e.mjs --isolation-test
```

## 复测范围

- 组件共 57 项通过，0 跳过。包括管理员与开局许可、锁内退座和重复保存、旧回调、临时覆盖、写入恢复、菜单草稿、主机和会话、端口和隔离。下一局暂停经真实游戏连接收到已受理提示后在下局消费。
- 双客联机使用独立主机正式入口、真实 WebSocket、两个隔离客端和运行时同版菜单。读取本地观察脚本记录的实际牌堆、八席将池和对话框。页面驱动用于封包、下发设置、选将和结算，未用受控组件入口冒充客机请求。
- PR 对应的 Actions 任务、实际 checkout、报告和已验目标逐项见本项 PR 的验收补记。以同版本任务为准。旧版本只作背景。T16 传统自然结算单列，专项残局覆盖 T24/T25。未合入阶段按测试版本记录。
- 生产入口比对基线的变更见 `git diff a8fe519c8887aa352208400c2bf6cf3ee6493f77..70859899965303960028907277bf66f68c1d67de -- apps/core packages/dedicated-server`。Windows 双手机按 LAN 指南手工记录，设置事件只追加版本和脱敏状态，保持启动器原消息不变。

- `integration.mjs` 3/3，耗时 121.54 秒。T24 首房 `880a08a0`，汉晋应变 161 张，T25 第二房 `8e592d9d`，160 张。提前结束后 `98c8625c` 160 张，重启 `971fbec8` 161 张。禁将房 `cc793561` → `260c3bb8`。手机接线的下局等待和显式确认由这组覆盖。双端为客机网页，管理员设置通过点击真实菜单完成。两端也断言 configOL 与候选集合。
- `host.mjs` 的 roles、games、rules、errors、apply、normal 各 2 通过，其中含共用 CLI 校验。每条过滤命令各跳过 7 个未命中项。normal 复验 CLI 版本 3、应变实发 8 名及结算回大厅。网页菜单 fixture 成功，证据为 `test-results/dedicated/menu-PRkLAp/result.json` 与同目录视口截图。冲突和隔离脚本通过，冲突后旧局双方新增 4 条出牌。双向停服后旧局新增 5 条、独立局新增 2 条。四个入口和菜单文件的 ESLint 检查通过，CI 结果另记。
- 本地正常胜负为定向残局，完整旧联机自然结算以当前 PR 对应 Actions 为准。触控模拟使用菜单专项的 390×844 和 844×390。两机实体测试另列。

## 专项记录

| 验收 | 证据和限制 |
| --- | --- |
| T13–T15 | runtime 默认值、非法参数、实听端口、两类冲突、双向停止组件通过。隔离专项核对两份网页、大厅、连接与牌局。冲突专项验证旧局仍可出牌。 |
| T16、T33 | 03B 旧单机菜单、传统联机房主设置、双端八候选、owner 离开销房通过。传统菜单返回模式时 Windows 的隐藏托管节点挡住中心点击，测试对该旧标签使用 DOM click，继续验证设置应用和双端回读。 |
| T17–T23 | 默认两人六 AI，网页菜单选汉晋、晋势力，核对实际牌堆、有效将池和两客选将。曹操禁用重建后有效池 75→74，实际候选和两端禁将表交叉核对。本版 games 和 rules 两个筛选覆盖默认、应变、汉晋、势备和怀旧，开晋、禁晋、关闭应变、临时选包及容量。标准池 75 人，每席 7 名。首局汉晋实际 161 张、133 人。逐字段规则对照 [F3 证据](DS-01F3.md)与[矩阵](../config-matrix.md)。 |
| T24–T25 | 通过原测试观察器调用引擎构造残局，正常胜负并收到双端回执后重新入座，下一局真人全部阵亡离房后又重建。核对每代只发一次 started、正常和提前结束各一次，实测发牌、候选、两客版本。 |
| T26 | `--packs buchen --choice 8`。显式档 revision 3 原候选 6，CLI 临时 8 和不臣三包。取消和锁文件写失败保留版本 3 与覆盖。手机切汉晋、晋并关上包保存到 4，磁盘候选 6、三包均关闭，实际首局中下开启且每席候选 8。下局手机设 9 到版本 5，第三局只剩中下覆盖。重启不带 CLI 后版本 5，汉晋与 9 保留，中下关闭，90 名可入池，按容量实际发放 7–8 名候选。 |
| T27–T28 | 已复测 host errors、apply。锁目录制造写失败，满员继续等待，移除锁后提交。需要预初始化的禁将改动，两客收到重入提示，等待房只替换一次，开局前重读已保存版本，新房两端均收到禁将数据。组件另覆盖预检、写盘、版本冲突、应用失败和恢复。 |
| T29–T30 | 真实消息验证普通席只读、伪造管理员、旧房请求和四种旧操作。显式移交后旧草稿释放，管理员编辑中离房后递补并丢弃草稿。观察者与旧连接另见 03A 组件和 roles 浏览器复验。跨房实测留给 03D。 |
| T31–T32 | auto 首局编辑锁满员，取消后只启动一次。首局先确认再满员、满员后提交、下局暂停受理、后续自动启动、重建后确认继承。重复提交、迟到、临界离席与开始竞态由控制组件验证。 |
| T34 | **实机待验**。Windows 隔离浏览器与触控模拟只提供自动化证据。未取得两部实体手机。按 [Windows 试玩](../lan.md)记录电脑版本、手机 A/B 型号与系统、浏览器版本、两局 roomId、revision、显示值、候选、胜负和重启后状态。 |

## 基线与补测口径

- 初始组件、构建、兼容从上述基线加本项工作树开始，旧菜单、双服隔离、冲突及浏览器专项各有独立日志。旧菜单在正式专项提交重新构建后复验。端口冲突、双向停服与旧菜单均为本机补验。
- `host.mjs apply` 的断言调整见此报告验收记录提交，基于 `70859899965303960028907277bf66f68c1d67de` 加该测试改动。产品文件与集成测试均取专项提交。失败用例日志与最后通过结果分列。T16 只将对应 PR 的旧联机 UI、正常联机双端结束视为有效，不把定向结算或组件当作自然结算。

## 单房接入与 DS-04 交接

- `roles/index.mjs` 快照只追加本席和在线席的代号。每条请求从 owner 侧校验后的连接取席位。Node 只从这页的私有队列取命令，客机提供的 canManage 和 seatId 无效。自定义大厅、旁观和跨房 UI 都未参与这次试验。
- 入口点「房间设置」后，管理席先取得 beginEdit，再加载等待菜单。满员自动开局与编辑由同一队列争用。保存保留请求号，取消释放编辑权。游戏中显示只读设置，管理席可以用 holdNext 收到下一代回执。下局再确认一次后恢复自动。重建回执双端确认有时限，旧房若已销毁，客机须重新加入才能读新代状态。
- `apps/core/noname` 只挂接新客户端消息、UI 和 03B 菜单操作区。启动器、等待房生命周期、配置服务入口均在 `packages/dedicated-server/`。测试入口与复用浏览器场景在 `tests/guozhan/dedicated/config/`，端口和消息轨迹校验分别在 fixtures/services 和 fixtures/trace。
- DS-04 接连接恢复应在绑定撤销时单独吊销上一连接的权限。到达顺序只适用于当前等待房的连接。重建的每一代使用新房号，禁将和牌包等预初始化字段须回读成功。恢复需重新核对局、版本和管理权。

## 已知与未验

- [#292 首轮 ESLint](https://github.com/WentaoHu/noname_guozhanai/actions/runs/53086184787/job/164386975272) 报专用包重复声明全局项。包脚本用 `--global` 注册 URL、WebSocket 和计时器，两个 owner 页面文件也在注释中声明了它们。移除重复注释后，`pnpm --filter @noname/dedicated-server lint` 与 `pnpm --filter noname lint` 本机均通过。此复核只改 ESLint 声明。


- 首轮 `--isolation-test` 停旧服后，独立客机在第一回合托管选目标时遇到 `ReferenceError: attitudeOf is not defined`。基于上述 main 的开发工作树（初次构建），独立房 `f5c9a8d8-4f7c-4a76-9ea4-a38678fabe5e`，`noname/util/sandbox/security.js:201` 的序列化回调经 `ai/basic.js:206 chooseTarget`、`library/element/content.js:7452`、`ArrayCompiler.js:27` 到 `gameEvent.js:243`。复跑两方向停服均通过。合入后同线程基于最新 main 走双端回调复现，确认后另开修复 PR。
- Windows 的配置存储夹具原来将本机临时目录按 Linux 路径拼接，现按宿主平台落盘，模拟 macOS/Linux 的路径断言单独使用 POSIX。运行时单测初跑缺少静态网页，构建后通过。一次重启测试出现停服后进程检查超时，现以进程号和创建时间共同校验，仍检查两端口可复用。
- 启动配置的 apply 用例对卡包缺省排序有平台差异。Windows 得到 standard、extra，原样本为 extra、standard。改在用例中比较排序副本，仍校验两个完整 ID、单独应用回读和禁将重建。重启首轮按临时档的候选规则和初始快照误判了第二局的新候选数，后改为对照已保存值和引擎容量。
