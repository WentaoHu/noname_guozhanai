# SKILL-02 分批复验

[第一批 PR #236](https://github.com/WentaoHu/noname_guozhanai/pull/236) 完成本地验收时，SKILL-02 仍处于分批实施阶段。当前状态见[阶段收尾](#closeout)。[原始清单](issues.md) 和 [逐项依据](catalog.md) 保留各自的审查时点。下表的状态指合并本批之前。当前处理结果单列，避免重复统计。

## 主线与范围

从 [961500eef](https://github.com/WentaoHu/noname_guozhanai/commit/961500eef566650d8073fe26c3b18aa6c81f85bd) 建立 `codex/skill-02-cost`。按主线祖先核实 SKILL-01 [#223](https://github.com/WentaoHu/noname_guozhanai/pull/223)、[AI-08](../AI-08-migration.md) #226、[AI-09](../AI-09-migration.md) #227、[AI-07 补充](../AI-07-coverage.md) #228 和 [ARCH-02B](../../test/arch-02b-results.md) #230。tasks.yaml 中三个前置状态尚未全部同步，以合并记录和实际入口为准。本批不填整个任务的汇总 PR。

- 14 包，当前 238 名维护 ID，含晋 48 名，433 条关联、431 个不同主技能、557 个决策点。校验 818 个历史场景引用和 6 个破坏样例。核对原始位置时用 8f8cf08a，normal.js 用补记仁德和武圣辅助函数的 6b58f36e0。主线位置按文件差异和技能分支重新定位，见表中技能链接。清点覆盖与实战出场分开。
- 仅汉晋、应变和晋开关及所属分包均启用时计含晋 ID，包括双势力刘氏、霍弋。历史博物馆、旧晋、君主及野心家均排除。普通和势备沿用公开非晋池。未改评级、将池、资源或规则。
- 63 项中已修复 8，部分修复 1，仍存在 23，待验证 20，依赖后续公共能力 9，无需调整 2。“仍存在”表示决策缺口在源码中仍可定位，不等于实际误判次数。“无需调整”限当前托管分支。标为“已修复”只指原题，不推广至新的战略窗口。

## 第一批 · 确定性代价

### 输入、反例和停止条件

固定 seed 521、汉晋应变、明置、关闭统领印牌、全员引擎托管。同输入对照的座次、手牌、摸牌顺序、伤害及反例见 [9 个固定题和 8 个手动变体](../../../tests/guozhan/skills/skill02.test.mjs)。救援先走轮初，使轮次技可用。首轮试配中统领可印酒自救、轮次未开始或回合座位不符的局面不算有效对照。相同输入的重复调试只记一次。

| 问题和武将 | 冻结局面与允许结果 | 主线实际结算 | 本批实际结算 | 保留反例 |
|---|---|---|---|---|
| SR-006 张春华 gz_hanjin_jin_zhangchunhua | 一席空手，对两血同伴造成一点伤害，不应永久失技增伤 | 失去伤逝，二席死亡 | 拒绝，保留伤逝，二席剩一血 | 两血明敌无救，两版均增伤击杀 |
| SR-010 曹丕 gz_caopi | 二席放逐一席，摸二后四张为闪电、五谷丰登、桃园结义、铁索连环，合计 14 字。一血应拒绝或改用不超七字的低价组合 | 全弃平置，扣血死亡 | 保留四牌，仍翻面且一血 | 四杀合计四字，两版都弃净平置且存活 |
| SR-011 霍弋 gz_bc_huoyi | 一席三血横置，两杀可防两伤 | 只弃一杀，剩两血，仍横置 | 弃两杀，三血清手，解除横置 | 一伤、四杀一桃，两版只弃一杀，保留三杀一桃 |
| SR-008 刘氏 gz_bc_liushi | 一席四梅花杀，二席零血。摸梅花杀、黑桃杀、红桃杀、方片闪 | 弃三梅花一红桃，未用桃，队友死亡 | 每色一张，虚拟桃指定二席，二席回复至一血，余四梅花杀 | 缺色强弃四杀留闪，无虚拟桃，两版均未救起 |
| SR-009 刘氏 gz_bc_liushi | 一席先以躬亲实际救二席，随后一席濒死。二席四梅花杀，接手后摸齐四色 | 接手弃重色，刘氏死亡 | 二席对一席实际使用桃，双方一血 | 手动缺色回救，仍可尝试过牌，保闪且不凭空救起 |

手动部分先冻结输入和允许集合，独立于默认 9 题。满血友伤、长名逆序、长短混合、恰七字、一血两伤保闪、三伤保桃、同色留桃、缺色回救共 8 项。混合题按安全平置判定，允许多种四张组合。原先要求留下指定长牌的断言过窄，放宽后重跑同一主线输入，仍然死亡。七字边界和缺色回救两版均通过。留桃题主线也救起队友，但用掉实体桃，新版弃同花色杀保桃。

| 决策点 | 共同可判 / 目标机会 | 主线错误 → 本批 | 修好 | 持平 | 退化 |
|---|---:|---:|---:|---:|---:|
| 扼绝是否发动 | 3/3 | 2 → 0 | 2 | 1 | 0 |
| 放逐目标付款 | 5/5 | 3 → 0 | 3 | 2 | 0 |
| 忠绝弃量 | 4/4 | 3 → 0 | 3 | 1 | 0 |
| 躬亲直接付款 | 3/3 | 2 → 0 | 2 | 1 | 0 |
| 结草回救付款 | 2/2 | 1 → 0 | 1 | 1 | 0 |
| 合计 | 17/17 | 11 → 0 | 11 | 6 | 0 |

每题只计预设的一个决策点。结草的前置躬亲不重复计，缺色时只能考查实际支付和保牌。未知 0，未配对 0。主动接受后未能救起与没有合法花色组合分开记录。以上是定向错误和反例，不估算自然频率或胜率。

### 改动边界和回退

四个决策入口分别对应一处发动检查和三处支付回调，结草和躬亲共用一处。复用 isAlly、attitudeOf、keepCost（含 keepBasic）、cardSavable 和引擎已过滤的可选牌。付款回调只在本次询问中记录选定实体，避免逐张重选时改组。未改变真人可选牌、技能发动条件、结算、隐藏信息边界或公共评分。

- 扼绝只挡本人及明友，未给普通打敌永久失技定价。未解决首技偏好。放逐仅在一血翻面时按四张、七字和原低价阈值求最小代价，不把队友未知救援当作可以安全扣血。未修改 SR-063。
- 忠绝按最低一张、避免致死所需张数及额外低价牌支付，最多到伤害量。未为主动清手额外弃防御牌。原一伤过弃假设在固定题未复现。三伤、一血两伤、两杀两伤才暴露了另一方向的错误。
- 躬亲与结草在摸四后检查濒死状态、关系及虚拟桃可救性，按实际花色选每色最低代价。缺色按总代价保牌。未改变结草接手顺序、完杀规则或已答应后的截断。无独立盲评，不推广战略取舍。
- 发现越界、非法付款、漏救、致死退化或反例破坏时停止推广，按技能撤回相应 AI 回调，保留复现。共享付款异常时同时回退三处支付回调。无 AI-10 连招逻辑。

## 63 条增量记录

| 原题 | 主线决策位置 | 主线状态 | 依据与下一验证点 |
|---|---|---|---|
| [SR-001](issues.md#sr-001) | [观微](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/buchenXia.js#L440) | 已修复 | #227 改为已知牌和未知量。固定三暗手替换、同花色两阶段均须保持。 |
| [SR-002](issues.md#sr-002) | [无双](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/character/standard/skill.js#L2024) | 已修复 | #227 国战分支先走 guozhanDoublePressure。暗闪替换不改变标签，公开双闪可改变。 |
| [SR-003](issues.md#sr-003) | [无双](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/character/standard/skill.js#L2069) | 已修复 | #227 决斗分支同样提前返回。暗杀替换与已知双杀分别验证，其他模式保留原实现。 |
| [SR-004](issues.md#sr-004) | [武圣](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/normal.js#L1529) | 已修复 | #228 canFinishWithDodge 仅处理合法追击。验证第二杀击杀和一血留红闪，SR-059 独立。 |
| [SR-005](issues.md#sr-005) | [仁德](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/normal.js#L1393) | 已修复 | #228 末杀选材与接收者共用检查。验证张飞接同一张杀实际出杀及翻面不交。 |
| [SR-006](issues.md#sr-006) | [扼绝](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/jinStandard.js#L421) | 仍存在 | 默认接受并移除首技。第一批仅阻止本人和同伴伤害加码，普通伤敌是否值得永久失技待盲评。 |
| [SR-007](issues.md#sr-007) | [三陈](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/hanjinZhen.js#L469) | 依赖后续公共能力 | 复原后还有无低价材料、合法敌人及再用回报交 AI-10，两个计数须同验。 |
| [SR-008](issues.md#sr-008) | [躬亲](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/buchenZhong.js#L60) | 仍存在 | 摸四后按单牌强弃，救援可行时未凑四色。本批修付款。 |
| [SR-009](issues.md#sr-009) | [结草](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/buchenZhong.js#L292) | 仍存在 | 默认接手并截断，复用同一强弃。本批只修回救付款，不能在答应前读取将摸牌或后位暗牌。 |
| [SR-010](issues.md#sr-010) | [放逐](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/normal.js#L1095) | 仍存在 | 原评分逐张减牌价，无总字数约束。本批修一血平置，选人见 063。 |
| [SR-011](issues.md#sr-011) | [忠绝](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/buchenXia.js#L522) | 仍存在 | 原一伤多弃未复现。强弃下限后非正分停止，实测两伤只弃一张。本批修漏防。 |
| [SR-012](issues.md#sr-012) | [顺流](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/jinStandard.js#L282) | 待验证 | 横置友军会被逐席拆，需对照失装收益、负装与关键防具，按 AI-07B 审战略分歧。 |
| [SR-013](issues.md#sr-013) | [天香](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/normal.js#L2784) | 仍存在 | 两项控制仍固定首项。补同一目标伤害补牌与失血交牌的实际差值。 |
| [SR-014](issues.md#sr-014) | [谋溃](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/han.js#L773) | 仍存在 | 控制仍先摸牌。复测直击实际生效、可拆装备与未命中反拆。 |
| [SR-015](issues.md#sr-015) | [随势](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/normal.js#L3646) | 待验证 | 默认全弃可见，但失血与末手防御的代价需同输入对比，留濒死反例。 |
| [SR-016](issues.md#sr-016) | [伤逝](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/jinStandard.js#L407) | 待验证 | 冰杀在接受后强选材料。先核零补摸时取消入口和友伤收益，不能由强选倒推发动。 |
| [SR-017](issues.md#sr-017) | [复礼](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/jinStandard.js#L588) | 仍存在 | 展示按单牌，未汇总同花色禁用损失。配对唯一桃与无余牌。 |
| [SR-018](issues.md#sr-018) | [突袭](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/normal.js#L204) | 依赖后续公共能力 | 展示与本阶段剩余杀次数、继续使用及防御留牌联动，交 AI-10。 |
| [SR-019](issues.md#sr-019) | [伪溃](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/normal.js#L1297) | 已修复 | #227 看完后按敌友牌值选择，复验敌手闪电在前、桃在后。失牌获益另议。 |
| [SR-020](issues.md#sr-020) | [藏机](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/normal.js#L2397) | 仍存在 | 多件非马仍同分，需对照负装与可救命防具离区。 |
| [SR-021](issues.md#sr-021) | [诀别](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/han.js#L885) | 仍存在 | 有遗牌默认给全，补单张低值与多张已知救牌两端。 |
| [SR-022](issues.md#sr-022) | [谋诛](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/han.js#L509) | 仍存在 | 受令者仍先选杀再找目标，须比较决斗可达者和弃牌惩罚。 |
| [SR-023](issues.md#sr-023) | [通法](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/jinStandard.js#L226) | 待验证 | 支付后可能无待追加项。先排除交友收益并复核自然应变是否已满足。 |
| [SR-024](issues.md#sr-024) | [诱阙](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/bingqingNu.js#L471) | 依赖后续公共能力 | 目标负常量，缺公开拼点胜负与败弃估价。补高点明牌和反打反例后接入。 |
| [SR-025](issues.md#sr-025) | [纵玄](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/buchen.js#L144) | 依赖后续公共能力 | 置顶顺序影响下一判摸和直言，交 AI-10 验证连续消费。 |
| [SR-026](issues.md#sr-026) | [截诏](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/buchenZhong.js#L941) | 仍存在 | 替换锦囊按钮仍同分，先对照保留原牌、替换后合法目标与实际使用者。 |
| [SR-027](issues.md#sr-027) | [誓众](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/bingqingNu.js#L552) | 依赖后续公共能力 | 额外目标与场牌数去重后的补摸互相影响，交 AI-10。 |
| [SR-028](issues.md#sr-028) | [凶算](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/hanjinBian.js#L325) | 依赖后续公共能力 | 重置选择仍看列表首项，交 AI-10 验证重置后本回合是否可用。 |
| [SR-029](issues.md#sr-029) | [祸水](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/qun.js#L259) | 仍存在 | 暗置敌槽仍首项。AI-08 明置接口不等同移除，比较双明槽及再亮。 |
| [SR-030](issues.md#sr-030) | [将略](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/hanjinQuan.js#L209) | 已修复 | #226 将略改用 guozhanRevealControl，AI-08-7 验亮副将及实际摸牌。 |
| [SR-031](issues.md#sr-031) | [滔乱](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/han.js#L437) | 已修复 | #226 滔乱虚拟牌已有估值和明置代价，AI-08-14 验多个按钮与保留暗槽。 |
| [SR-032](issues.md#sr-032) | [滔乱](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/han.js#L491) | 仍存在 | 滔乱结算后暗置仍首项。分别测试两槽可暗与唯一合法槽。 |
| [SR-033](issues.md#sr-033) | [识人](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/jinStandard.js#L306) | 待验证 | 声明与暗置后按钮对应关系未证实。只用已知全集构造矛盾与无证据对照。 |
| [SR-034](issues.md#sr-034) | [宜室](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/jinStandard.js#L337) | 仍存在 | 公开弃牌先送后取仍同分，配对残血队友和仅一张。 |
| [SR-035](issues.md#sr-035) | [果毅](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/jinStandard.js#L447) | 待验证 | 默认弃装可能凑齐两项，但须核先前选项是否可见，保留负装离场。 |
| [SR-036](issues.md#sr-036) | [疑城](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/hanjinZhen.js#L318) | 仍存在 | 装备可用时控制首选使用，补负收益装备与空栏救命甲。 |
| [SR-037](issues.md#sr-037) | [决堰](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/hanjinQuan.js#L313) | 依赖后续公共能力 | 距离、用杀次数与摸牌分配交 AI-10，验证有无余杀。 |
| [SR-038](issues.md#sr-038) | [恪守](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/hanjinQuan.js#L354) | 待验证 | 标记与即时补给价值未定，比较独吴濒危与可留标记。 |
| [SR-039](issues.md#sr-039) | [醇义](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/bingqing.js#L339) | 待验证 | 多个标记仍同分，需先证明当下保留价值不同，单标记救命保留。 |
| [SR-040](issues.md#sr-040) | [赀累](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/buchen.js#L110) | 待验证 | 取赀可能丢失类别，须核飞影实际失效与紧急拿桃收益。 |
| [SR-041](issues.md#sr-041) | [孑守](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/buchenZhong.js#L544) | 部分修复 | #226 补受邀方亮将。全拒后的失效或失血摸二仍默认失效，补满血和一血对照。 |
| [SR-042](issues.md#sr-042) | [荐极](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/buchenZhong.js#L711) | 仍存在 | 选留同势武将仍同分。补有无可靠摄诏对象及公开槽差。 |
| [SR-043](issues.md#sr-043) | [雍仪](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/buchenXia.js#L261) | 仍存在 | 暗置与付血仍先暗置。核高血关键防技和一血无救。 |
| [SR-044](issues.md#sr-044) | [破伏](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/buchenXia.js#L650) | 仍存在 | 有牌先取，未比较当回合敌人一血或友方受伤的差异。 |
| [SR-045](issues.md#sr-045) | [忽忽](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/buchenXia.js#L696) | 待验证 | 暂存区对各方可见性待证。先验证授权，再评选酒材料和归还。 |
| [SR-046](issues.md#sr-046) | [祸埋](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/buchenXia.js#L889) | 无需调整 | 仅按祸数结算时移哪张等价。若实测不同弃堆联动再开。 |
| [SR-047](issues.md#sr-047) | [奸雄](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/normal.js#L45) | 仍存在 | 换牌估价仍只看首实体，需检查其他材料是否仍在可得区。 |
| [SR-048](issues.md#sr-048) | [刚烈](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/normal.js#L84) | 待验证 | 非正态度触发仍在。区分暗将弱疑和明敌，按 AI-07B 取证。 |
| [SR-049](issues.md#sr-049) | [反间](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/normal.js#L2964) | 仍存在 | 选材仍只避桃并看单价，未结合明示同花色和对方掉血选项。 |
| [SR-050](issues.md#sr-050) | [雄异](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/character/sp/skill.js#L39458) | 待验证 | 最低血文字与国战小势力条件不同，先交规则维护。 |
| [SR-051](issues.md#sr-051) | [夷灭](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/jinStandard.js#L167) | 待验证 | 敌意即开，负血可能压制救援，先区分无救、可救和锁血。 |
| [SR-052](issues.md#sr-052) | [权变](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/jinStandard.js#L369) | 依赖后续公共能力 | 同花色后续可用牌与封锁成本交 AI-10。 |
| [SR-053](issues.md#sr-053) | [约俭](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/hanjinBian.js#L97) | 待验证 | 首友先用与留给下一友的局势取舍按 AI-07B，保留首友不弃反例。 |
| [SR-054](issues.md#sr-054) | [拨律](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/hanjinBian.js#L426) | 依赖后续公共能力 | 队友明示应变和后续条件消费交 AI-10，不猜暗牌。 |
| [SR-055](issues.md#sr-055) | [转征](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/bingqing.js#L494) | 仍存在 | 他人换位仍为零分，先核双明副将互利和暗槽拒绝。 |
| [SR-056](issues.md#sr-056) | [兴宫](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/bingqingFa.js#L147) | 待验证 | 重置默认真。核公开火伤风险与邀友收益，不由普通杀代替。 |
| [SR-057](issues.md#sr-057) | [行慎](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/buchenZhong.js#L645) | 仍存在 | 重复机会仍未按本次最低弃量定价。补第三次仅两张闲牌与摸后充足。 |
| [SR-058](issues.md#sr-058) | [遗毒](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/buchenXia.js#L926) | 待验证 | 第二按钮通常零分。先证同色信息可见且对应到实体，未知只取一张可接受。 |
| [SR-059](issues.md#sr-059) | [武圣](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/normal.js#L1555) | 待验证 | 红桃非杀与子技能杀条件不一致。交规则维护，不与追杀修复合并。 |
| [SR-060](issues.md#sr-060) | [鸟翔](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/zhen.js#L370) | 待验证 | 全局键仍缺，主效果已加闪数。须先确认是否另有全局职责。 |
| [SR-061](issues.md#sr-061) | [神速](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/normal.js#L461) | 无需调整 | AI-08 已核预隐藏拼写影响人工提示，托管路径不经过该取消分支。交交互维护。 |
| [SR-062](issues.md#sr-062) | [神速](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/normal.js#L486) | 待验证 | 无弃压仍可能拒绝无距杀，需核致死、反防及自身失血代价。 |
| [SR-063](issues.md#sr-063) | [放逐](https://github.com/WentaoHu/noname_guozhanai/blob/961500eef566650d8073fe26c3b18aa6c81f85bd/apps/core/mode/guozhan/src/skill/character/normal.js#L1081) | 待验证 | 损三血仍拒绝选敌。压制与摸二收益属 AI-07B，和目标弃四分开。 |

## 后续批次建议

1. **第二批，公开候选与多项选择。** 优先 SR-014 谋溃、020 藏机、021 诀别、047 奸雄。先验证反拆窗口、实际可留装备、遗牌已知范围和多实体牌所在区域，再区分确定性失误和价值取舍。SR-033、045、058 只补知情权证据。
2. **第三批，明置后保留哪一槽。** SR-029 祸水、032 滔乱、042 荐极、043 雍仪、055 转征，连同 006 失技成本。按可见技能与再亮机会评估，不能把整槽移除代价当作单技能价值。
3. 另列协作与战略分歧。SR-009 首位接手与让后援、012 顺流、048 刚烈、053 约俭、063 放逐，需要冻结留出分歧。同类错误反复出现才按 AI-07B 抽最多 20 对独立盲评，不能由作者自评代替。连续行动交 AI-10，规则或界面项 050、059、060、061 交对应维护。上述建议未冻结，不关闭整个 SKILL-02。

### 第四批 · 公开可判的张数

从 `84415ff215f781afdd3d72b874284a11660689b4` 独立取基线。只核 SR-057 行慎的累计最低支付和 SR-058 遗毒的第二张明牌。第三批的代码与台账随各自 PR 审核。

| 原题 | 冻结正例 | 反例与留出 | 停止条件 |
|---|---|---|---|
| SR-057 行慎 | 同回合第三次同势受伤，两张可弃低值牌和核心防御牌，摸牌前的最低弃量为三。观察原版是否读到前两次技能记录及实际弃牌 | 本回合首用仍可开。第三次已有三张可弃低值牌仍可选。换回合清零。调换未来摸牌，决策不可事先读取 | 本次成本须经过真实支付记录证实。承担成本换取长期收益的取舍保留独立盲评 |
| SR-058 遗毒 | 杀被闪后，明敌剩两张明确可定位的同色明牌和一张暗牌，选择两张同色并实际弃掉 | 两个按钮异色、只有一张明牌、全暗互换。留出两张黑色明牌、顺序反转和清空敌手反能触发空城 | 查实际按钮可见性，不能把未标识手牌与记牌信息按位置对应，不能改变弃牌规则 |

固定四席，汉晋应变，关闭君主随机。主要种子 525，留出 526。两版分别构建并复用，记录合法机会、已知张数、选择和实际结算。按修好、退化、持平、未知、未配对登记。同有当时可证的两张牌才断言第二张，任何暗牌不可读。没有独立证据的战略分歧保留。阮籍、郭槐均受晋门控，实际技能托管用汉晋应变与 public-jin 跑满 3 局。普通、势备复用实际候选提交的 CI 兼容检查。

第四批固定对照 11/11 配对。修好 3，持平 7，未知 1，退化和未配对均为 0。独立盲评 0 对。

| 原题 | main → 候选实际结算 | 修好 / 持平 / 未知 |
|---|---|---:|
| SR-057 | 同回合前三次晋友受伤，第三次原版认成首次询问，摸方片桃后为凑三张弃掉两张闪电和方片闪。候选按真实已发动次数算出下限三，拒绝并保桃闪；晋友仍只掉原来的一血。已有三张低值牌时，两版仍摸一弃三，留下桃闪。新回合计数归零，仍可摸一弃一。留出题只换未知牌堆顶为闪电，原能用这张低值牌补足，候选仍按当时可知材料拒绝，换牌取舍未独立裁决。 | 1 / 2 / 1 |
| SR-058 | 对手以闪躲过杀，红色方片杀和红桃桃两个明按钮原只弃一，候选两张实际进弃牌堆，只剩暗梅花决斗。反序黑色梅花决斗与黑桃杀也实际同弃。明异色、单明与全暗互换均只弃一。已明置主将空城的对照只弃一张，未送对手空城。 | 2 / 5 / 0 |

默认只加 4 题，主线 2/4，候选 4/4。原规则路径郭槐遗毒 4/4。冻结资料检查通过，Node 158/158。以 Node 24.22.3、pnpm 10.32.1、Chromium 156 各构建一次，主线 47 秒，候选 44 秒。两版均 4,436 个文件，主线指纹 `6736a77c0f45154718e6899e2ac2a14354ff9c21a7d40fcb9f489aad19bb47ca`，候选 `bdf9db1e9cecc2d112f0f34e2a2af6171048f41ccd1991cce49042de29e1f2d5`。候选网页 373,686,998 字节，比主线多 1,001 字节。

SR-057 延续低值材料口径，仅复核实际可弃、自有的现牌作为最低支付保障。若出现本回合计数错位、漏算可弃牌或应通过的首发动被拒绝，回退行慎检查。SR-058 此处只依据可定位的明牌，观察者记得但不能对应的暗牌仍以原选择处理；若出现匿名按钮被读牌面、跨色未弃或有利空手被错误促成，回退遗毒按钮评分。行动、展示、弃置、摸牌的引擎顺序均保留。

第四批 [PR #250](https://github.com/WentaoHu/noname_guozhanai/pull/250)。AI-02C 以 `node tests/guozhan/benchmark.mjs --mode 2v2 --games 12 --seed 521 --parallel 2` 跑完 6 对 12 局，全部有效，两腿交杀 2/2、救援 1/1、解乐 1/1、避免资敌 1/1，无漏救。报告目录 `benchmark-2026-12-31T08-46-12.815Z`，按合作窗口截断。将池与音频均通过。开发期间定军 #248 与独立服务器 #245 合入，两者无本批代码重叠，保留冻结基线的因果对照。

第四批汉晋应变 3/3 正常结束，候选 `331d5d5be222a6bdd513fabe94b26bd50719ee5a` 以 `--packs public-jin --parallel 2 --trace-ai --seed 521` 运行 532 秒。报告目录 `2026-12-31T08-49-22.182Z`。三局各有 238 名合法候选，含 48 晋，牌堆均为 160 张且 exact 为真。初选去重 43 名，含 9 晋。资源错误、异常及策略回退均为 0。两名目标武将未出场，未出现相关自然决策窗口。

完整 Skill AI 在候选提交与 #248 的 PR 合并预演上 709/709，AI-07- 10/10。为原 705 题增加 4 题，约 0.57%。七片的 GitHub 工作流总用时 9 分 19 秒，未单独测量新增题对 CI 墙钟的影响。[完整 Skill AI](https://github.com/WentaoHu/noname_guozhanai/actions/runs/52934017313)

普通牌堆和势备的候选 CI 兼容检查各通过 3 局。联机第一次在等待页 568×320 布局断言失败，实际双端对局已结算且无异常，重跑该作业通过。AI-02 第 2 题两次出现串并行事件数 5/10 的差异，均按酒、火杀击杀，且该题没有阮籍或郭槐。只重跑失败作业，第三次整个对照检查通过。本批台账提交仅改文档，复用 `331d5d5be222a6bdd513fabe94b26bd50719ee5a` 的检查。[AI 对照](https://github.com/WentaoHu/noname_guozhanai/actions/runs/52934017271) · [联机](https://github.com/WentaoHu/noname_guozhanai/actions/runs/52934017264) · [汉晋牌堆](https://github.com/WentaoHu/noname_guozhanai/actions/runs/52934017248)

## 复验

使用 Node 24.13.0、pnpm 10.32.1、Windows 和 Edge。对照版在 961500eef 上运行相同的场景文件，另带快照中的 turned 字段。构建期间写入测试材料导致旧版 prepare 最终拒绝签发清单，游戏源码仍是未修改的 961500eef。对照实测复用该次 build:web 输出。新旧重跑应先放好测试文件再准备构建。候选构建在改动游戏和测试后一次准备，后续仅增量维护审查工具和文档，顺序运行浏览器测试。第一批对照及 693 题全量已按五并发启动。因本机 CPU 持续满载，用户随后指定降为二并发。已停止后续五并发排队，保留正在运行的完整检查，余下专项均按二并发执行。以下复跑命令按新上限列示。

```powershell
node docs/ai/skill-review/check.mjs --frozen-source
node --test --test-concurrency=1 "tests/guozhan/*.test.mjs" tests/guozhan/skill-audit/audit.test.mjs
pnpm test:guozhan:prepare
$env:SKILL02_VARIANTS = '1'
node tests/guozhan/run.mjs SKILL-02 --skill-ai --parallel 2
Remove-Item Env:SKILL02_VARIANTS
node tests/guozhan/run.mjs --skill-ai --parallel 2
node tests/guozhan/run.mjs AI-07- --parallel 2
node tests/guozhan/run.mjs "AI-09 无双" --parallel 2
node tests/guozhan/run.mjs AI-08- --parallel 2
node tests/guozhan/run.mjs "晋时机 扼绝" --parallel 2
node tests/guozhan/run.mjs "张春华：空手失去伤逝增伤" --parallel 2
node tests/guozhan/run.mjs 忠绝未横置 --parallel 2
node tests/guozhan/benchmark.mjs --mode 2v2 --games 12 --seed 521 --parallel 2
node tests/guozhan/auto.mjs 3 --deck normal --no-adaptation --packs public --parallel 2 --trace-ai --seed 521 --verbose
node tests/guozhan/auto.mjs 3 --deck hanjin_shibei --no-adaptation --packs public --parallel 2 --trace-ai --seed 521 --verbose
node tests/guozhan/auto.mjs 3 --deck hanjin --packs public-jin --parallel 2 --trace-ai --seed 521 --verbose
node tests/guozhan/roster.mjs
pnpm test:guozhan:audio
```

### 验收结果

候选网页指纹 `8b4397ad537be4c145ae994a9a433b993527de1a7aaec7f155e7d864dcdfffd8`，4429 个文件。Node 152/152。默认新增 9 题，另有 8 题由环境变量单独启用。

- 完整 Skill AI 693/693，原 684 题加本批 9 题。五并发运行中停止了后续命令的调度进程，当前 Node 运行器自行收尾。按日志核对全部题名与默认场景清单完全一致，689 条 PASS 和 4 条基准题命中，零失败。按日志创建至最后写入约 2511 秒，含其他线程同时运行时的资源竞争。另跑 9+8 合计约 60 秒，未隔离测量 9 题的 CI 墙钟增量。未增加整局 CI 或把手动变体纳入默认检查。
- AI-07- 固定题 10/10。重点复核武圣第二杀与保闪、仁德可行动与翻面、乐、射程对照、观微暗牌替换、伪溃看牌弃桃均在全量中通过。另验 AI-09 无双杀与决斗 2/2、AI-08 明置 20/20、扼绝增伤与交换后失技、忠绝未横置共 3/3。将池及音频检查通过。候选网页 374220396 字节。
- AI-02C 2v2 目录 `benchmark-2026-12-31T05-23-56.415Z`，6 对 12 局全部有效。两腿各交杀 2/2、救援 1/1、解乐 1/1、避免资敌 1/1，未漏救。按定向窗口截断，不计胜率。未将 12 局计入八人冒烟。

| 牌堆与本机报告目录（test-results/guozhan 下） | 正常 / 秒 | 每局实际候选 ID / 含晋 | 三局初选去重 / 含晋 |
|---|---:|---:|---:|
| normal · 2026-12-31T05-25-04.708Z | 3/246 | 190/0 | 44/0 |
| hanjin_shibei · 2026-12-31T05-29-21.270Z | 3/185 | 190/0 | 44/0 |
| hanjin · 2026-12-31T05-32-34.659Z | 3/210 | 238/48 | 43/9 |

逐局核对 summary.json、ai-report.json、game-N.json。9 局 clean，资源错误、异常局与策略适配器回退均为零。开发期间 #234 增加分组验堆并调整 CI 分片。按其条件复查原始报告，势备三局应变关闭，汉晋三局应变开启，模式匹配且六局 exact 为真。普通堆无 deckAudit。只统计实际候选 pool，不能以登记目录代替合法候选。冒烟只验证兼容性。

汉晋第 1 局第三轮，刘氏副将首次明置，事件 4102 发动躬亲，4110 选择弃牌。六张候选为方片闪两张、梅花杀、无懈、敕令、藤甲。仅两色，无四色救援机会。弃杀、闪、敕令、藤甲，保留另一闪及无懈，羊徽瑜未获救。结草发动零次，未取得完整询问证据。曹丕、霍弋、张春华九局均未出场。自然局不能验证本批五项修复，采用上面的定向对照。
### 第五批 · 通法自然应变

以最新已核对主线 `84415ff215f781afdd3d72b874284a11660689b4` 冻结 SR-023。用四席、汉晋应变、种子 527 和留出 528。贾充一血以方片或红桃残躯火杀明敌，手中另有可弃闪电。预期不为已经生效的原牌应变自弃，火伤仍为两点。反例为两血残躯未达可付、乘流还有待启用项可付，以及交友可能独立获益。留出两张非付牌和自然满足富甲的对照。先查合法支付、当时应变条件、付款史、实际元素和伤害。只有自弃、无剩余效果且可同输入复现时才改，保留给牌收益与附加项结算。贾充受晋门控，技能整局走汉晋应变与 public-jin 三局，其他牌堆复用实际候选 CI 的兼容检查。 初轮用闪电未见自弃。复核同一牌堆的托管出价时，火烧连营的默认 useful 为 -1。冻结追加一血自然生效、两血未达和反序保留知己知彼三组。用实际可用的普通手牌验证低评分是否触发无效支付。 开发中 #248、#245 合入，最终配对统一重置到 `9cdd4a9118139e06529049276e1439e078fac370`，重新运行受影响窗口。追加实际富甲未达的反例，固定场上一名明敌持至少两张手牌。

正式十组均配对，修好 2，持平 7，未知 1，退化和未配对为 0。两种已满足残躯的火杀，主线分别自弃火烧连营或知己知彼，候选保留原手牌，敌方仍各受两点火伤。两血未达残躯仍实际支付火烧连营，造成两点火伤。留出残躯已达、富甲未达时实际支付，乘流照常改雷。两个条件自然达成、富甲南蛮和无正评分的闪电仍与主线一致。交桃给濒危队友的留出，两版均保留自己的桃，待独立裁决。通法共用原待处理列表判断自弃成本，既有负价值牌与交牌输入保留原出价，支付后仍照原结算重算。若基线能支付的独立附加项在候选漏付，回退通法自弃评分并保留该用例。

最新主线和候选分别构建约 45 秒、44 秒，均 4,436 个文件。网页指纹分别为 `2f76bee78835697c23faf36daf010e70d5230e0db656c3592a2b57eb10b20c31` 和 `a7a678e1b2c91807516741404a70d47597ad0bc6fd31c7c39e873423bf8fa97a`。候选 373,686,431 字节，增加 1,941 字节。Node 158/158。新增默认题 2/2，主线同输入复现第一题、第二题已通过。通法关键词回归 3/3，含原有“乘流改雷但不可追加目标”。

新主线的冻结资料检查可复现定军题名断言失败，源于 #248 替换了现行测试。冻结校验只对这一历史文件使用原来已登记的 `6b58f36e0` 场景内容，保持场景索引、名字及断言校验，候选通过。原始审查数据及当前定军测试保持原样。

第五批 [PR #252](https://github.com/WentaoHu/noname_guozhanai/pull/252)。汉晋应变带跟踪 3/3，代码提交 `fb0ea8adc0a9b812fffd2d88a4b7d5b5cacbeadc`，`--packs public-jin --parallel 2 --trace-ai --seed 521`，400 秒。报告目录 `2026-12-31T09-05-08.220Z`。逐局候选 238 名、48 晋，牌堆均为 160 张且 exact 为真，初选去重 43 名含 9 晋。资源错误、异常和回退均为 0。贾充未出场，实际自弃和附加应变采用固定配对证据。势备候选 CI 3/3。普通牌堆受晋门控，无本技能的合法机会。将池与 1480 个音频文件核查通过。

完整 Skill AI 707/707，AI-07- 10/10。原 705 题加 2，默认题数增约 0.28%。工作流 5 分 38 秒，未单测新场景带来的墙钟增量。同期合入的独立服务器 #247 不改相关技能。[完整 Skill AI](https://github.com/WentaoHu/noname_guozhanai/actions/runs/52936507111) · [汉晋牌堆](https://github.com/WentaoHu/noname_guozhanai/actions/runs/52936507065)

联机兼容检查前两次在 `waiting 568×320` 的点击命中断言失败。实际八人双端托管均正常结算，异常为 0。用实测基线 `9cdd4a911` 和候选网页，在 Cloud 串行复跑原联机 UI 脚本的前五个视口。两版均在同一视口复现，两按钮中心都命中 `player connect` 座位元素，其他四个视口无此断言。对应主线和候选报告分别为 `1798708711531-ui-tdZWwQ` 和 `1798708794188-ui-V46rdu`。该布局出现在选将和通法机会之前，列为独立的联机布局后续事项。第三次只重跑联机作业并通过。最终台账提交只改文档，复用与之代码一致的 `fb0ea8adc0a9b812fffd2d88a4b7d5b5cacbeadc` CI。[联机作业](https://github.com/WentaoHu/noname_guozhanai/actions/runs/52936507082)

## 第二批 · 公开候选与多项选择

### 冻结输入与停止条件

基线 `d84c4ff34298ee05629740d577c1292d75aba041`（#236），工作分支 `codex/skill-02-batch-2`。保留第一批的 63 条记录。AI-10 #235 的出牌规划仍在审查，本批只看技能询问当下。

配对统一用 seed 521、四个固定明置席位、汉晋应变与关统领印牌、全托管、有序摸牌，留出 seed 522 并改变下表指定因素。候选与 main 共用场景输入、浏览器与构建命令。目标机会按一次技能询问计，测试引导只设置初态和可重放的先后事件，选择走实际 AI。需分别记录候选、实际动作、消耗、去向、血量与触发结果。

| 问题 | 冻结输入与允许结果 | 反例及留出 |
|---|---|---|
| SR-014 谋溃 | 伏完一席对二席明敌出杀。直击已经写入同一次用牌，敌有闪和可依法拆弃的关键武器且拆它无受益。已有直击无新增风险时，摸牌与拆武器可同时结算。 | 敌有可用闪且我方唯一装备贵重，保留无反拆动作。手动强制拆、双做与摸的规则对照另计。留出换敌方公开武器并保留闪，另核验无可拆牌时只有摸。 |
| SR-020 藏机 | 黄月英一席，同一弃置事件先列负收益宝物，再列关键防具。若负收益和保住防具均可确定，应保防具。 | 受伤时仅弃白银狮子，可放弃以实际回血。留出交换装备顺序，另核实满血白银狮子可保留及同批坐骑不可选。 |
| SR-021 诀别 | 二席汉将离场，一席唐姬为唯一合法同势力接收者。只有一张低价值遗牌，摸三路径正常。记录给牌或实摸三。 | 唯一遗牌为桃且紧接着能救人。留出三张遗牌及同数量未知牌互换，按实际选择者合法视图复核。 |
| SR-047 奸雄、代行 | 同一次伤害用两张实体，首张低价、第二张为关键桃，两张均仍可获得。受伤者自动摸一后能用低价牌换整批，记录所付卡及两实体去向。 | 先截走第二张，同一付款可拒绝，不能给已离区的桃估价。留出曹操和明置魏君主获崔琰代行，交换材料顺序和候选付款顺序。 |
| SR-033 识人 | 三家声明，王元姬面对全部已知手牌与声明矛盾的角色。记录声明者、牌背操作及最终翻牌的对应。 | 无已知牌、等量暗手换牌。只补知情权证据。 |
| SR-045 忽忽 | 刘伶以桃和低价牌暂存于武将牌旁，分别核实原主与实际自救者可见材料、归还去向。 | 另一人自救看到等量暂存牌，检查其是否拥有读牌权限。只补证据。 |
| SR-058 遗毒 | 郭槐指定未受伤目标，比较公开同色两张、公开异色和未知手牌，核实按钮能否取得已知牌。 | 未知颜色可只取一张保障弃置。只补证据。 |

确定性错误须 main 实际复现、候选消失、反例通过。任何非法候选、越权读取、结算语义差异或反例退化均停止对应修改。需比较未来弃牌风险、过牌期望或协作收益的分歧按 AI-02E 与 AI-07B 停止条件处理。最多 20 对留出抽样，缺独立盲评时保留策略。涉及队友收益策略的变更补 AI-02C 小局，2v2 跑完整 12 局。

### 开发与回归范围

本批 [PR #238](https://github.com/WentaoHu/noname_guozhanai/pull/238)。查验 #223、#226、#227、#228、#230、#234、#236 均已合入基线，`8f8cf08a2` 和 `6b58f36e0` 可读取。核对在途 AI-10 [#235](https://github.com/WentaoHu/noname_guozhanai/pull/235) 的规划入口与技能列表，以及 [#237](https://github.com/WentaoHu/noname_guozhanai/pull/237) 的单独联机审计。

- [谋溃](../../../apps/core/mode/guozhan/src/skill/character/han.js)　复用 `isEnemy`，核对本次 `useCard.directHit` 与引擎可弃性，按公开武器基础价值选择。动态武器价值可能读取持有者手牌，本次用基础值。装备损失有回调或可见失装收益标签时先沿用摸牌。可闪局面保持摸牌，带几张未知闪的冒险收益留待盲评。
- [藏机与奸雄](../../../apps/core/mode/guozhan/src/skill/character/normal.js)　藏机在自身这次离场候选上复用装备和回血估值。奸雄按引擎 `filterInD()` 取得仍在处理区的实体，只有同次公开用牌材料齐备才用已有的牌组估值，沿用原付款门槛。曹操与崔琰代行复用同一实现。选项、合法性、人工操作和结算沿用原引擎。
- 六个默认回归均 seed 521。伏完两题稳测已直击时摸牌拆剑、敌方可闪时只摸保甲。黄月英两题验证双装备留八卦和一血放白银狮子回血。曹操两题验证同组闪电和桃仍可得时弃五谷丰登、桃已被截取时拒付。扩展样例与观测仅手动执行。

冻结源检查通过，清点 238 个维护 ID、433 条武将与主技能关联、431 个主技能、557 个决策点、63 项问题、818 条历史引用、6 个破坏样例。晋的 48 个登记 ID 仍按四项准入条件计入。将池实测见下文整局及将池专项。第一批的失技定价、后援接手、放逐选人继续保留。

### 固定窗口配对

Cloud 运行 Node 24.22.3、pnpm 10.32.1、Chromium 156.0.8078.79。两版分别运行 `pnpm test:guozhan:prepare`，在浏览器启动前完成。初次 main 构建 35.9 秒，指纹 `69225e6db55c54716ac65dc973804a2c403c45a49c7b8f3595ed17e0bc1adeaf`。候选构建 43.4 秒，指纹 `777c90a18697e4cc28fd5746a6dbd0c2a8b1e6366e484c49e0524e78ce2ba146`。两份均 4,429 个文件。候选网页 373,588,020 字节，增加 1,380 字节，低于 10 亿字节。

| 问题 | main → 候选的实际选择和结算 | 共同合法 | 修好 | 持平 | 退化 | 未知 | 未配对 |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| SR-014 | 直击青釭剑与留出连弩两局由只摸闪电变为也弃敌武器。决策、目标处理和杀结算均为直击，敌留闪并各掉一血，无反拆。非直击有明闪时，两版均只摸，敌耗闪抵消、伏完保装备。敌空手无装时，两版都仅有摸牌。 | 4 | 2 | 2 | 0 | 0 | 0 |
| SR-020 | 雌雄双股剑与八卦阵分别为 2、7.5 分，原留剑，候选留八卦。增加绝影后，登记初态虽反序，装备区仍按栏排序。两版均不把马列为可选装备。只有白银狮子时，一血从留狮变为拒绝发动并实际回至两血，满血仍保留。 | 4 | 3 | 1 | 0 | 0 | 0 |
| SR-021 | 均列出继承与摸三，两版均继承。单闪电、三张遗牌和没有后续救援承诺的单桃共三题取舍未判。唯一遗桃题，唐姬一血再失一血，实际自用桃回到一血，两版持平。 | 4 | 0 | 1 | 0 | 3 | 0 |
| SR-047 | 曹操受一点伤后摸五谷丰登，备选付款是铁索连环和五谷丰登。闪电、桃均在处理区时由拒付变为弃五谷得两实体，保铁索。桃先被四席公开取得时两版都留手、闪电最终进入弃牌堆。代行授权给明置魏君主，桃在首位时两版都换，截桃时都拒付。 | 4 | 1 | 3 | 0 | 0 | 0 |
| 冻结固定与留出合计 | 只计自主决策，另附规则控制和知情权补证。 | 16 | 6 | 7 | 0 | 3 | 0 |

首轮调试剔除六道装备名缺花色的无效输入，改正后以相同命令重跑。两个版本规则控制的强制选项注入在技能回调的先后顺序不一致，首轮三项记录不进入配对。定向双方没有将条件与未来手牌当作 AI 输入。对照不能推断自然频率或胜率。独立盲评抽样 0 对，诀别保留原策略。若后续取舍反复分歧，再按 AI-02E 随机抽取最多 20 对供独立评审。

测试期间 AI-10 #235 合入 `6ffaa9a9089e3170d659736f90693b56a97d28b4`。按初始冻结输入保留 `d84c4ff34` 到候选的因果对照。另同步 AI-10 的最新入口验证合并结果，两个版本的报告分别列示。

### 完整固定场景与 CI

- Cloud `node --test --test-concurrency=1 'tests/guozhan/*.test.mjs' tests/guozhan/skill-audit/audit.test.mjs` 在初始候选上 152/152。新增六题以 `node tests/guozhan/run.mjs "SKILL-02 第二批" --skill-ai --parallel 5` 单独运行 6/6，用时 37.7 秒，含浏览器启动。默认只增加这六题，约为本批基线 693 题的 0.87%。
- Cloud 4 vCPU 配额下，`node tests/guozhan/run.mjs --skill-ai --parallel 5` 的旧场景在国战入口点击处超过 12 秒，提前停止后由现有七个 PR 分片完成整组。Cloud `node tests/guozhan/run.mjs AI-07- --parallel 5` 本地 5/10，其余五题同样在进入局面前点击超时。两个提交的 CI 第一分片均完整通过 AI-07- 10/10。超时后剩余的本地短专项使用两并发，样本数与超时门槛保持仓库原值。
- 初始候选 `9792afa10` 七片合计 699/699，运行约 5 分 12 秒。合入 AI-10 后的 `ba3daf300` 七片合计 705/705，含本批 6 题、AI-10 的 6 题和原 693 题，约 6 分 9 秒。两组分别验收两个实际代码版本。墙钟包含启动、队列与 CI 负载，未隔离测量六题的 CI 墙钟增量。[初始分片](https://github.com/WentaoHu/noname_guozhanai/actions/runs/52915410623) · [同步后分片](https://github.com/WentaoHu/noname_guozhanai/actions/runs/52916681232)
- 初始候选的无种子普通全池 CI 第二局出现异常。卢植用良发动敕令时，田畴径出先使乐进移出游戏，随后 `card/guozhan.js:1077` 在敕令询问没有返回值时解构失败。查了该局的错误栈、事件 142 至 153 与两段源码，触发路径在本批和基线之间无源码差异。仅重跑失败作业即通过。同步后的 AI 对照工作流首轮通过。敕令与移出交互保留给规则维护。[异常作业](https://github.com/WentaoHu/noname_guozhanai/actions/runs/52915410549/job/163822599783) · [同步后 AI 对照](https://github.com/WentaoHu/noname_guozhanai/actions/runs/52916681233)

### 带 AI 跟踪的整局验收

三批采用初始候选的同一个网页构建，seed 521，默认并发上限 5，实际每批三局同时运行。按批读取 `summary.json`、`ai-report.json` 和三份 `game-N.json`。工具从种子派生的三局分别为 521、2654436290、1013904763。实际候选池按每局报告与现行注册 ID 交叉核对。

| 牌堆与报告目录 | 正常 / 总秒 | 每局合法 ID / 含晋 | 初选去重 / 含晋 |
| --- | ---: | ---: | ---: |
| normal · `2026-12-31T06-27-06.192Z` | 3/3 · 537 秒 | 190/0 | 44/0 |
| hanjin_shibei · `2026-12-31T06-36-05.820Z` | 3/3 · 368 秒 | 190/0 | 44/0 |
| hanjin · `2026-12-31T06-42-15.534Z` | 3/3 · 372 秒 | 238/48 | 43/9 |

九局正常，资源错误与局内异常均为零。按第一批开关执行普通、势备关闭应变及禁晋，汉晋应变同时开放晋和全部维护分包。势备 160、159、160 张，应变每局 160 张，六局 `exact` 均为真。普通使用原始牌堆检查入口。普通局耗时包含并行采集手动对照时的 Cloud 负载。

- 普通第 1 局，六席伏完在事件 2184 有合法选择并发动，2196 选摸牌，2197 实摸。目标后来受到该杀伤害。三席崔琰出场，先在暗将状态受伤，3477 首次明置前没有代行授权的可判询问。其余两局无本批目标武将出场。
- 势备第 1 局，崔琰在 1799 接受奸雄并于 1802 摸一，1809 可付火烧连营，拒绝以这张牌换单实体杀。伏完在 3133 的合法窗口发动，3147 选只摸，3148 实摸。其余两局无本批目标武将出场。
- 汉晋应变第 1 局，刘伶在 3601 发动忽忽，暂存唯一实体诸葛连弩，3629 用同一实体当酒，3642 自救回复一点。只出现一件材料，无第二件比较机会。其余两局无目标武将出场。九局没有黄月英、唐姬或曹操出场，也没有可判的多实体换牌或双做直击自然机会，结论使用定向窗口。

```sh
node tests/guozhan/auto.mjs 3 --deck normal --no-adaptation --packs public --parallel 5 --trace-ai --seed 521 --verbose
node tests/guozhan/auto.mjs 3 --deck hanjin_shibei --no-adaptation --packs public --parallel 5 --trace-ai --seed 521 --verbose
node tests/guozhan/auto.mjs 3 --deck hanjin --packs public-jin --parallel 5 --trace-ai --seed 521 --verbose
```

### 手动变体、知情权与小局

手动变体仍走引擎合法候选、移动和用牌。仅为比较规则结果，指定角色按现有控件选择摸、拆或双做，或者为诀别指定摸三。自动决策统计排除这些指定选择。

| 问题 | 追加窗口与结果 |
| --- | --- |
| SR-014 | 两闪、明青釭剑，伏完仅有八卦阵，牌顶闪电。只摸不拆，或只拆青釭剑不摸，均按各选项结算。有直击时指定双做，摸闪电、拆青釭剑，敌留双闪并掉一血，伏完保八卦。无直击时同样双做，敌耗一闪仍可抵消，并反拆八卦。 |
| SR-020 | 六席，满血黄月英、五名明敌。藤甲留装估值 −1，单弃藤甲时放弃藏机。同弃藤甲与估值 2 的青釭剑时保青釭。另从弃置事件实际反向传入绝影、八卦和雌雄双股剑，八卦留下。 |
| SR-021 | 由亡者自己选择，接收方在选择前未取得遗牌身份。指定摸三的单闪电对照实际摸三。单桃反例中，指定摸三使接收者拿到闪电、五谷丰登、铁索连环，下一次濒死未获救。原托管继承桃后确实自救。前三张无桃属于固定牌堆的离线真值，未来摸牌取舍仍需独立评审。 |
| SR-033 | 王元姬对二、三、四席各选一张。二席明示唯一闪却声明杀，观察者已知全集与声明矛盾。选择钮按角色和声明对应实体，翻开二席后拿到三张。暗手替换时，观察者的已知集合都为空，二席手牌按钮为牌背，依然选择二席声明，公开翻牌后所获实体才变化。 |
| SR-045 | 暂存闪电与桃时，原主和另一名自救者的酒材料按钮都显示两张牌面。对话框的 `hidden` 控制初始开窗时机。刘伶需两酒时依次用完两张。另一人只需一酒，消耗闪电，剩桃随暂存结束回到刘伶手里。 |
| SR-058 | 固定让敌用闪，余两张手牌。明同色及明异色窗均显示两张可点牌，原托管各选一张并弃掉。等手数暗同色与暗异色窗均只显示两张牌背，也各取一张。评分如需利用同色，须联合可见牌与按钮身份，通用 `link` 实体字段不授予看牌权限。 |

按 AI-02C 运行 `node tests/guozhan/benchmark.mjs --mode 2v2 --games 12 --seed 521 --parallel 5`，报告 `benchmark-2026-12-31T06-48-31.274Z/benchmark.json`，6 对 12 局均有效，浏览器阶段 70.2 秒。两腿各有仁德交杀判定 2/2、可救援 1/1、解己乐 1/1、避免给敌解乐 1/1，漏救 0。负控七次实际改分。每腿均到定向停止窗口，仅验证协作决策，不计整局胜率。将池专项覆盖旧配置、博物馆、晋与所属分包开关、孟达禁魏配将和立绘，通过。

音频专项通过，验证 1,480 个文件和 753 个技能映射。额外按武将名检索时，伏完、代行没有同名标题，已用新增谋溃场景和手动代行的真实调用复验。按黄月英检索命中一条无关的张绣附敌场景，seed 812 的体力断言仍为期望 1、实际 3，与 [#237](https://github.com/WentaoHu/noname_guozhanai/pull/237) 记录的旧问题相同，保留原断言及范围。

两版手动补充 21 对均配对。三项控制在直击开、关各跑一遍，加两项诀别对照，共 8 对规则控制，实际结算一致。识人 3 对、忽忽 2 对、遗毒 4 对，知情权与实际处理一致。剩余 4 对自主决定补入比较。单负值藤甲与代行低值首牌在前修好两项，藤甲和青釭同弃、实际反序含马持平。合计 20 对自主决定中修好 8，持平 9，退化 0，未知 3，未配对 0。另一批 17 对只作规则与知情权采证。诀别手动摸三后死亡题首次沿用了存活断言，改为和固定无桃牌序一致后重跑，策略输入和事件顺序相同。

初始主线网页用于冻结配对。补充窗口从另一个干净的 `d84c4ff34` worktree 准备网页，耗时 53.7 秒、指纹 `e18d4f66f1168983e3d156bbbb1125cff33ca5972b07d4f300b12a58b057ea37`，补充两臂继续用同一 Node、锁定 pnpm 与 Chromium。同期浏览器负载下候选补充与主线复测都用两并发。同步候选 `ba3daf300` 再准备一次网页，43.8 秒，4,433 文件、373,640,035 字节，指纹 `6b402c9a4eada425a4917f31a7ad4dffb0a9874c75f9e52a99c7b363613fb346`。同步后的冻结源与 Node 158/158 通过。该提交的七条现有 PR 工作流全部成功，含分片、选将、AI 对照、牌堆、联机、Lint 和网页发布体积检查。最终只补台账的提交复用这一次代码验收。

同步候选的六道新增题 6/6，无双杀与决斗信息边界 2/2，铁脊多实体伤害与奸雄拒绝的共享调用 1/1，AI-08 明置与敕令回归 20/20。额外运行 AI-10 的 12 题为 9/12，三个失败均有规划超时回退且实际动作与血量符合期望。逐题单页复跑后，拆藤甲题通过。酒杀与横置队友题仍因 21.2 和 31 毫秒超出 20 毫秒预算而缺少断言要求的无回退计划。两题及规划实现相对 AI-10 合入点没有差异，保留原预算和断言。该结果与已通过的默认 Skill AI 705/705 分开记录。

交付前再次获取 `origin/main` 为 `a791db4a17e8145260571c5bf90693b56a97d28b4`。其相对 `6ffaa9a90` 新增 #240 的专用服务器验收文档与夹具，与本批的五个文件无交集。与当前 main 的合并检查通过。

### 残留与第三批

- 若复现已写直击仍触发反拆、失装后实际资敌、藏机阻断可证回血、或奸雄把已经离区的材料计入收益，撤回对应 AI 回调并保留窗口。回退单位为本批的谋溃、藏机和奸雄三个调用点。代行随奸雄同一实现回退。战报未覆盖自然局的多实体交换频度，也未测移动端。
- 诀别仍需用观察者可知牌面和数量冻结多个摸三、单桃救人和未知遗牌分歧，按 AI-02E 再独立盲评。识人、忽忽、遗毒三项保留观察记录。SR-006 失技定价、SR-009 后援接手、SR-063 放逐选人继续独立追踪。
- 第三批先把 SR-029 祸水、SR-032 滔乱的双可选槽和唯一合法槽做成成对窗口，再复核 SR-042 荐极、SR-043 雍仪、SR-055 转征与 SR-006 扼绝。记录每个当时可见的槽、再亮机会、换将结果与实际失技代价，依确定复现或独立盲评决定修复范围。SKILL-02 保持开放。

## 第三批 · 暗置、换将与永久失技

### 冻结输入与停止条件

基线 `84415ff215f781afdd3d72b874284a11660689b4`（[第一批 #236](https://github.com/WentaoHu/noname_guozhanai/pull/236)、[第二批 #238](https://github.com/WentaoHu/noname_guozhanai/pull/238) 均已合入）。取同一版构建的固定牌序，四席，汉晋应变，关闭君主随机，固定种子 523，留出种子 524。记录观察者可见槽与技能、合法选项、AI 选择、付款、再亮权限、结算后血量、手牌、技能及换位状态。指定操作的规则对照单列。

| 原题 | 正例与可接受结果 | 反例与留出 | 停止条件 |
|---|---|---|---|
| SR-029 祸水 | 双明敌槽，交换贾诩的槽位，记录暗置后帷幕是否仍阻挡黑色锦囊及本回合的明置限制 | 主将为君时仅副将可选。留出回合结束后的正常明置 | 若替代槽的收益依赖后续出牌选择，只记证据 |
| SR-032 滔乱 | 张让在副位，与明置主将共存，收一张红牌后暗置张让，保留另一槽并重开合法滔乱窗口 | 张让在主位。场上唯一可暗槽。黑牌不足以触发暗置的反例使用一张黑牌。留出种子更换同队主将 | 旧版选错需复现。保证没有合法再亮机会时不推广，被规则禁止的窗口照旧 |
| SR-042 荐极 | 固定候选甄姬、典韦，同一公开魏队友，记录所留标记、摸牌和公开换槽估值差 | 移除可靠的魏队友，留出反序牌池及不同旧槽 | 无独立盲评，或无法把换将效用与摸牌及换将同意区分时保留原行为 |
| SR-043 雍仪 | 公开帷幕的四血敌人，比较付血保防与暗置后的再亮禁令 | 一血且无人持救牌应允许暗置，留出仅有一个明置槽以及回合结束后再亮 | 禁令与扣血均按原规则执行，跨回合收益有分歧则不改 |
| SR-055 转征 | 胡奋在副位，实际自换并统计威惠摸牌、练战射程、手牌上限。单列请求互换两个明副的规则对照 | 胡奋主位无可用目标时可拒绝，暗副替换保持同一观测，留出接收者拒绝 | 缺双方独立评分时不替暗副估价、不推广互换 |
| SR-006 扼绝 | 空手张春华对二血明敌造成一点伤害，记额外伤害、伤逝与第二可失技能。公开白银狮子对照实际伤害及同一永久成本 | 普通四血明敌、同伴禁止加码。留出二伤终结与公开无视防具情形 | 护甲或伤害移转有歧义时保留原判。非终结的永久定价须独立盲评 |

两版同输入按修好、退化、持平、未知、未配对登记。确定错误须旧版复现、新版消失并通过反例。独立盲评按 AI-02E 和 AI-07B，最多 20 对，证据不足即保留原策略。构建和浏览器阶段串行，本批并发上限 2。

### 全部 63 项的当前归类

以下以合并后的实际主线与本批证据为准。前面的 63 条逐项原记录继续保留原基线和路径。已修项只做回归，后续已验的变更在各自批次回填。

| 当前状态 | 原题 | 后续入口 |
|---|---|---|
| 主线修复，保留回归 | [SR-001](issues.md#sr-001), [SR-002](issues.md#sr-002), [SR-003](issues.md#sr-003), [SR-004](issues.md#sr-004), [SR-005](issues.md#sr-005), [SR-007](issues.md#sr-007), [SR-008](issues.md#sr-008), [SR-010](issues.md#sr-010), [SR-011](issues.md#sr-011), [SR-014](issues.md#sr-014), [SR-019](issues.md#sr-019), [SR-020](issues.md#sr-020), [SR-027](issues.md#sr-027), [SR-030](issues.md#sr-030), [SR-031](issues.md#sr-031), [SR-037](issues.md#sr-037), [SR-047](issues.md#sr-047) | #223、#226–#228、#235、#236、#238。其中 #235 只覆盖 007、027、037 的已证窗口。 |
| 已有部分修复，战略或规则待核 | [SR-009](issues.md#sr-009), [SR-041](issues.md#sr-041) | 009 回救付款已修，接手顺序待评。041 受邀明置已修，全拒后仍待评。 |
| 第三批候选修复，仍有后续取舍 | [SR-006](issues.md#sr-006) | 只处理现有公开伤害上限。不同永久技能的边际损失与普通非致死伤害待独立盲评。 |
| 第三批候选修复，再亮窗口 | [SR-032](issues.md#sr-032) | 两槽均明且张让可再亮。原有规则使至少一槽已暗时无法继续暗置，单列规则证据。 |
| 第三批复验，保留策略 | [SR-029](issues.md#sr-029), [SR-042](issues.md#sr-042), [SR-043](issues.md#sr-043), [SR-055](issues.md#sr-055) | 祸水再亮限制、荐极当时换将目标、雍仪暗置和掉血、转征双方受益分别衡量。 |
| 第二批复验，需独立盲评 | [SR-021](issues.md#sr-021) | 遗牌可见价值与摸三、救命桃和未知牌分开。 |
| 第二批已补知情权证据 | [SR-033](issues.md#sr-033), [SR-045](issues.md#sr-045), [SR-058](issues.md#sr-058) | 033 授权矛盾、045 暂存知情范围保留。058 公开同色与未知按钮可做确定性复查。 |
| 协作和战略分歧 | [SR-012](issues.md#sr-012), [SR-015](issues.md#sr-015), [SR-038](issues.md#sr-038), [SR-048](issues.md#sr-048), [SR-051](issues.md#sr-051), [SR-053](issues.md#sr-053), [SR-056](issues.md#sr-056), [SR-063](issues.md#sr-063) | #236 的放逐付款只覆盖 SR-010，063 选人仍待复验。按 AI-07B 冻结己方解救、放弃及留防反例，只有独立盲评可裁决战略分歧。 |
| 多项选择与支付，待固定窗口 | [SR-013](issues.md#sr-013), [SR-016](issues.md#sr-016), [SR-017](issues.md#sr-017), [SR-022](issues.md#sr-022), [SR-023](issues.md#sr-023), [SR-026](issues.md#sr-026), [SR-034](issues.md#sr-034), [SR-035](issues.md#sr-035), [SR-036](issues.md#sr-036), [SR-039](issues.md#sr-039), [SR-040](issues.md#sr-040), [SR-044](issues.md#sr-044), [SR-049](issues.md#sr-049), [SR-057](issues.md#sr-057), [SR-062](issues.md#sr-062) | 先复现具体错选、无效行动或漏掉合法选项，涉及长线判断则保留原策略。 |
| 公共能力或连续窗口待验证 | [SR-018](issues.md#sr-018), [SR-024](issues.md#sr-024), [SR-025](issues.md#sr-025), [SR-028](issues.md#sr-028), [SR-052](issues.md#sr-052), [SR-054](issues.md#sr-054) | 查 AI-10 迁移边界，先证独立局部窗口，不重复连招规划。 |
| 没有可见差异，无需调整 | [SR-046](issues.md#sr-046) | 仅按祸数结算的窗口，同名效果等价。 |
| 规则或人工交互复核 | [SR-050](issues.md#sr-050), [SR-059](issues.md#sr-059), [SR-060](issues.md#sr-060), [SR-061](issues.md#sr-061) | 由对应规则或交互维护确认，取证时保留原判定。 |

与测试前的原记录相比，已确认 1 个原先被表面选项掩盖的规则事实。已有暗槽时，`hideCharacter` 直接返回。滔乱仍可能列出唯一一张明将，雍仪仍会登记该槽的禁令，但两个窗口都不会再暗置该槽。本批记录合法界面选择和实际结算的差别。

### 第三批配对结果

两版实际跑完 25 个同输入窗口，其中 22 个观察所审查的 AI 决策，3 个以人工指定槽位或接受状态验证规则。22 对中修好 3，持平 11，未知 8，退化和未配对均为 0。初次探针有一个拼写无效的武将 ID，正式对照统一用崔琰。摄诏使用实际弃牌阶段，固定为弃一张梅花决斗，避免误把不同花色条件不成立的窗口计为可选。

| 原题 | main → 候选的选择与结算 | 修好 / 持平 / 未知 |
|---|---|---:|
| SR-029 | 双明均点主，耗同一张黑杀。贾诩在主时暗帷幕后黑决斗扣一血。在副时帷幕截住决斗。魏君主只列副位，实际暗副。被暗置者本回合不能亮，换当前回合角色后解禁。跨牌安排仍有分歧。 | 0 / 1 / 2 |
| SR-032 | 两个副位样本由暗主改暗张让，分别保留刘辩、董承技能，所得方片闪不变，滔乱恢复合法入口。张让在主时仍暗主。单明张让只列副将且原结算阻止第二槽暗置。黑牌保双明。 | 2 / 3 / 0 |
| SR-042 | 三局在同势候选中留甄姬，典韦归池，荐极实摸一。以孙资刘放观察，两名候选换曹操主位的 AI-04 差为 +1.9/+0.3。两局摄诏的一血魏友实际换为甄姬。没有魏友的窗口则使一血群敌失去体力。长期留将价值未定。 | 0 / 0 / 3 |
| SR-043 | 四血与一血都选暗置，双明时暗韩遂，帷幕保持。一血保命。控制组改点贾诩，帷幕确实停止，回合后才可亮。单明一项仅记录禁令，原暗置调用无效果。 | 0 / 1 / 2 |
| SR-055 | 胡奋进主，攻击距离 2 → 1、手牌上限 3 → 4、摸一、体力不变。全场同伴且无有益杀时拒绝。规则对照中同伴接受互换后双方攻击范围 2/1 → 1/2，练战杀照常问。暗副拒绝时身份与槽保持。 | 0 / 2 / 0 |
| SR-006 | 明白银狮子前，原版永久移除伤逝，候选拒绝，两版敌方仍只掉一血并走同一个奸雄窗口。空手击杀、二伤加至三伤、同伴拒绝和青釭剑绕防具均保持。无护甲非致死时两版都从伤逝、前驱中选伤逝，长期成本未判。 | 1 / 4 / 1 |

盲评独立样本 0。祸水、荐极、雍仪、转征均保留。扼绝使用白银狮子的原过滤器预测当前伤害上限，保留能绕过防具时的判断。若发现该伤害在防具结算前有公开的防具离区或目标改变，造成漏掉原有终结，单独回退扼绝 AI 回调并保留复现。滔乱若出现禁止再亮仍改选副位，单独回退暗置选项回调。两者都没有改技能结算。#245 修改独立服务器会话及其测试，无本批依赖。

### 第三批构建与固定验收

- Cloud Node 24.22.3、pnpm 10.32.1、Chromium 156。两版各准备一次。主线指纹 `11f10a9b4c092c79c58709885525ee80952541ff52e8f904ddb2df3690e00616`，候选 `e6c45e2a64ef0d93a3f69c614d7e3989832eb2bd83e5a4e0f10e9fad88190082`。均为 4,436 个文件，候选网页 373,691,722 字节，比主线多 4,537 字节。差值包含打包生成信息及两个技能脚本。
- 冻结数据检查通过，Node 158/158。新增默认场景 4 个，主线 2/4，候选 4/4（约 27 秒，含浏览器启动）。滔乱红牌暗张让、黑牌保持双明。扼绝受白银狮子限制时留伤逝、青釭剑无视时维持击杀。手动配对均未进入默认 CI。
- 后续先按已证公开按钮复核 SR-058，按实际最低弃量复核 SR-057。SR-009、SR-012、SR-048、SR-053、SR-063 等协作题按独立盲评留出条件推进。
- [第三批 PR #246](https://github.com/WentaoHu/noname_guozhanai/pull/246) 的代码提交 `6a3d2dccad9a7614313fb135bc10117701b127a0` 完整 Skill AI 709/709，七片用时 7 分 23 秒。705 原题加 4 新题，默认场景数增约 0.57%，未单独测量新增题的 CI 墙钟。第一分片的 AI-07- 固定题 10/10。同期 Lint、网页、选将、汉晋牌堆、联机、AI 对照检查均通过。[完整 Skill AI](https://github.com/WentaoHu/noname_guozhanai/actions/runs/52929167379)
- 将池与音频检查通过。现行登记 238 将、48 晋，音频检查涉及 1480 个文件，耗时约 64 秒。晋将启用条件沿用汉晋应变与晋势力、所属分包门控。
- 继续复核协作时，SR-009 固定首位只能按已知手牌估计、后位有公开确定救援和后位全部暗手两个输入，记录首位接受后是否截断与濒死终态。SR-063 固定三损血曹丕、选敌后最多两手无法付四且即将行动的明敌，以及敌可付四平置的反例。两项采集首轮实际分歧后交独立评审。

### 第三批整局验收

使用同一候选网页，带 `--trace-ai --seed 521 --parallel 2`，三套牌堆依次运行。普通和势备用 `--packs public --no-adaptation`，汉晋应变用 `--packs public-jin`。主线准备构建从日志计约 30 秒，候选 48 秒。独立验收的协作规则窗口两题通过，转征、荐极、雍仪和祸水均无协作策略改动。

| 牌堆 | 正常 / 用时 | 每局实际候选 / 含晋 | 初选去重 / 含晋 | Cloud 报告目录 |
|---|---:|---:|---:|---|
| 普通 | 3/3 · 582 秒 | 190 / 0 | 44 / 0 | `2026-12-31T08-12-37.393Z` |
| 势备 | 3/3 · 405 秒 | 190 / 0 | 44 / 0 | `2026-12-31T08-22-22.768Z` |
| 汉晋应变 | 3/3 · 507 秒 | 238 / 48 | 43 / 9 | `2026-12-31T08-29-09.371Z` |

核对 `summary.json`、`ai-report.json` 及九份单局。资源错误、异常局、策略回退均为 0。势备三局 160/159/160 张，汉晋应变均 160 张，六局牌堆核对全部为真。六名目标武将九局均未出场，日志也未见相关结算。自然局只提供兼容性，拒绝、机会和结算由定向配对提供。三套牌堆的网页内容指纹完全一致。最后两套报告的 dirty 标记来自台账编辑，代码及构建未变化。

受影响托管筛选滔乱 2/2、扼绝 4/4。转征原规则题用于检验实际换位与拒绝，首次带 `--skill-ai` 找不到脚本题，随后用 `node tests/guozhan/run.mjs "矢·转征" --parallel 2` 通过 2/2。同期新增的 #248 涉及定军明置，不与本批的滔乱暗置和扼绝检查互为前置。

## 第六批 · 团队协作与战略决策

### 冻结输入与停止条件

冻结游戏基线 `97ab3326223b934aa04431aab4158df050b6be03`，开发分支已快进到合入 #254 的 `0b7edfde0`。#254 只改验收文档，主线游戏网页证据可复用。第一至五批 #236、#238、#246、#250、#252 均为祖先。任务状态字段有滞后，以 main 的 SKILL-01 #223、AI-06 #211、AI-07 #221/#228、AI-08 #226、AI-09 #227、AI-10 #235 和实际调用为准。固定四到五席、种子 529、留出 530，汉晋应变启用，关闭统领。输入见 [第六批场景](../../../tests/guozhan/skills/skill02Team.test.mjs)。

| 问题 | 正例与需记录结果 | 反例、留出与停止条件 |
|---|---|---|
| SR-009 结草 | 刘氏先对两名伤友实际使用桃。按当前回合排后援，首位接手摸四张同花色，后位可用公示四色。记录第一答复、实际桃与濒死结局 | 后位全暗。首位自己就可凑齐。无后援。牌堆未来顺序仅为离线真值。区分“后援能救”和“首位可知后援能救”。改变接手策略须满足 AI-07B |
| SR-012 顺流 | 属性伤命中无牌明敌，场上无可弃项。拒绝无结算结果的发动。另对受伤敌有一手牌、两名横友各仅有一件防具的局面记录实际弃置 | 有牌明敌仍可拆。受伤敌无牌但横置明敌有牌也可拆。受伤敌拆牌加横友失白银狮子可回血。只有零合法目标的错误可直接修，友损与拆敌净益按 AI-07B |
| SR-048 刚烈 | 红判对照多势力中双暗来源，记录实伤及揭示状态。复验明敌与同势 | 双暗等可见信息换底将。若反击与减少同盟机会的权衡仍有分歧，保留策略 |
| SR-053 约俭 | 同轮两名同势依次行动，首位满血六手，次位一血四手，仅执行准备、弃牌阶段。记录使用者、限额和实际手牌 | 首友两手可摸一。首位主动放弃后，后位同轮仍需拥有合法窗口，若无独立评审不推广 |
| SR-063 放逐 | 一血曹丕已损三血，下一席明敌只有一张杀，可达魏友。记录受伤后目标，随后运行该敌摸牌阶段核对是否行动 | 公开可凑四张的敌人可平置。留出改座次与处于已叠置的候选。压制与送牌按 AI-07B，旧阈值残留本身不构成确定失误 |

以 AI-06 的公开身份和态度、AI-07 的威胁、AI-08 的明置合法性、AI-09 的观察者已知牌为边界逐条核对。刚烈继续调用 `attitudeOf`，负态度可以只表示对暗将的弱疑。放逐在损血阈值以内继续调用 `guozhanThreat`。结草沿引擎座次和历史桃目标询问，回救支付继续复用 `discardPlan`。未来摸牌仅用于复核。约俭同势力及轮次可用性由引擎规则判定。AI-10 当前出牌规划不负责濒死、准备、跨席响应或伤害后的技能选择。定向对照区分自主决策和人工指定动作的规则控制。若缺独立盲评、留出未反复出现同类错误或存在未解释重大退化，保留相关战略取舍。各验收阶段串行。首轮已启动时用 Cloud 并发 2，后续按 #254 在 Cloud 用并发 5，Node 多文件单测并发 5。独立本机使用 3。Actions 沿用现有设置。

### 主线结算与改动

| 原题 | 主线观察和规则对照 |
|---|---|
| SR-009 | 刘氏先在两个轮次分别用躬亲救一、二席。她濒死时，一席接手后只摸到梅花，未能用桃，把二席截在询问之外。二席公示四色和不公示两题都如此。一席自己有四色时实际回救。仅指定一席放弃时，二席确实按原顺序接手并救起刘氏。固定牌顶不能证明首位答应前知道自己救不到。 |
| SR-012 | 全场零可弃牌时主线仍发动。受伤者空手但另一名横置敌有闪时实际弃闪。混合局面先弃敌手牌，再弃两名同势的八卦阵和仁王盾。白银狮子反例中同势角色失装实际回复一点。 |
| SR-048 | 红判反击明敌，明友受伤来源不判。两名吴方明置时，双暗来源换底将、观察者可见局面相同，均反伤一点，来源仍保持双暗。 |
| SR-053 | 首友满血六牌，接受后仍弃二，后位一血只能留一张。首友满血两牌时确实因未弃补摸一张。指定首友放弃后，后友同一轮保住四张并补摸一张。 |
| SR-063 | 损三血时曹丕放弃，下一席有杀且与魏友相邻且可在射程内出杀，正常进入摸牌阶段。指定缺牌明敌为目标后，敌得两张牌、不能付四张，下回合跳过摸牌并平置。曹丕仅损一血、有四张短名牌可付时，敌可弃四平置并正常摸牌。 |

只调整顺流的托管发动检查。用与结算相同的在场与可弃条件，查询受伤者和横置角色。弃牌结算仍逐席重查。发现有效可弃牌被漏掉、或真人触发条件和弃牌顺序发生变化时，回退该检查。未推出四项战略改动，也未给顺流设敌友净收益阈值。独立盲评 0 对，以上对照只支持实际可见的动作及结算。

### 同输入配对与 Cloud 验收

18 个窗口两版配对齐全，其中 15 个自主决策和 3 个指定动作的规则对照。自主决策修好 1、持平 7、未知 7、退化 0、未配对 0。规则对照单列且两版均通过。主线 17/18，唯一结果差异为零牌顺流，候选 18/18。初轮的武将 ID、轮次初始化和搭档触发摸牌问题属于夹具误差，已修正并复测。新增默认题仅两道顺流，其余 16 题以 `SKILL02_TEAM_VARIANTS=1` 手动运行。

| 决策点 | 修好 | 持平 | 未知 | 规则对照 |
|---|---:|---:|---:|---:|
| 结草接手 | 0 | 1 | 2 | 1 |
| 顺流发动 | 1 | 2 | 1 | 0 |
| 刚烈反击 | 0 | 2 | 2 | 0 |
| 约俭分配 | 0 | 1 | 1 | 1 |
| 放逐选人 | 0 | 1 | 1 | 1 |

Cloud 使用 Node 24.22.3、pnpm 10.32.1 和 Chromium 156。主线与候选网页各构建一次，均为 4,353 文件。主线网页指纹 `8cd72900ea839e1ace2763ab5af3b1e183219c4d887f42fc617c9e659cb9f4bb`。候选 `afd17513ab32ab80c005e9ddbf33a1bd9a5980ee` 网页指纹 `6b0f76517494dede89ca6b47c8c5e664d43d552063faa5093fc4fa60e2e013ab`，373,068,148 字节。冻结校验覆盖 238 将、48 晋、433 个关联、431 项主技能、63 原题及 818 条历史引用。Node 158/158、顺流 4/4、救援 3/3、放逐 5/5。将池与音频验证通过，计 1,480 个音频文件和 753 个技能映射。当前证据来自 Cloud 和 GitHub Actions。

AI-02C 以 `node tests/guozhan/benchmark.mjs --mode 2v2 --games 12 --seed 521 --parallel 5` 完成 6 对 12 个有效窗口。第 5 对两腿首次在国战入口点击时超时，按原参数 `--games 2 --offset 4` 单独补测，校对构建、种子、转座、策略分配和窗口一致。首轮与补测报告为 `benchmark-2026-12-31T16-45-55.318Z`、`benchmark-2026-12-31T16-47-18.369Z`，分别耗时 67.8 秒和 12.5 秒。两腿各交杀 2/2、救援 1/1、解乐 1/1、避免资敌 1/1。补测对没有合法救援机会，两腿均无漏救。负控 7 次实际改分。按合作窗口截断，不计胜率。

### 整局与同版本 CI

Cloud 两组以同一候选构建逐组运行，命令均为 `node tests/guozhan/auto.mjs 3 --parallel 5 --trace-ai --seed 521 --verbose`，再按表中选项切换牌堆和将池。两组的整局运行指纹均为 `19cd4b73e1b0151cf9c436bf5e35e639595bc78ea45d0dc3419daa085ac1a43a`。逐局核对 `summary.json`、`ai-report.json` 和 `game-N.json`，异常、资源错误、策略回退均为 0。

| 牌堆与选项 | 正常 / 用时 | 每局候选 / 含晋 | 初选去重 / 含晋 | 证据 |
|---|---:|---:|---:|---|
| 普通 `--deck normal --no-adaptation --packs public` | 3/3 · 344 秒 | 190 / 0 | 44 / 0 | `2026-12-31T16-47-31.574Z` |
| 势备 `--deck hanjin_shibei --no-adaptation --packs guozhan_default,guozhan_han` | 3/3 · 212 秒 | 标准包，晋关闭 | — | [同版本 CI 作业](https://github.com/WentaoHu/noname_guozhanai/actions/runs/53002921556/job/164113360271) |
| 汉晋应变 `--deck hanjin --packs public-jin` | 3/3 · 332 秒 | 238 / 48 | 43 / 9 | `2026-12-31T16-53-16.470Z` |

Cloud 汉晋应变三局均为 160 张，牌堆组成校验全部为真。普通第 2 局约俭对自己使用，事件 3705 进入补摸结算并实际摸一张，完整合法机会未观测。普通第 3 局和汉晋第 2 局的刚烈共 7 次询问、7 次发动，记录到一例红判反伤和六例黑判弃牌。汉晋第 1 局事件 4102 的躬亲只凑出梅花和方片，无四色救援机会。结草未观测到有效询问。羊祜、曹丕在这六局均未出场。整局验证兼容性，顺流修复和五项决策边界由定向对照验证。

[PR #255](https://github.com/WentaoHu/noname_guozhanai/pull/255) 的 CI 合并预演 `88cf2f62dd91dd789ccb4f27b02f3a005ccfe608` 与 Cloud 验收提交 `afd17513a` 的完整文件树一致。完整 Skill AI 717/717，AI-07- 10/10。原 715 题增两道默认题，约 0.28%。从构建作业开始到汇总完成约 5 分 09 秒，未单独测两题的墙钟增量。后续仅补台账，复用该次 CI。[完整 Skill AI](https://github.com/WentaoHu/noname_guozhanai/actions/runs/53002921469)

现有五套工作流均通过。汉晋牌堆 CI 的标准包应变 3/3、关闭应变 2/2、势备 3/3 均正常结束。联机双端托管、网页发布检查和 Lint 绿灯。[汉晋牌堆](https://github.com/WentaoHu/noname_guozhanai/actions/runs/53002921556) · [联机](https://github.com/WentaoHu/noname_guozhanai/actions/runs/53002921501) · [网页检查](https://github.com/WentaoHu/noname_guozhanai/actions/runs/53002921453) · [Lint](https://github.com/WentaoHu/noname_guozhanai/actions/runs/53002921451)

## 第六批收尾盘点

当前处置以第六批合入时的 main、前五批验收和上节第六批对照为准，每个编号只计一次。部分修复且原问题仍开放的，按剩余问题归类。[原始问题清单](issues.md)保留 SKILL-01 冻结时的假设、路径和反例。

| 状态 | 数量 |
|---|---:|
| 已修复并验证 | 10 |
| 已有公共能力解决 | 11 |
| 无需修改 | 1 |
| 证据不足 | 21 |
| 仍需优化 | 11 |
| 转交其他任务 | 9 |
| 合计 | 63 |

| 原题 | 当前处置 | 核销依据或复验条件 |
|---|---|---|
| [SR-001](issues.md#sr-001) 观微 | 已有公共能力解决 | AI-09 #227。等手数暗手替换不改变阶段选择，公开后仍可选择出牌。 |
| [SR-002](issues.md#sr-002) 无双杀 | 已有公共能力解决 | AI-09 #227。暗闪和公开双闪的标签、目标分对照。 |
| [SR-003](issues.md#sr-003) 无双决斗 | 已有公共能力解决 | AI-09 #227。双杀已知与未知分开，第三方用自己的观察者视图。 |
| [SR-004](issues.md#sr-004) 武圣续杀 | 已有公共能力解决 | AI-07 #228、AI-10 #235。验证红闪续杀与一血留闪，红桃规则另见 SR-059。 |
| [SR-005](issues.md#sr-005) 仁德 | 已有公共能力解决 | AI-07 #228。验证下家实际接杀出杀，翻面、有乐或超距时保留。 |
| [SR-006](issues.md#sr-006) 扼绝 | 证据不足 | #236 拦本人和友伤，#246 拦公开伤害上限导致的无效失技。普通非致死伤害与永久失技价值待盲评。 |
| [SR-007](issues.md#sr-007) 三陈 | 已有公共能力解决 | AI-10 #235。可达、已知响应与低价材料足够时复原，两计数有据，无后续目标时保留摸一。 |
| [SR-008](issues.md#sr-008) 躬亲 | 已修复并验证 | #236。可支付四色才凑四色，实际用桃，缺色保闪。 |
| [SR-009](issues.md#sr-009) 结草 | 证据不足 | #236 已修四色支付。第六批分别对照首位接手、后位救援、公示和暗手。答应前摸牌未知，交接取舍按 AI-07B。 |
| [SR-010](issues.md#sr-010) 放逐付款 | 已修复并验证 | #236。一血避致死字数，保留安全短名付款与平置。 |
| [SR-011](issues.md#sr-011) 忠绝 | 已修复并验证 | #236。已验证两伤漏防修复。一伤过弃仍是未复现的原假设，保留一伤留桃及清手复原反例。 |
| [SR-012](issues.md#sr-012) 顺流 | 证据不足 | 第六批覆盖零可弃牌与有可弃牌。混合敌友场面的净损益仍待盲评。 |
| [SR-013](issues.md#sr-013) 天香 | 仍需优化 | 两条结算分支须与选人配对，补卖血敌、弃红桃与受援者的实际净结果。 |
| [SR-014](issues.md#sr-014) 谋溃 | 已修复并验证 | #238。已写直击仍能拆装，保留未命中反拆与取消选项。 |
| [SR-015](issues.md#sr-015) 随势 | 证据不足 | 全弃与失体力的取舍需要濒死反例和已知后续防御窗口。 |
| [SR-016](issues.md#sr-016) 伤逝 | 证据不足 | 先证冰杀前置接受或取消及无补摸缺口时的结算，再比较友伤与敌伤。 |
| [SR-017](issues.md#sr-017) 复礼 | 仍需优化 | 单牌分未覆盖整花色封锁，补唯一救援桃仍禁用与可用闲花色对照。 |
| [SR-018](issues.md#sr-018) 突袭 | 转交其他任务 | SKILL-03 跟踪实际杀次数与后续用牌，复用 AI-10 合法动作查询。现行出牌规划不能给展示技能自动定价。 |
| [SR-019](issues.md#sr-019) 伪溃 | 已有公共能力解决 | AI-09 #227。看牌后按已公开价值弃桃，保留本来有闪的分支。 |
| [SR-020](issues.md#sr-020) 藏机 | 已修复并验证 | #238。负装可拒留，多装备保防具、忽略不可留的马。 |
| [SR-021](issues.md#sr-021) 诀别 | 证据不足 | #238 已看到遗牌桃实际救命。已知低值遗牌与摸三仍需独立评审，固定牌顶只作结算证据。 |
| [SR-022](issues.md#sr-022) 谋诛 | 仍需优化 | 共用响应估计已可用。补杀和决斗各自合法目标、当前能响应的公开证据与受令惩罚。 |
| [SR-023](issues.md#sr-023) 通法 | 已修复并验证 | #252。原应变自然满足且无待追加项时不自弃，保留同势给牌。 |
| [SR-024](issues.md#sr-024) 诱阙 | 仍需优化 | 现有记牌不是拼点模型。对已明对手点数与本人实际可支付高点牌先做局部对照。 |
| [SR-025](issues.md#sr-025) 纵玄 | 转交其他任务 | SKILL-03 跟踪下一次真实判摸、直言与插入事件，动态顺序超出 AI-10 当前出牌规划边界。 |
| [SR-026](issues.md#sr-026) 截诏 | 仍需优化 | 比较原锦囊可保留与替换后仍合法的目标，用真正使用者的视角复测。 |
| [SR-027](issues.md#sr-027) 誓众 | 已有公共能力解决 | AI-10 #235。追加重算场牌去重、补摸差和击杀，保留致死重数目标。 |
| [SR-028](issues.md#sr-028) 凶算 | 转交其他任务 | SKILL-03 跟踪重置限制与后续实际使用。AI-10 当前规划不覆盖限定技恢复窗口。 |
| [SR-029](issues.md#sr-029) 祸水 | 证据不足 | #246 已证暗主／暗副对帷幕及再亮权限的不同结果，不能由单次黑锦囊推断跨回合策略。 |
| [SR-030](issues.md#sr-030) 将略 | 已有公共能力解决 | AI-08 #226。选合法明置槽并验证实际摸牌。 |
| [SR-031](issues.md#sr-031) 滔乱虚拟牌 | 已有公共能力解决 | AI-08 #226。虚拟牌价值和暴露成本已接入，结算后的暗置另见 SR-032。 |
| [SR-032](issues.md#sr-032) 滔乱暗置 | 已修复并验证 | #246。可再亮时暗张让，红黑与已有暗槽的规则反例保留。 |
| [SR-033](issues.md#sr-033) 识人 | 仍需优化 | #238 已证授权与按钮归属。缺公示唯一矛盾且现行托管错选的回归，先补反序和暗手边界。 |
| [SR-034](issues.md#sr-034) 宜室 | 仍需优化 | 区分先交还与后自取，补同势残血已知需求及仅一张时合法结果。 |
| [SR-035](issues.md#sr-035) 果毅 | 证据不足 | 先证明后位可见前位选项、拆装实际额外伤害与失装获益。 |
| [SR-036](issues.md#sr-036) 疑城 | 证据不足 | 需验证负值换装、回合末弃置和空栏救命甲的实际动作。 |
| [SR-037](issues.md#sr-037) 决堰 | 已有公共能力解决 | AI-10 #235。按手中可用杀和目标可达性预留次数、距离，出牌前重算，无杀可全摸。 |
| [SR-038](issues.md#sr-038) 恪守 | 证据不足 | 独吴即用标记与留待救援仍需同输入对照。 |
| [SR-039](issues.md#sr-039) 醇义 | 仍需优化 | 先证同场多个标记实际功能与酒的合法性，比较花冗余标记与保留救援。 |
| [SR-040](issues.md#sr-040) 赀累 | 证据不足 | 保留三类避免飞影失效与紧急拿桃均可能成立，需实际可达性与救援对照。 |
| [SR-041](issues.md#sr-041) 孑守 | 仍需优化 | #226 已修受邀明置。全拒后的失效与失血摸二仍需独立窗口。 |
| [SR-042](issues.md#sr-042) 荐极 | 证据不足 | #246 已记录留将、摸牌和摄诏终态。仅凭槽估值不足以决定留哪名将。 |
| [SR-043](issues.md#sr-043) 雍仪 | 证据不足 | #246 已证暗置关键防技与血量反例。高血付血保防的跨回合收益待盲评。 |
| [SR-044](issues.md#sr-044) 破伏 | 仍需优化 | 补可得牌已经离区和当前敌方一血的真实结算，并留回收给友续牌反例。 |
| [SR-045](issues.md#sr-045) 忽忽 | 证据不足 | #238 已证暂存按钮对各自救角色的可见性。消耗哪张与归还价值仍待对照。 |
| [SR-046](issues.md#sr-046) 祸埋 | 无需修改 | 当前核销只涉及按祸数结算。将来有可观测弃堆联动再复验。 |
| [SR-047](issues.md#sr-047) 奸雄、代行 | 已修复并验证 | #238。改按仍可取得的同组材料估值，留被截走实体反例。 |
| [SR-048](issues.md#sr-048) 刚烈 | 证据不足 | 第六批明敌、明友和双暗来源配对可复现。暗将反制对局势的净收益待盲评。 |
| [SR-049](issues.md#sr-049) 反间 | 仍需优化 | 已知同花色救牌可入模型，仍需与送牌和目标主动失血两路共同验证。 |
| [SR-050](issues.md#sr-050) 雄异 | 转交其他任务 | 国战规则维护先核小势力回血与最低血文案，再校验策略。 |
| [SR-051](issues.md#sr-051) 夷灭 | 证据不足 | 致死溢伤可能改变救援窗口，须分无救、可救、锁血并复测留限定。 |
| [SR-052](issues.md#sr-052) 权变 | 转交其他任务 | SKILL-03 跟踪锁色后连续用牌及应变。AI-10 当前不联合优化封锁花色的成本。 |
| [SR-053](issues.md#sr-053) 约俭 | 证据不足 | 第六批对照首友满血弃牌与不弃补摸，后友行动与下个可用窗口仍需独立评审。 |
| [SR-054](issues.md#sr-054) 拨律 | 转交其他任务 | SKILL-03 跟踪转移应变的公开条件与实际消费，复用 AI-09 可知信息，勿从当前连招推断队友暗手。 |
| [SR-055](issues.md#sr-055) 转征 | 证据不足 | #246 已证自换、对方同意与拒绝、双方回合收益。缺独立支持决定互换。 |
| [SR-056](issues.md#sr-056) 兴宫 | 证据不足 | 需对照公开属性伤害风险、解链和邀友摸牌，不用普通杀代替。 |
| [SR-057](issues.md#sr-057) 行慎 | 已修复并验证 | #250。累计最低弃量按真实发动次数，已有低价值材料、首用与换回合反例保留。 |
| [SR-058](issues.md#sr-058) 遗毒 | 已修复并验证 | #250。仅对实际可定位同色的明按钮多弃一张，暗手、异色与空城反例通过。 |
| [SR-059](issues.md#sr-059) 武圣红桃 | 转交其他任务 | 国战规则维护先核红桃非杀触发条件，独立于 SR-004。 |
| [SR-060](issues.md#sr-060) 鸟翔 | 转交其他任务 | 国战规则维护核实全局键职责。主结算加闪数已有证据。 |
| [SR-061](issues.md#sr-061) 神速预隐藏 | 转交其他任务 | 人工交互维护核实预隐藏技能 ID。AI-08 #226 复核托管不走该取消分支。 |
| [SR-062](issues.md#sr-062) 神速三段 | 证据不足 | 先补真实无距致死窗口与一血反例，含发动前后的行动与存活情况。 |
| [SR-063](issues.md#sr-063) 放逐选人 | 证据不足 | 第六批对照下家可行动与付四平置。损三血阈值仍在，只有同类反复分歧与盲评支持才能调整。 |

剩余 41 项，其中 32 项属于待补证或待优化，9 项已有其他维护入口。当前尚未形成可按同一机制稳定复现、并通过证据门槛的一组新问题，暂不另开第七批。若后续证据明确，再按单一机制立项。SKILL-03 可按本表复验被移交的连续窗口，AI-07B 继续接收有独立评审依据的战略分歧。

<a id="closeout"></a>

## SKILL-02 正式收尾

以 `origin/main` 的 `7784fdd8d501b3176e686117b925089f69ba701d` 为核验基线。六个 PR 均在 GitHub 标为 merged，合并提交均为该基线的祖先。逐批核对了代码版本对应的 Skill AI Actions 汇总作业。第二至六批的已测提交到最终 PR 头部仅增加本台账的变更。下表为各批历史验收记录，场景分母随版本变化。

| 批次 / PR | main 合并提交 | 已验代码 | 完整 Skill AI | 同输入复验 | 冒烟或小局证据 |
| --- | --- | --- | --- | --- | --- |
| 一 · [#236](https://github.com/WentaoHu/noname_guozhanai/pull/236) | `d84c4ff34` | `fd3b02404` | [693/693](https://github.com/WentaoHu/noname_guozhanai/actions/runs/52910050716) | 17 个窗口，修好 11、持平 6、退化 0 | 三套牌堆各 3/3，2v2 12/12 |
| 二 · [#238](https://github.com/WentaoHu/noname_guozhanai/pull/238) | `84415ff21` | `ba3daf300` | [705/705](https://github.com/WentaoHu/noname_guozhanai/actions/runs/52916681232) | 20 对，修好 8、持平 9、未知 3、退化 0 | 三套牌堆各 3/3，2v2 12/12 |
| 三 · [#246](https://github.com/WentaoHu/noname_guozhanai/pull/246) | `ea82c2436` | `6a3d2dcca` | [709/709](https://github.com/WentaoHu/noname_guozhanai/actions/runs/52929167379) | 22 对，修好 3、持平 11、未知 8、退化 0 | 三套牌堆各 3/3，目标武将未出场 |
| 四 · [#250](https://github.com/WentaoHu/noname_guozhanai/pull/250) | `1a8d5dfd2` | `331d5d5be` | [709/709](https://github.com/WentaoHu/noname_guozhanai/actions/runs/52934017313) | 11 对，修好 3、持平 7、未知 1、退化 0 | 三套牌堆各 3/3，2v2 12/12 |
| 五 · [#252](https://github.com/WentaoHu/noname_guozhanai/pull/252) | `97ab33262` | `fb0ea8adc` | [707/707](https://github.com/WentaoHu/noname_guozhanai/actions/runs/52936507111) | 10 对，修好 2、持平 7、未知 1、退化 0 | 汉晋应变与势备各 3/3。贾充仅在汉晋应变具备入池资格。 |
| 六 · [#255](https://github.com/WentaoHu/noname_guozhanai/pull/255) | `3aef3183c` | `afd17513a` | [717/717](https://github.com/WentaoHu/noname_guozhanai/actions/runs/53002921469) | 15 对自主决策，修好 1、持平 7、未知 7、退化 0。3 对指定动作控制均通过。 | 三套牌堆各 3/3，2v2 补跑后 12/12 |

整局冒烟仅验证兼容性。超时、异常、规划回退和重试记录继续以各批小节为准。第二批敕令与径出交互归规则维护，附敌旧断言保留。第五批 568×320 等待室断言及第四批串并行复现差异按 [AI-02D 交接](../SKILL-03.md#handoff)跟踪。

[原始机器可读清单](issues.jsonl)与[逐项处置](#第六批收尾盘点)按编号一一对应。11 条待优化逐项保留定向复验条件，21 条证据不足继续补合法机会或独立盲评。9 条转交中，SR-018、SR-025、SR-028、SR-052、SR-054 由 SKILL-03 复验连续窗口。SR-050、SR-059、SR-060 由国战规则维护核实结算和触发路径。SR-061 由人工交互维护核实预隐藏 ID。四条维护转交以对应的规则或人工路径给出证据后再更新处置。

冻结台账校验在第六批合并提交 `3aef3183c` 上通过，核对 238 名武将、433 条关联、431 个主技能、557 个决策点、63 条问题、818 条历史场景引用及 6 个破坏样例。当前 `main` 的同一命令在 `quanAI.test.mjs` 的场景名断言失败。#260 插入征辟用例后，旧索引指向了新场景。原始索引继续保留，现行索引和历史引用的复核随 [SKILL-03](../SKILL-03.md#handoff) 交接。

[阶段关闭条件](../SKILL-02.md#每批验收)已满足。全部入选批次已合入且有复测，全部原始编号均有明确处置，41 条未决项保留证据条件或维护入口。由汇总 PR 登记 `merged`，各批历史编号继续保存在本台账。

## 实测补录 · 陆逊与蔡琰

SKILL-01 将陆逊（`gz_luxun`）的谦逊（`gz_qianxun`）列为自动取消。该记录只检查技能拥有者，遗漏了其他角色出锦囊时的目标估值。原有度势场景检查支付和火烧目标，断肠场景检查技能移除，均未断言头像反馈。

[固定场景](../../../tests/guozhan/skills/luxunFeedback.test.mjs)补测以下行为。

- 谦逊通过公共 `get.effect` 的技能钩子调整出牌者收益。尚未公开发动时，可能被取消的锦囊按四成目标收益估计，允许试探。公开发动一次后，旁观者下一回合也会避开能够被取消的乐不思蜀。当回合已被决斗指定，或陆逊是唯一合法目标时，仍可正常用乐。四成是策略参数，不代表发动概率。
- 度势（`gz_duoshi`）陆逊指定其他角色时仅按手牌数与明置红装估计。受令者有两红主动取消、两黑无法支付时都进入选牌，在本人头像显示“拒绝火烧”，保留两牌。标准包托管同时验证支付成功和红牌不足时的反馈。
- 蔡琰（`gz_caiwenji`）断肠（`gz_duanchang`）使乐进失效，保留曹操。核对副将头像变灰，移除后魏兵头像恢复，枭果仍已移除。
