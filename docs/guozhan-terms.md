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
