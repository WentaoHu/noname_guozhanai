# 独立主机的公共接口与工作边界

[索引](README.md) · [依赖](tasks.yaml) · [验证](acceptance.md)

以下是首阶段约定，文件和导出由对应任务新增。采用 Node ESM，目录相对 `packages/dedicated-server/`。线程以参数注入协作，禁止依赖其他线程未提交的文件。若审计发现约定不可行，先在审计报告提出最小修订并同步消费者。

## 依赖方向与进程边界

- `packages/dedicated-server/` 是独立应用，调用已有大厅的进程入口并通过 WebSocket 通信。不要复制或直接导入带监听副作用的旧服务入口。禁止旧服务反向依赖独立应用，禁止两种模式共用进程内的连接表、房间表或计时器。
- A 拥有新包清单、独立安装说明及端口扩展。新包自行声明直接依赖，按仓库的分包锁文件约定安装。E 添加根目录便捷命令，验证全新安装并保留旧 `npm run setup` 的可用性。新功能不得依赖在旧启动命令里预先启动任何进程。
- [旧大厅](../../packages/server/src/index.ts) 的监听顺序按以下规则执行。已有 `NONAME_TEST_LOBBY_HOST` 优先，继续使用临时端口 0 并回报实际端口；普通进程显式配置 `LOBBY_PORT` 时校验为 1～65535 的整数，未设置时使用 8083。无效值报错，不回退。A 仅给所启动的独立大厅子进程传入指定端口，排除继承的测试覆盖，不修改全局环境。
- 独立模式只托管同版本的静态网页，主机显式连接 runtime.lobby。客户端的 `local` 使用当前网页主机名和默认大厅端口 8083。若使用自定义端口，玩家填写启动器显示的大厅地址。启动冲突或子进程异常时只清理本实例已取得的资源，不按端口或进程名杀进程。
- 新策略、身份、邀请、会话与持久化归新包。若旧协议能力不足，先记录最小通用扩展、旧客户端行为和回退方法，再增加显式启用的接口。旧路径默认关闭新增能力，禁止复制大厅分叉维护。共享路径按实际 diff 核对 [兼容矩阵](acceptance.md) 的受影响项，复用本 PR 对应版本已通过的同目标证据。

## 模块所有权

| 任务 | 入口 | 职责 |
| --- | --- | --- |
| 01A | runtime/index.mjs | 参数、构建检查、网页、大厅、唯一 Chromium、资源采样 |
| 01B | host/index.mjs | 一局中的游戏页面、建房、控制本地 AI、原始信号转成快照 |
| 01C | session/index.mjs | 创建和关闭每局上下文、人数门槛、结束判定、再开、停止 |
| 01D | tests/guozhan/dedicated/e2e.mjs（仓库根目录下） | 独立客户与黑盒验证，不修改正式启动代码 |
| 01E | main.mjs 与根 package.json | 连接三个模块、统一退出处理、生产命令与验收记录 |

## 约定的调用方式

```js
// E 负责装配。A、B、C 各自导出下面用到的函数。
const options = parseOptions(process.argv.slice(2))
const runtime = await startRuntime({ options, signal, emit })
try {
  await runSessions({ runtime, options, createHost, signal, emit })
} finally {
  await runtime.stop()
}
```

- A 返回的 options 含 humans、maxAI、webPort、lobbyPort。命令行分别为 `--humans`、`--max-ai`、`--web-port`、`--lobby-port`，默认 2、6、8090、8083。只接受整数，真人 2～7，AI 上限 1～6，8 减真人数不得超过上限。测试传两个独立可用端口，端口冲突即退出，禁止借用现有房间。
- runtime 提供 browser、origin（主机访问的 HTTP 源）、lobby（主机访问的 host:port）、stop()。A 负责浏览器进程与基础服务，启动失败自行回滚。C 每轮用 browser.newContext() 并在 finally 中关闭该上下文。B 在上下文内建页面，禁止再启动浏览器。
- B 导出异步 createHost({ context, origin, lobby, options, generation, signal })。建房成功后返回 { roomId, snapshots, start, finish, dispose }。snapshots 为异步可迭代对象，首条是当前完整快照，变化时推送，关闭后结束。start() 返回 Promise<boolean>，座位变动则返回 false 并推送更新。finish(reason) 等待结算送达或停止剩余 AI，dispose() 移除页面监听并释放本局页面。重复释放安全。
- 快照含 generation、roomId、phase（waiting / playing / over）、humans 数组。每项含稳定 seatId、dead、left，收到主动退房通知的席位另记 exited。等待期只列实际入座真人，开局后名单冻结，离房改标志。断线或托管不得把席位从名单删除。游戏端确认胜负才发 over；异常要抛出。B 核实身份映射，C 不读取 DOM。
- C 的 runSessions 返回 Promise，直到 signal 终止或不可恢复错误。每次创建新局递增 generation，先处理正常终局，再检查非空名单中每席均已离房，并且已主动退房或已阵亡。finish 的原因取 normal、allHumansDeadAndLeft 或 allHumansLeft。保证每代只执行一次，最后 dispose 并关闭上下文。主动停止或崩溃不可冒充胜负。

## 观测协议

E 提供同步 emit(event)，在 stdout 每行输出 `DS_EVENT ` 加 JSON。A 发 ready（origin、lobby），C 发 waiting（generation、roomId、joined、target）、started（generation、roomId、humans、ai，后两项为数量）、ended（generation、roomId、reason），E 发 stopped 或 error（stage、message）。waiting 在创建和人数变化时发送。D 用 generation 关联不同局，房间标识允许复用。禁止写令牌、真实手牌或个人信息。

测试与正式环境隔离。D 可以用合成事件自测解析器，不能用替身替代 E 的真机或浏览器验收。专用测试不得开启玩家入口上的调试通道。主线版本变动时先核实真实脚本与路径。

## 房间配置扩展协议（F1 至 03D，规划接口）

现有 A～E 导出和旧协议保持兼容。新增参数通过可选依赖注入，能力未接通时走原路径。F1 用真实代码核定下述接口、样例和类型；偏差应在 F1 合入前统一修订，其他线程按同一版本实现。

### 数据来源与边界

| 所有者 | 保存或传递 | 明确排除 |
| --- | --- | --- |
| 启动器 | 进程参数、文件路径、人数、AI 上限、开局策略 | 不接受客户端指定路径、端口和主机控制命令 |
| ConfigStore | 每个 profile 的 schemaVersion、profileId、revision、settings | 浏览器状态、凭证、管理员、编辑锁、局号、牌序、手牌、gameStarted、observeReady、guozhanRound |
| 单房控制器 | 稳定 roomKey、profileId、连接与角色、提交版本、应用版本、确认要求、下一局暂停标记 | 不持久化活动连接与编辑草稿 |
| 每局 Host | 临时 roomId、generation、当局冻结的有效配置和实际玩家绑定 | 不将本局随机势力、自动调整后的候选数回写为偏好 |

单房使用稳定的 default 配置。roomKey 跨自动重建保持，roomId 是当前大厅房间别名。多房由 DS-02 分配独立 profileId，初始可复制模板，默认不共享可写文件。每次进程启动生成新的实例标识，防止重启后局号从头计数接受旧请求。

以下为部分字段示例，缺省字段从当前版本联机定义补齐。文件仅供 F3 以后的实现使用。

```json
{
  "schemaVersion": 1,
  "profileId": "default",
  "revision": 3,
  "settings": {
    "guozhan_mode": "hanjin",
    "choice_num": "8",
    "aozhan": true,
    "guozhanPool": {
      "hanjinAdaptation": true,
      "factions": { "jin": true },
      "packs": { "guozhan_default": true, "guozhan_buchen_xia": true }
    },
    "banned": []
  }
}
```

- [联机定义](../../apps/core/noname/library/index.js)、[模式菜单](../../apps/core/noname/ui/create/menu/pages/startMenu.js)、[武将菜单](../../apps/core/noname/ui/create/menu/pages/characterPackMenu.js) 和 [卡牌菜单](../../apps/core/noname/ui/create/menu/pages/cardPackMenu.js) 提供字段与交互。F1 建立可序列化映射，保留引擎的实际值类型。只取允许字段，不复制整份 lib.configOL，不让 Node 直接加载依赖 DOM 的菜单。
- 建房与等待期提交都核对 characterPack、cardPack、banned、bannedcards、guozhanPool、zhinang_tricks 及 connect 规则；等待期的 changeRoomConfig 并未收齐所有字段。区分包启用列表与本机排除列表，完整集合按字段整体替换，CLI 的 `--packs` 仅提交增量，空数组和 false 不能被默认值覆盖。
- 已确认偏好经校验生成有效配置。切换牌堆保留晋偏好，实际生效遵循 [pool.js](../../apps/core/mode/guozhan/src/pool.js) 与维护范围。汉晋势备禁用应变及晋，汉晋固定牌堆按 [hanjinPile.js](../../apps/core/mode/guozhan/src/info/hanjinPile.js) 处理。未知字段、非法 ID、无效枚举给出字段级错误；旧数据仅按明确迁移规则转换。历史博物馆不可入池。
- 默认值由当前版本干净的联机设置产生，不能采集管理员手机偏好。校验结合 [patch/get.js](../../apps/core/mode/guozhan/src/patch/get.js) 和 [main.js](../../apps/core/mode/guozhan/src/main.js) 的合法配将规则，检查可供八席分配的组合。预检不得消耗正式对局随机序列、篡改将池或提前锁定本局势力。

### 模块交接

| 任务 | 约定出口与消费者 |
| --- | --- |
| F1 | 提供字段清单、共享正反例、配置适配接口与命令样例。定义 defaults、normalize、validate、toEngine 的输入输出、应用时机和错误。F2 与 03B 不分别维护字段枚举 |
| F2 | [配置存储](config-store.md)提供 load(profileId) 与 commit(profileId, expectedRevision, settings)，返回已提交快照。接收注入的默认值与校验能力。F3/03A 使用，07 可替换存储 |
| F3 | 在 main、runtime/options、host 和 session 连接配置服务。每代读取已提交版本，提供预检、应用及 appliedRevision 确认；返回 applied、rejoinRequired 或字段错误 |
| 03A | 单房控制器串行处理成员、编辑、提交、确认、启动和移交；扩展快照与 start 校验。03C 连接真实传输，02 按房复用 |
| 03B | 设置菜单可注入 get/set/commit/cancel，默认沿用本机行为。独立模式只改临时草稿，03C 替换模拟传输 |
| 03C / 03D | 03C 实现单房真实消息和 UI 接线，03D 校验多房作用域。常规大厅仅中转，不持有配置业务 |

### F1 字段投影和草稿

[字段矩阵](config-matrix.md)固定字段来源、准入与预检时机。[samples.mjs](../../tests/guozhan/dedicated/config/samples.mjs)是无 DOM 的合同夹具，F2 和 03B 各自导入，生产不得引用测试样例作默认值。F3 从同版本干净联机页导出纯 JSON 投影，Node 侧只消费投影。可离线生成的 CLI 目录与页面同源，帮助不加载 DOM。

投影为 `{fields, catalogs, defaults, aliases}`。fields 按完整叶路径索引，值为 `{label, type, values?, catalog?, writable, apply, reason?}`，type 为 boolean、string 或 string[]，枚举用 values，ID 数组用 catalog 指向 catalogs，apply 为 waiting、rebuild 或 disabled。目录包括 characterPack、cardPack、characterIds、cardIds、trickIds 和装备键 equipmentIds。将池按 packs、factions、hanjinLordDisabled 的单个 ID 展开；数组为单叶。aliases 只用于 CLI。设置对象本身保持嵌套。只收投影中可写的自有键，不接受原型路径、别名、未知嵌套项、运行字段和隐式类型转换。

`writable` 表示允许通过配置接口提交。03B 还须核对传统组件的入口和字段限制。干净联机武将页没有通用武将包开关，国战分类中的联机武将按钮也不会执行逐将禁用。两个字段仍由引擎消费。`characterPack` 和 `cardPack` 的投影值是启用列表，传统排除表为空表示全开，投影列表为空表示全关。等待更新时以实际提交和主机回读核验，数组引用相同可能让房主提前看到本机修改。

|接口（本项仅定义）|约定|
|---|---|
|defaults(projection) → settings|深复制可写默认偏好。排除表转启用表；展开将池缺省值，装备禁用位缺省 false，可稀疏保存|
|normalize(projection, file = {}, patch = {}) → {settings, temporaryPaths}|逐叶覆盖 defaults、文件、显式 CLI 补丁，先检查每层键与类型。数组替换，false 和 [] 保留。temporaryPaths 是补丁叶路径的去重数组，即使和档案同值也记录。无 I/O，不修改输入|
|validate(projection, settings, preflight) → Promise<Result>|先校验完整偏好、域和 ID，再调用注入的 preflight(settings) 复用引擎八席配将检查，返回 {effective, restrictions}。restrictions 为路径到原因的映射。保留不满足条件的合法偏好，拒绝无合法发牌组合。不把本局随机选择带回设置|
|toEngine(projection, settings, effective) → {config, apply}|仅投影有效联机键，附固定 player_number="8"，排除只读旧字段、控制参数与当局状态。config 为完整建房输入，apply 为路径到 waiting/rebuild 的映射。按变更路径取最严格时机，等待期更新也传完整嵌套值；回读后才能确认应用|

同步校验失败抛出带 code、path、allowed? 的错误。异步 Result 为 `{ok:true,value}` 或 `{ok:false,error:{code,path,allowed?,revision?}}`，path 为字段路径或参数名。结构和 CLI 使用 UNKNOWN_KEY、READ_ONLY、TYPE、VALUE、UNKNOWN_ID、EMPTY_LIST、EMPTY_MEMBER、DUPLICATE、CONFLICT。配将不足为 NO_PAIRS；文件和控制层另有 NOT_FOUND、VERSION、WRITE_FAILED、REVISION_CONFLICT、FORBIDDEN、STALE_ROOM、APPLY_FAILED。失败不提交部分变更，已落盘但应用失败保留 revision 并阻止开局。

03B 注入的适配器从 `{settings,effective,restrictions,temporaryPaths,revision,appliedRevision,canEdit}` 及本房编辑上下文创建深复制草稿。`settings` 是合并临时覆盖后的运行偏好，`effective` 是该偏好当前规则下的有效值，`appliedRevision` 表示主机确认的版本。get(path) 返回草稿副本，set(path,value) 仅改可写叶并记录明确编辑的路径，commit() → Promise<Result> 发送 changes，cancel() 丢弃草稿并释放编辑。失败保留可修正草稿，失权或换代销毁。成功返回最新快照，应用状态为 applied 或 rejoinRequired。03C 以可信连接绑定身份，在持久偏好上仅覆盖 changes，移除同路径临时值后另验运行配置。以下示例只改势包并清空禁将，临时追加的矢不写盘。

```json
{"instanceId":"server-a","roomKey":"default","roomId":"room-a","generation":2,"baseRevision":3,"requestId":"r1","editId":"e1","changes":{"guozhanPool.packs.guozhan_shi":false,"banned":[]}}
```

共享样例中 defaults 搭配缩小 catalogs 使用。mergeCases 的 expect、effective 按子集断言，cliCases.patch 是解析后的稀疏输入，error 表示整次拒绝，invalidSettings 逐项叠加到默认档测试。03B 可用 `draftCase.snapshot` 打开编辑，`request` 对照提交消息，`expected` 对照存档与本次运行的偏好子集。取消后原快照仍可重开。F2 可独立测试归一化及错误码。F3 以 cli、aliases 和 help 对照离线帮助。

### 启动参数与配置合并（F1～F3）

- F1 在同一字段清单中登记 [CLI 参数](roadmap.md)、合法 ID、类型和错误样例。映射 `--deck` 到 guozhan_mode，`--choice` 到 choice_num 的引擎类型，`--jin` / `--no-jin` 到 guozhanPool.factions.jin，`--packs` 到 guozhanPool.packs，`--banned` 到 banned。分包使用国战可玩分包 ID，避免混用通用 characterPack、禁用列表或显示名。
- F3 解析显式传入的字段，省略不产生覆盖。列表按逗号分隔，`--packs` 只追加，`--banned` 仍整体替换，以 `--banned=` 显式清空。拒绝空包列表、空成员、重复参数、互斥开关、未知 ID 和越界值。错误指出字段与合法输入，非零退出，不写档、不建房。`--help` 无需配置文件或浏览器，输出合法值、优先级、临时和保存示例后直接退出。
- F1 从 [pool.js](../../apps/core/mode/guozhan/src/pool.js) 的 guozhanCategories 和 guozhanExpansionSwitches 核定联机可选分包。接受规范 ID 和去掉 `guozhan_` 的短名。`buchen` 展开为不臣上、中、下，`bingqing` 展开为矢、弩、发，`zhenshibianquan` 展开为阵、势、变、权，`all` 展开为全部联机可选分包。排除展览和不可选条目。别名与单包重叠时按规范 ID 去重，任一未知项使整次请求失败。
- `bq_shi`、`bq_nu`、`bq_fa` 依次映射到 `guozhan_bingqing_shi`、`guozhan_bingqing_nu`、`guozhan_bingqing_fa`。`shi` 只映射 `guozhan_shi`（势）。按完整名称匹配，禁止按末段猜测。
- F2 在默认值与文件合并后，仅把 `--packs` 展开后点名的分包设为 true。保留其余包的原值和势力、君主、野心家及禁将。已关闭的标准包仅在点名时打开，`all` 包含标准包。临时层和持久化使用规范分包键，禁止存入别名。03C 按单个分包追踪编辑，修改一个包不能把其他临时追加项一并保存。
- F2 提供纯合并函数。先取同版本联机默认值，再叠加所选档，最后叠加 CLI 房间字段。保留未指定的嵌套偏好、显式 false 和空禁将。合并后与手机共用规范化、校验和配将预检。人数、AI 上限、端口、路径和启动控制参数不进入 settings。
- F3 默认保留进程内覆盖，每代按所选档和该覆盖重新构建有效值。临时覆盖不写入文件、不增加持久化 revision，重启不传参即消失。仅 `--save-config` 在完整预检通过后将合并偏好向所选档提交一次，成功后清除临时层。重建不重写，写失败停止启动。保存偏好，不保存随机结果或条件裁剪后的有效值。
- 03C 向手机标出临时字段。管理员明确修改并成功提交的字段解除对应临时覆盖，未编辑字段保留原覆盖且不随其他改动写盘。按变更字段合并持久偏好并校验持久配置和本次运行配置，取消或失败不丢临时值。

### 存储与应用

- Windows 默认文件为 `%LOCALAPPDATA%\NonameGuozhan\dedicated-server\profiles\default.json`。其他系统使用用户数据目录。F3 新增可选 `--config <file>`，相对路径按调用目录解析。仅停服时手工编辑，启动时读取，运行中由服务持有唯一写入权。测试必须使用临时目录。
- 缺少默认文件才初始化；显式指定的文件不存在时报告路径与创建方法。按版本迁移，拒绝未来版本。解析、校验失败时保留原文件，提示使用已验证的备份恢复，不静默覆盖。写入串行化且同一路径排他，校验 revision 后备份上个有效版本，同目录临时文件写完原子替换。只有成功提交才递增一次，失败继续保留旧版本。
- 提交前完成结构、规则、配将预检。提交后广播已保存版本，主机回读验证真实生效值后才更新 appliedRevision。需要初始化的字段在创建模式前注入；不能热更新时仅重建等待房，通知重入并防止旧请求复活。应用失败须标记“已保存、未生效”，阻止开局，支持修正或显式恢复旧值为新版本。配置错误不能走主机崩溃重试循环。
- 正常、提前结束和进程重启均取最后成功保存的偏好，再应用当前进程的临时覆盖。新局独立构建有效配置；进行中的游戏只读冻结版本。发布给客户端的是脱敏快照，不包含磁盘路径、凭证或其他房间数据。

### 手机管理、确认与开局

DS-03A 的 Session 接线、请求结果和后续传输边界见 [单房控制入口](room-control.md)。

1. 受信局域网由首名有效真人入座成为本房管理员，DS-06 私人入口仅从有管理资格的成员中选任，旁观者和 AI 不参与。显式移交或离开时按仍在线且有资格的真人入座顺序选继任者，无人则清空。移交作废旧编辑权和未提交草稿，保留已提交值和待确认要求。管理员离开不销房。管理权来自本局可信连接，不把真人设为 game.onlinezhu，不接受客户端自报权限。
2. 读取返回有效值、偏好、字段限制、revision、appliedRevision、权限和等待状态。写请求携带实例、roomKey、roomId、generation、baseRevision、requestId，编辑中另绑定服务端签发的编辑标识。按连接验证成员、管理员、当前局、阶段及版本。重复请求只返回同一结果，旧版本冲突返回最新快照；跨房、旧连接及未知字段均拒绝。入口只在协商独立模式后开放。
3. 等待区使用 beginEdit、commit、cancel、confirm、transfer；只有获准的编辑者能提交。编辑获准即阻止启动。取消丢弃草稿，恢复编辑前确认状态；提交成功且应用成功视为确认。校验或写盘失败保留错误和编辑机会，不能自动开局。保存期间的移交、退出和开始按同一房间队列决定先后，旧权限不得追加操作。
4. 默认 auto 沿用满员即开。可选 confirm-first 每次进程启动后每房首局待确认，之后自动继承。显式确认可早于满员。允许管理员请求 holdNext，收到确认后下一局暂停自动开局；请求必须绑定目标代并在该次确认后消费一次。若结算页发出时旧房已释放，明确告知未受理，提供下一房开局前的设置入口。禁止通过延迟若干秒猜测用户是否编辑。
5. 在 session/index.mjs 中按最新完整快照判断人数达到目标、配置有效且已确认、无编辑或保存、提交与应用版本一致。状态或版本改变即唤醒，即使 joined 未变化。扩展 host/page.mjs 的快照去重键和最终 start 检查，在主机页同一任务内复核代号、许可版本、编辑状态与座位后再锁定点击。编辑与开局只允许一个先获准，已进入 starting 就拒绝当局编辑。人数回退要解除未完成的开局保留，原有丢席、断线、提前结束及结算回执保护保持。
6. 保持原 DS_EVENT 必填字段和顺序，扩展字段只记录配置版本、确认阶段、人数和脱敏错误码。区分保存成功、应用完成、需重新加入与失败。等待区不得因配置更新误报 started 或 ended。

## 单房邀请、恢复与云端接入（DS-04、06、07）

- DS-04 的恢复凭证绑定实例、roomKey、当前 generation 和席位。每次恢复重验资格、替换旧连接，失效令牌不恢复编辑权。DS-09 前不承诺进程重启后续局。
- DS-06 负责成员、邀请和访问资格。先核验资格，再由服务端把唯一获准的稳定 roomKey 解析到当前房间。自动重建更新 roomId 和 generation，不扩展邀请权限。邀请码用于兑换，恢复凭证用于原席重连，03A 管理员负责设置，owner 始终由 AI 主机持有。临时访客不参与管理员选举与移交。
- DS-07 只让手机从 GitHub Pages 加载客户端。手机经 HTTPS/WSS 直接访问 Azure 私人入口，Pages 不代理消息、不存密钥。Azure 侧运行完整独立主机并持久保存偏好和访问状态。限制一个运行实例与单一写入者，发布时校验客户端与主机版本。保持旧局域网命令、端口和空闲等待行为。
- DS-02 在上述单房解析接口后增加房间目录，按成员过滤可见范围。DS-03D、DS-05 分别验证跨房权限和并发容量。公网放开多房需两项证据，单房上线无需多房组件。
