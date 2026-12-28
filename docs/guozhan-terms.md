# 国战技能术语表

按新增技能逐步补充。表内武将均指国战版本。用技能 ID 在对应文件内定位，增补时写明事件角色、时机、计数范围与容易混淆的边界。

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
| 轮次技 | round 为 1 | 谯周 gz_bc_huiming 每轮一次。额外回合不单独重置 |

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
