# AI-07 扩展回归与决策修复

延续 [#221](https://github.com/WentaoHu/noname_guozhanai/pull/221) 和[初版报告](AI-07-migration.md)。执行期间原 PR 已合并，增量重新基于含 #221、#223 和 #224 的 `a416f61d0`。三版都用 Edge 159.0.4402.78，种子 521，按索引派生小局种子，每次运行并发上限 5。固定题、随机性质、同输入小局和整局分开统计。

## 从 10 题扩到 100 题

原有 8 题规则和 2 题曹丕放逐保留。新增 84 题[规则矩阵](../../tests/guozhan/rules/ai07-matrix.test.mjs)及 6 题[武将托管](../../tests/guozhan/skills/ai07.test.mjs)。场景数按可执行名称去重，不含 Node、配对和整局运行次数。

| 编号 | 题数 | 改变的输入和实际断言 |
| --- | ---: | --- |
| M1～14 | 14 | 交换魏吴领先方，调整手牌优势和主动方体力。验乐不思蜀的合法候选、首目标、结算后判定区 |
| M15～26 | 12 | 空手一血张辽与遗计、放逐、奸雄、刚烈、多牌、连弩持有人竞争。交换前后座，核对首杀、死亡与存活 |
| M27～38 | 12 | 明闪与直伤、桃酒自救、八卦藤甲、涅槃不屈、天香龙胆、两档攻击者体力面对刚烈，检查防御与必杀判断 |
| M39～50 | 12 | 追击者的距离、已知牌、翻面、乐、跳阶段、弃牌、失去武器、非盟友和实际伤害来源。两张杀只算一个追击者 |
| M51～62 | 12 | 对目标的闪桃酒、旁人的桃酒和普通杀分别测试暗置与明示。等量暗牌替换后分项必须不变，明示后重算 |
| M63～70 | 8 | 末敌、同边余席、另敌、暗座、暗将无奖、护甲、连环、回合外不能预支续攻 |
| M71～78 | 8 | 陶璜、周处、谯周各自配晋与另一侧，晋标准主副互换。检查原始势力、声明、态度、普通与势备禁晋、汉晋应变和分包开关 |
| M79～84 | 6 | 零分、否决、本人、队友、嵌套、非有限威胁和异常后的恢复 |
| 仁德 | 4 | 仅余一张杀，本人无法自用。可行动下家能及敌时交杀并核验受赠者用同一张牌攻击敌人。下家翻面、有乐、无射程三种情形均保留 |
| 武圣 | 2 | 两血敌人面前普通杀后红闪转第二杀并实际击杀。自己一血面对明杀则保留红闪 |

M1～26 走真实用牌和结算，M27～84 在浏览器牌局中探测公开信息、合法性和评分边界，未将评分断言计为实际发动。首轮 88/100。6 题乐选错，另 6 题在首杀拿奖后关张连杀结束对局，原测试等不到阶段返回。现按 AI-02C 的方式在首张杀的结算和奖励完成后停止该窗口，连杀另用完整阶段检验。早期的无射程反例曾使用黄忠副将，实际有额外射程，已换成关羽并给敌人防御坐骑。

[随机性质](../../tests/guozhan/ai07-properties.test.mjs)用固定种子生成 5000 组 2～8 人公开输入，含六势力及未知方。核对座次编码不变时交换存储顺序、增加一牌、移除玩家、费用增量、重复反制、支援上限、分项和、数值有限性与胜利条件。失败时保留种子、序号和输入。此层不执行游戏规则，隐藏信息隔离另由真实场景验证。

## 对照协议与结果

| 干净构建 | 指纹前九位 | 定位 |
| --- | --- | --- |
| `b663864ae` | `fa1e0501b` | 合入 AI-07 前的主线 |
| `a416f61d0` | `d6d6359f9` | 已合入 #221 的主线，增量对照基线 |
| `fdcae047b` | `bf996c5a0` | 本次运行时及测试，后续只更新证据与说明 |

每版跑 90 个原生策略窗口，共 270 次运行。同一套 [AI-02C 独立标签](../../tests/guozhan/team-report.mjs)，另从实际出牌统计对友方使用杀。每种模式各 30 种不同局面，按角色还原座次、移除种子后仍去重。1v2 改攻击者体力和副将，三方改领先方、血量与手牌，2v2 改双方体力与可用资源。逐对比较座次、角色、公开状态、牌堆、初手、策略和合法首目标。90/90 输入对齐，未丢弃窗口。

| 判据 | AI-07 前 | #221 已合并 | 本轮 |
| --- | ---: | ---: | ---: |
| 1v2 确定漏杀 | 0/15 | 0/15 | 0/15 |
| 1v2 减员后转火、优先控制连弩爆发者 | 各 15/15 | 各 15/15 | 各 15/15 |
| 三方乐压领先方 | 9/30 | 17/30 | 30/30 |
| 2v2 仁德交杀且同一张牌实际被使用 | 0/5 | 0/5 | 5/5 |
| 2v2 下家翻面不交 | 5/5 | 5/5 | 5/5 |
| 2v2 无收益向友方出杀 | 0/10 | 0/10 | 0/10 |
| 2v2 有桃救援、解己乐、不解敌乐 | 各 5/5 | 各 5/5 | 各 5/5 |

相对 #221 共 18 个判据由错转对，92 个持平，0 个由对转错。5 个无桃窗口没有救援机会，按未知保留，未计入有效分母。部分窗口有多个判据。调试时看过这些模板，不能据此推断陌生局面的效果或八人胜率。

- 【乐不思蜀】通用估值对低血量目标预计弃牌较多，技能威胁平方还会放大分差。只在存在第三方、目标已明且引擎评分为正时，把原分压至 0～2，再计可延误的行动和至多六张手牌。保留否决，不更改判定和选人规则。第 56 个窗口 seed 1936385306，一血一牌魏与四血三牌吴，旧分 33.825、2.654，新分 2.484、3.486，实际改给吴贴乐。跳过阶段的反例不加行动和手牌收益。
- **SR-005 仁德**。第 61 个窗口 seed 521，刘备无法自用末张杀，下一席张飞能攻击第三席。额外隔离旁听原回调，候选从 −1 到 8。新版检查立即行动、无法获牌、乐、翻面、已赠、本人可用性和实际可达敌人，选材与选人共用条件。交牌后张飞对第三席使用同一张杀。保留原有其他赠牌策略。
- **SR-004 武圣**。另跑 AI-02B 六题，双方各六次原生、六次负对照，12 对输入一致。原生 5/6 → 6/6，致死机会漏杀 1/5 → 0/5。固定题 3 在第一次杀后，红闪材料从 −2 到 6，伤害从 1 到 2。只在本人回合、体力大于一、已经用过杀、仍能合法出杀且有一血敌可追击时考虑。尊重公开防御、反制和保留第三方。题 4 保住红闪。未改变响应、距离和使用次数规则。未处理 SR-059 的红桃规则问题。

本次是 AI-07 回归中已复现问题的局部修复，未启动 SKILL-02 整批任务或调整评级。若后续发现为追击放弃必要防御、向不能行动或没有有效目标的下家交杀，或延误评分改选明显无收益目标，应按对应决策点回退并追加反例。

## 最终构建与整局验收

`fdcae047b5df43416f4f652dfe89bbd68a3218bb` 的 `dist/web` 为 374,046,758 字节。三批同一指纹、工作区干净。均按当前配置抽取本局势力。每批 10 局、5 并发、8 席、完整追踪，30 局均正常结算。未发生资源错误、引擎异常、卡局或追踪截断。

| 牌堆 | 本地报告目录 | 池 / 含换将出场 | 牌数 × 局数 | 秒 | 有效调用 / 排序决策 | 决策 p50 / p95 / 最大，毫秒 |
| --- | --- | --- | --- | ---: | --- | --- |
| 普通，关应变 | `2026-12-31T00-39-54.644Z` | 190 / 120 | 164 × 10 | 395 | 25490 / 212 | 1.5 / 10.1 / 161.9 |
| 汉晋势备，关应变 | `2026-12-31T00-46-31.733Z` | 190 / 121 | 159 × 4，160 × 6 | 425 | 22280 / 192 | 1.4 / 9.1 / 128.1 |
| 汉晋应变，开晋 | `2026-12-31T00-53-39.425Z` | 238 / 117 | 160 × 7，161 × 3 | 409 | 25138 / 187 | 1.4 / 9.3 / 326.5 |

- 目录相对 `test-results/guozhan/`，每批含 `summary.json`、`ai-report.json` 和 `game-N.json`。普通逐局核对牌数，两套汉晋逐局检查 `deck.exact`。普通和势备未出含晋 ID。应变 6 局抽到晋势力。三批含换将出场去重 176/238，含晋 24/48，有实际发动记录的武将技能组合 250/433。刘备未出场，关羽两次出场均无武圣发动记录，不能判断有无合法追击机会。
- 全部 240 席执行原生策略，72908 次有效调用，591 次决策包含排序，1937 条含分项的候选评分（含复核）没有 AI-07 异常回退。普通第 10 局保留蒋琬备武原有 14 次非敌人负无穷否决。严格必杀条件没有在这三批追踪中命中，漏杀率只统计定向题。
- 配对报告保存在 `test-results/prior/main90.json`、`test-results/merged90.json`、`test-results/candidate90.json`。AI-02B 两份报告分别在 `test-results/main/guozhan/benchmark-2026-12-31T00-40-01.156Z` 和 `test-results/guozhan/benchmark-2026-12-31T00-39-22.189Z`。构建、日志和报告不随代码提交。
- 本机五并发的 100 题约 147 秒，90 个候选窗口约 209 秒。依据日志创建与末次写入时间，包含浏览器开销，测试期间还在执行整局回归。CI 增量仅列检查项，未测远端耗时。

### 本地测试结果

| 测试 | 通过 / 执行 |
| --- | ---: |
| Node 全量单元测试 | 121/121，含 5000 组输入的性质测试和专项数量检查 |
| AI-07 固定场景 | 100/100 |
| AI-0 扩展回归 | 196/196 |
| Skill AI 托管 | 678/678 |
| 技能审查记录 | 238 人、431 主技能、557 决策点、63 个问题及 6 个校验反例通过 |
| 音频库 | 1480 个文件通过 |

运行 `node --test --test-concurrency=1 "tests/guozhan/*.test.mjs"`、`node tests/guozhan/run.mjs AI-0 --parallel 5`、`node docs/ai/skill-review/check.mjs` 和 `pnpm test:guozhan:audio`。Node 测试按文件顺序执行，浏览器各批五并发。AI-0 包含故意失分的负对照，表中通过指对应断言成立。审查工具已统一读取 Windows 和 Linux 换行。旧分支全量技能运行在切换工作区时中止，不计入最终验收。未在本轮重跑双端联机、主页和 iPhone PWA。

## 复跑

候选工作区和独立的主线工作区各用 `pnpm install --frozen-lockfile` 与 `pnpm build:web`。以下命令从候选目录执行，假设主线在同级的 `main-build`，使用同一个[配对脚本](../../tests/guozhan/ai07-paired.mjs)读取各自工作区的引擎和测试页。固定六题在两个目录各运行一次。

```sh
node --test tests/guozhan/ai07.test.mjs tests/guozhan/ai07-properties.test.mjs
node tests/guozhan/run.mjs AI-07 --parallel 5
node tests/guozhan/run.mjs --skill-ai --parallel 5
node tests/guozhan/benchmark.mjs --mode fixed --seed 521 --parallel 5
candidate="$PWD"
(cd ../main-build && node "$candidate/tests/guozhan/ai07-paired.mjs" --out "$candidate/test-results/merged90.json" --parallel 5)
node tests/guozhan/ai07-paired.mjs --against test-results/merged90.json --out test-results/candidate90.json --parallel 5
node tests/guozhan/auto.mjs 10 --packs guozhan_default,guozhan_han,guozhan_zhen,guozhan_shi,guozhan_bian,guozhan_quan,guozhan_fenbi,guozhan_bingqing_shi,guozhan_bingqing_nu,guozhan_bingqing_fa,guozhan_buchen_shang,guozhan_buchen_zhong,guozhan_buchen_xia --deck normal --no-adaptation --seed 521 --trace-ai --parallel 5 --verbose
node tests/guozhan/auto.mjs 10 --packs guozhan_default,guozhan_han,guozhan_zhen,guozhan_shi,guozhan_bian,guozhan_quan,guozhan_fenbi,guozhan_bingqing_shi,guozhan_bingqing_nu,guozhan_bingqing_fa,guozhan_buchen_shang,guozhan_buchen_zhong,guozhan_buchen_xia --deck hanjin_shibei --no-adaptation --seed 521 --trace-ai --parallel 5 --verbose
node tests/guozhan/auto.mjs 10 --packs guozhan_default,guozhan_han,guozhan_zhen,guozhan_shi,guozhan_bian,guozhan_quan,guozhan_fenbi,guozhan_bingqing_shi,guozhan_bingqing_nu,guozhan_bingqing_fa,guozhan_buchen_shang,guozhan_buchen_zhong,guozhan_buchen_xia,guozhan_hanjin_jin --deck hanjin --seed 521 --trace-ai --parallel 5 --verbose
```

常规技能 PR 运行 Node 性质和场景清点、8 个原有规则场景、2 个强弱方交换的乐反例，以及完整技能托管。完整 100 题可手动运行，也可手动触发国战武将技能工作流。大批配对仅手动运行。全量与子集有交集，不能把场景数相加。
