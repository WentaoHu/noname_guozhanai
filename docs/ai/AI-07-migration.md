# AI-07 势力平衡与集火

本文保留 #221 的初版数据。后续的 100 题、随机性质、三版对照和 SR-004、SR-005 修正见[扩展回归](AI-07-coverage.md)。

基线 `0a10aab95` 已含 #186、#211、#213，分别是 AI-04、AI-06、AI-02C。按当前 [AGENTS.md](../../AGENTS.md) 和 [晋维护记录](jin-maintenance.md) 取代任务书末尾旧的排晋模板。最终验收的运行时及测试提交为 `dd1b4e7d2`。没有改动手动选人、牌堆、技能结算、距离、胜负和联机同步。

## 决策路径

1. [board.js](../../apps/core/mode/guozhan/src/ai/strategy/board.js) 逐观察者重读 AI-06 公开阵营、体力与护甲、手牌及装备张数、行动顺序和 AI-04 明槽有效强度。未判明者不组成一方，野心家按公开结盟关系处理。未用其他玩家暗将、未知牌名、牌序或未来行为。评估前不反调效果和态度。没有跨调用缓存。
2. [focus.js](../../apps/core/mode/guozhan/src/ai/strategy/focus.js) 的 `assessCamp` 累加每席的 3 人数分、0.65 × 有效体力、0.55 × 资源数和 0.5～1.5 行动分。翻面、已跳过或有乐的出牌阶段按零行动分。以目标相对阵营均值的偏差和 0.45 × 明将强度区分同阵营成员。全阵营个人偏差相加为零。座次是下一次行动的近似，未预测插入回合或改判。
3. `objective` 比较己方、目标方和其他最强一方。第三方超过己方 1.2 倍、超过目标方 1.5 倍且目标方不超过己方 1.15 倍时，弱方敌意降至 0.35，仍可攻击。其他情况下按威胁给 1.8～6 的敌意。两方残局没有第三方。`realAttitude` 使用长期威胁，`rawAttitude` 保留暗将置信度、曝光、已知阵营及两席分支，不再加集火。仅当局面改变才会改变合作倾向，不存同盟标记。
4. `cacheEffectUse` 只调整正常选目标时有正收益的杀。技能通过 `guozhanAttackScore` 或 `guozhanFocus` 传已合法的牌或直伤。引擎原分已含态度、牌数、血量及技能效果，不再乘态度。正杀分用单调函数 `s/(1+s/8)` 映到 0～8，避免高倍空手与低血倍率盖过后续行动。零分或负分保留。引擎已处理的卖血效果不再扣一次。独立比较才扣遗计等反制。能用杀的队友必须有观察者仍可见的杀、可行动且实际可达才加分。
5. `scoreTarget` 把减员、击杀后的势力分差变化、保留第三方、奖励带来的续攻、胜局和行动成本分项。分差是己方减最大对手，行动后仅作命中或减员投影，不模拟未来牌序。击杀收益按确定 1、未排除风险 0.3、已知防御或致命反制 0 折算，系数不是校准概率。急需续攻限定为本人回合、一血至多一手牌、咆哮或连弩、杀且有奖励。测试中摸到的杀是结算证据，决策时不知道下一张牌。每次追击前重新查询。
6. 只读查询当前 `get.population`、`isFriendOf`、`noDieAfter`、`noDieAfter2` 和仇海等条件。按 [dieAfter2](../../apps/core/mode/guozhan/src/patch/player.js) 的普通分支，死亡前敌方人数等于死亡后人数加一，同阵营弃置不作为收益，队友不进通用敌方集火。按 [tryResult](../../apps/core/mode/guozhan/src/patch/game.js) 仅在其余公开席同边且不存在待处理野心家时计胜利。没有直接执行有副作用的规则函数。特殊君主、未声明、野心家和未确认结盟转移不预支奖励。保守必杀只认单点致死、无公开复活、防御、救援、未知响应、转移或致命反制的已审核技能组合。未审核技能、装备、暗牌、连环或属性杀可能低估击杀。不能从实战未出闪倒推必杀。
7. [记录器](../../tests/guozhan/harness/ai-experiment.mjs) 只在追踪时按当前座位和当前候选接收分项、理由、版本与分差，保留原策略总分与排序。回调只执行一次。嵌套集火、非有限分或评分异常保留引擎原分，异常退出释放保护。重建阵营和查救援均线性扫描在场座位，另有已知牌和明将查找成本。运行时变更独立于胜负与距离规则。

## 迁移影响

以 `loadPublicRoster()` 复核 sort、pool、group、doubleGroup 和注册技能，排除历史博物馆与归档。与 [AI-06 的逐包 ID 清单](AI-06-migration.md) 同一批 238 个 ID、48 个含晋，433 个武将技能组合、431 个技能 ID。全部经引擎态度及效果链受影响。以下分母为能力边界，普通调用经同一委托链只记一次。检索 `guozhanThreat`、`FocusScore`、`isMajor`、`isMinHp`、`isMaxHandcard`、体力和牌数排序、敌友、伤害与虚拟杀，按文件、函数、决策用途去重。未将出场覆盖率当作迁移率。

| 分包 | ID / 含晋 / 武将技能组合 | 本次直接调整或复核 |
| --- | ---: | --- |
| 标准、汉、晋标准 | 60/0/105、15/0/25、15/15/29 | 夏侯渊、曹丕、陆逊、纪灵、伏皇后，蹇硕与司马师、司马懿翼从 |
| 阵、势、变、权 | 12/2/27、12/2/24、12/2/22、12/2/21 | 尚义、穿心、散谣约束，权包定军与附敌 |
| 分壁 | 6/1/12 | 皆兵、雅俊沿用公开敌友 |
| 矢、弩、发 | 12/2/25、12/2/20、6/1/10 | 献州、迅击、陷嗣 |
| 不臣上、中、下 | 21/6/39、21/6/37、22/7/37 | 导运、逐塞、横恣、异变、犷骜，原规则极值限制 |

按决策用途合计 47 处，复用 8、迁移 23、保留特例 8、无需迁移 6、能力缺口 2、未分类 0。路径默认相对国战 src，技能文件省略 `skill/character/`。同一分支的调用与内部校验不重复计数。新增的测试桩和记录器另计。

| 分类与数目 | 位置及影响 ID | 处理与反例 |
| --- | --- | --- |
| 迁移 6 | patch/get.js 的 guozhanCampThreat、guozhanThreat、realAttitude、rawAttitude、guozhanFocusScore、cacheEffectUse，全部 238 人 | 公开局势、单体偏差、态度、实际用杀分层，见 1～8 |
| 迁移 4 | normal.js 的 gz_shensu、gz_fangzhu、gz_duoshi.fireScore，qun.js 的 shuangren。gz_xiahouyuan、gz_caopi、gz_luxun、gz_jiling | 神速、双刃按虚拟杀选人，放逐从最多牌改选高威胁，度势连营已逐目标计入效果，去除大势力重复奖励 |
| 迁移 3 | han.js / qiuyuanScore、xiyuan.js / gz_xiyuanjun、jinStandard.js / fuxin。gz_han_fuhuanghou、gz_han_jianshuo、gz_hanjin_jin_simashi、gz_hanjin_jin_simayi | 求援保留攻击者友方的独立优先级，西园军不再额外乘残血，腹心死士保留触发者射程 |
| 迁移 3 | hanjinQuan.js / fudiScore、quanAI.js / dingjunScore、dingjunButton。gz_zhangxiu、gz_fazheng | 附敌只改最高血并列者排序。定军用实际出杀者查收益，保留已知闪、回交与恩怨，移除空手和残血固定加分 |
| 迁移 2 | bingqingNu.js / xunji、faAI.js / inverseAttack。gz_bq_gaoshun、gz_bq_liufeng | 迅击、陷嗣按合法的虚拟杀比较，仍尊重技能自身的距离与消耗 |
| 迁移 5 | buchenShangAI.js / daoyunTarget、buchenZhongAI.js / attack、removeTarget、buchenZhong.js / yibian、buchenXiaAI.js / extraSha。gz_dongzhao、gz_bc_gongsunzan、gz_bc_liyan、gz_bc_zhangbaozhangliang、gz_wenqin | 导运保留弃牌成本和距离变化，逐塞和异变复用杀，横恣按同一张杀比较移人前后，犷骜保留手牌奇偶与决策者视角 |
| 复用 4 | ai/context.js / attitude，ai/queries.js / attitudeOf、isEnemy，ai/tactical.js / enemy | 继续由当前观察者经过引擎的态度链取值，AI-03、AI-06、ARCH-01 |
| 复用 4 | fenbiAI.js / jiebingButton、yajunTarget，jinStandardAI.js / opponent、jinDefianceAI.js / hostile | gz_han_luojun、gz_cuiyan 与晋标准、晋不臣的公开敌友筛选。间接影响牌和技能的 effect、damageEffect、attitude 调用，不再逐层乘权 |
| 特例 4 | normal.js / gz_yiji、gz_ganglie，hanExpansions.js / chujian，hanjinShi.js / chuanxin | gz_guojia、gz_xiahoudun、gz_han_wuqiongzhongji、gz_zhangren。受伤后给牌、反伤、允许无限杀的风险、替换副将各有单独代价。见 4、8、除奸和穿心 |
| 特例 4 | hanjinZhen.js / shangyiGain、jinStandardAI.js / conscriptionTarget、quanAI.js / xuanhuTarget、buchenXia.js / xishe | gz_jiangqing、gz_hanjin_jin_simazhao、gz_han_caojie、gz_huangzu。查看未知信息、强令敌人选择出杀或交牌、救友及对固定对象弃装强命各有不同收益，不能假定普通杀或自主选敌 |
| 无需迁移 6 | hanjinBian.js / sanyao.filterTarget、hanjinShi.js / gz_qingzhou.filterTarget、hanjinQuan.js / fudiTargets、buchenZhong.js / jiejun.filter、buchenXia.js / zhangding.content、tongjun.filter | gz_masu、青州精锐、gz_zhangxiu、gz_bc_duangui、gz_bc_simafu。最高体力或最多牌、最少手牌、最高血、最低血或最低手牌、大势力均为规则条件 |
| 缺口 2 | board.js / unresolved、evaluate 的续攻估计 | AI-09 接手未知响应与暗救援概率，AI-10 复核跨牌奖励、技能增伤和插入回合。当前只在有限可证输入标必杀，奖励不承诺能摸到杀 |

## 可复现证据

[八个引擎场景](../../tests/guozhan/rules/ai07.test.mjs) 与 [两个放逐托管场景](../../tests/guozhan/skills/ai07.test.mjs) 均为 seed 521。只设脚本中的手牌、装备、技能和座次，关闭统领。纯模块另见 [六个单元测试](../../tests/guozhan/ai07.test.mjs)。运行 `node tests/guozhan/run.mjs "AI-07"`、`node --test tests/guozhan/ai07.test.mjs`。

| 题 | 输入与断言 |
| --- | --- |
| 1 | 吴方持杀、青龙，三敌都在射程内。曹丕典韦 4 血 6 牌、刘备魏延 3 血 4 牌均明示无桃闪。引擎先杀一血空手张辽，曹丕的长期威胁随队友死亡下降 |
| 2、3 | 魏四蜀二吴一群一，出杀者张飞关羽一血、一张杀，仅相邻魏、群合法。群方袁绍颜良文丑仍可抗魏。暗置无奖先打魏。明置获一牌，首杀群后实际再杀。首张奖牌在固定脚本中为杀。两题的投影差距从 −13.575 分出发，击群无奖仍为 −13.575，有奖为 −13.025。仅有一牌收益不足，需同时满足续攻条件。单测另覆盖高代价不反转 |
| 4、8 | 满血郭嘉与空手张辽均相邻，独立评价扣遗计，综合引擎分不重复扣，实战先击杀张辽。另验八卦和一血攻击者面对刚烈不标必杀，藤甲受火杀两点伤害，青釭剑无视藤甲时恢复一点 |
| 5 | 刘备观察张飞，射程外、装武器后杀未明示、明示可达、翻面四步，追击数为 0、0、1、0 |
| 6、7 | 末敌不保留，禁止调用 effect 时态度仍可求值。击杀后按 tryResult 写入的赢家断言，仅拦截结算界面。第三席的桃由未知变明示，均不判必杀。注入估值异常时保留原分，下一次恢复 |
| 放逐两题 | 曹丕受伤。张飞空手、孙权一手牌，第四席一血。第四席是蜀将时张飞摸两张，换为吴将时孙权摸两张。两人均不能再弃四张平置，逐座核对实际摸牌和发动次数 |

### 同输入双构建对照

同机 Node 24.13、Edge 159.0.4402.78，两个构建各运行 24 个窗口。先在基线冻结开局，再跑候选。按 `1v2 / 1v1v1 / 2v2` 顺序分别以 6 / 6 / 12 局执行 `node tests/guozhan/benchmark.mjs --mode <模式> --games <局数> --seed 521`。用 `node tests/guozhan/ai07-compare.mjs <旧目录> <新目录>` 逐组检查。对照表目录均在本地 `test-results/guozhan/` 下。

| 模式 | 旧目录 | 新目录 |
| --- | --- | --- |
| 1v2 | benchmark-2026-12-30T18-52-12.223Z | benchmark-2026-12-30T19-30-37.564Z |
| 1v1v1 | benchmark-2026-12-30T18-52-25.930Z | benchmark-2026-12-30T19-30-51.407Z |
| 2v2 | benchmark-2026-12-30T18-52-35.700Z | benchmark-2026-12-30T19-31-04.663Z |

24/24 对应开局的种子、座次、主副将、公开状态、牌序与初手摘要一致。各自 12 个 `baseline@1` 原生策略窗口参与新旧比较，另 12 个 `low-positive@1` 负对照只作工具检查。两版各 0 个无效窗口。基线构建指纹以 `d695992d` 开头，候选以 `e335ef1e` 开头，记录的构建提交分别匹配 HEAD。两版工作区均干净。三组窗口均不用于八人胜率。

| 独立标注 | 旧 → 新 | 解释 |
| --- | --- | --- |
| 1v2 首目标 | 3/3 → 3/3 | 两个可杀、一个控制。确定漏杀 0/2 → 0/2，转火 2/2 → 2/2 |
| 1v1v1 压强方 | 2/3 → 3/3 | 第 2 组由误压弱魏改为压吴。保留旧版正确的两个正向局面 |
| 2v2 无收益误伤 | 0/2 → 0/2 | give、blocked 中仅有可选友方张飞能成为杀目标，未对其用杀。转交牌不作误伤 |
| 2v2 配合 | 交杀及反例 1/2 → 1/2，救援 1/1 → 1/1，解己方乐和不解敌乐各 1/1 → 1/1 | 无桃的濒死窗口无救援机会。第 1 组 seed 521 两版刘备都未交杀，张飞翻面时均保留。此缺口属于技能资源转移，留作 AI-07B 的独立复核样本 |

- 1v2 第 1 组首杀前，郭嘉、张辽候选分分别从 5.908、70.651 变成 2.691、9.977。郭嘉有遗计，张辽一血空手，原生选择均先杀张辽再追击。击中郭嘉的投影分差从 −2.400 到 −1.750，杀张辽到 +3.183。张辽实际出局后，追击时重新计算为 +2.800。张辽副将夏侯惇有刚烈，运行时保守记录 uncertain，离线按 AI-02C 的实际可杀条件计分。第 2 组一血敌有明闪，改考乐控制连弩爆发者，两版均命中。
- 三方第 2 组 seed 2654436290，三号张飞给一血一牌魏、四血七牌吴的乐评分从 44.970、19.456 变成 3.594、14.553。按座次和资源估计，出牌前己方 8.100，吴 10.283，差 −2.183。若乐生效，吴行动分 0.833 暂时消失，其他资源不变时差 −1.350。压魏不会降低吴方压力。用 `--offset 1 --games 2` 可复测。这里是行动分投影，实际跳过取决于后续判定。
- 八人保群反例见上表 2、3。固定题暂未发现从对变错的标注。1v1v1 的改善来自一个已知模板，2v2 仍未解决主动转交。结论为**整体提升未定**。

选目标回调包含冷启动和追踪。旧 → 新的 p50 / p95 / 最大值（毫秒）在 1v2 各 6 次为 3.4 / 9.5 / 9.5 → 5.7 / 11.4 / 11.4，三方各 3 次为 4.6 / 7.4 / 7.4 → 8.0 / 8.8 / 8.8，2v2 各 7 次为 4.5 / 6.5 / 6.5 → 4.3 / 7.0 / 7.0。候选同期跑了整局，负载不同，尾部增加需要关注。没有预设硬门槛，不能据此隔离算法耗时。未测 iPhone PWA。

## 三套牌堆与回归

### 复跑方法

在工作区根目录用 `pnpm install --frozen-lockfile` 安装后运行 `pnpm build:web`。三个批次分别使用以下命令，局内按原规则抽取本局势力。

```sh
node tests/guozhan/auto.mjs 10 --packs guozhan_default,guozhan_han,guozhan_zhen,guozhan_shi,guozhan_bian,guozhan_quan,guozhan_fenbi,guozhan_bingqing_shi,guozhan_bingqing_nu,guozhan_bingqing_fa,guozhan_buchen_shang,guozhan_buchen_zhong,guozhan_buchen_xia --deck normal --no-adaptation --seed 521 --trace-ai --parallel 3 --verbose
node tests/guozhan/auto.mjs 10 --packs guozhan_default,guozhan_han,guozhan_zhen,guozhan_shi,guozhan_bian,guozhan_quan,guozhan_fenbi,guozhan_bingqing_shi,guozhan_bingqing_nu,guozhan_bingqing_fa,guozhan_buchen_shang,guozhan_buchen_zhong,guozhan_buchen_xia --deck hanjin_shibei --no-adaptation --seed 521 --trace-ai --parallel 3 --verbose
node tests/guozhan/auto.mjs 10 --packs guozhan_default,guozhan_han,guozhan_zhen,guozhan_shi,guozhan_bian,guozhan_quan,guozhan_fenbi,guozhan_bingqing_shi,guozhan_bingqing_nu,guozhan_bingqing_fa,guozhan_buchen_shang,guozhan_buchen_zhong,guozhan_buchen_xia,guozhan_hanjin_jin --deck hanjin --seed 521 --trace-ai --parallel 3 --verbose
```

### 首轮排查

首版 `1e144ac53` 三套各 10 局正常结束。按上面的顺序，目录为 `2026-12-30T19-01-29.638Z`、`2026-12-30T19-10-55.937Z`、`2026-12-30T19-18-49.139Z`。下表只统计修正后的重跑。初次 Node 与主页测试分别遇到 ARCH-01 旧桩缺少公开阵营接口、选牌堆仍查询旧单选框。补全桩，按 AI-06 区分未知与明敌，主页测试操作当前牌堆按钮并核验势备不开放晋。

首轮托管技能场景通过 670/672。两例报告在 `test-results/guozhan/scenarios-2026-12-30T19-10-03.415Z/`。

- `scenario-239.json` 横恣。二号位两血藤甲本可被火杀击杀，初版只按一点伤害估算，选了四号位。改查藤甲现行过滤条件和无视防具标签，保留原测试对二号位的断言。规则题 8 新增青釭剑反例。
- `scenario-298.json` 内伐。袁谭、袁熙、袁尚组合仍放弃内伐，依次决斗、杀、无中生有。原断言要求决斗四号、杀三号。三号是唯一在【杀】射程内的敌人，又早于四号行动，改为两牌集中三号合理。保留发动次数和出牌顺序，更新决斗目标，并新增三号剩两血、四号四血的结算断言。

### 最终验收

构建提交 `dd1b4e7d293deffc9693af33e1ce5765586985f3`，`dist/web` 共 373,002,982 字节。后续提交只更新此说明。以下时间为本机并行执行时的观测值。目录相对 `test-results/guozhan/`，每批含 `summary.json`、`ai-report.json`、`game-N.json`。日志位于本地 `test-results/final-*.log`，不提交构建和日志。

| 配置 | 报告目录 | 正常 / 秒 | 每局候选池 / 初选去重 / 含换将出场 | 开局牌数 × 局数 | 有效策略调用 / 含集火排序的决策 | 决策样本 / p50 / p95 / 最大值，毫秒 |
| --- | --- | --- | --- | --- | --- | --- |
| 普通，关闭应变 | `2026-12-30T19-29-58.774Z` | 10/10，525 | 190 / 120 / 120 | 164 × 10 | 23541 / 191 | 7464 / 1.3 / 8.0 / 141.2 |
| 汉晋势备，关闭应变 | `2026-12-30T19-38-46.982Z` | 10/10，429 | 190 / 120 / 121 | 159 × 4，160 × 6 | 19727 / 171 | 6260 / 1.2 / 7.9 / 121.8 |
| 汉晋应变，开放晋 | `2026-12-30T19-45-58.393Z` | 10/10，496 | 238 / 117 / 117 | 160 × 7，161 × 3 | 21569 / 177 | 6530 / 1.1 / 7.9 / 269.8 |

- 30/30 正常结束，无卡局、资源错误、引擎异常或记录截断。三批构建指纹相同，240 席都分配到 `baseline@1` 且有实际调用。共 64837 次有效策略调用。539 次选目标决策含 AI-07 排序，1743 条候选评分含分项和理由（含复核评分），无集火异常回退。严格的必杀条件在这些实战记录中没有命中，不能由此计算实战确定漏杀率。固定题另计。
- 普通按八席开局及 164 张牌核对，不提供汉晋的逐卡清单。两套汉晋共 20 局均通过 `deck.exact`。普通与势备无含晋 ID。应变 6 局抽到晋势力，按原始势力统计，24 个含晋 ID 合计出场 31 次。第 2 局陶璜、第 6 局周处与谯周在未抽到晋的局面仍分别有吴、吴、蜀可配。双势力出场不等于声明晋。
- 30 局初选去重 175 人，含换将 176/238，62 人未出场。按 `verifiedUses` 统计有记录的武将技能组合为 244/433。各批报告中有机会但只记录到放弃的组合分别为 7、5、9，不能直接算作错误。未据此逐将断定所有技能已验证，纯被动未触发也不作为策略得分。
- 运行 `node --test --test-concurrency=1 "tests/guozhan/*.test.mjs"` 通过 116/116，包括 6 项 AI-07。运行 `node tests/guozhan/run.mjs "AI-07"` 通过 10/10。扩大到 `"AI-0" --parallel 3` 通过 106/106。这些集合有重叠。基准测试的断言覆盖执行协议和负对照，决策是否命中另算。
- 另在隔离浏览器页对照 AI-02B 原生策略。旧版页逐一确认已加载基线的 14 个原有运行时文件，新增两个模块无入口。新版页直接加载最终构建。六题动作与结算逐题一致，均 5/6。第 3 题关羽张飞只用普通杀，未把红闪经武圣转成第二张杀，五个致死机会均漏掉这一个。与 [AI-04 记录](AI-04-migration.md) 一致。这个连续出牌问题与 AI-02C 两个选敌机会分开计，需由 AI-10 复查。
- 普通第 5 局第二轮第 378 次决策，李严在六名候选均得 −1 时放弃横恣。仅凭此次放弃不能推断决策优劣，另见横恣有无藤甲火伤的固定题。普通第 10 局蒋琬把装备当决斗评估时，原 [备武](../../apps/core/mode/guozhan/src/skill/character/hanjinZhen.js) 用 `-Infinity` 排除非敌人。记录器在 14 次候选评分中保留原分，均为四号位评估八号位且最终未选，不计入有效调用。
- `node tests/guozhan/run.mjs --skill-ai --parallel 3` 最终通过 672/672，含修正后的两项及两个新放逐场景。`node tests/guozhan/roster.mjs` 通过主页、旧配置、晋开关、历史博物馆与立绘检查。`node tests/guozhan/deck-preview.mjs` 通过牌面替换、应变、布局和图片加载检查。`pnpm test:guozhan:audio` 通过 1480 个文件。
- `node tests/guozhan/online.mjs` 双客户端汉晋应变晋将池通过，82 秒，房主和客机各 15 回合、均已结算、异常 0。见 `test-results/online/1798660285408-mLyHoU/report.json`。
