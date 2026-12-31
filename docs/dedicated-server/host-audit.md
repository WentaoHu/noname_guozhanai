# DS-00 主机与座位审计

[DS-01B](DS-01B.md) 和 [DS-01C](DS-01C.md) 的直接前置均为本项合入 main。合入后可并行开始，沿用 [contract.md](contract.md) 的签名。B 要处理开局途中掉席和客机胜负视角两个实测问题。C 可独立使用快照替身。当前没有连续开房或手机验收结论。

| 基线 | 本次环境 |
| --- | --- |
| 分支创建时的 `origin/main` | `961500eef566650d8073fe26c3b18aa6c81f85bd`，独立 worktree，分支 `ds/00-lan` |
| 本机 | Windows x64，Node 24.13.0，pnpm 10.32.1，Playwright Core 1.56.1，无头 Edge 159.0.4402.78 |
| Cloud | `4c4f786e71dd6130b456069d8733cb1154189090`，Linux x64，Node 24.22.3，pnpm 10.32.1，Playwright Core 1.56.1，系统 Chromium 156.0.8078.79（无头），CPU 配额 4 核 |
| 游戏 | `lib.version=1.11.3`，`lib.versionOL=27`，国战八席，默认 `normal`，未指定晋将、将池、速度或测试牌堆 |
| 变更 | 仅本报告和[隔离探针](../../tests/guozhan/dedicated/audit.mjs)。未改共享路径、启动、协议、依赖、引擎或客户端 |

## 复现与取证边界

以下是本机命令，从仓库根目录执行。安装命令见[根 README](../../README.md)。本机 pnpm 命令使用 `npx --yes pnpm@10.32.1` 调用，缓存可用时加 `--offline`。

```sh
npm run setup
pnpm test:guozhan:prepare
pnpm test:guozhan:built --parallel 5
node tests/guozhan/online.mjs
node tests/guozhan/dedicated/audit.mjs
```

准备和构建完成后才读取网页。原单机与原联机基线按序执行。探针开发时也在同一份只读构建上用独立进程试跑。原[联机测试](../../tests/guozhan/online.mjs)的 `connect`、`play` 展示连接、联机菜单、按房间键加入和开局路径。`pollMatch` 给两端点托管，且测试另设汉晋将池与速度，只用作自然结束基线。

探针各局使用同版网页、全新独立浏览器上下文、同名客机 A/B。每次仅连接本次回环实例，不读取线上房间。输出每个阶段的 JSON，客机数组依入座顺序为 A、B。原始 ID 在内存交叉核对，日志用角色与位置代替。这里的“真人”指可手动控制的远程席，选将由测试点击各自页面的合法按钮，不代表真机试玩。除显式托管对照外，两客不开托管。

### 本机四局证据

一轮完整实测使用网页 55898、大厅 59416，均绑定 127.0.0.1。位置是主机页 `dataset.position`，从零开始，每局随机。下表每格的两个数字依次为 dead、left，0 为假、1 为真。

| 局与采样点 | 主机位置 | A 位置与状态 | B 位置与状态 | 主机 over |
| --- | --- | --- | --- | --- |
| 1 开局广播即断开 | 本地 | 无映射 | 有映射 | 未采 |
| 2 两客待选 | 0 | 3 · 00 | 2 · 00 | false |
| 2 A 关页后进入回合 | 0 | 3 · 01 | 2 · 00 | false |
| 3 主机先死 | 0 | 2 · 00 | 4 · 00 | false |
| 3 真人都死、都留房 | 0 | 2 · 10 | 4 · 10 | false |
| 3 A 退房 | 0 | 2 · 11 | 4 · 10 | false |
| 3 B 关页 | 0 | 2 · 11 | 4 · 11 | false |
| 4 主机败，两个客端都显示败 | 0 | 3 · 00，预期胜 | 7 · 00，预期败 | true |

1. **transition**　两客完成入座后，A 收到 `gameStart` 即关闭自身 WebSocket。主机已离开等待，八席仍齐，`aMapped=false, bMapped=true, unconnected=7`（含主机）。这一时点 A **根本没有获得对局 playerid 映射**。重跑若关闭晚于分座，按输出区分，不能假定每次调度相同。
2. **disconnect**　空房 → A → 临时第二客 → 该客点“退出联机” → B 加入，主机计数依次 0、1、2、1、2，场上始终零席。开局主机自动选将，两台客机各停在自己的选将事件。关闭 A 页面后，主机收到对应 `onclose`，待答值从 `_noname_waiting` 变为 `ai`。A 未死，B 提交选择后八席完成选将并进入回合。仅旁听大厅列表的另一页仍看得到该房。再关闭主机页，B 收到 `selfclose`，列表中原房消失。
3. **death**　两客分别点击选将并核对各自的将对。A 单独开启托管再关闭，B 保持手动。主机、A、B 依次执行引擎 `die()`，`checkDie` 累计 1、2、3 次。主机阵亡后仍能处理后两次死亡。A 走 `ui.click.exit()`，B 留房后再关页。主机连接一直打开，八个 playerid 仍可索引。
4. **result**　指定 A 为胜方，核对主机 `lib.onover`、客机 `_status.over` 和结算标题。等两客都显示结果再关主机，两个页面收到 `selfclose` 后 `game.ws=null`，结算框仍在。**送达通过，胜负视角失败**。基线的 `checkOnlineResult(player)` 用 `winner.isFriendOf(game.me)`，忽略参数。主机失败时，获胜的 A 也显示“战斗失败”。探针逐席报告 `matches` 与总数 `guestResultMismatches`，退出码 0 表示取证和信号断言完成，不表示这个缺陷已修复。

后两局的定向注入只在测试主机页。选将期间用 `chooseCharacter.insertAfter` 在选将后、开局技能前插入可分步推进的事件。死亡局直接调用 `Player.die()`，未走伤害和濒死救援。结算局明置，若 A 与主机同阵营则将 A 的 identity 设为独立的 `ye`，指定 `winner_id` 后调原 `checkResult()`。此前未改身份且 A 与主机敌对的试跑也复现同一错判。未写死亡、离线、托管或终局标志。此处验证结算传播，未用指定胜方证明自然胜负规则。

### Cloud 四局复核

沿用已安装的依赖，设置 `HARNESS_BROWSER=chromium`，用 `PLAYWRIGHT_BROWSERS_PATH` 下的 `chromium-1194/chrome-linux/chrome` 链接到 `/usr/bin/chromium`。在干净的 PR 分支头先运行 `pnpm test:guozhan:prepare`，重新构建 4,428 个文件，再运行 `node tests/guozhan/dedicated/audit.mjs`。网页和大厅只监听回环临时端口 40751、43239。四局串行，退出码 0。

| 局 | 观测结果 |
| --- | --- |
| 1 transition | A 收到 gameStart 即断开，八席齐但 A 无映射，B 有映射，unconnected=7。 |
| 2 disconnect | 等待人数 0→1→2→1→2。A（位置 4）待选时关页，仍存活且已离房，B（位置 6）完成选择后进入 phase。关闭 owner 后 B 收到 selfclose，房间从列表消失。 |
| 3 death | 主机先死，随后 A（位置 5）、B（位置 3）依次死亡。两客先后离房，三次死亡均记录，最终两客都 dead 且 left，主机仍连接，over=false。 |
| 4 result | 主机败。按 winner.isFriendOf 逐席核对，A（位置 2）和 B（位置 1）都应胜，均显示“战斗失败”。主机关页后两端仍保留结算框。 |

两次第 4 局的 B 预期胜负不同。本机错 1 席，Cloud 错 2 席（`guestResultMismatches=2`）。两次都复现了获胜客机显示主机败局的问题。后续须分别断言结果送达与每席胜负。

## 信号与顺序

下表“实测”表示探针观测输入与结果，函数内部路径按基线源码核对。“只读”项未制造对应运行条件。路径以 `apps/core/noname/` 为起点，另列目录除外。

| 信号与依据 | 触发、样例与局限 |
| --- | --- |
| 实测 · [旧大厅](../../packages/server/src/index.ts) `WebSocketServer`、`listening` | 子进程 `node --import tsx packages/server/src/index.ts`，`NONAME_TEST_LOBBY_HOST=127.0.0.1` 选择端口 0，经 IPC 取实际端口。网页用 Vite preview 的独立端口 0。只关闭自己创建的资源。 |
| 只读 · 同一入口及 [connect.js](../../apps/core/mode/connect.js) | 基线没有 `LOBBY_PORT` 支持。传统网页/大厅 8080/8082，输入 `local` 展开为 `(location.hostname \|\| "localhost") + ":8082"`。01A 规划 8090/8083，测试变量优先于显式合法端口，再到默认 8082，非法值须失败。新包给自己启动的普通子进程排除测试覆盖，B 显式使用 runtime.lobby，不能回退。 |
| 实测 · 大厅 `connection`、`handlers.key/create/config/enter`、`buildRoomList` | `roomlist` → `key` → `create` → `createroom` → owner 上报 `config` → 可见并允许进入。owner 是创建房间的连接。实测 `game.roomId === game.onlineKey`，对外日志须用本局不透明别名。列表计数遍历房间连接，包含 owner，不能作为已入座真人数。 |
| 实测 · [content.js](../../apps/core/noname/library/element/content.js) `waitForPlayer`、[game/index.js](../../apps/core/noname/game/index.js) `createServer/updateWaiting` | 暂停前初始化首格 `connectPlayers[0].playerid="1"` 和 `onlinezhu="1"`，等待时未读到 `game.me.playerid`。客端 `message.client.updateWaiting` 算出的是布尔值 false。只读的 `message.server.startGame/changeRoomConfig` 等比较 `this.id == game.onlinezhu`，管理权与大厅 owner 分属两层。 |
| 实测 · [library/index.js](../../apps/core/noname/library/index.js) `message.client.onconnection/onmessage/opened`、[init.connection](../../apps/core/noname/library/init/index.js)、[NodeWS](../../apps/core/noname/library/element/nodeWS.js)、[Client](../../apps/core/noname/library/element/client.js) | 大厅 `enter` 通知 owner，建 NodeWS 和 Client，`opened` → 客端发 `init` → 主端 `server.init` 填可用格 → 客端 `client.init` 设 onlineID → `server.inited` 更新等待区。两客各自的 `onconnection(wsid) = NodeWS.wsid = Client.id = 等待 playerid = 客机 onlineID`。裸连接在 inited 之前就会进 clients。 |
| 实测 · [ui/create](../../apps/core/noname/ui/create/index.js) `connectPlayers`、`waitForPlayer`、[国战 start](../../apps/core/mode/guozhan/src/main.js)、`game.randomMapOL` | 主机点 `ui.connectStartButton` → resume → 退出等待、上报 gameStarted、删除等待格、广播 gameStart、显示托管 → 准备将池 → 分座 → [chooseCharacterOLContent](../../apps/core/mode/guozhan/src/patch/content.js)。按钮只检查最低人数。随机分座按当时 clients 分配，跳过 game.me。主机重新 get.id()，管理值仍为 "1"。五个普通 AI 无 ws。两客 ID 在正常分座及选将后不变。按源码，客端旋转座次让自己居首。 |
| 实测 · [ui.click.auto](../../apps/core/noname/ui/click/index.js)、`message.server.auto/unauto`、[Player](../../apps/core/noname/library/element/player.js) `isOnline/isOnline2/isOffline` | 主机在 game.me、八席及可见按钮就绪后点一次，`_status.auto=true`，本地 `!!game.me.isAuto=false`。A 托管时主机读到 `isAuto=true`，三个方法依次 false/true/false，取消后恢复手动。单看 isOnline 会误报离房。本地和普通 AI 无 ws，三者均可为 false。 |
| 实测 · 大厅 `client.on("close")`、`message.client.onclose`、`Client.close`、`Player.unwait` | 等待区按钮与阵亡后的 `ui.click.exit` 都经 [game.exitOnlineRoom](../../apps/core/noname/game/index.js) 关客机 ws。关页也使大厅向 owner 发送 `onclose(wsid)`。NodeWS → Client.close 移出 clients、置 closed。等待时清除格子 ID；开局后保留 lib.playerOL，调用 unwait("ai")。同一帧不能区分主动离房和掉线原因。 |
| 实测 · `content.die`、[国战 Player.dieAfter](../../apps/core/mode/guozhan/src/patch/player.js)、[hooks.checkDie](../../apps/core/noname/library/hooks/index.ts) | 从 players 移入 dead → dieAfter → tryResult → checkDie 钩子。死亡与 socket 独立。钩子实测时 dead 已含目标，正常结算可能更早发生。勿用体力、DOM、昵称后缀或只遍历存活席判断。 |
| 实测 · [国战 checkResult/checkOnlineResult](../../apps/core/mode/guozhan/src/patch/game.js)、`game.over`、`lib.onover` | 主机 game.over 先防重入并置 over，遍历 players + dead 对 isOnline2() 发送结果，稍后调用 onover，样例 `[false]`。客端 game.over 走独立显示分支。主机 onover 不是送达确认；平局可能是 null，不能按 truthy 触发。录像结束与重连也可置 over（只读）。 |
| 实测 · 大厅 `connection` 的 close 处理、`message.client.selfclose` 和 `lib.element.ws.onclose` | owner 断开 → 房内其他客户端收到 selfclose，服务删除该房、更新列表。普通客机关闭只通知 owner 并更新列表。onlinehall 且 over 时保留结算页面，游戏中断没有此保障。 |
| 只读 · `Player.wait`、大厅 heartbeat、`message.server.init` 的 reinit/observe 分支 | 待答超时为 choose_timeout 秒再加 5 秒，unwait 后请求关闭；大厅每 60 秒检查上次心跳，未回则发起关闭。无输入本身不是离房。重连分支可把新 Client.id 改回旧 id，底层 wsid 仍可能不同。旁观可进入 observing。未测网络黑洞、重连授权、旁观或同凭证多开。 |

## 交给 DS-01B

- **隔离与连接**　[01A](DS-01A.md) 提供 runtime，B 只用注入的 context、origin、lobby。沿用旧大厅独立进程和 `roomlist/key/create/config/enter`、`onconnection/onmessage/onclose`、`send/close`、`selfclose`。大厅负责转发与房间生命周期，页面持有 owner。勿导入有监听副作用的入口、借用旧大厅或在旧包注册新模块。原始房间键仅在页面内部用于入房，给 C 和日志的 roomId 用本代别名。
- **入座**　可在 `game.updateWaiting` 完成后读取，首次也全量读取。按有 playerid、绑定当前 Client、inited、未 closed、非 observing、非本地的可用格取交集。用 ID 去重，检查实际 clients 和绑定席一一对应。若存在半初始化或多余连接，不能直接点击，randomMapOL 不按等待格分座。同名允许，连接 ID 仅能标识该连接；同凭证重开应在内存校验冲突，不将凭证写入快照。
- **锁定与校验**　在同一页面任务内复核、锁定、保存远程 id 与 Client 引用、点一次开始。点击前人数变化返回 false。正常开局用本代内稳定 seatId 关联原 Client.id、lib.playerOL[id] 及当前 ws，位置变化或主机 "1" 消失不影响关联。必须复核八席 ID 唯一和冻结名单一一映射。第 1 局证明点下后仍可能丢席；映射缺失时应报告启动异常并清理，不能在已经启动的页面返回等待或把陌生 AI 认作断线席。若要无缝续局，需另验如何保留分座时的原连接与离线标记。无需修改本期接口。
- **运行**　只在主机页观察托管按钮、暂停与事件变化，防止重复点击反向取消。用 `lib.hooks.checkDie`、`lib.onover` 和 Client 关闭处理后的全量读取交叉校验。关闭事件按当前绑定核对，迟到的旧连接通知不得覆盖新连接。每次发送完整快照，卸载监听随 dispose。页面崩溃、owner 中断、将池失败走异常。
- **结算**　先验证主机胜负，再验证各客端显示。当前协议未发现逐席显示回执。第 4 局由测试直接观察两客后才关闭 owner，不能由此推出生产中立即关闭安全。B 需验证送达保障、同阵营与敌对视角，优先评估仅独立主机页的适配。旧国战结算错判另行处理，本次保留现场。

## 交给 DS-01C

- 只消费 `generation / roomId / phase / humans[{seatId, dead, left}]`。waiting 允许 0→1→2→1。人数不足一直等，达到目标调用一次 start，返回 false 等新快照。playing 后固定原名单，映射丢失、名单缩水或跨代数据不能当作全员离房。
- 以第 2、3 局为替身输入。逐席判断 `humans.length > 0 && humans.every(p => p.dead && p.left)`，仅已开局可用。离线存活、托管、电脑先死、死后留房都继续。先死后退及先退后死都要重算。第 3 局最后一个快照符合提前结束条件，引擎不会因这个条件自动结算。
- 对同代已确认的 over 优先 `finish("normal")`，保留送达窗口；否则满足条件才 `finish("allHumansDeadAndLeft")`，停止 AI，不调用 game.over 伪造胜负。每代一次，忽略旧代通知，finally 中 dispose 并关闭该 context。中断不再开局，崩溃报错且限制重试。竞态、重复终局与停止由 C 的假时钟测试覆盖。

## [验收矩阵](acceptance.md) 对照

### 原模式复测（T16 部分证据）

各命令单独记录退出码。Cloud 在单机中止、单项失败后仍独立执行联机。Cloud 的网页来自分支头，Actions 使用 PR 合并预览，不能混用两者的版本或统计。

| 环境与命令 | 结果 |
| --- | --- |
| Windows 原记录 | 安装和构建通过。单机 1,151 个场景中 25 个入口超时，1 个张绣「附敌」失败，单项也失败。串接的联机命令未启动。 |
| Cloud `pnpm test:guozhan:built --parallel 5` | 按要求中止并改为两并发。中止前有 290 次超时，其中点击国战入口 269 次（12 秒）、等待场景结果 20 次（20 秒）、页面导航 1 次（20 秒）。 |
| Cloud `pnpm test:guozhan:built --parallel 2` | 从头重跑，按要求在 144 个场景通过、0 失败时停止。按场景名核对，其中 54 个曾在五并发时入口超时，7 个曾等待结果超时。两轮停止时分别有 5、2 个关页错误，单列为中断。 |
| Cloud `node tests/guozhan/run.mjs --parallel 2 "附敌：AI给牌后，黄忠孟获档位和为十"` | **失败**（退出码 1）。仅匹配 [张绣场景](../../tests/guozhan/skills/gz_zhangxiu.test.mjs) 1 个，实际并发 1。种子 812，交牌后 3 号位触发 damage 和 changeHp，1 号位体力期望 1、实际 3。与本机单项一致。 |
| Cloud `node tests/guozhan/online.mjs` | **通过**（退出码 0）。独立进程，回环大厅 43017，报告目录 `1798701922951-sp4B8r`。双方托管、各见八席、保持连接，410 秒后双端在第 23 回合自然结算，均无异常。 |
| [Actions 国战联机 #50](https://github.com/WentaoHu/noname_guozhanai/actions/runs/52912551973) | **通过**。合并预览 `45c90d334`（`4c4f786e7` 与 `d84c4ff34`），与 UI 检查并跑，152 秒自然结算，双端均为第 27 回合、异常 0。 |

两并发对照支持部分超时与负载有关。本机 25 项缺逐项名单，不能断言全部恢复。两轮均未跑完全量，T16 不计全通过。张绣单项已进入断言，需另查 AI 决策与场景预期。原联机脚本核对连接、托管、异常和结算回合，不核对每席胜负，不能据此关闭 T08 风险。

### 专项与集成边界

- **通过**　专项四局取证、原入口无新包依赖核对。仅组件证据覆盖 T02、T04、T05、T06、T07、T08 和 T16 的部分行为。**失败**　T08 相关的客机胜负视角。开局掉席另见第 1 局。
- **未运行**　双手机、三人门槛、手牌可见性、完整响应链、长时间空闲、连续两局与自动重建、进程中断恢复、双实例及端口覆盖 T13～T15。没有接管默认端口。DS-00 不实现启动器或会话循环，不宣称整套 T01～T16 通过。
