# Common AI V2.2 夜跑

## 今晚只用这一条

在含本功能的仓库根目录执行。用 Node.js 24（含 npm）、Git、Windows 自带 Edge 或 Linux 的 Chrome。首次需能下载依赖，使用独立干净工作树并保持电脑唤醒。

```sh
node ai-night.mjs --five
```

首次自动准备项目依赖、构建网页、采集基线。从当前进度接着跑，累计完成五轮就退出。每轮在新进程中先复算旧记录。也可以每晚只执行 `node ai-night.mjs`，每次推进一轮。各轮留在同一目录和版本，不更新浏览器或重建网页。程序不会等天亮或注册定时任务。Cloud 设置环境变量 `COMMON_AI_PARALLEL=5`，本机默认并发 3，阶段串行。可通过已有的 `HARNESS_BROWSER` 选择浏览器。Windows 启动流程待实机复核。

早上复制终端末尾的文字，或打开 `test-results/common-loop-v22/给Codex.txt`。异机另附同目录的 `Codex-results.json`，供同版本仓库复算。默认只保存在本机。V1 和 V2.1 的旧目录仍保留，旧版题库和搜索规则不同，需用旧版代码复算。

## 早上看什么

- 先看 `晨报.md`。首行是最终保留的成绩和初始成绩，末表逐题对照原动作、最终动作与结算。中间各轮分数包含被否决的尝试。
- 点击各轮 `night-0001/morning.md` 等链接看该轮的进步、退化和未通过题。候选落选时，下一轮继承上次通过的权重。复核换卷，分数只在同一轮横向对照。
- 单参数证据表列出只改这个参数就能改变目标的题号。同一道题可能被多项改变。这个数字与最终保留了多少项、提高多少分分别报告。
- 权重仅保存在实验目录，不写回正式 AI、CI 或 AI-12 发布配置。程序没有测八人胜率、暗将推断、技能配合、误伤、漏救或整回合出牌规划。

## 题库和公式

打开 [1000 道题和 34 项公式](common-loop-bank.md)，或运行 `node ai-night.mjs --book`。Q101 至 Q400 保留 V2.1 的 30 个题族。Q401 至 Q1000 新增 12 组每组 50 题，交叉组合有战术冲突的手牌、体力和装备。Q1001 至 Q1100 是 10 组限定技，每组 10 题。共 52 个开发题族，同族变体有关联。另有 V501 至 V550 每轮 10 道普通牌复核题。第五轮另用 V551 至 V562，每个限定技 4 道新题。复核题与开发题机制相近且公开，只用于筛选实验候选，发布仍需新的独立留出。

| 用牌 | 开发题 | 举例 |
|---|---:|---|
| 杀与火杀 | 290 | 避开明闪、逼酒、斩杀、火杀打藤甲 |
| 乐不思蜀 | 240 | 连弩多杀、翻面时机、酒杀、控制牌 |
| 决斗 | 200 | 避开明杀、压制连弩、判断自救 |
| 过河拆桥与顺手牵羊 | 170 | 拆救援、夺械、取无中、移除群伤 |
| 马腾雄异 | 40 | 自己或同伴缺牌、双方充足、低血有备 |
| 韩当驰援 | 30 | 队友空手、低血无闪、补牌过量 |
| 韩遂骁逆 | 30 | 双线命中、闪后拆牌、两敌都有闪 |

[题库](../../tests/guozhan/loop/bank.mjs) 从普通牌堆取出实际牌面，轮换座次与武将组合。普通牌三人明将明牌，指定一张牌，托管从两个合法敌人中选择。同题可接受多种选择。杀和决斗检查伤害、消耗响应或死亡，乐只检查落入判定区，拆和顺核对移走的牌，顺还检查获得。题目指定的是局部战术目标，有些目标有取舍。

[场景入口](../../tests/guozhan/loop/play.mjs) 读取 get.effect，杀和乐再走 guozhanFocusScore。通过 canUse 和敌友检查候选，调用 chooseTarget 和 useCard。实验评分只使用当时公开的手牌、装备、体力和翻面状态，不接收答案、题号和牌堆顺序。首轮权重全零。[34 个参数](../../tests/guozhan/loop/policy.mjs) 由人工定义。另有 [源码扫描](../../tests/guozhan/loop/scan.mjs) 清点 Common AI 与 patch/get.js 中的数值，输出 parameter-scan.json。倍率和阈值只是待审线索，需先核对语义、可见信息及消费者，补题并验证动作差异才考虑纳入新版本。

## 限定技怎么考

[SKILL-04](../ai/SKILL-04.md) 维护真实逐将回调、目标组合、发动顺序、支付、联动和回归。本试验只比较同一合法行动窗口的发动与保留，不接管吾彦回澜，也不计入 SKILL-04 的逐将完成数。新样例暴露的逐将问题先按题号、版本、可见局面和实际结算交给该线复核。本文不修改生产评分。

[四人明牌题](../../tests/guozhan/loop/limited.mjs) 使用普通牌堆，第一席为马腾或韩遂配潘凤，第三席为吕布配颜良文丑。韩当题改为韩当配甘宁，第三席孙权配丁奉。二、四席为魏敌。都在开局早期进行。通过将池与配将检查后，[实验入口](../../tests/guozhan/loop/timing.mjs) 核对技能存在、未消耗、过滤条件、敌友和指定目标。雄异、驰援按 ai.result.target 乘态度符号，骁逆直接相加 ai.result.player。取总和正负作为未调参起点。真实 chooseBool 做二选一，发动后经 useSkill 运行原技能。这个定向起点不等于自由出牌的正式 AI。

- 雄异给己方两席各补三张牌，核对受伤时回复一点。该局面固定人数相同，四组各十题，前两组发动，后两组保留。
- 驰援固定支援第三席，两个在攻击范围内的敌人均无武器，核对摸两张。前两组发动，最后一组保留。
- 骁逆指定两个合法敌人，核对每席掉血或交闪，破闪组另查弃去两张。两敌均有闪且拆牌收益低时保留。
- 三项合计应发动 60 次、应保留 40 次。保留要求未消耗次数且各席血量和手牌不变。不要将保留题算成技能已经发动。晨报逐技能列出误用、漏用和候选结算。
- 新增 4 个公共实验权重分别评估消耗一次机会、低血缺牌、受益人手牌充足和可见无闪攻击窗口。只遍历提供的公开状态，评分不看题号或答案。第五轮联合穷举 9⁴ = 6561 种配置，先排除任何原来答对的限定技题变错，再最大化新增通过，同分取权重绝对值总和较小者。记录枚举数、被拒数和安全组合的收益分布。复核中雄异测保留，驰援和骁逆测发动，每项只有一族，不足以外推至所有时机。

## 每轮怎么选

1. 对有特征差异的题，逐项单独试 −4 和 +4，调用真实托管选人。普通牌核对选人，限定技核对发动。只改变分数的情况不计入证据。探针不重复结算。
2. [五组参数](../../tests/guozhan/loop/schedule.mjs) 顺序事先固定。普通牌每轮至多两步，每步试该组每项的其余 8 个整数。[搜索](../../tests/guozhan/loop/search.mjs) 依次看选对目标的净增、退化数和权重绝对值。失去确定击杀或无净增时不采用这一试算。
3. 冻结 plan 后，只给开发题中改变目标或发动决定的题重新开页执行，核对输入、分数、选择与实际结算。目标未变沿用旧结算。复核题完整执行起点和候选两侧。
4. 开发题实际通过数增加，复核总分及各分项都不下降，且两边都没有新增受保护的击杀错误或限定技退化，才保存新起点。即使候选被拒也消耗本组和本轮复核题，不换卷重试。五轮后再次启动只校验和汇总。要继续研究需新题与新假设。

## 如何复算

同机执行第一条。异机使用第二条，换为收到的文件路径。均不启动浏览器，不依赖已安装的 npm 包，不消耗新复核题。

```sh
node tests/guozhan/common-loop.mjs --verify
node ai-night.mjs --check "Codex-results.json"
```

[记录校验](../../tests/guozhan/loop/history.mjs) 复算每一轮的计划、继承链、输入和判定。摘要可发现误改，不提供防伪签名。若中断，保留终端输出、实验目录、错误记录和构建。若有 LAUNCHING 或 RUNNING 文件，先核对进程，禁止并发重复启动。未完成批次会拒绝继续，请交 Codex 检查原始记录，不手改分数或拼接批次。

开发自测在准备阶段结束后单独执行，Cloud 并发 5，本机 3。

```sh
node --test --test-concurrency=5 tests/guozhan/common-loop.test.mjs
```


## 将池核对

基于 main `693fb6ddc`，构建后执行 `node tests/guozhan/loop/inventory.mjs`。复用 SKILL-03 注册清点及晋准入校验。在 238 个维护 ID 中，直接登记技能的运行时 limited 标记命中 24 名武将、23 个技能。李傕与郭汜共用凶算。不含临时获得或衍生技能。选取三种可直接核实行动后果的出牌阶段技能，其余保留为后续取样清单。晋武将仅纳入清点，不用于普通牌堆试验。

| 武将 | ID | 技能 | 运行时 ID | 入口 |
|---|---|---|---|---|
| 庞统 | `gz_pangtong` | 涅槃 | `gz_niepan` | chooseToUse |
| 贾诩 | `gz_jiaxu` | 乱武 | `luanwu` | phaseUse |
| 马腾 | `gz_mateng` | 雄异 | `xiongyi` | phaseUse |
| 韩遂 | `gz_hansui` | 骁逆 | `gz_qun_xiaoni` | phaseUse |
| 刘宠 | `gz_han_liuchong` | 威屯 | `gz_han_weitun` | trigger |
| 司马师 | `gz_hanjin_jin_simashi` | 夷灭 | `gz_hanjin_jin_yimie` | trigger |
| 司马昭 | `gz_hanjin_jin_simazhao` | 挟征 | `gz_hanjin_jin_xiezheng` | phaseUse |
| 司马懿 | `gz_hanjin_jin_simayi` | 骤霆 | `gz_hanjin_jin_zhouting` | phaseUse |
| 文鸯 | `gz_hanjin_jin_wenyang` | 夺气 | `gz_hanjin_jin_duoqi` | trigger |
| 王浑 | `gz_wanghun` | 遄征 | `gz_hj_chuanzheng` | phaseUse |
| 凌统 | `gz_lingtong` | 勇进 | `yongjin` | phaseUse |
| 李傕 | `gz_lijue` | 凶算 | `gz_hj_xiongsuan` | phaseUse |
| 灵雎 | `gz_han_lingju` | 焚心 | `gz_han_fenxin` | trigger |
| 王平 | `gz_wangping` | 将略 | `gz_hj_jianglue` | phaseUse |
| 毛玠 | `gz_maojie` | 奉迎 | `gz_fengying` | phaseUse |
| 郭汜 | `gz_guosi` | 凶算 | `gz_hj_xiongsuan` | phaseUse |
| 蔡夫人 | `gz_bq_caifuren` | 献州 | `gz_bq_xianzhou` | phaseUse |
| 韩当 | `gz_bq_handang` | 驰援 | `gz_bq_chiyuan` | phaseUse |
| 卫兹 | `gz_bc_weizi` | 兴武 | `gz_bc_xingwu` | trigger |
| 谯周 | `gz_bc_qiaozhou` | 寄国 | `gz_bc_jiguo` | trigger |
| 吾彦 | `gz_bc_wuyan` | 回澜 | `gz_bc_huilan` | phaseUse |
| 向秀 | `gz_bc_xiangxiu` | 有化 | `gz_bc_youhua` | phaseUse |
| 刘伶 | `gz_bc_liuling` | 忽忽 | `gz_bc_huhu` | trigger |
| 诸葛恪 | `gz_zhugeke` | 黩武 | `gzduwu` | phaseUse |

## LOOP-01 复算边界

#309 的 head 0e7173522 用 target 与固定 order 5，合入 fe1041207 已含 #308 的 player 与动态 order。在 ceb9c51ee 实测 Q1071 旧入口报 info.ai.result.target is not a function。新采集用发动者收益原符号，独立记录 order，不能用出牌顺序替代固定窗口选择。旧包仍用原 history 校验，source 指纹不同不得续跑。未取得原 Codex-results.json，以下仅抄录 #309 供核对，不能与新采集相加。

|轮|开发|复核|继承|
|---|---|---|---|
|1|703→753|8→10|是|
|2|753→803|10→10|是|
|3|803→836|10→10|是|
|4|836→848|10→8|否，V534、V537|
|5|836→886|18→22|是|

历史 34 项有动作差异，限定技 80→100，12→12。第五轮 reserve/urgent/full/opening 为 2/4/0/1。以下独立协议只重测限定技，开发卷枚举后再开复核卷，异机只需 audit.json 和相同源码。

```sh
node tests/guozhan/loop/audit.mjs run test-results/loop01 5
node tests/guozhan/loop/audit.mjs check test-results/loop01
```

ceb9c51ee 构建实跑 144 次，雄异 30→40、驰援 30→30、骁逆 20→30，发动 60、保留 40，复核 12→12。枚举 6561，否决 5244，独立进程校验通过。删 Q1011 一张摸牌并更新摘要后仍被拒绝。未测自由出牌。
