# 国战技能术语表

按新增技能逐步补充。表内武将均指国战版本。用技能 ID 在对应文件内定位，增补时写明事件角色、时机、计数范围与容易混淆的边界。

## 技能连接词

按用户提供的官方现行结算解释，判断能否执行各项时区分以下三种写法。

| 原文 | 结算 |
| --- | --- |
| A并B | A、B 必须都能执行。有一项不能执行，两项都不执行。 |
| A然后B | A 必须可以执行。完成 A 后再判断 B，无法执行 B 时保留 A 的结果。 |
| A，B | 即使 A 不能执行，只要 B 能执行，仍可单独执行 B。 |

连接词说明执行条件。能否主动放弃某一步，另看技能的可选措辞和单项裁定。

[崔琰【雅俊】](./skill_source/汉晋国战-权包与君曹操.md) 的“然后”按本项目确认的裁定处理。摸牌阶段先增加一张摸牌数，再于实际摸牌前询问是否拼点。没有合法对象，或有对象但主动取消时，仍多摸一张，手牌上限不变。只有完成拼点才结算上限增减。

## 确定移动的牌

[挽危](../apps/core/mode/guozhan/src/skill/character/hanjinBian.js) 在 rewriteGainResult、rewriteDiscardResult 确定选牌后、实际移动前替换一次结果。直接获得或弃置走 gainBefore、discardBefore，排除交给和重复询问。获得者或弃置者不变，改从卞夫人的手牌区或装备区移动一张合法牌。每回合成功发动一次，取消不计次。

## 回合和阶段

| 文案 | 引擎时机 | 参考与边界 |
| --- | --- | --- |
| 回合开始前 | phaseBefore | 完整回合进入时先于准备阶段。首轮还可能承担开局逻辑。参见[回合流程](../apps/core/noname/library/element/content.js)的 phase 和 [阵势技能](../apps/core/mode/guozhan/src/skill/character/hanjinShi.js) 的 phaseBefore |
| 下回合开始 | phaseBegin | 党锢之祸 gz_bc_hide 以使用者的回合或死亡解除，多个来源逐一清除 |
| 准备阶段 | phaseZhunbeiBegin | 卫兹 gz_bc_xingwu 监听 global 并排除自己，王基 gz_bc_jinqu 监听 player |
| 出牌阶段开始时 | phaseUseBegin | 刘琦 gz_bc_wenji。额外出牌阶段也触发 |
| 出牌阶段限一次 | enable 为 phaseUse，usable 为 1 | 董昭 gz_bc_daoyun。需要统计此阶段行为时按同一个 phaseUse 父事件匹配，见 gz_bc_fuxiao |
| 弃牌阶段开始时 | phaseDiscardBegin | 向秀 gz_bc_kongyin 先处理装备，手牌上限修正参与当次弃牌 |
| 结束阶段 | phaseJieshuBegin | 徐庶 gz_bc_zhuhai 检查当前角色的 sourceDamage 记录 |
| 回合结束时 | phaseEnd | 士燮 gz_bc_lixia 和傅嘏 gz_bc_huanchao 延后结算。跳过结束阶段仍有回合结束时机 |
| 每回合 | getHistory 或 addTempSkill | 严白虎 gz_bc_yijili 按 damage 事件次数计，虞翻 gz_bc_zongxuan 按张数计。默认临时技能在 phaseAfter 或下一回合 phaseBeforeStart 到期 |
| 轮次技（等效于“每轮限一次”） | round 为 1 | 谯周 gz_bc_huiming 的发动次数在额外回合不单独重置 |

## 不臣·中结算边界

[技能实现](../apps/core/mode/guozhan/src/skill/character/buchenZhong.js)的短名统一加 gz_bc_ 前缀注册。[场景回归](../tests/guozhan/skills/buchenZhong.test.mjs)覆盖部分边界。

| 术语 | 时机 | 顺序与边界 |
| --- | --- | --- |
| 队列与转移 | damageBegin4 | dizai 先检查人数和 inline，按座次询问，仅首位同意者消耗次数。 |
| 获得牌后 | gainAfter、loseAsyncAfter | yanhang 按杀、闪分别记次，交牌前记次，防止递归。 |
| 拼点牌亮出前 | compareCardShowBefore → compare → chooseToCompareAfter | jusang 先记录发动者，再减该方三点。平局也能取回仍在处理区或弃牌堆的牌。 |
| 濒死救援 | dying | gongqin 摸四再弃四，四花色才视为桃。jiecao 查全局用桃史，第一人接受后终止，即使未凑齐花色。 |
| 卜算与疏 | phaseZhunbeiBegin → chooseToUse | jianshu 分顶底留一张疏，之后才询问队友。无队友也留疏。交换时疏随黄权迁移，变更黄权时弃置疏。zhongqin 使用全部疏，国是 guo 牌签。 |
| 交换与额外变更 | phaseZhunbeiBegin、phaseDiscardEnd | jianshu 通过 generalSwap.js 固定黄权槽，暗将只显示槽位。shezhao 按弃牌花色和体力筛选，不消耗常规变更次数，不能换则失去体力。 |
| 击杀奖惩替换 | dieAfter2 → dieAfter → phaseEnd | gongao 以 noDieAfter2 跳过常规奖惩，依次伤害同势力存活者，回合结束复查，野心家不合并。 |
| 首次明置 | showCharacterAfter | juyi 检查 toShow，拒绝也消耗首次机会。先卜算摸牌，后查主将及全场势力，已有野心家不再得标记。 |
| 连续用牌 | useCard | zhuliu 仅统计本人回合。切换类别或使用回复牌打断计数，第二张伤害牌或第三张非伤害非回复牌结算后归零。 |
| 最少手牌 | phaseUseBegin → phaseUseEnd | qingzhong 在原阶段登记，结束时重新比较。自己并列最少时可点自己，不交换。 |
| 座次连续 | phaseUse | duyun 允许首尾相邻，先确定全部交牌再依次交给邻座。仅同势力收到且仍持有原牌者有使用机会。 |
| 移出游戏 | useCardAfter、useCard2、useCardToTarget | hengzi、lishang、jiejun 复用 diaohulishan，当前回合及濒死角色不可移出。劫君排除本次指定，之后再成为锦囊目标才解除下个准备阶段的暗置义务。 |
| 每轮限两次 | phaseJieshuBegin → roundStart | raoxi 检查本回合失牌史，发动时记次，额外回合不清除。 |
| 重铸与副类别 | phaseUse | xingzhu 转化与重铸共享同副类别次数，recast 不视为使用勠力同心。 |
| 非传导属性伤害 | damageBegin3 | zhongshi 先检查属性、notLink 和自身横置，再依次重置队友，即使没有横置队友也加一点伤害。未横置或受到传导伤害时不触发。 |
| 助战 | yingbianZhuzhanBegin → yingbianZhuzhanAfter | jiezhao 置顶后结算助战，仅本人助战锦囊可更换。按使用者合法性过滤原目标，选完才取消原牌。 |

## 汉晋《应变篇》快速导览

### 应变

在《应变篇》中，部分游戏牌的牌面带有特殊标记，标识此牌为“应变牌”。

当一名角色使用应变牌时，检测其是否符合该牌的应变条件，符合则强制触发应变效果：

| 应变条件 | 说明 |
| --- | --- |
| 富甲 | 手牌最多 |
| 残躯 | 体力值为1 |
| 助战 | 同时询问除使用者和目标外的角色是否弃置一张同类别手牌，终止询问并视为符合应变条件 |
| 孤军 | 若你已确定势力且势力角色数为1 |
| 空巢 | 没有手牌 |

有关应变效果的特例：

1. “目标+1/−1”的应变效果可以不执行。
2. “无视次数”的应变效果建议绕过预检测。

### 冰冻伤害

一种新的属性伤害，与火焰伤害和雷电伤害一样可被传导。

当你对一名角色造成非传导的冰冻伤害时，你可以防止此伤害，然后依次弃置其两张牌。（类似【寒冰剑】）

### 卜算X

一种新的能力关键字，即观看牌堆顶的X张牌，将其中任意张以任意顺序置于牌堆顶，其余以任意顺序置于牌堆底。（类似诸葛亮的“观星”）

## 晋标准包结算

[晋标准技能](../apps/core/mode/guozhan/src/skill/character/jinStandard.js) 使用独立前缀 `gz_hanjin_jin_`。编号和版本见[核对表](./hanjin/晋势力标准包.md)。

| 时机 | 结算 |
| --- | --- |
| 出牌阶段开始与回合结束 | 司马师【泰然】在 phaseUseBegin 记录失去体力数与弃牌数，暂按 phaseEnd 逐次回复并摸牌。 |
| 使用应变牌 | 贾充【通法】在 useCard1 每次支付只可无视一个未满足条件。印刷条目走 yingbian，附加条目在 useCard2 变更目标前逐项检查。 |
| 本回合用牌 | 张华【风物】统计本回合所有角色实际使用的牌。仅打出不计。 |
| 指定后持续生效 | 王濬【克清】在 useCard、respond 分别检查目标当前是否横置。以独立临时技能保留指定关系，来源死亡时清除。 |
| 回合内第二次使用 | 羊徽瑜【慈威】在 useCard 读取本回合 useCard 历史第二项。useCard2 完成应变增减目标后，将选定目标加入 excluded。纯打出走 respond。 |
| 弃置操作者与批次 | 夏侯徽【宜室】从 loseAfter、loseAsyncAfter 读取 discarder。自弃可从 discard 父事件还原操作者。getlx 为 false 的子事件留给批次统一处理。两次获得前分别复查弃牌堆位置。 |
| 本次使用造成伤害 | 【柔克】【乘流】【前驱】在使用结束后按 damage 历史匹配用牌父事件和牌对象，包含已死亡者的伤害记录。见 [damageBy](../apps/core/mode/guozhan/src/skill/character/jinStandard.js)。 |
| 技能随将牌失去 | 【扼绝】按将牌 ID 保存失技。明置时在 [player.js](../apps/core/mode/guozhan/src/patch/player.js) 复核来源，交换时由 [generalSwap.js](../apps/core/mode/guozhan/src/generalSwap.js) 转移。 |

## 伤害和用牌

| 文案 | 引擎时机 | 参考与边界 |
| --- | --- | --- |
| 受到伤害时，防止伤害 | damageBegin4，调用 trigger.cancel() | 吾彦 gz_bc_pingjiang、徐庶 gz_bc_xibie。此时本次伤害尚未记入 damage 历史，致命伤害比较 num 与当前 hp |
| 受到伤害后 | player 的 damageEnd | 卫兹 gz_bc_liejie。无来源时单独处理，失去体力不触发 |
| 造成伤害后 | source 的 damageSource | 孟达 gz_bc_liangfan_gain 追溯使用事件与实体牌。单次多点伤害只记一次 |
| 死亡后 | global 的 dieAfter | 谯周 gz_bc_jiguo、傅嘏 gz_bc_huanchao。死亡者为 player，伤害来源可能不存在 |
| 指定目标后 | player 的 useCardToPlayered | 王基 gz_bc_qizhi 用 isFirstTarget 将多目标牌计一次 |
| 成为目标后 | target 的 useCardToTargeted | 傅嘏 gz_bc_daxian 检查锦囊，严白虎 gz_bc_yijili 检查红色与唯一目标 |
| 无视条件应变 | useCard1 设置 forceYingbian | 刘渊 gz_bc_yueyuan 在 yingbian 事件前修改本次用牌，零目标时跳过后续 |
| 此牌结算后 | useCardAfter | 吴景 gz_bc_heji 检查原牌是否转化。多结算一次则增加父 useCard 的 effectCount，见寄篱 |
| 不能被响应 | useCard 的 directHit | 于夫罗 gz_bc_xiaoshi 只加入符合条件的目标，刘琦 gz_bc_wenji_hit 对问计牌加入全部角色 |
| 置于武将牌上 | addToExpansion 和 getExpansions | 张世平与苏双 gz_bc_zilei 以技能 ID 标记赀，取回时排除本次放入的牌 |
| 距离为一 | globalDistance | 董昭 gz_bc_daoyun_distance 单向生效，严白虎 gz_bc_zhidao_focus 和 reverse 双向生效 |

[不臣上技能实现](../apps/core/mode/guozhan/src/skill/character/buchen.js) · [势力锦囊](../apps/core/card/buchen.js) · [国战牌包](../apps/core/card/guozhan.js) · [场景回归](../tests/guozhan/skills/buchen.test.mjs)

## 不臣·下结算边界

[技能实现](../apps/core/mode/guozhan/src/skill/character/buchenXia.js)的短名统一加 gz_bc_ 前缀注册。[场景回归](../tests/guozhan/skills/buchenXia.test.mjs)覆盖部分边界。

| 术语 | 时机 | 顺序与边界 |
| --- | --- | --- |
| 剩余杀次数 | useCardAfter → phaseJieshuBegin | xuelu 自己回合使用锦囊后增加次数，红色基本牌另摸一张。结束阶段用 getCardUsable 扣除已用次数，不足一次不拆牌。 |
| 取消目标 | useCardToTarget | juyi_shu 对每个合格目标单独加入 excluded，再出杀或失去体力，多目标牌其他目标照常结算。 |
| 处于阵法 | useCard、phaseUseBegin | yingshou、jixian 判断队列、围攻或被围攻。应绶仅奖励同阵同势力者首杀，阵外红桃锦囊改名。 |
| 被响应过 | phaseJieshuBegin | zhongyi 追溯本回合 useCard 和 respond 的 respondTo，按伤害牌名去重。先失去体力，只有此次转化造成伤害才回复。 |
| 应变已触发 | useCardAfter | hefu 检查 card.yingbian，只有标签不算。每回合一次，使用者为本人时摸两次。 |
| 暗置后禁止明置 | damageEnd → phaseAfter | yongyi 先由目标选项，再由拥有者指定槽位。通过 guozhanRevealEnabled 限制这张武将牌，另一张不受影响。 |
| 至少与不足全选 | phaseUseBegin | baolie 检查他人攻击范围，候选不超过体力时全选。对方体力等于自己也无距离次数限制。 |
| 多目标结算后 | useCardAfter | chenglve 先摸再查本人伤害史，只有同一张牌造成伤害才可给阴阳鱼。 |
| 摸牌阶段状态 | phaseDrawBegin1 → phaseDrawBegin2 | zhangding 并列最多也计一项，三项均没有才跳阶段。加三不单独明置武将，不改固定摸牌数。 |
| 额外阶段 | phaseUseEnd | guanwei 仅统计同一阶段。至少两次同花色，成本同花色按摸牌、出牌顺序插入，不另开回合。 |
| 无视防止与减伤 | damageBegin1 | gongqing 仅约束本次伤害。防伤技能仍可支付成本、横置，伤害可增不可减。失去体力不是伤害。 |
| 复原武将牌 | damageBegin4 | zhongjue 横置或叠置时先弃牌再减伤，随后无手牌或一点体力时解除横置和叠置。 |
| 上一张非装备牌 | useCardToPlayered | shujian 跳过装备，仅按首个指定目标事件比较两组目标。第三次成功发动才允许交三张牌回复。 |
| 军令 | phaseJieshuBegin → useCardToTarget | bingjie 本人执行后保存军令与指定对象，直到下回合开始，每回合首次成为他人伤害牌目标时询问，拒绝则取消该目标。 |
| 币与等量目标 | loseAfter、loseAsyncAfter → phaseJieshuBegin | liuzhuan 仅收仍在弃牌堆的方片弃牌。先移去全部币，合法人数不足时不使用无中生有。 |
| 弃装备后视为使用 | phaseZhunbeiBegin | xishe 先弃装备再虚拟出杀，体力严格大于目标时不可响应。击杀后备选及新副将保持隐藏。 |
