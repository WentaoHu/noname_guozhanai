# AI-03 决策上下文：接口契约、试点迁移报告

基线：`ee66cfcdd3062db3b8fb6e808d6e74db7be3d70c`（PR #159 合并后）。任务类型：pilot；**不代表全量迁移**，其余公开包交 ARCH-01。

## 接口与生命周期

`createDecisionContext(observer, get, game.players)` 在每次同步 AI 评分入口创建。候选牌、目标可在该入口内部共享上下文。用 seat 的 `playerid` 查询；Player 和 Card 引用只在查询适配器的闭包及现有引擎评分入口存留，公共谓词只接收视图、ID、牌名等值，不返回引擎对象。只读值记录（牌名、点数）及列表被冻结；继承引擎有效牌名、点数、已知牌规则。

| 信息 | API |
| --- | --- |
| 本人 | `observerId`、`ownHand()`、`ownCount(name)`、自己的 `visibleGenerals(id)` |
| 公开 | `hp(id)`、`handCount(id)`、`equipment(id)`、`publicIdentity(id)`、`visibleGenerals(id)` |
| 本人已知 | `knownHand(id)`，适配器调用原 `getKnownCards(observer)` |
| 未知 | `unknownHandCount(id)`，不返回未知牌或暗将 ID |
| 关系 | `friend(id)`、`publicGroup(id)`（含引擎公开线索）、`attitude(id)` |
| 诊断 | `queryStats()`：请求、成功读取、缓存命中；失败/递归被拒绝不算命中 |

同一同步调用内按首次访问缓存，不缓存合法性、牌值与效果。不在事件、玩家或全局挂缓存，不跨 await、换装、掉血、摸牌、换将、明置复用。查询抛错不会填入半成品；同查询同键递归被拒绝，父子决策各拥有自己的闭包。正常引擎错误仍交原事件错误处理；本 PR 不更改引擎回退策略，异常时不可从其他观察者借用数据。回退可单独撤销本 PR，不保留永久双实现。

`ai/tactical.js` 提供 friend、enemy、rescue、keepBasic、knownCards、unknownCards。rescue 是原有“持桃酒”查询，不声称技能转化或合法救援均可用。保牌保留各包独有权重：血路保桃、低血保酒/唯一闪；分壁使用原有 reservePeach 及低血至多一闪策略；观微/数荐保桃及低血唯一闪。牌值、技能替代价值及综合效果仍由原引擎判断，底层不反调 get.effect / get.value。明确的朋友、暗将未知、公开推测立场分开：多人局无公开线索的暗将不会因偶然负态度被直接视作敌人，二人残局保留必为对手的规则，已有公开线索仍沿用引擎态度。此项与黩武不再透视暗置复活技能是有意的行为差异，其余保留分值和合法路径。

## 试点范围

按 character/sort.js、pool.js 和对应定义的 group、doubleGroup 核对。只列公开 ID；不扩大至其他包，不开放晋。分壁 5/5、不臣下 15/15，共审计 20 个公开 ID，相关判断触及 19 个（含共同技能调用的使用者）；许攸成略为规则约束或引擎原生选目标，不改。皆兵为共享技能，罗俊公开后同势力其他角色按规则也可使用；不把动态使用者计入试点 ID 分母。

- 分壁：`gz_han_luojun`、`gz_jiangwan`、`gz_zhanghong`、`gz_guosi`、`gz_cuiyan`。
- 不臣下：`gz_bc_baoxin`、`gz_bc_sunlang`、`gz_bc_liuzan`、`gz_bc_liubiao`、`gz_xiahouba`、`gz_wenqin`、`gz_xuyou`、`gz_panjun`、`gz_pengyang`、`gz_xf_sufei`、`gz_bc_maridi`、`gz_zhuling`、`gz_liuba`、`gz_zhugeke`、`gz_huangzu`。

以下以**文件/符号/用途**为去重单位；同符号的不同决策用途分行，重复调用同一个共享函数不另计。不是全池技能发动覆盖率。

| 包 / 受影响 ID（省略 gz_ 前缀） | 文件 / 符号、旧判断 → 新接口 | 分类 / 数量 | 证据或后续 |
| --- | --- | ---: | --- |
| 不臣下 bc_baoxin | buchenXiaAI bloodOrder、bloodCost → enemy、keepBasic；buchenXia xuelu 期末目标评分 → friend/attitude | 本次迁移 3 | 血路分值及弃牌排序 Node；BCXAI 血路 |
| bc_sunlang | buchenXiaAI protect → friend/enemy | 本次迁移 1 | BCXAI 拒役 |
| bc_liuzan | buchenXiaAI convert → rescue | 本次迁移 1 | BCXAI 踵乂 |
| bc_liubiao | buchenXiaAI banquetScore、banquet → known/unknown/ownHand | 本次迁移 2 | BCXAI 勘镇 |
| xiahouba | buchenXiaAI challenge → known | 本次迁移 1 | AI-03 暗牌替换；BCXAI 豹烈 |
| wenqin | buchenXiaAI extraSha、buchenXia guangao.draw 选目标 → chooser 的 friend/enemy | 本次迁移 2 | BCXAI 犷骜，攻击者与技能持有者不同 |
| pengyang | buchenXiaAI convertHand、extraTrick、refuseTrick → rescue/ownCount/friend/enemy | 本次迁移 3 | Node 未知身份，BCXAI 忿傲/矜才 |
| panjun、xf_sufei | buchenXia supportCost → attitude/keepBasic，同一物理函数 | 本次迁移 1 | 支援阈值不变；原观微数荐场景由后续完整回归复核 |
| bc_maridi | buchenXiaAI executeOrder 自己执行、buchenXia xuchuan 友方判断 → enemy/rescue/friend | 本次迁移 2 | BCXAI 秉节/续传 |
| zhuling | buchenXiaAI rush → enemy/rescue/handCount | 本次迁移 1 | BCXAI 急陷 |
| liuba | buchenXiaAI collect、buchenXia liuzhuan.use 目标 → friend/attitude | 本次迁移 2 | BCXAI 流转 |
| zhugeke | buchenXiaAI duwuRisk → rescue、known、公开复活技能 | 本次迁移 1 | AI-03 隐藏复活；BCXAI 黩武 |
| huangzu | buchenXia xishe 目标 → enemy | 本次迁移 1 | BCXAI 袭射 |
| 分壁 han_luojun | fenbiAI protect（跨分壁消费者）、handAfterGift、minzeCard、minzeTarget、jiebingButton → keepBasic/public/friend/enemy | 本次迁移 5 | 分壁AI 悯泽/皆兵 |
| zhanghong、cuiyan | fenbiAI chance、benefit、shuishanScore、shuishanTarget、compareCard、yajunScore、yajunTarget、yajunCard → known/unknown/public/friend/enemy | 本次迁移 8 | Node 说善旧分值、已知查询 3→1；分壁AI 说善/雅俊 |
| jiangwan、guosi | fenbiAI liuzhuPlan、sidaoScore → friend/keepBasic/公开计数 | 本次迁移 2 | 分壁AI 留驻/伺盗 |
| 分壁、zhugeke | shiRescue.visibleSkill（公开技能）；bianAI.reservePeach；quanAI.keepCost | 已复用 3 | 共用估价仍由原入口，分壁AI、BCXAI 黩武 |
| bc_maridi | buchenXiaAI executeOrder 其他执行者的军令综合价值 | 保留特例 1 | 执行者独立立场；AI-07/10 复查时保留军令结算 |
| bc_maridi | buchenXia xuchuan 对弃牌使用价值 | 保留特例 1 | 原引擎 getUseValue；AI-09 复查可见预算 |
| jiangwan、guosi | fenbiAI beiwuCost、healsOwner、sidaoScore 最后可击杀的杀、liuzhuPlan 真实装备离场及价值 | 保留特例 4 | 引擎可装备/可用性、白银收益；分壁AI 备武/留驻/伺盗 |
| cuiyan | fenbiAI hiddenBonus | 保留特例 1 | 公开暗置槽数，不推断具体 ID；AI-06 复查 |
| xuyou、sunlang、xiahouba、zhuling、han_luojun | buchenXia chenglve、together、invaders、qualify；fenbiAI canUseJiebing | 无需迁移 5 | 引擎规则或条件（非 AI），不可改选项合法性 |
| 其他未试点包 | 所有未核查的同类判断 | 能力缺口（范围）1 | ARCH-01 按 190 个公开 ID 迁移，不能算作本试点完成 |
| panjun | buchenXia.guanwei 非同花色阶段二选一：原逻辑检查受益者手牌可用性 | 能力缺口 1 | 现有旧逻辑读取他人手牌，非等价公共迁移；AI-09/ARCH-01 接手基于已知牌和数量的估值并补场景，当前不修改该策略 |
| 分壁、全池 | 缺少通用“可合法转化/响应/救援”的预测接口（rescue 仅持牌） | 能力缺口 1 | AI-09 及 ARCH-01 复查，不能把现有救援估值删掉 |

调用点/待接手能力统计（上述口径，范围型缺口不是具体物理调用）：已复用 3，本次迁移 36，保留特例 7，无需迁移 5，能力缺口 3，未分类 0；合计 54。其余包不做逐将审计，不能声称 190/190。技能特例、引擎中既有的综合评估或底层可见性以对应处理为准；本任务没有重写整个引擎。

## 测试与衡量

| 用例 | 冻结输入及断言 | 本地结果 |
| --- | --- | --- |
| AI-03-1 | 2 血、唯一闪、杂牌和可替代红色基本牌；旧公式对照分值/弃牌排序 | Node 通过 |
| AI-03-2 | 无公开线索暗将、负态度；矜才伤害拒绝，明置敌方恢复原评分；二人规则 | Node 通过 |
| AI-03-3 | 甲知目标杀、乙不知，独立缓存、冻结值记录 | Node 通过 |
| AI-03-4 | 等量换未知牌、暗将，分值/视图不变 | Node 通过；真实引擎场景待验 |
| AI-03-5 | 3 候选拼点牌，分值一致，已知牌读取 3→1（减少 2 次，66.7%）；换装、掉血、摸牌、明置后新决策读取变化 | Node 通过 |
| AI-03-6 | 嵌套查询抛错、同键递归被拒绝，父决策缓存不变，子决策可重新查询 | Node 通过 |

执行 `node --test tests/guozhan/ai03-context.test.mjs tests/guozhan/ai03-pilot.test.mjs` 共 8 项通过。后一文件执行真实试点导出函数，使用确定性的引擎替身；不冒充浏览器真实引擎结果。冻结测试代码中的 seed、牌、将和旧公式作为 AI-02B 输入；未测长期胜率或手机性能。缓存以小对象和 ID 映射换取同一决策内重复读取减少，不报告未经测量的延迟收益。

网页构建成功；本地 Windows 沙箱浏览器启动阶段失败（Edge crashpad/管道权限；Chromium 未安装），场景和 10 局均未进入游戏。因此验收尚未完成。专用 GitHub Actions `Guozhan AI-03 regression` 将从 PR 的实际 commit 构建、测试并上传托管报告。正常牌堆按 `--deck normal` 运行。

- `pnpm build:web`
- `node tests/guozhan/run.mjs "AI-03"`
- `node tests/guozhan/run.mjs "BCXAI"`
- `node tests/guozhan/run.mjs "分壁AI"`
- `node tests/guozhan/auto.mjs 10 --packs guozhan_default,guozhan_han,guozhan_fenbi,guozhan_buchen_xia --deck normal --verbose`

必须等真实引擎场景和 10 局托管全通过，无新增异常卡局后才可认定试点验收完成。
