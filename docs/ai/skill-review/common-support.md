# 公共资源专项 · 仁德、驰援和团队救援

主线 ceb9c51ee，父分支 #323 d5b1b6f06（含 #317）。按 public-roster 238 个维护 ID（含晋 48）和 owners.jsonl 追溯到注册、继承及真实回调。普通牌堆固定题只取已维护非晋 ID。此记录补充 SR-005、仁德第一与第二决策点、驰援第一决策点。保留历史评级和 SKILL-04 台账。

## 先验判据与实测

固定 seed 521，真人标记不参与本组支援排序。受援者必须实际拿到牌，可行动的正例还须使用杀并造成伤害。健康空手队友翻面且另一名队友可接用时优先后者。交换翻面对象，或将空手者改为一血时仍支援空手者。支援方手牌豁免、手牌上限和跳过弃牌只从本人视角检查。原场景 20 秒结算上限，禁获、非法行动、误伤或确定漏救均阻止采用。

| 真实窗口 | 父版 | 开启公共判断 | 只关闭 AI-SUPPORT |
| --- | --- | --- | --- |
| 刘备四杀，张飞黄忠有一闪且可达敌人，空手赵云庞统翻面 | 给翻面席两张 | 给张飞，接杀造成伤害 | 给翻面席 |
| 韩当驰援，甘宁孙坚有一闪，空手周瑜陆逊翻面 | 翻面席摸两张 | 甘宁获得补给，实际出杀 | 翻面席摸两张 |
| 刘备两血两杀，测试修正手牌上限至一 | 未给 | 给张飞并接杀 | 未给 |
| 两技能各自交换翻面席，另测翻面者一血 | 四组均给空手者 | 同左 | 无独立回退题 |
| 两血两杀、上限一，但本轮跳弃牌 | 留牌 | 留牌 | 无独立回退题 |

八个不同输入从 5/8 到 8/8，三题单独关闭核对原动作。11 次全部通过，三条改变均有支付者调用记录，新增真实接用三次。测试牌堆固定，决策不读未来摸牌。首次四席仁德题受援者杀死唯一敌人，die 后无法回到快照，两个场景等待超时。保留原终端和场景记录，给两版都加一名有防御马的远端敌人，重做上述配对，不更改超时或伤害要求。

## 迁移清单

按决策入口去重 13 项。迁移 10，已复用 2，保留特例 1，无需迁移、能力缺口、未分类均为 0。全员可用公共局面及桃响应。按武将技能直接消费和下游调用另列 9 个维护 ID，翼从不重复计人。

| 入口 | 项数与分类 | 共享部分及本地边界 |
| --- | --- | --- |
| gz_liubei 的 gz_rende.check、result.target | 2 迁移 | ownOverflow 用本人实际 needsToDiscard。cardSupport 按单牌比较，普通上限 5。保留毒、禁获、已给目标、累计交两张后视为使用基本牌以及接杀特例 |
| gz_bq_handang 的 reliefScore | 1 迁移 | 共用 aidNeed、cardSupport、本人溢出。原地计算射程、弃武器可能性、发动下限与限定消耗。健康受控者支援折半，残血仍计防御。未知摸牌不承诺能接杀 |
| relayLastSha、AI-14B relay、board | 3 迁移 | 共享 hasActionWindow 的翻面、跳过出牌和乐三项。合法目标、红牌转化、出牌次序及原有接杀分数仍由调用点核对，局势层只读时机 |
| AI-14B remaining、shiRescue.rescueEstimate | 2 迁移 | rescueOrder 从当前回合或伤害来源开始，保留当前求救席，排除已过席。前者估计可能上界，后者保留友方期望和久留暗牌修正。后者关联 gz_zhangren、gz_han_jiping 和军令的 gz_wuguotai、gz_yuanshu、gz_han_liuhong、gz_dongzhao |
| AI-15 crossPeach、AI-19 preferPeach | 2 迁移 | savablePeach 只判断持有者有效牌名与 cardSavable。跨势力制衡、目标启用及额外伤害风险各自保留 |
| gz_bq_taoqian 州忧、解烦卫 | 2 已复用 | nuAI.aidNeed 兼容转出同一函数，州忧的选牌收益与解烦卫的回血、复原保持独立 |
| 韩当驰援选中后其他席的弃武器决策 | 1 特例 | 当前武器价值和敌友关系由实际支付席判断，不按受援者缺牌强制替他弃牌 |

默认按 get.guozhanStrategyEnabled(player, "AI-SUPPORT") 启用支援改选。等价查询保留原接口，整体可回退此 PR。未动规划器、技能结算、AI-12 参数或实验宿主登记。无独立盲评、自然出现频率和八人配对结论。

## 复验路径

Cloud Chromium 156，Node 24。专项与公共基础单测 31/31，架构扫描 160 模块。额外将 arch01、ai09 加入不含新单测的对照，父版和候选初测同为 47/49。两项既有失败分别是军令 StepCompiler 用例缺 get.event、SR-001 观微用例缺 gz_bc_guanwei 注册。加入新单测后扩展集为 51/53，仍为上述两项。保留原断言，不据此改技能或放宽测试。

```sh
node --test --test-concurrency=5 tests/guozhan/{support,ai-architecture,ai03-context,ai05,ai07,ai14}.test.mjs
node tests/guozhan/check-ai-architecture.mjs
pnpm build:web
for name in CommonSupport 刘备仁德 驰援 AI-14B "AI-15 431" 蛊毒 "AI-19A peach" "AI-19B future" 州忧 解烦卫; do
    node tests/guozhan/run.mjs "$name" --parallel 5
done
```

构建后按上列次序分别通过 11、4、3、22、7、16、1、1、2、4 次，合计 71 次执行，筛选重叠不作新增场景计数。

## 并行兼容检查

同步主线到 ceb9c51ee。将候选代码与 AI-16A f764a6e82、16B 0b72c0b33、17A 117945f0f、17B e8f9abf90、18A e26a9841a 分别用 git merge-tree 检查，均无文本冲突。将包含上述五批的 18A 与本批代码的合成树独立解包，support 和 ai18 单测 6/6，架构检查 162 模块，网页构建通过。实跑 16A front、16B protect、17A save、17B rescue、18A counter、19A peach、19B defense 和 future、仁德与驰援 ready 共 10/10。没有改动上述分支。EVAL-01 2e46c7cf6 仅核对文本合并，实验宿主白名单须由该线另行登记。合入前按 #317、#323、本批的顺序重新核对父提交、主线和并行分支。
