# AI-08 主副将明置时机与迁移验收

基线 `a416f61d0`，含 AI-06、AI-07（#221）、SKILL-01（#223）和并发调整（#224）。按当前 AGENTS、晋维护约定和本次任务纳入含晋武将。工作分支 `codex/ai-08-reveal`。不引入记牌、身份真值日志回读或跨事件缓存。

## 选择依据

- [纯评分](../../apps/core/mode/guozhan/src/ai/strategy/reveal.js) 用 −1、0、1、2 表示拒绝、主、副、双。只评实际控件或触发技能所属槽。保持原标签和结算，先排已亮、禁亮和缺任一槽的双亮。拒绝为零。最优差距在 0.25 以内才均匀抽样，允许注入随机源。出牌阶段锁定技的发动估值用固定采样，避免反复试算改变顺序。
- [局面适配](../../apps/core/mode/guozhan/src/ai/strategy/revealBoard.js) 用 AI-04 的本人有效技能及槽位强度、AI-07 的 board 和其中 AI-06 的观察者阵营判断。公开同伴最高给 2.6 协作分，推断同伴每人只给 0.4。领先、可行动、有射程的敌方和自身濒危放大风险。身份未知才扣首次暴露，技能暴露逐槽计。按本人 getGuozhanGroup、当前开放势力和 wontYe 评估下一席会越线与本次越线。保留 _mingzhiSelectGroup 和实际声明流程。未知对手不拼成一个势力。
- 首亮只按 $showCharacter 的开关和状态算一次。双将全明才算未领取的珠联、阴阳鱼，检查换将、既有标记和 _mingzhied。闺秀、威惠、练战、拔驾、举义按在位技能和当前资源估计，滔乱留暗槽。练战检查当前虚拟杀的可用性，不预支明置后的射程。举义按当前势力数估值，不预测后续连锁变化。先执行响应技能自己的 check，拒绝后不抽样。躬亲等救援加大权重，不能保证未知摸牌的花色或其他角色选择。
- 每经过一个自己的回合，轮初主动亮将加 0.9，最高 4，不累加到技能响应。已承担身份风险后仍可保留关键暗槽。收益为启发式分数，未校准为概率。每次重建局面，最多四个选项。常规路径按在场角色和自身技能扫描，沿用阵营、射程及装备查询成本，练战另查用牌收益。异常退回拒绝或当前必选集合第一项，托管进程记录 fallback。生产改动可整提交回退。

## 全池审计

以 [SKILL-01 逐将清单](skill-review/owners.jsonl) 为完整 ID 列表，每条关联均通过轮初公共入口，和 [主技能审查](skill-review/reviews.jsonl) 按 review 关联。用 `node docs/ai/skill-review/check.mjs` 复核当前注册、分组、源码、子技能和派生关系。下面三列分别为武将、含晋、武将与主技能组合。只有汉晋应变、应变与晋开关和分包同时打开才纳入含晋将。博物馆、归档、未维护包不进分母。

| 分包 | 武将 | 含晋 | 关联 | 重点复核 |
| --- | ---: | ---: | ---: | --- |
| default | 60 | 0 | 105 | 神速、祸水、断肠、战技与救援响应 |
| han | 15 | 0 | 25 | 张让滔乱 |
| hanjin_jin | 15 | 15 | 29 | 扼绝移将、恤下明置数 |
| zhen | 12 | 2 | 27 | 阵法、用良、备寇 |
| shi | 12 | 2 | 24 | 闺秀、龙飞 |
| bian | 12 | 2 | 22 | 奇策用牌 |
| quan | 12 | 2 | 21 | 将略、废戮、鬻爵 |
| fenbi | 6 | 1 | 12 | 皆兵响应资格 |
| bingqing_shi | 12 | 2 | 25 | 胡奋主副将收益、转征 |
| bingqing_nu | 12 | 2 | 20 | 拔驾、州忧、迅击 |
| bingqing_fa | 6 | 1 | 10 | 近宠、兴功等隐藏触发 |
| buchen_shang | 21 | 6 | 39 | 孟达多势力声明、阵法 |
| buchen_zhong | 21 | 6 | 37 | 靖德、躬亲、举义、孑守、劫君 |
| buchen_xia | 22 | 7 | 37 | 雍仪禁亮、忽忽 |
| 合计 | 238 | 48 | 433 | 431 主技能，含关联共 671 个技能 ID |

扫描主实现区间、关联技能与外部公共入口的 showCharacter、checkShow、triggerHidden、preHidden、mingzhi、guozhanRevealEnabled、reveal、zhenfa 和敕令控制项。按独立决策用途计数，同一提示的是否亮和选槽合并，多个来源汇入同一委托只计一次。技能本身是否值得支付、选谁、如何结算与独立亮将选择分开。

| 入口与受影响者 | 调用位置与处理 | 分类与个数 | 证据 |
| --- | --- | --- | --- |
| 全池 | rest.js 的 _mingzhi1（四项及单暗槽）、_mingzhi2（布尔及共享技能按钮）、_mingzhisuodingji（发动及槽位）、_zhenfazhaohuan（响应者） | 迁移 4 | 1–11、15、16 |
| 王平 gz_wangping、罗宪 gz_bc_luoxian | hanjinQuan.js 将略和 buchenZhong.js 孑守以受邀者视角比较，后者将建议传入 chooseSlot，保留人工选择 | 迁移 2 | 7、13 |
| 张让 gz_han_zhangrang、暗将收到敕令 | han.js 的 taoluanValue 区分响应和主动虚拟牌，card/guozhan.js 敕令比较失血或装备并把建议带到选槽 | 迁移 2 | 12、14 |
| 卢植 gz_han_luzhi、荀攸 gz_xunyou | 用良和奇策构造实际敕令时经同一卡牌入口，防锦囊与目标规则不改 | 已复用 2 | 敕令 12 |
| 许靖 gz_bc_xujing、蔡琰 gz_caiwenji、段珪 gz_bc_duangui | 靖德强制自选或选来源、断肠移技先强制亮来源、劫君发动即亮指定槽。劫君发动前沿用救援 check 和隐藏触发链 | 保留特例 3 | 旧靖德、劫君场景，强制 6b |
| 引擎与规则 | createTrigger 的 direct / 非锁定 cost 走自身代价，checkShow 在发动时执行固定槽位。禁令与选势力、换将与易位、死亡与终局各为规则流程 | 无需迁移 5 | 6a–c、9–11、旧暗将交换 |
| 合计 | 已复用 2，本次迁移 8，保留特例 3，无需迁移 5，能力缺口 0，未分类 0 | 18 | 仅统计本能力 |

九个阵法来源 heyi、niaoxiang、天覆、龙飞、锥形、虎翼、地载、风扬、雁行均由召唤者检查阵法资格，受邀者走同一策略。明置后触发的归安、养刀、备寇等没有额外选亮槽。旧 rest.js 的同名 jianglue 和 fakeshilu 不在本池。技能标签使用 hasSkillTag 现有过滤，不把倾向当作规则禁令。

### SKILL-01 对照

- SR-030 的首项偏好在 7 复现并纠正。SR-031 增加虚拟牌使用价值及明置成本，14 检查按钮。SR-041 仅迁移受邀方明置，所有人拒绝后是否失血换牌仍是 SKILL-02 的独立问题。
- SR-061 的 gz_shensu_1 继承 shensu1，cost 调 setHiddenSkill(event.skill)，没有单独的 triggerHidden 提示。ui.click.hiddenskill 按数组写入 gz_hensu_1，与真实第一段不一致。chooseTarget 的预隐藏取消在 isMine 分支，自动玩家仍按技能选目标。这个拼写可能影响玩家提示，按任务边界交技能维护，不在此修改交互。
- SR-006、029、032、042、043、050、055 分别是移将、暗置、再暗置、选留、暗置或付血、雄异发动条件和易位。均未新增自主明置选择，维持原审查结论，回到各自技能与规则复核。无鸟翔全局定义的历史记录不影响召唤选槽。

## 同输入对照

旧版用 a416f61d0 的网页构建，套用新场景与 action 分发，保留结果断言，略去仅新版存在的 guozhanRecordReveal 调用计数断言。新版在相同 seed 521、玩家顺序、隐藏技能挂接、牌序及奖励状态运行。基线失败记录位于 Cloud 工作区 `test-results/guozhan/scenarios-2026-12-30T23-53-34.916Z/`，日志 `/workspace/baseline08.log`。旧、新评价的都是引擎实际操作。没有仅靠分值排序给分。

| 题号 | 固定局面与可接受结果 | 旧版 | AI-08 |
| --- | --- | --- | --- |
| 1 | 汉方刘氏为暗副，队友失血濒死，无桃，躬亲本轮可用，四张牌恰好四花色。只亮副将救回到 1 血 | 通过 | 通过 |
| 2 | 主将刘备已明，亮糜夫人摸二 | 通过 | 通过 |
| 3 | 关张均暗，有同伴，启用珠联。双亮拿一枚，消费、再暗再亮不补发 | 只亮副 | 通过 |
| 4 | 魏两席领先，一血刘备空手无奖不亮 | 通过 | 通过 |
| 5 | 四席中两蜀已明。再亮变野，暂不亮 | 亮副变野 | 通过 |
| 6a | 雍仪封副，给定首亮摸二可用，主将合法 | 放弃 | 通过 |
| 6b | 强制 showCharacter(2) | 通过 | 通过 |
| 6c | 敌方濒死，刘氏拒绝，不暴露 | 通过 | 通过 |
| 7 | 响应王平将略，只亮有闺秀收益的糜夫人 | 亮主 | 通过 |
| 8 | 自己第六回合，无额外奖励，至少亮一张 | 放弃 | 通过 |

- 可选明置正确率为 4/9 → 9/9，强制流程一致性 1/1 → 1/1。合计改正 5、保持正确 5、始终错误 0、退化 0。无效暴露率取明确应该拒绝的 4、5、6c，1/3 → 0/3。7 的错误选槽只记在选项正确率中。仅为小样本定向题，不能推出整局胜率提升或自然局错误率。固定种子下的单次选择也不能代表旧策略完整概率分布。
- 其余题用于检查入口与边界，不纳入新旧改善分母。9 脚本指定只亮主，10 祸水禁亮，11 禁魏的孟达按蜀声明，12 一血敕令选亮闺秀，13 孑守双方摸牌，14 滔乱在桃园结义只救敌时优先无中生有，15 主动亮锁定技，16 姜维阵法邀请，17 奖励切换，18 替换对手暗副后评分不变。10、17、18 为引擎局面查询，7、13 直接进入技能 content，14 走真实候选按钮，均不代表完整回合打法。

## 复跑

Node 24.22.3、pnpm 10.34.10，Cloud 系统 Chromium。离线缓存无 Electron 包，按网页工作区排除 Electron、Mobile 安装，其余使用冻结锁文件。新建独立 worktree，构建时 HEAD 为 a416f61d0，包含待提交的生产改动，后以 4deecd3ab 单独提交。测试脚本和报告另提。网页共 373,380,876 字节。

```sh
pnpm --filter '!./apps/electron' --filter '!./apps/mobile' install --frozen-lockfile --offline --store-dir /workspace/store
pnpm build:web
node docs/ai/skill-review/check.mjs
node --test --test-concurrency=1 'tests/guozhan/*.test.mjs'
node tests/guozhan/run.mjs AI-08 --parallel 5
node tests/guozhan/roster.mjs
```

八人托管以汉晋应变、开启晋势力 10 局为主验收。原版、势备是已另跑的补充证据。以下为实际命令，两个汉晋批次的 baseline@1 是测试框架的原生适配器名称，运行的是本次网页里的 AI-08。单局 game-N.json 的 reveals 按 seat、round、phase、skill、slot、score、ms 留存调用，包含按钮与锁定技试算，不能逐次计作实际发动。

```sh
node tests/guozhan/auto.mjs 10 --packs guozhan_default,guozhan_han --deck normal --verbose --parallel 5
node tests/guozhan/auto.mjs 10 --packs guozhan_default,guozhan_han,guozhan_zhen,guozhan_shi,guozhan_bian,guozhan_quan,guozhan_fenbi,guozhan_bingqing_shi,guozhan_bingqing_nu,guozhan_bingqing_fa,guozhan_buchen_shang,guozhan_buchen_zhong,guozhan_buchen_xia --deck hanjin_shibei --no-adaptation --seed 521 --trace-ai --parallel 5 --verbose
node tests/guozhan/auto.mjs 10 --packs guozhan_default,guozhan_han,guozhan_zhen,guozhan_shi,guozhan_bian,guozhan_quan,guozhan_fenbi,guozhan_bingqing_shi,guozhan_bingqing_nu,guozhan_bingqing_fa,guozhan_buchen_shang,guozhan_buchen_zhong,guozhan_buchen_xia,guozhan_hanjin_jin --deck hanjin --seed 521 --trace-ai --parallel 5 --verbose
```

## 整局结果

报告目录相对 `test-results/guozhan/`。三批均有 summary.json 和 game-1 至 game-10.json，两套汉晋另有 ai-report.json。汉晋构建指纹相同，均为 `254431179bda75caae722311239a4a37e097a123dcee5e115019bd6f9626d80e`。测试工作树包含未提交的测试和文档，dirty 为真。两批记录的通用 AI 有效调用分别为势备 22,901 和应变 18,988，与下表独立的明置评分样本分开。

| 配置 | 目录 | 正常局 / 总秒 | 初选去重 / 含晋 / 含换将出场 | 明置评分 / 回退 | p50 / p95 / 最大 ms |
| --- | --- | --- | --- | --- | --- |
| 汉晋应变开晋 | 2026-12-31T00-30-11.880Z | 10/10，1096 | 117 / 24 / 119 | 297 / 0 | 2.3 / 28.2 / 227.9 |
| 原版标准包 | 2026-12-30T23-57-59.665Z | 10/10，1066 | 72 / 0 / 72 | 312 / 0 | 2.1 / 19.7 / 60.6 |
| 汉晋势备 | 2026-12-31T00-15-46.462Z | 10/10，862 | 120 / 0 / 121 | 215 / 0 | 2.0 / 16.6 / 87.5 |

- 八人局全部正常结束，资源错误、异常、卡局均为零。应变 10 局都开启晋势力开关，按规则随机抽取当局势力，其中 6 局抽到晋，未强制每局出现。应变实堆 160 张 7 局、161 张 3 局，势备 159 张 4 局、160 张 6 局，20 局逐张匹配。原版走 normal 的 legacy 牌堆，运行器没有逐张比对。三批初选共 189 个不同 ID，含晋 24。238 是清单分母。应变出场含换将 119 名，记录到 149 条武将技能关联发动，不能把未记录的其余关联视为放弃。
- 首轮轮初按不亮、亮主、亮副、双亮计，应变为 50、5、11、0（66 次），原版 50、13、14、1（78 次），势备 48、10、11、2（71 次）。已因响应亮将或没有窗口的席位不补样。原版第 6 局刘备张飞、势备第 2 局吕范孙策和第 4 局徐盛蒋钦，均从 gameLog 确认双亮后取得珠联。座次按 cardHistory 的 seat 核对，不能按开局配将数组下标推断先手。
- 第四轮起仅观察到 3 次轮初可选窗口，均有明置。没有足够样本推断长期藏将频率。耗时包含首次调用、并发调度及测试环境负荷，最大值为应变第 9 局第 1 轮第 4 席。未做旧版等负载耗时对照和移动端实测，不宣称提速。

## 固定回归及限制

- Node 全套 123/123，含 AI-08 纯函数 5 项。SKILL-01 校验 238 名、433 条关联、431 项主技能、557 条决策记录、63 条问题和 818 条历史场景索引，6 个负例均通过。roster.mjs 覆盖旧配置、历史博物馆、主页选包、晋开关和孟达禁魏配将。
- 新增 20 项浏览器测试，最终单独运行 `node tests/guozhan/run.mjs AI-08 --parallel 5` 20/20。与整局或界面检查重叠的两次运行在进入游戏前遇到 12 秒点击超时，见 scenarios-2026-12-30T23-59-52.567Z 和 scenarios-2026-12-31T00-46-21.251Z。未放宽超时、删题或更改预期。
- 原场景按隐藏槽或标题涉及本次入口筛选。在 run.mjs 的场景选择中用下式替代标题子串匹配，保持原 runner 和并发 5。首轮 61/62，凌统勇进场景第 22 项等待 20 秒超时，无浏览器异常。隔离重跑 `node tests/guozhan/run.mjs "暗将的双马与定澜夜明珠" --parallel 5` 通过，合计 62/62。未跑所有无关的技能场景。Cloud 日志在 /workspace/ 下的 verify08.log、prior08.log、oldretry08.log、node-final08.log、roster08.log。

```js
!s.name.includes("AI-08") && (s.players?.some(p => p.hidden?.length) ||
  /明置|阵法召唤|敕令|将略|滔乱|孑守|神速|劫君|亮将|祸水|雍仪|断肠|AI-07|闺秀/.test(s.name))
```

联机界面 `node tests/guozhan/online.mjs --ui` 首次与其他浏览器任务重叠时，tab2 在 1280×720 越界一次（1798677836945-ui-AfNg2W）。单独复测全部 16 种视口通过，见 `test-results/online/1798678407285-ui-ek54YZ/report.json`。没有变更界面。按本次整局范围，未另跑双客户端联机整局，也未做 AI-02D 配对或置信区间实验。
