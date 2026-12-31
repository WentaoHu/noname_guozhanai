# DS-01F1 国战联机配置矩阵

初稿基于 main `3bab40389`（含 #265、#266），Cloud 复验基于 `53acc6a55`（已合入 #268）。[协议](contract.md#f1-字段投影和草稿)约束 F2、F3、03B 的交接。[样例](../../tests/guozhan/dedicated/config/samples.mjs)可在无 DOM 的环境直接导入。本文记录传统行为及独立模式准入建议，DS-01E 尚未解析新增参数。

## 读写与应用时机

以下源码路径相对 `apps/core/`。G 指 `mode/guozhan/src/`，N 指 `noname/`，菜单指 N 下的 `ui/create/menu/pages/`。

1. [library/index.js](../../apps/core/noname/library/index.js) 的 `guozhan.connect` 定义 12 项（L）。[startMenu.js](../../apps/core/noname/ui/create/menu/pages/startMenu.js) 的 `node._initLink` 补 4 项（D），按当前模式保存 init，已有本机值优先，跳过隐藏的 connect_junzhu。L、D 每行的传统键都是 `lib.config.mode_config.guozhan.connect_<字段>`，存档和 configOL 均去掉 connect_。所有枚举均为字符串，布尔项只收 true/false。下表均属 T17、T23，另标专项。
2. [game/index.js](../../apps/core/noname/game/index.js) 的 switchMode 先把模式包置于联机目录前端。有 configx 时逐键复制，缺键不会再走默认分支。否则遍历 connect（跳过 update），再合入下表六项。startMenu 的 enteringroomserver 创建分支也组装这六项，普通大厅还存在只传身份后由主机切模式的路径。F3 应在初始化前提供完整投影。
3. 等待期点“应用设置”只提交 connect、智囊和整个 guozhanPool。主机直接 broadcastAll，在线房主发送 changeRoomConfig，N/library/index.js 同名处理器核对 onlinezhu 后按顶层键覆盖、广播和通知大厅。它没有补全四个遗漏字段，也没有深合并或完成配将验证。手机不能直接调用该处理器。
4. 表中 **等** 表示等待期可覆盖，须在开局前回读，未证实时重建。**建** 表示 F3 保守地重建等待房并提示重入，涉及初始化、缓存或旧菜单漏传。**禁** 表示不开放写入，无重建操作。这是独立服应用建议，传统 restart 标志只影响菜单提示。所有写入先做预检，游戏中冻结。

## 模式与动态选项

|来源 / 字段|界面、默认及合法值|分类 / 时机|实际读取、有效值和限制|
|---|---|---|---|
|L guozhan_mode|游戏模式 normal，见五牌堆表|可用 / 等 T18|G/main.js 等 waitForPlayer 后设置 _status.mode 并选堆。非法值原实现回退 normal，独立服拒绝|
|L player_number|游戏人数 "8"，传统 2 至动态上限（通常 12）|不适用 / 禁|N/library/element/content.js waitForPlayer 取整为 number，host/page.mjs 校验八席。CLI 人数只分配真人和 AI|
|L choice_num|候选武将数 "7"，"5" 至 "10"|可用 / 等 T22|复用 config.choice_num，G/patch/content.js 联机选将传 Number 给 getCharacterChoice，受剩余可配将数限制|
|L aozhan|鏖战模式 true|条件 / 等|G/skill/character/rest.js 16255 附近检查开关与存活人数、势力等触发条件|
|L separatism|群雄割据 false|可用 / 等|G/main.js 等待后置 _status.separatism 并广播，影响跨势力配将；下一代新页清除旧状态|
|L shenInGuozhan|神武将选择势力 false|条件 / 建|G/main.js startBefore、开局注册及 onreinit 处理 selectGroup、groupInGuozhan。现役池未证明有满足条件的神将，不放开无双包|
|L initshow_draw|首亮奖励 mark，可选 off/draw/mark|条件 / 等|G/patch/player.js 785 附近首亮时关闭、摸牌或给标记|
|L viewnext|观看下家副将 false|条件 / 等|G/skill/character/rest.js 16233 附近检查联机开关，选将后触发|
|L zhulian|珠联璧合 true|条件 / 等|G/patch/player.js perfectPair 先检查联机开关，还须满足组合与明置条件|
|L junzhu|替换君主 init true，菜单跳过，干净值可缺失|不适用 / 禁|实际替换读取 guozhanPool.jun，禁止把 init 当成君主默认开启|
|L jinEx|文德武备 true|不适用 / 禁|G/character/rest.js 模块初始化读取到未使用的 bool，没有现役晋版切换，不回退旧晋|
|L change_card|启用手气卡 false|可用 / 等|G/main.js 261 附近联机起手阶段检查，未实测换牌交互|
|D choose_timeout|出牌时限 "30"，10/15/30/60/90 秒|可用 / 等|N/game/index.js 与 N/library/element/content.js 7875 附近取秒数转换为毫秒，事件可临时调整|
|D observe|允许旁观 true|不适用 / 禁|N/library/index.js server.init 可在开局后转旁观，但独立 host/page.mjs 先拒绝 frozen 或超额连接，实际不可旁观|
|D observe_handcard|允许观看手牌 false|不适用 / 禁|N/library/index.js 12946、13204 旁观重入、换视角检查。无旁观入口，不能给玩家查看他人手牌|
|D mount_combine|合并坐骑栏 false|条件 / 建|N/get/is.js mountCombined 为真直接返回，false 回退 _status.mountCombined 或本机 mount_combine。须隔离缓存并核对槽位，不能仅回读 false|

G/patch/game.js getRoomInfo 还显示旧 guozhanpile 布尔值，未定义联机输入，不能据此判牌堆。onlyguozhan、自由自组牌堆、单机音效、调试选将等不投影。mode、version、number、guozhanRound、observeReady、gameStarted 均属运行态。

## 通用包和列表

均来自 lib.config 下的传统键，偏好数组按字段整组替换，空数组有效。目录按当前网页加载结果取值，不能把小样例当完整目录。

|字段 / 菜单|传统键、默认和域|分类 / 时机|实际消费|
|---|---|---|---|
|characterPack 武将包|characterPackMenu.js 通用 togglePack 写 connect_characters，默认排除 diy。值为 lib.connectCharacterPack 减排除项的 ID 数组。干净国战武将页只有国战分类，未挂载通用包开关|引擎可用 / 建 T19|G/patch/get.js guozhanEnabledCharacters 取 mode_guozhan、允许的其他包与启用表交集，仍受分包、禁将和 filter 限制|
|cardPack 卡牌包|cardPackMenu.js togglePack 写 connect_cards，默认排除 guozhan、yingbian，启用 extra、standard。值为 lib.connectCardPack 减排除项的 ID 数组|条件 / 建 T18|switchMode 拼 cardPackList，随后 G/main.js 用本局固定堆覆盖列表。牌堆内容由 guozhan_mode 决定，扩展附带效果待证|
|banned 禁将|connect_guozhan_banned，默认 []，可被国战规则选用或替换的现役武将 ID 数组。characterPackMenu.js 的 getBannedConfigName 解析此键，国战分类中的联机 banCharacter 提前退出|引擎可用 / 建 T21|guozhanEnabledCharacters 先排除。禁将不因其包暂关而丢失。03B 核对草稿的编辑入口，F3 验证 CLI 和实际候选|
|bannedcards 禁卡|connect_guozhan_bannedcards，默认 []，联机卡名 ID 数组|条件 / 建 T18|cardPackMenu.js 显示，N/get/index.js 详情写入。N/ui/create/index.js 3941 仅过滤未标 _replaced 的牌，汉晋两堆保留偏好但跳过过滤|
|zhinang_tricks 设为智囊|connect_zhinang_tricks，默认 guohe、wuxie、wuzhong、dongzhuxianji，联机锦囊 ID 数组|条件 / 等|N/get/index.js 详情写入，get.zhinangs(false) 可读原表，普通调用过滤到在堆项，空表随机取锦囊。具体国战技能触发待证|
|guozhanPool 将池开关|connect_guozhan_pool，原始缺省 {}，下表为展开偏好|可用 / 等 T19|G/patch/get.js guozhanPoolSettings 先取本局缓存，联机回读 configOL。G/main.js prepareGuozhanPool 选将前固定快照|

前四行均缺席于等待期提交消息。`switchMode` 把禁将、禁卡和智囊数组的引用直接放进本地 `configOL`。卡牌详情原地修改数组，因此点「应用设置」前房主就能读到已变更的禁卡和智囊。等待期消息只携带智囊，这个房主回读不能证明禁卡已同步给客机。两张通用包表的传统键存**排除**项，settings 存**启用**项。例如目录 [mode_guozhan,diy] 排除 [diy] 得 [mode_guozhan]，排除 [] 得全部，settings.characterPack=[] 则全关，须参加配将预检。不得用这些数组表达 --packs。

## 将池、势力与牌堆

下列每行均为 guozhanPool 下的布尔叶，传统键为 connect_guozhan_pool 加同一路径。除特别说明，来源为 [characterPackMenu.js](../../apps/core/noname/ui/create/menu/pages/characterPackMenu.js) 的 renderPoolSettings 和 addPoolToggle，适用 **等 / T19、T23**。

|路径|标签 / 默认|有效值与消费|
|---|---|---|
|factions.wei|魏 true|可用，G/pool.js guozhanFactionEnabled、guozhanCharacterEnabled|
|factions.shu|蜀 true|可用，同上|
|factions.wu|吴 true|可用，同上|
|factions.qun|群 true|可用，同上|
|factions.han|汉 true|可用，同上|
|factions.jin|晋 false|条件，须 hanjin、hanjinAdaptation 非 false、本人分包开启及已登记 ID。含晋双势力也先过晋门槛，切堆只裁剪有效值（T20）|
|jun|君主 false|条件，G/skill/character/rest.js 19319 首回合检查对应主将、同势力君主、禁将和 includeJun，普通候选排除君主|
|wild|野心家 false|条件，G/patch/get.js guozhanYexinjiaPool 从合格者抽至多两名，也影响汉晋装备。抽取结果不保存|
|commanders|启用统领 true|条件，统领与翼从页写入，G/commanders.js 360、1098 检查统领能力。关闭不删除统领武将|
|jilinqianyi|戢鳞潜翼 false|条件，G/main.js applyEquipmentSettings 关闭时过滤，原版、应变有该牌，开启不向其他牌堆加牌|
|hanjinAdaptation|启用应变 true|条件，N/init/onload/GuozhanDeck.vue saveSettings 同时写单机与联机，独立草稿禁止双写。仅控制 hanjin 的应变和晋准入|
|hanjinLordDisabled.<装备ID>|君主装备勾选，禁用位默认 false|条件，同 Vue 页反向写入。仅接收 G/info/hanjinPile.js hanjinLordEquipment 的 14 个键，缺省 {}。两汉晋堆按禁用位、当局势力和 wild 替换或移除，独立于 jun|

G/main.js prepareGuozhanPool 先过滤无可用将的势力，超过四个时枚举可发牌的四势力组合并随机选择。以 guozhanPrepareChoicePool、guozhanReservePairs 能否给八席各留一对为准，不能只数武将。保留双势力原始信息。active、banned 势力、changes、wild 抽样都属于 guozhanRound。

|--deck / 标签|传统实现与本次源码探针的实体数（T18）|
|---|---|
|normal 原版（默认）|G/info/pile.js normal，165|
|yingbian 应变|同文件 yingbian，169，独立于汉晋应变开关，不开放晋|
|old 怀旧|同文件 old，111|
|hanjin 汉晋应变|G/info/hanjinPile.js buildHanjinPile，162。关闭应变移除铜雀和应变标签，保留合纵|
|hanjin_shibei 汉晋势备|buildHanjinShibeiPile，161。强制去晋、关应变，不改原偏好|

前三项为过滤前源表，后两项为向构造函数传全势力和 wild=true 的槽位对照，非实际开局张数。汉晋堆在当局势力确定后构造。free 仅单机。

## 分包投影与 CLI（T19、T23、T26、T27）

逐行对应 guozhanPool.packs.<规范 ID>，保存路径、类型和时机同上。由 [pool.js](../../apps/core/mode/guozhan/src/pool.js) 的 guozhanExpansionSwitches 与 guozhanCategories 交叉核对。均为可用开关，G/patch/get.js 按 character/sort.js 首次归属和 guozhanPackEnabled 取有效名单。每个规范 ID、去前缀短名和列出的额外别名均可传入。

|界面|规范 ID|短名|额外别名|默认|
|---|---|---|---|---|
|国战标准|guozhan_default|default|—|true|
|阵|guozhan_zhen|zhen|—|false|
|势|guozhan_shi|shi|—|false|
|变|guozhan_bian|bian|—|false|
|权|guozhan_quan|quan|—|false|
|矢|guozhan_bingqing_shi|bingqing_shi|bq_shi|false|
|弩|guozhan_bingqing_nu|bingqing_nu|bq_nu|false|
|发|guozhan_bingqing_fa|bingqing_fa|bq_fa|false|
|不臣·上|guozhan_buchen_shang|buchen_shang|—|false|
|不臣·中|guozhan_buchen_zhong|buchen_zhong|—|false|
|不臣·下|guozhan_buchen_xia|buchen_xia|—|false|
|分壁|guozhan_fenbi|fenbi|—|false|

- buchen 展开为 buchen_shang、buchen_zhong、buchen_xia。bingqing 展开为 bingqing_shi、bingqing_nu、bingqing_fa。zhenshibianquan 展开为 zhen、shi、bian、quan。all 为表中全部 12 项，含分壁。展开后只提交规范键。
- guozhan_han、guozhan_hanjin_jin 共用标准开关。guozhan_jun、guozhan_yexinjia 各受独立布尔条件约束。分壁页复用同一开关。旧 guozhan_single 仅是引擎下篇回读兼容键。以上均不接受为新分包参数，翼从、历史博物馆、旧晋、EX/SP 也不接受。
- 默认档运行 `--packs buchen` 得标准和三不臣。`--packs buchen,buchen_shang` 结果相同。已关标准并开阵的档得到阵和三不臣，标准仍关。`--packs buchen,unknown` 整次失败。`--packs bq_shi,shi` 同时加矢和势。`--packs bingqing,bq_shi,shi` 追加矢、弩、发、势各一次。`all` 显式包含标准包，因此会打开它，势力、君主、野心家仍沿用原偏好。nu、fa 不作末段猜测。

|参数|传输与规则|
|---|---|
|--deck|上表五个 ID → guozhan_mode，来源 L.item；不改晋偏好|
|--packs|逗号列表 → guozhanPool.packs 的稀疏 true 补丁，先全量解析再去重；空表、空成员、未知项均拒绝|
|--jin / --no-jin|互斥布尔 → guozhanPool.factions.jin；不自动切堆、开应变或开包|
|--banned|逗号 ID → banned 整表替换，--banned= 清空。按同版本可配置名册校验，不以当局抽样为白名单|
|--choice|L.choice_num.item 的字符串键 5～10 → choice_num，拒绝 05、11 和文件中的数字 8|
|--config|调用目录相对路径或绝对路径，仅选档；显式缺档报错，缺默认档才初始化|
|--save-config|整体验证及八席预检通过后提交合并偏好一次，清除临时层；写失败停止启动|
|--help|用静态参数说明和可离线生成的目录列出合法值、优先级、临时和保存示例，直接退出，不读档、不启动浏览器或监听|

F3 还保留 --humans、--max-ai、--web-port、--lobby-port，约束见 runtime/options.mjs。重复参数、互斥、未知键和越界非零退出，报告路径与合法输入，不写档、不建房。CLI > 所选档 > 干净默认值。未指定不覆盖，临时层跨代保留、重启消失。没有 --only-packs。

## 复验与交接

从根目录串行执行：

```sh
node tests/guozhan/dedicated/config/baseline.mjs
pnpm test:guozhan:prepare
node tests/guozhan/dedicated/config/audit.mjs
```

- baseline 在隔离 VM 运行源码中的联机定义、菜单动态段、两条创建投影、等待提交及 changeRoomConfig，使用缩小通用目录和模拟房主。另以数据构造器替代 DOM Character，加载真实登记表及 pool.js，检查分包、势力、君主、野心家、统领、含晋双势力和五牌堆。只验证样例内的映射关系，未执行未来的 CLI 解析器。
- audit 先执行 baseline，再用独立临时端口、空浏览器上下文和 DS-01E 的传统建房入口，导出 `initial`、`fields`、`available`、`excluded`、`beforeApply`、`submitted`、`waiting`、`missing`、`rosters` 和 `packChanges`。浏览器无法启动时显式失败，源码检查不能代替页面证据。
- F2 用 `projection`、`mergeCases` 和 `invalidSettings` 验证合并。03B 用同一投影及 `draftCase` 独立验证草稿。F3 用 `cli`、`aliases`、`cliCases` 和 `help` 对照参数与离线帮助。样例携带规范 ID 和预期子集，网页目录及规则校验仍来自当前引擎。

### Cloud 验收记录

|编号|隔离页面观察|后续覆盖|
|---|---|---|
|T17|干净等待房为八席，normal、候选数 "7"、禁将与禁卡为空，原始将池为 {}。菜单有 16 项定义，建房值省略隐藏的 junzhu。启用 24 个通用武将包与 2 个通用卡牌包，分别排除 diy 与 guozhan、yingbian|F2 验缺省补齐，F3 验配置档起服和实际满员开局|
|T19|基于 get.guozhanEnabledCharacters 单独切换 12 个分包。汉晋应变启晋时，标准 90 名，阵、势、变、权、矢、弩各 12 名，发和分壁各 6 名，不臣为 21/21/22 名。无跨包增量。原版 75 名，禁曹操后 74 名。汉晋启晋 90 名，关闭应变或改到势备各回到 75 名|F3 验八席配对、最终抽取、统领和君主等规则，页面探针停在等待区|
|T23|点击模式菜单选择 "8"、武将页开启「势」、卡牌页关闭标准卡包，并从卡牌详情禁过河拆桥及移出智囊。点应用后候选数、「势」和智囊进入消息，四项缺口仍省略。禁卡随主机共享数组即时变化。通用武将包和禁将以本机键注入，对照等待区的本机偏好与房主值|F3 验真实五堆、禁卡、候选、手气卡、神将、坐骑缓存、智囊技能和跨局。03B 展示条件与只读原因，03C 验真实提交、回读与重入|

Cloud 使用 Node 24、pnpm 10.32.1、系统 Chromium。`pnpm test:guozhan:prepare` 和 `node tests/guozhan/dedicated/config/audit.mjs` 串行通过，补齐 #268 的 Windows Edge 启动缺口。T13～T16 的本项 diff 限于文档和测试。旧联机自然结算证据见 [#268 的 Actions](https://github.com/WentaoHu/noname_guozhanai/actions/runs/53035769693/job/164222909964)。双实例、停止回滚、旧单机全量和 Skill AI 未在本项重跑。
