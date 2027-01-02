# 主技能逐项依据

[判级口径与复跑](README.md) · 源码链接固定到审查提交。各行倒数第二栏是复核条件，不代表发生过错误。

## guozhan_default

| 武将与技能 | 实现 | 评级 | 各步及理由 | 对照条件 | 问题 |
|---|---|---|---|---|---|
| 曹操 · 奸雄 | [gz_jianxiong](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L31-L62) | L1 | L1 受伤默认摸。L1 弃换只比首伤害牌和弃牌价值阈值6 | 多实体伤害 | [SR-047](issues.md#sr-047) |
| 司马懿 · 狼顾 | [gz_langgu](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L1209-L1223) | L2 | L2 敌或负装才取，拆友负装例外 | 负装可助友 |  |
| 司马懿 · 鹰视 | [gz_guicai](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L1224-L1227) | L2 | L2 继承鬼才按判值差、态度扣材料价值 | 改判代价高 |  |
| 司马懿 · 应期 | [gz_yingqi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L1228-L1231) | N/A | N/A 初始上限由配将组合计算，换将不重结 | 双势力配将 |  |
| 夏侯惇 · 刚烈 | [gz_ganglie](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L65-L116) | L1 | L1 非正态度判报复，未知也可能中招 | 来源卖血 | [SR-048](issues.md#sr-048) |
| 夏侯惇 · 持重 | [gz_chizhong](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L118-L144) | L1 | L1 超量按8减价值交。L1 按态度挑接收者 | 无接收友 |  |
| 张辽 · 突袭 | [gz_tuxi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L147-L230) | L1 | L2 按原摸牌数限人，屯田用态度十分之一，其余用1减态度，得牌后扣摸数。L1 所得无桃和无中即展示，未比较剩余杀次数和失去响应的成本 | 末闪可防致死 | [SR-018](issues.md#sr-018) |
| 许褚 · 裸衣 | [gz_luoyi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L233-L314) | L2 | L2 另有可用杀决斗才低价弃 | 弃后无杀 |  |
| 郭嘉 · 轻辎 | [gz_qingzi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L1232-L1260) | L2 | L2 优先负装伤狮，避残友防具。L2 拆后临授神速 | 伤狮可拆 |  |
| 郭嘉 · 遗计 | [gz_yiji](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L317-L454) | L1 | L1 按张拆分。L2 负牌给敌，正牌偏少手友 | 顶牌为毒 |  |
| 甄宓 · 洛神 | [luoshen](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/character/standard/skill.js#L756-L800) | L1 | L1 黑判默认续判，红停 | 改判可控 |  |
| 甄宓 · 倾国 | [qingguo](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/character/standard/skill.js#L801-L863) | L1 | L1 黑牌转闪同分，持有估值另按数量衰减 | 低值黑牌足够 |  |
| 夏侯渊 · 神速 | [gz_shensu](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L457-L518) | L2 | L2 继承神速一，手牌超过二才按杀效选人跳判摸。L2 继承神速二，有有效出牌时保阶段，否则估装备费和杀效。L2 弃牌前须有弃牌压力且体力高于目标，按攻击分失血出杀 | 跳判可避乐 | [SR-061](issues.md#sr-061)、[SR-062](issues.md#sr-062) |
| 夏侯渊 · 设变 | [gz_shebian](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L1261-L1271) | L2 | L2 失血委托moveCard择来源落点 | 无有益落点 |  |
| 张郃 · 巧变 | [gz_qiaobian](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L521-L647) | L2 | L3 判区、可偷人数、友判和溢出分阶段弃。L2 按态度偷或委托移牌 | 跳出牌丢斩杀 |  |
| 徐晃 · 断粮 | [gz_duanliang](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L650-L718) | L1 | L2 低值黑牌断少手。L1 补摸按态度 | 友已断粮 |  |
| 徐晃 · 长驱 | [gz_changqu](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L719-L727) | N/A | N/A 本回合伤害历史自动改距离 | 先伤后距 |  |
| 曹仁 · 伪溃 | [gz_weikui](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L1272-L1326) | L0 | L2 用已知闪、血线及伤害效果定人，失血后重验双方在场。L0 看牌无闪时强选弃一，明牌按钮默认同分 | 明示有闪 | [SR-019](issues.md#sr-019) |
| 曹仁 · 励战 | [gz_lizhan](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L1327-L1339) | L1 | L1 伤者只取正态度 | 受伤禁获 |  |
| 典韦 · 强袭 | [gz_qiangxi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L790-L848) | L2 | L2 低价武器优先，损血分支受血线与伤害效果约束 | 武器撑射程 |  |
| 荀彧 · 驱虎 | [gz_quhu](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L852-L948) | L2 | L3 先看拼点上限及可伤范围。L2 赢后重选避免危血自伤 | 拼败反杀 |  |
| 荀彧 · 节命 | [gz_jieming](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L950-L1021) | L2 | L2 友方按补至上限缺口 | 友手已满 |  |
| 曹丕 · 行殇 | [gz_xingshang](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L1025-L1040) | L1 | L1 死者有牌收、无牌疗，默认接受 | 无牌且满血 |  |
| 曹丕 · 放逐 | [gz_fangzhu](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L1042-L1141) | L1 | L2 排已叠置者，失血达到三点时即使有敌也拒绝，否则看威胁。L1 目标摸二再选弃四，按6减单价，翻回后才核名字总长是否超过七 | 翻面后弃四可死 | [SR-010](issues.md#sr-010)、[SR-063](issues.md#sr-063) |
| 乐进 · 骁果 | [gz_xiaoguo](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L1145-L1207) | L1 | L2 装备差与伤害筛发动。L1 基本牌按倒数累选 | 拆伤狮 |  |
| 刘备 · 仁德 | [gz_rende](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L1343-L1479) | L1 | L1 原少手分支仍保留。若末张杀无可获益自用目标，且紧接的公开友方能获牌、出牌并攻击敌人，则允许交杀。L2 选人复核同一交杀条件，翻面、有乐或无射程不触发加分。其他局面继续按禁获和手牌数选择。L2 交后跨过第二张，按当时可用基本牌的使用价值选牌再选目标 | 翻面队友 | [SR-005](issues.md#sr-005) |
| 关羽 · 武圣 | [gz_wusheng](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L1483-L1547) | L1 | L1 原主动选材为 5 减价值。本人回合已出杀、体力超过一且一血敌可合法追击时，复核公开防御、反制与局势，允许用红闪补杀。响应保留原评分。L1 红桃杀造成伤害后核单目标、有装备和水淹合法性，默认追击 | 唯一防闪 | [SR-004](issues.md#sr-004)、[SR-059](issues.md#sr-059) |
| 张飞 · 咆哮 | [gz_paoxiao](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L1565-L1610) | N/A | N/A 无限杀且第二杀自动摸 | 第二杀被防 |  |
| 诸葛亮 · 观星 | [gz_guanxing](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L2313-L2382) | L3 | L3 判定花色预留、跳摸与明下家联排，全底再排 | 插摸截断 |  |
| 诸葛亮 · 空城 | [gz_kongcheng](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L1614-L1659) | N/A | N/A 空手开盾摸时清，强制拦杀决斗 | 下次摸前得牌 |  |
| 赵云 · 龙胆 | [gz_longdan](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L1663-L1793) | L1 | L1 四种转牌材料恒1，闪转杀略提前 | 最后救桃 |  |
| 赵云 · 突阵 | [gz_tuzhen](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L1794-L1816) | L1 | L1 红牌抵消后按负态度伤第三人 | 第三人受伤获益 |  |
| 马超、韩遂 · 马术 | [gz_mashu](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L1916-L1924) | N/A | N/A 持有者计算距离减一 | 距离已一 |  |
| 马超 · 铁骑 | [gz_tieji](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L1820-L1913) | L3 | L3 敌杀封卖血将。L3 弃同花色看余闪、桃与残血 | 禁闪仍能无效化 |  |
| 黄月英 · 集智 | [gz_jizhi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L1942-L1957) | L1 | L1 实体锦囊默认摸 | 转化锦囊 |  |
| 黄月英 · 藏机 | [gz_cangji](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L2383-L2401) | L0 | L1 默认防止非马移动。L0 多件非马选择按钮等分 | 自弃伤狮 | [SR-020](issues.md#sr-020) |
| 黄忠 · 烈勇 | [gz_liegong](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L1961-L2005) | L1 | L1 可能有闪选直击否则加伤 | 已直击 |  |
| 魏延 · 狂骨 | [gz_kuanggu](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L2009-L2075) | L3 | L3 比较回复和换项后可用杀 | 同项能救命 |  |
| 庞统 · 连环 | [gz_lianhuan](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L2079-L2206) | L2 | L2 低值梅花按铁索效果选人，无目标可重铸 | 梅花可重铸 |  |
| 庞统 · 涅槃 | [gz_niepan](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L2208-L2274) | L2 | L2 濒死救援高分，清区复原 | 可正常获救 |  |
| 卧龙 · 火计 | [huoji](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/character/shenhua/skill.js#L6445-L6469) | L1 | L1 按价值双阈转火攻 | 少花色无跟弃 |  |
| 卧龙 · 八阵 | [bazhen](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/character/shenhua/skill.js#L6470-L6481) | L2 | L2 无甲继承八卦，先验忽甲，再用响应评分决定判闪 | 忽甲 |  |
| 卧龙 · 看破 | [gz_kanpo](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L2402-L2406) | L1 | L2 继承黑牌扣价值无懈。L1 抵消后看他人手 | 黑牌仅救援 |  |
| 刘禅 · 享乐 | [xiangle](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/character/shenhua/skill.js#L3930-L3993) | L2 | L2 用杀方按效果付低值基本 | 友杀有益 |  |
| 刘禅 · 放权 | [gz_fangquan](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L2429-L2433) | L1 | L3 血手与队友价值决定跳出牌。L1 低价弃。L2 重选避乐按威胁 | 乐未解 |  |
| 孟获 · 祸首 | [gz_huoshou](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L2434-L2451) | N/A | N/A 南蛮免疫和来源改写 | 自用南蛮 |  |
| 孟获 · 再起 | [gz_zaiqi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L2453-L2474) | L1 | L1 红弃上限按态度选。L1 受益者看交情回血或摸 | 满血改摸 |  |
| 祝融 · 巨象 | [juxiang](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/character/shenhua/skill.js#L5456-L5472) | N/A | N/A 南蛮免疫并回收实体 | 虚拟无实体 |  |
| 祝融 · 烈刃 | [lieren](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/character/shenhua/skill.js#L5500-L5520) | L1 | L1 敌且手超一才拼，胜后引擎取牌 | 低点拼败 |  |
| 甘夫人 · 淑慎 | [gz_shushen](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L2278-L2312) | L2 | L2 摸牌效果偏空手。L2 伤友按恢复效果改选 | 伤友急救 |  |
| 甘夫人 · 神智 | [shenzhi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/character/sp/skill.js#L39550-L39585) | L2 | L2 够数且避高值回复牌才全弃 | 有桃 |  |
| 孙权 · 制衡 | [gz_zhiheng](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L2477-L2524) | L1 | L1 继承价值筛弃，清手另摸未联算 | 清手可多摸 |  |
| 甘宁 · 奇袭 | [qixi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/character/standard/skill.js#L1520-L1539) | L1 | L1 黑牌4减价转拆 | 拆友乐 |  |
| 吕蒙 · 克己 | [gz_keji](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L2528-L2553) | N/A | N/A 颜色历史自动加手限 | 未用牌 |  |
| 吕蒙 · 谋断 | [gz_mouduan](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L2555-L2571) | L1 | L2 移牌委托引擎。L1 双达标授涉猎按价值分花色 | 已有涉猎 |  |
| 黄盖 · 苦肉 | [gz_kurou](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L2575-L2611) | L1 | L2 依血手失血。L1 低价交正态度 | 一血自损 |  |
| 黄盖 · 诈降 | [gz_zhaxiang](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L2891-L2917) | N/A | N/A 失血抽三并改杀次数距离 | 回合外失血 |  |
| 周瑜 · 英姿 | [gz_yingzi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L2918-L2932) | N/A | N/A 多摸和手限自动 | 固定摸数 |  |
| 周瑜 · 反间 | [gz_fanjian](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L2933-L2963) | L1 | L1 避桃送低价，目标负分未估花色 | 目标已知花色 | [SR-049](issues.md#sr-049) |
| 大乔 · 国色 | [gz_guose](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L2964-L3002) | L1 | L2 友乐紧急时提拆序。L1 转乐负分，拆判偏乐 | 危友乐 |  |
| 大乔 · 流离 | [liuli](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/character/standard/skill.js#L1686-L1779) | L2 | L2 低用处牌转杀，按态度和自保阈值选人 | 转给残友 |  |
| 陆逊 · 谦逊 | [gz_qianxun](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L2615-L2635) | N/A | N/A 首次锦囊有替代目标自动取消 | 所有合法目标均选 |  |
| 陆逊 · 度势 | [gz_duoshi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L2636-L2698) | L1 | L1 低价缺色转牌。L3 按阵列效果与红牌上界选人，再由本人核费 | 小势力无红 |  |
| 孙尚香 · 结姻 | [gz_jieyin](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L3003-L3049) | L2 | L2 比较男友血差及装备净值，保桃 | 同血只置装 |  |
| 孙尚香 · 枭姬 | [gz_xiaoji](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L2701-L2715) | L1 | L1 继承频发，回合内外分摸 | 回合外失装 |  |
| 孙坚 · 英魂 | [yinghun](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/character/shenhua/skill.js#L5947-L6044) | L2 | L2 失血量与态度定人及摸弃方向 | 一血差 |  |
| 小乔 · 天香 | [gz_tianxiang](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L2718-L2820) | L1 | L2 10减价值付红桃，转移考虑伤害效果、伤友缺血与自身一血。L1 先取消原伤并弃牌，再过滤本轮已用项，控制取剩余首项 | 伤害收益敌 | [SR-013](issues.md#sr-013) |
| 小乔 · 红颜 | [gz_hongyan](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L2821-L2829) | N/A | N/A 黑桃自动改花色 | 红桃限制 |  |
| 太史慈 · 天义 | [tianyi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/character/shenhua/skill.js#L7069-L7131) | L2 | L2 大点非杀提前拼，败禁杀 | 无余杀 |  |
| 太史慈 · 酣战 | [gz_hanzhan](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L2832-L2850) | L1 | L1 默认收最高杀 | 拼点牌离区 |  |
| 周泰 · 不屈 | [gz_buqu](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L3050-L3085) | L2 | L2 强制置创优先不重色再扣价值 | 四创重色 |  |
| 周泰 · 奋激 | [gz_fenji](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L3086-L3125) | L2 | L2 血超一才助曾空手友 | 只剩一血 |  |
| 鲁肃 · 好施 | [gz_haoshi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L3126-L3129) | L1 | L2 继承预看最少手友。L1 强制半手默认择牌按态度择人 | 强给敌 |  |
| 鲁肃 · 缔盟 | [gz_dimeng](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L3130-L3156) | L1 | L3 手差规划弃牌和交换。L1 不增者态度和决定授技 | 放弃授敌 |  |
| 张昭 · 直谏 | [gz_zhijian](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L3157-L3179) | L2 | L2 危血留甲，手装优先给友 | 手装与场装不同 |  |
| 张昭 · 固政 | [gz_guzheng](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L3180-L3204) | L1 | L1 还自身低价。L1 余取高价至三 | 友可即用桃 |  |
| 丁奉 · 短兵 | [gz_duanbing](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L2853-L2889) | L2 | L2 继承按杀效果追加，近距双闪读已知牌 | 两闪明示 |  |
| 丁奉 · 奋迅 | [fenxun](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/character/sp/skill.js#L32278-L32335) | L3 | L3 检查余杀、近敌及致死再付费缩距 | 原已近敌 |  |
| 华佗 · 除疠 | [new_chuli](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/rest.js#L15516-L15584) | L2 | L2 黑桃补摸调费用，异势力多拆 | 黑桃返摸 |  |
| 华佗 · 济世 | [gz_qun_jishi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/qun.js#L19-L29) | L1 | L1 红牌按15减价交濒死救援 | 只剩红桃 |  |
| 吕布 · 无双 | [wushuang](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/character/standard/skill.js#L1985-L1993) | N/A | N/A 主技能无选择，子技写双响应参数。直击标签另按对手实际闪杀数分支，见 SR-002/003 | 公开双闪 | [SR-002](issues.md#sr-002)、[SR-003](issues.md#sr-003) |
| 吕布 · 虓猛 | [gz_qun_xiaomeng](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/qun.js#L30-L57) | L2 | L2 当前回合者按自身决斗效果追加 | 当前方不同 |  |
| 貂蝉 · 离间 | [lijian](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/character/standard/skill.js#L2110-L2157) | L2 | L2 低价弃按决斗效果配两男 | 决斗顺序反转 |  |
| 貂蝉 · 闭月 | [rebiyue](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/character/refresh/skill.js#L15866-L15874) | L1 | L1 结束默认摸，空手翻倍 | 空手摸二 |  |
| 袁绍 · 乱击 | [gz_luanji](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L3299-L3401) | L2 | L2 合计万箭效果符号再付两牌，同势力响应自动摸 | 队友无闪 |  |
| 颜良文丑 · 双雄 | [gz_qun_shuangxiong](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/qun.js#L58-L106) | L1 | L2 核异色非桃和决斗目标。L1 低价转牌，末收伤害牌 | 异色仅桃 |  |
| 贾诩 · 完杀 | [gz_qun_wansha](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/qun.js#L107-L128) | N/A | N/A 濒死用桃限制自动 | 濒死自救 |  |
| 贾诩 · 乱武 | [luanwu](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/character/shenhua/skill.js#L6286-L6383) | L2 | L3 限定按全场态度。L2 各家比较最近杀与掉血 | 近邻皆友 |  |
| 贾诩 · 帷幕 | [gz_weimu](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L3434-L3476) | N/A | N/A 黑锦囊自动取消，暗将另看明置 | 黑锦有益 |  |
| 庞德 · 马术 | [gz_pd_mashu](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L1936-L1939) | N/A | N/A 继承马术减距 | 已有减距 |  |
| 庞德 · 猛撼 | [gz_qun_menghan](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/qun.js#L129-L145) | L1 | L1 对敌杀即拆，未区分基本返杀 | 敌缺杀 |  |
| 张角 · 雷击 | [releiji](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/character/shenhua/skill.js#L7479-L7590) | L2 | L2 按雷伤效果选判定对象 | 可改判 |  |
| 张角 · 鬼道 | [guidao](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/character/shenhua/skill.js#L8699-L8763) | L2 | L2 判值差按态度翻向再扣黑牌 | 友判原已好 |  |
| 蔡琰 · 悲歌 | [gz_qun_beige](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/qun.js#L146-L156) | L2 | L2 继承友受敌杀才低费弃判 | 来源已叠置 |  |
| 蔡琰 · 断肠 | [gz_duanchang](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L3480-L3572) | L2 | L2 移除代价差按态度选槽，同价随机 | 双槽同价 |  |
| 马腾 · 马术 | [gz_mt_mashu](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L1931-L1934) | N/A | N/A 继承马术距离 | 距离溢出 |  |
| 马腾 · 雄异 | [xiongyi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/character/sp/skill.js#L39421-L39490) | L2 | L2 血手紧急或过早期无暗将发动，国战按小势力疗 | 早期危血 | [SR-050](issues.md#sr-050) |
| 纪灵 · 双刃 | [gz_qun_shuangren](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/qun.js#L157-L198) | L1 | L1 非桃大于一点即倾向拼敌。L2 赢后按攻击分追加 | 满手小点 |  |
| 田丰 · 死谏 | [gz_qun_sijian](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/qun.js#L199-L215) | L1 | L1 空手或一血按负态度拆 | 一血触发 |  |
| 田丰 · 随势 | [gz_suishi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L3609-L3652) | L1 | L1 友亡有牌默认同意全弃 | 弃牌免死 | [SR-015](issues.md#sr-015) |
| 潘凤 · 狂斧 | [gz_qun_kuangfu](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/qun.js#L216-L246) | L3 | L3 先估命中与奖惩，护濒危友甲再无距杀 | 代价是友甲 |  |
| 邹氏 · 祸水 | [gz_qun_huoshui](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/qun.js#L247-L279) | L0 | L1 低价黑牌压敌。L0 双明槽位走默认控制 | 双槽价值反转 | [SR-029](issues.md#sr-029) |
| 邹氏 · 倾城 | [gz_qun_qingcheng](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/qun.js#L280-L297) | L2 | L2 等手且无桃高值才换 | 等手藏桃 |  |
| 韩遂 · 骁逆 | [gz_qun_xiaoni](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/qun.js#L298-L322) | L1 | L2 按杀效果群攻。L1 重查未伤者按敌意拆 | 无未伤者 |  |

## guozhan_han

| 武将与技能 | 实现 | 评级 | 各步及理由 | 对照条件 | 问题 |
|---|---|---|---|---|---|
| 刘协 · 天命 | [gz_han_tianming](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/han.js#L317-L330) | L2 | L2 非桃闪够弃才换，实际强弃委托 | 空手 |  |
| 刘协 · 密诏 | [gz_han_mizhao](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/han.js#L331-L388) | L3 | L3 势力定量保防，已知点与风险配对，交后验可拼 | 受赠者无法拼 |  |
| 刘辩 · 诗怨 | [gz_han_shiyuan](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/han.js#L389-L403) | L1 | L1 体力分档默认摸 | 同档第二次 |  |
| 刘辩 · 毒逝 | [gz_han_dushi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/han.js#L404-L426) | N/A | N/A 禁桃且死后自动传递 | 他救禁桃 |  |
| 张让 · 滔乱 | [gz_han_taoluan](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/han.js#L427-L498) | L0 | L0 暗槽可亮且虚拟牌合法才出现，按钮无专用评分，使用即亮。L1 结束按负态度选至多三人，受选者默认交牌。L0 红牌多于黑牌时暗将槽位按默认顺序 | 无可暗槽 | [SR-031](issues.md#sr-031)、[SR-032](issues.md#sr-032) |
| 何进 · 谋诛 | [gz_han_mouzhu](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/han.js#L499-L515) | L0 | L1 负分索手。L0 反击杀决斗默认首项 | 反击会打友 | [SR-022](issues.md#sr-022) |
| 何进 · 构难 | [gz_han_gounan](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/han.js#L516-L539) | N/A | N/A 普通杀伤害标记自动传 | 属性杀不加 |  |
| 王允 · 连计 | [gz_han_lianji](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/han.js#L540-L593) | L3 | L3 保单闪，结合支援缺口、后续决斗决定送牌加伤 | 送闪救急 |  |
| 王允 · 定著 | [gz_han_dingzhu](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/han.js#L594-L626) | L3 | L3 副将按得牌史与已知杀估双方决斗 | 非副将 |  |
| 王荣 · 敏思 | [gz_han_minsi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/han.js#L627-L663) | L1 | L1 筛可凑十三组合，发动收益常量 | 十三单牌 |  |
| 王荣 · 追德 | [gz_han_zhuide](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/han.js#L664-L690) | L1 | L1 红桃交友用引擎双选，受赠者再按合法和弃 | 无友 |  |
| 伏皇后 · 惴恐 | [gz_han_zhukong](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/han.js#L691-L715) | L2 | L2 伤时非友且有七点非桃才冒险 | 已伤仅小点 |  |
| 伏皇后 · 求援 | [gz_han_qiuyuan](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/han.js#L716-L758) | L3 | L3 看直击与所需闪，筛能挡友或高威胁敌 | 直击不能代挡 |  |
| 伏完 · 谋溃 | [gz_han_moukui](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/han.js#L759-L795) | L0 | L1 首次指定时按负态度挑一名原杀目标。L0 有可拆牌才开放另两项，默认只摸，双选才挂被闪后反拆 | 必中无反拆 | [SR-014](issues.md#sr-014) |
| 董承 · 承诏 | [gz_han_chengzhao](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/han.js#L796-L825) | L1 | L1 七点门槛拼敌，胜后忽甲杀 | 一血拼败 |  |
| 唐姬 · 哀舞 | [gz_han_aiwu](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/han.js#L826-L867) | L3 | L3 双向预算补足三张，避桃无懈 | 伙伴预算不足 |  |
| 唐姬 · 诀别 | [gz_han_juebie](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/han.js#L868-L892) | L0 | L1 亡者按态度择友。L0 遗牌与摸三默认 | 遗牌含救命牌 | [SR-021](issues.md#sr-021) |
| 蔡邕 · 铸典 | [gz_han_zhudian](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/han.js#L893-L917) | L1 | L3 保唯一响应与博通组合。L1 黑牌默认展示 | 唯一对应牌 |  |
| 蔡邕 · 博通 | [gz_han_botong](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/han.js#L918-L1015) | L1 | L3 缺牌救援与溢出定转化，按套选材。L1 余牌给友 | 可直接用实体 |  |
| 皇甫嵩 · 奋钺 | [gz_han_fenyue](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/han.js#L1016-L1077) | L1 | L3 点数预估和后手直击定拼。L1 败后按血线 | 低点赢有火杀 |  |
| 刘宠 · 劲弩 | [gz_han_jinnu](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/han.js#L1078-L1091) | L2 | L2 阶段序列达标后引擎无距择杀 | 末两均杀 |  |
| 刘宠 · 威屯 | [gz_han_weitun](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/han.js#L1092-L1115) | L1 | L1 最多手即按态度选群体受益 | 已有多数伤友 |  |
| 刘繇 · 戡难 | [gz_han_kannan](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/han.js#L1181-L1239) | L2 | L3 按已知点、逆拒与余杀选拼。L2 赢家核反伤再收 | 友拼可故意输 |  |
| 刘繇 · 逆拒 | [gz_han_niju](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/han.js#L1240-L1276) | N/A | N/A 拼负计次摸并自动加点 | 平点 |  |
| 蹇硕 · 集兵 | [gz_han_jibing](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/han.js#L1277-L1306) | L2 | L2 血桃兜底，否则估可伤数压杀次数 | 伤害不足会死 |  |

## guozhan_hanjin_jin

| 武将与技能 | 实现 | 评级 | 各步及理由 | 对照条件 | 问题 |
|---|---|---|---|---|---|
| 司马炎 · 垂统 | [gz_hanjin_jin_chuitong](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/jinStandard.js#L118-L125) | L1 | L1 濒死移装按可装走选牌默认 | 空槽不足 |  |
| 司马炎 · 兴图 | [gz_hanjin_jin_xingtu](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/jinStandard.js#L126-L142) | L2 | L2 低价装救友，失败转摸 | 可救一血友 |  |
| 司马师 · 泰然 | [gz_hanjin_jin_tairan](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/jinStandard.js#L143-L162) | L1 | L1 血超二选失一点，弃牌引擎估值 | 多弃失守 |  |
| 司马师 · 夷灭 | [gz_hanjin_jin_yimie](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/jinStandard.js#L163-L172) | L1 | L1 限定翻倍只查敌意 | 已致死 | [SR-051](issues.md#sr-051) |
| 司马昭 · 昭然 | [gz_hanjin_jin_zhaoran](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/jinStandard.js#L173-L179) | L1 | L1 默认公开。L1 缺色后负态度拆否则摸 | 明手代价大 |  |
| 司马昭 · 挟征 | [gz_hanjin_jin_xiezheng](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/jinStandard.js#L200-L219) | L1 | L3 手盈和可杀性配两敌。L1 出杀者仅按材料价 | 受令者手少 |  |
| 贾充 · 通法 | [gz_hanjin_jin_tongfa](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/jinStandard.js#L220-L233) | L1 | L1 本人弃牌或队友交牌走默认估值，支付后 grantAdaptation 才排自然满足项，多项按首项 | 应变无正收益 | [SR-023](issues.md#sr-023) |
| 贾充 · 悖弑 | [gz_hanjin_jin_beishi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/jinStandard.js#L234-L254) | L1 | L3 避无益取消并查余杀。L1 回击委托自由用牌 | 取消后无反伤 |  |
| 羊祜 · 柔克 | [gz_hanjin_jin_rouke](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/jinStandard.js#L256-L272) | L1 | L1 首杀默认转冰。L2 未伤重置友横敌 | 敌藤甲 |  |
| 羊祜 · 顺流 | [gz_hanjin_jin_shunliu](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/jinStandard.js#L273-L285) | L1 | L1 属性伤默认连拆，未过滤横友 | 横者皆友 | [SR-012](issues.md#sr-012) |
| 王元姬 · 识人 | [gz_hanjin_jin_shiren](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/jinStandard.js#L286-L316) | L0 | L1 按敌意选，声明按持有数加随机。L0 揭牌按钮同分 | 单人单牌 | [SR-033](issues.md#sr-033) |
| 王元姬 · 恤下 | [gz_hanjin_jin_xuxia](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/jinStandard.js#L317-L326) | L2 | L2 少明友按血线扣保牌成本 | 对方禁获 |  |
| 夏侯徽 · 宜室 | [gz_hanjin_jin_yishi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/jinStandard.js#L327-L346) | L0 | L0 同势分赃先送后取均默认同分 | 受赠者将死 | [SR-034](issues.md#sr-034) |
| 夏侯徽 · 识度 | [gz_hanjin_jin_shiduo](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/jinStandard.js#L347-L358) | L1 | L2 大点低费且敌多两手才拼。L1 归半委托 | 拼点后无盈余 |  |
| 司马懿 · 权变 | [gz_hanjin_jin_quanbian](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/jinStandard.js#L359-L373) | L1 | L1 首花色默认封锁后引擎卜算 | 同色余桃 | [SR-052](issues.md#sr-052) |
| 司马懿 · 骤霆 | [gz_hanjin_jin_zhouting](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/jinStandard.js#L385-L399) | L1 | L1 恒正发动，逐顶强制用到断 | 顶牌无目标 |  |
| 司马懿 · 应期 | [gz_hanjin_jin_yingqi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/jinStandard.js#L400-L400) | N/A | N/A 初始上限由配将组合计算，换将不重结 | 双势力副将 |  |
| 张春华 · 伤逝 | [gz_hanjin_jin_shangshi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/jinStandard.js#L401-L415) | L1 | L1 能补即摸，否则强制低价牌冰杀 | 对方是友 | [SR-016](issues.md#sr-016) |
| 张春华 · 扼绝 | [gz_hanjin_jin_ejue](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/jinStandard.js#L416-L432) | L0 | L0 空手且有可失技能即进入默认发动，排装备和记录后按首项永久移技，确认失去才增伤 | 斩杀才值得失技 | [SR-006](issues.md#sr-006) |
| 张虎&乐綝 · 果毅 | [gz_hanjin_jin_guoyi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/jinStandard.js#L433-L457) | L0 | L2 保末防至多两张打敌。L0 对手选项默认。L2 混合后按伤害 | 单防不可弃 | [SR-035](issues.md#sr-035) |
| 羊徽瑜 · 慈威 | [gz_hanjin_jin_ciwei](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/jinStandard.js#L458-L473) | L3 | L3 按未排除目标汇总负效扣费，再逐目标反选 | 已排除目标 |  |
| 羊徽瑜 · 弘训 | [gz_hanjin_jin_hongxun](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/jinStandard.js#L474-L484) | N/A | N/A 同势结束伤横分别自动结算 | 友同时伤横 |  |
| 王濬 · 乘流 | [gz_hanjin_jin_chengliu](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/jinStandard.js#L485-L510) | L1 | L1 按实际伤者敌意横置 | 横置会传导 |  |
| 王濬 · 克清 | [gz_hanjin_jin_keqing](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/jinStandard.js#L511-L531) | L2 | L2 保旧横敌，只换更多牌者 | 旧敌仍强 |  |
| 文鸯 · 膂力 | [gz_hanjin_jin_lvli](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/jinStandard.js#L532-L545) | L2 | L2 按手血缺口、桃和可疗量决定全弃 | 弃手不能疗 |  |
| 文鸯 · 夺气 | [gz_hanjin_jin_duoqi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/jinStandard.js#L546-L553) | L1 | L1 空手窗口默认耗限定插回合 | 额外回合被跳 |  |
| 石苞 · 前驱 | [gz_hanjin_jin_qianqu](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/jinStandard.js#L554-L577) | L2 | L2 原生无距用杀，命中自动回收支援 | 目标已知闪 |  |
| 张华 · 复礼 | [gz_hanjin_jin_fuli](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/jinStandard.js#L578-L597) | L1 | L1 默认接受，按引擎选单牌未算封色 | 展示封桃色 | [SR-017](issues.md#sr-017) |
| 张华 · 风物 | [gz_hanjin_jin_fengwu](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/jinStandard.js#L605-L622) | L2 | L2 偏自己与多手友顺次用，四色自动奖 | 已满四色 |  |

## guozhan_zhen

| 武将与技能 | 实现 | 评级 | 各步及理由 | 对照条件 | 问题 |
|---|---|---|---|---|---|
| 曹洪 · 护援 | [fake_huyuan](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/zhen.js#L56-L138) | L2 | L2 6减价值选装，态度减三选空槽，再验能否置入。L3 装后依当前距离和过拆效果重选，其他技能仍可防止实际离区 | 唯一空栏在敌 |  |
| 曹洪 · 鹤翼 | [heyi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/zhen.js#L139-L158) | N/A | N/A 同队列距离自动加一 | 队列解散 |  |
| 姜维 · 挑衅 | [gz_hj_tiaoxin](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinZhen.js#L133-L165) | L3 | L3 累计挑衅人数比闪与血，未受伤再拆 | 挑两人闪不够 |  |
| 姜维 · 天覆 | [gz_hj_tianfu](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinZhen.js#L166-L174) | N/A | N/A 当前队列范围全加二 | 非队列回合 |  |
| 姜维 · 承志 | [gz_hj_chengzhi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinZhen.js#L183-L195) | L3 | L3 副位赋观星或加量，沿用判摸下家排序 | 主将已有观星 |  |
| 徐盛 · 疑城 | [gz_hj_yicheng](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinZhen.js#L308-L335) | L0 | L1 默认助摸。L0 装或延弃默认控制，用装失败转弃 | 新装负收益 | [SR-036](issues.md#sr-036) |
| 徐盛 · 破军 | [gz_hj_pojun](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinZhen.js#L336-L364) | L1 | L1 按引擎区域选牌扣置，末归手 | 扣判定帮助敌 |  |
| 蒋钦 · 尚义 | [gz_hj_shangyi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinZhen.js#L278-L307) | L2 | L2 按未知手将与敌意估查看收益，再按黑色筛拆 | 对方全已知 |  |
| 蒋钦 · 鸟翔 | [niaoxiang](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/zhen.js#L340-L376) | N/A | N/A 四人以上满足围攻时直接累加所需闪，缺全局声明对应实现 | 少于四人 | [SR-060](issues.md#sr-060) |
| 费祎 · 生息 | [gz_shengxi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/zhen.js#L161-L174) | L1 | L1 无伤结束默认摸二 | 有来源伤害 |  |
| 费祎 · 守成 | [gz_hj_shoucheng](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinZhen.js#L196-L221) | L1 | L1 同势空手默认补二强弃一 | 空手获益者 |  |
| 于吉 · 千幻 | [gz_hj_qianhuan](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinZhen.js#L365-L404) | L1 | L1 低价蓄幻。L2 效果负才耗幻拦单目标 | 有益单体 |  |
| 郭淮 · 精策 | [gz_hj_jingce](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinZhen.js#L45-L56) | L1 | L1 用打数达血默认摸，等值多摸 | 恰等体力 |  |
| 郭淮 · 疲攻 | [gz_hj_pigong](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinZhen.js#L57-L96) | L3 | L3 估敌手转移损失，不足优先低需求接收者 | 敌手不足 |  |
| 郭淮 · 屏御 | [gz_hj_pingyu](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinZhen.js#L97-L104) | L1 | L3 余闪、所需数和濒危留闪决定求援。L1 代闪走响应 | 直击不求援 |  |
| 徐荣 · 剽戮 | [gz_hj_piaolu](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinZhen.js#L405-L437) | L2 | L2 过滤防伤后比较双方马宝净益再拆 | 目标防增伤 |  |
| 徐荣 · 杀绝 | [gz_hj_shajue](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinZhen.js#L438-L450) | L1 | L1 负血默认取仍在区的伤害牌 | 体力恰零 |  |
| 杜预 · 三陈 | [gz_hj_sanchen](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinZhen.js#L451-L480) | L1 | L2 cycleTarget 给自己2分，友方按现有手数加权，排已用目标。L1 摸三后普通强弃三，未奖励凑齐三类。L1 弃齐三类后受益者恒选摸一，绕开复原次数与破竹增额 | 本阶段无余目标 | [SR-007](issues.md#sr-007) |
| 杜预 · 破竹 | [gz_hj_pozhu](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinZhen.js#L481-L499) | L2 | L2 低血保桃闪酒，按价值转出其不意 | 无复原次数 | [SR-007](issues.md#sr-007) |
| 杜预 · 武库 | [gz_hj_wuku](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinZhen.js#L500-L519) | L1 | L1 跟上张牌转宝，固定顺序 | 上张不可复制 |  |
| 马隆 · 锋械 | [gz_hj_fengxie](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinZhen.js#L520-L558) | L3 | L3 先己后敌算装备差和杀效，逐件重选再验队列 | 同栏冲突 |  |
| 马隆 · 锥形 | [gz_hj_zhuixing](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinZhen.js#L559-L573) | N/A | N/A 围攻方向自动增减伤 | 围攻已破 |  |
| 朱儁 · 摧破 | [gz_han_cuipo](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanExpansions.js#L60-L92) | L3 | L3 按下一牌序提权，避甲和已知闪 | 已知闪 |  |
| 朱儁 · 虎翼 | [gz_han_huyi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanExpansions.js#L93-L111) | L2 | L2 另一围攻者走原生杀响应 | 另一方无杀 |  |
| 卢植 · 用良 | [gz_han_yongliang](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanExpansions.js#L112-L137) | L2 | L2 避友与能明置者，按已知装和血线敕令 | 未明可亮 |  |
| 卢植 · 备寇 | [gz_han_beikou](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanExpansions.js#L138-L163) | L1 | L1 双明按态度选摸弃 | 友满手 |  |
| 卢植 · 修体 | [gz_han_xiuti](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanExpansions.js#L164-L177) | L1 | L1 按态度选未满手者 | 正好满手 |  |

## guozhan_shi

| 武将与技能 | 实现 | 评级 | 各步及理由 | 对照条件 | 问题 |
|---|---|---|---|---|---|
| 李典 · 恂恂 | [gz_hj_xunxun](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinShi.js#L190-L200) | L1 | L1 按己价排顶，回合外全留 | 只摸一张 |  |
| 李典 · 忘隙 | [wangxi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/character/refresh/skill.js#L17786-L17819) | L1 | L1 态度大于负三倾向同摸 | 强敌获牌 |  |
| 臧霸 · 横江 | [gz_hengjiang](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/shi.js#L7-L78) | L2 | L2 按装备罚限预测弃牌或补满再发动 | 友无弃压 |  |
| 马岱 · 马术 | [gz_md_mashu](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L1926-L1929) | N/A | N/A 继承马术减距 | 已可触及 |  |
| 马岱 · 潜袭 | [gz_hj_qianxi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinShi.js#L201-L244) | L3 | L3 有杀偏弃红，按手量和攻击压力封敌 | 近敌空手 |  |
| 糜夫人 · 闺秀 | [gz_hj_guixiu](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinShi.js#L245-L256) | N/A | N/A 明置或无伤结束自动摸 | 伤时明置 |  |
| 糜夫人 · 勇决 | [gz_hj_yongjue](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinShi.js#L257-L287) | L3 | L3 招募净益过移将损失才授友存嗣，杀桃按轮收 | 保命副将 |  |
| 孙策 · 激昂 | [jiang](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/character/shenhua/skill.js#L4423-L4463) | L1 | L1 红杀提序，决斗或红杀默认摸 | 多目标仅首次 |  |
| 孙策 · 鹰扬 | [yingyang](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/shi.js#L168-L243) | L1 | L1 按小点标志加减三 | 小点为胜 |  |
| 孙策 · 魂殇 | [gz_hj_hunshang](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinShi.js#L324-L342) | L2 | L2 一血授技，英魂按失血和可弃量分友敌 | 非一血 |  |
| 陈武董袭 · 断绁 | [gz_hj_duanxie](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinShi.js#L384-L392) | N/A | N/A 重置自动分回合摸 | 回合外重置 |  |
| 陈武董袭 · 奋命 | [gz_hj_fenming](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinShi.js#L343-L383) | L3 | L3 算全场拆收益和自横成本再选链接敌 | 已横友多 |  |
| 董卓 · 横征 | [hengzheng](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/character/sp/skill.js#L38897-L38949) | L2 | L2 一血空手窗口按可取数替摸 | 全场少牌 |  |
| 董卓 · 暴凌 | [fake_baoling](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/shi.js#L350-L367) | L2 | L2 强移后崩坏按血手取代价 | 无副将 |  |
| 张任 · 穿心 | [gz_hj_chuanxin](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinShi.js#L393-L424) | L3 | L3 随机候选用换将接受和拒绝两路加权 | 目标可拒 |  |
| 张任 · 龙飞 | [gz_hj_longfei](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinShi.js#L425-L430) | N/A | N/A 队列共享翼从无主动分配 | 队列变化 |  |
| 牵弘 · 烈戎 | [gz_hj_lierong](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinShi.js#L442-L460) | L2 | L2 避一血，斩杀或血足可杀才自损 | 一血不可冒险 |  |
| 牵弘 · 勤边 | [gz_hj_qinbian](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinShi.js#L461-L483) | L2 | L2 保防转逐近，限最远合法者 | 最远是友 |  |
| 王浑 · 总戎 | [gz_hj_zongrong](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinShi.js#L513-L523) | N/A | N/A 横置目标放宽距离次数 | 未横敌 |  |
| 王浑 · 遄征 | [gz_hj_chuanzheng](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinShi.js#L524-L546) | L1 | L3 副将成本低且可击杀才换。L1 非伤转铁索 | 余杀不足 |  |
| 吉平 · 烈医 | [gz_han_lieyi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanExpansions.js#L178-L215) | L2 | L2 按友伤和已知闪调杀效，疗后封伤 | 友有已知闪 |  |
| 吉平 · 蛊毒 | [gz_han_gudu](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanExpansions.js#L216-L258) | L3 | L3 排公开复活，按救援估算阻疗与移将风险 | 公开复活 |  |
| 刘虞 · 绥抚 | [gz_han_suifu](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanExpansions.js#L259-L279) | L3 | L3 估压手损益和座序净值后选五谷起点 | 先手次序变 |  |
| 刘虞 · 安境 | [gz_han_anjing](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanExpansions.js#L280-L288) | L1 | L1 同势受伤默认群摸 | 全队禁获 |  |

## guozhan_bian

| 武将与技能 | 实现 | 评级 | 各步及理由 | 对照条件 | 问题 |
|---|---|---|---|---|---|
| 左慈 · 化形 | [gz_hj_huaxing](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinBian.js#L236-L300) | L3 | L3 魂池可取时发动，替换收益过移除价换副否则去弱 | 副将价值高 |  |
| 卞夫人 · 挽危 | [gz_hj_wanwei](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinBian.js#L42-L92) | L2 | L2 未知手按五，保末桃且加权危友 | 唯一桃 |  |
| 卞夫人 · 约俭 | [gz_hj_yuejian](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinBian.js#L93-L117) | L1 | L1 首次同势准备默认占轮限 | 后位重伤友 | [SR-053](issues.md#sr-053) |
| 荀攸 · 奇策 | [gz_qice](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bian.js#L569-L714) | L2 | L2 整手总价与锦囊使用价值筛选，换副委托 | 整手高价 |  |
| 荀攸 · 智愚 | [gz_hj_zhiyu](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinBian.js#L118-L133) | L2 | L2 保护同势仅一手来源再展示 | 友最后手牌 |  |
| 凌统 · 旋略 | [xuanlve](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/rest.js#L16870-L16907) | L2 | L2 失装用拆效择人 | 友负装 |  |
| 凌统 · 勇进 | [yongjin](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/character/refresh/skill.js#L8992-L9328) | L3 | L3 按空栏规划三件，逐次核可装并排已搬牌 | 三甲同槽 |  |
| 吕范 · 调度 | [gz_hj_diaodu](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinBian.js#L187-L235) | L3 | L3 首装摸与离装损失合算，按同一计划选主牌去向 | 移后负装 |  |
| 吕范 · 典财 | [gz_diancai](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bian.js#L821-L854) | L1 | L1 够损默认补上限，变副委托 | 手已满 |  |
| 马谡 · 散谣 | [gz_hj_sanyao](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinBian.js#L134-L162) | L2 | L2 斩杀优先，否则留桃查高装 | 桃换斩杀 |  |
| 马谡 · 制蛮 | [gz_hj_zhiman](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinBian.js#L163-L186) | L3 | L3 护友或非致死取高装，队友再估换副 | 敌致死 |  |
| 李傕、郭汜 · 凶算 | [gz_hj_xiongsuan](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinBian.js#L301-L346) | L0 | L2 以己方摸牌收益、可重置技能和伤害费用选目标，未带甲的一血者不给正分，避弃桃。L0 阶段末由受伤者列出已消耗限定，多个可选时默认首项 | 友仅一血 | [SR-028](issues.md#sr-028) |
| 李傕 · 挠袭 | [gz_hj_naoxi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinBian.js#L347-L362) | L3 | L3 排原目标、已知无懈和火攻费用再复制 | 原目标已占 |  |
| 荀勖 · 应政 | [gz_hj_yingzheng](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinBian.js#L403-L419) | L1 | L1 同势按态度让应变牌 | 实体已离区 |  |
| 荀勖 · 拨律 | [gz_hj_bolv](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinBian.js#L420-L437) | L1 | L1 只选自己重铸最低价，不配条件 | 友适配应变 | [SR-054](issues.md#sr-054) |
| 陈骞 · 忽辱 | [gz_hj_huru](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinBian.js#L438-L452) | L1 | L1 友伤敌源才展，双方引擎选牌 | 双方同类 |  |
| 陈骞 · 武督 | [gz_hj_wudu](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinBian.js#L453-L468) | L1 | L2 避重复按手量压敌。L1 血手阈值展或伤 | 少手应展示 |  |
| 沙摩柯 · 蒺藜 | [gzjili](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/character/sp/skill.js#L29373-L29475) | L3 | L3 按用打计数与武器变距调序 | 换武器改范围 |  |
| 灵雎 · 竭缘 | [gz_han_jieyuan](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanExpansions.js#L289-L319) | L1 | L2 紧急减伤提高红牌预算。L1 按同势定增减 | 自伤可防 |  |
| 灵雎 · 焚心 | [gz_han_fenxin](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanExpansions.js#L320-L332) | L2 | L2 按换副需求耗限定增候选 | 无需换副 |  |
| 伍琼＆种辑 · 除奸 | [gz_han_chujian](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanExpansions.js#L333-L374) | L3 | L3 按敌手、救援和防御承受连杀换末伤 | 多杀反噬 |  |
| 伍琼＆种辑 · 心疾 | [gz_han_xinji](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanExpansions.js#L375-L396) | N/A | N/A 鏖战限制与失救减上限自动 | 上限不足 |  |

## guozhan_quan

| 武将与技能 | 实现 | 评级 | 各步及理由 | 对照条件 | 问题 |
|---|---|---|---|---|---|
| 于禁 · 节钺 | [gz_jieyue](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/quan.js#L245-L328) | L3 | L3 按受赠者和射程估成本，受令者比较军令收益 | 赠桃救友 |  |
| 王平 · 将略 | [gz_hj_jianglue](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinQuan.js#L189-L241) | L1 | L1 限定恒正。L1 暗将首选明置。L1 交牌委托再各自用 | 早开无友 | [SR-030](issues.md#sr-030) |
| 法正 · 定军 | [gz_hj_dingjun](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinQuan.js#L129-L168) | L3 | L3 先友后敌算杀效，结合已知闪选属性或低费退牌 | 受赠方可退牌 |  |
| 法正 · 恩怨 | [gz_hj_enyuan](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinQuan.js#L169-L188) | L1 | L1 来源交红桃走默认选牌，否则失血 | 一血仅红桃 |  |
| 吴国太 · 补益 | [gzbuyi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/rest.js#L13023-L13055) | L2 | L2 救友发令，来源比执行和恢复 | 令致死 |  |
| 吴国太 · 甘露 | [ganlu](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/character/yijiang/skill.js#L14133-L14205) | L2 | L2 按敌友装量差配对 | 装数相等价值悬殊 |  |
| 陆抗 · 决堰 | [gz_hj_jueyan](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinQuan.js#L242-L323) | L0 | L2 核冰杀生存与防具直击，优先移走有害判定牌。L1 摸牌分配取取消前最后一档。L0 射程分配默认第一项，剩余杀次数由未分配点决定 | 已受直击 | [SR-037](issues.md#sr-037) |
| 陆抗 · 恪守 | [gz_hj_keshou](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinQuan.js#L324-L363) | L0 | L2 转双牌有保桃限制。L0 独吴鱼项默认 | 独吴无鱼 | [SR-038](issues.md#sr-038) |
| 袁术 · 庸肆 | [gz_hj_yongsi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinQuan.js#L401-L421) | L1 | L1 选摸过牌的敌。L2 令值比换手风险，回牌默认 | 无手可换 |  |
| 袁术 · 伪帝 | [gz_hj_weidi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinQuan.js#L422-L422) | L2 | L2 虚拟玉玺知彼委托，展示强制 | 真玺在场 |  |
| 张绣 · 从谏 | [gz_hj_congjian](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinQuan.js#L364-L373) | N/A | N/A 按回合与来源自动增伤 | 回合内自伤 |  |
| 张绣 · 附敌 | [gz_hj_fudi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinQuan.js#L374-L400) | L2 | L2 有可伤者才交，重算并列伤效 | 同势多人并列 |  |
| 毛玠 · 征辟 | [gz_hj_zhengbi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinQuan.js#L29-L73) | L2 | L2 敌人可取价值与低价基本。L2 回赠比非基本和对子成本 | 非基本更便宜 |  |
| 毛玠 · 奉迎 | [gz_fengying](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/quan.js#L205-L243) | L3 | L3 估全队补牌减整手成本和危血加权 | 友已满手 |  |
| 卫瓘 · 乘隙 | [gz_hj_chengxi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinQuan.js#L423-L431) | L1 | L1 按态度选以逸使用者 | 队列夹敌 |  |
| 卫瓘 · 追诛 | [gz_hj_zhuizhu](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinQuan.js#L432-L446) | L1 | L1 非零态度发令，执行后只保友 | 执行仍致死 |  |
| 贾南风 · 伤败 | [gz_hj_shangbai](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinQuan.js#L447-L456) | L1 | L1 伤敌才拆各区 | 友被伤 |  |
| 贾南风 · 废戮 | [gz_hj_feilu](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinQuan.js#L457-L473) | L1 | L2 零血友才救。L1 默认移将。L2 比较移除槽位 | 负血一疗不足 |  |
| 刘宏 · 鬻爵 | [gz_han_yujue](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanExpansions.js#L397-L444) | L3 | L3 按敌友伤害潜力付费，令值比惩罚，按槽位损失暗置 | 已暗且叠 |  |
| 曹节 · 悬壶 | [gz_han_xuanhu](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanExpansions.js#L445-L474) | L3 | L3 按摸弃后手血相等规划，优先能疗手牌 | 装备弃不调手 |  |
| 曹节 · 守玺 | [gz_han_shouxi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanExpansions.js#L475-L495) | L2 | L2 拒拦友移，比较装备保护与同色成本 | 友移装 |  |

## guozhan_fenbi

| 武将与技能 | 实现 | 评级 | 各步及理由 | 对照条件 | 问题 |
|---|---|---|---|---|---|
| 骆俊 · 悯泽 | [gz_han_minze](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/han.js#L1116-L1143) | L3 | L3 估赠后最少手与危友，保护末防 | 危血末防 |  |
| 骆俊 · 皆兵 | [gz_han_jiebing](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/han.js#L1144-L1180) | L3 | L3 整手转牌按危友、终结和溢出核费 | 全手含桃 |  |
| 蒋琬 · 备武 | [gz_hj_beiwu](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinZhen.js#L222-L240) | L2 | L2 旧装伤狮优先、护甲玺，决斗限敌 | 伤狮回血 |  |
| 蒋琬 · 留驻 | [gz_hj_liuzhu](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinZhen.js#L249-L277) | L2 | L2 按来源限制和移装净益筛方案 | 无有利落点 |  |
| 张纮 · 说善 | [gz_shuishan](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L3205-L3223) | L3 | L3 拼点双方按已知点估胜负两路补疗 | 平点也可补 |  |
| 张纮 · 柔服 | [gz_roufu](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L3224-L3243) | L1 | L1 默认令来源摸，累次强交不足则停 | 来源给不够 |  |
| 胡烈 · 弭乱 | [gz_hj_miluan](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinShi.js#L484-L495) | L2 | L2 按原牌效果追加合法目标 | 多目标受限 |  |
| 胡烈 · 惠化 | [gz_hj_huihua](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinShi.js#L496-L512) | L3 | L3 核势力全覆盖后比群摸与群弃 | 势力未全覆盖 |  |
| 郭汜 · 伺盗 | [gz_hj_sidao](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinBian.js#L363-L402) | L3 | L3 同色交集重检，按牌和目标联合算偷益 | 唯一可杀 |  |
| 崔琰 · 雅俊 | [gz_hj_yajun](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinQuan.js#L74-L107) | L3 | L3 已知点胜率结合暗将上限和留防 | 敌明大点 |  |
| 崔琰 · 代行 | [gz_hj_daixing](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinQuan.js#L108-L111) | L1 | L1 明置同步授奸雄，持有者受伤默认摸。L1 再按首张伤害牌价值弃换 | 君主未亮 | [SR-047](issues.md#sr-047) |

## guozhan_bingqing_shi

| 武将与技能 | 实现 | 评级 | 各步及理由 | 对照条件 | 问题 |
|---|---|---|---|---|---|
| 田畴 · 锋引 | [gz_bq_fengyin](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqing.js#L39-L49) | N/A | N/A 邻座同势普通杀自动直击 | 属性杀 |  |
| 田畴 · 径出 | [gz_bq_jingchu](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqing.js#L50-L68) | L1 | L2 保可打敌，移出后两人触发交牌。L1 交换按态度 | 场余敌二人 |  |
| 袁隗 · 唆令 | [gz_bq_suoling](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqing.js#L69-L103) | L2 | L3 已知黑牌与受反杀风险配友敌。L2 按杀效付两黑，否则反杀 | 友被反杀 |  |
| 袁隗 · 趋奉 | [gz_bq_qufeng](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqing.js#L104-L116) | L1 | L1 手多选态度加一同摸 | 相等不触发 |  |
| 程昱 · 胆戾 | [gz_bq_danli](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqing.js#L117-L140) | L2 | L2 看保命副将、手差与危血选移或补 | 副将保命 |  |
| 程昱 · 脱先 | [gz_bq_tuoxian](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqing.js#L141-L166) | L3 | L3 排公开复活，按救命与换将净值计划双方槽位 | 已有复活 |  |
| 陈群 · 品第 | [gz_bq_pindi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqing.js#L167-L206) | L1 | L2 主动按类型、余防和可拆量。L1 伤后按绝对态度 | 横置危险 |  |
| 陈群 · 法恩 | [gz_bq_faen](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqing.js#L207-L215) | L1 | L1 横叠正态度即摸 | 重置不触发 |  |
| 杨仪 · 度断 | [gz_bq_duduan](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqing.js#L216-L241) | L1 | L1 缺杀闪才禁该名换摸 | 本有闪 |  |
| 杨仪 · 孤忿 | [gz_bq_gufen](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqing.js#L242-L256) | L1 | L1 非桃疗按态度强换，未指定槽偏副 | 可选主将 |  |
| 董允 · 秉正 | [gz_bq_bingzheng](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqing.js#L257-L274) | L1 | L2 手血差乘态度定摸弃。L1 相等后赠牌委托 | 仅差一张 |  |
| 董允 · 舍宴 | [gz_bq_sheyan](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqing.js#L275-L301) | L2 | L2 原目标反号、候选正号算锦囊效果 | 单目标不能减 |  |
| 程普 · 铁脊 | [gz_bq_tieji](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqing.js#L302-L329) | L1 | L1 低价两牌火杀。L1 按态度选补鱼或换将 | 第二人非友 |  |
| 程普 · 醇义 | [gz_bq_chunyi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqing.js#L330-L362) | L0 | L2 继承酒收益。L0 标记按钮未分机会成本 | 标记另可救命 | [SR-039](issues.md#sr-039) |
| 顾雍 · 密重 | [gz_bq_mizhong](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqing.js#L363-L371) | N/A | N/A 手血相等自动减伤 | 手牌差一 |  |
| 顾雍 · 秉壹 | [gz_bq_bingyi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqing.js#L372-L390) | L1 | L1 同色才亮，按态度分摸 | 异色手 |  |
| 高览 · 袭阵 | [gz_bq_xizhen](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqing.js#L391-L407) | L2 | L2 有攻或可拆才付。L2 守方按余闪和血选弃或禁 | 能弃武器 |  |
| 高览 · 芟敌 | [gz_bq_shandi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqing.js#L408-L420) | L1 | L1 同势伤者按敌意配。L1 无计划换将偏副槽 | 两将价值差 |  |
| 蔡夫人 · 窃听 | [gz_bq_qieting](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqing.js#L421-L446) | L2 | L2 按伤狮与替装净值比较摸牌 | 友伤狮 |  |
| 蔡夫人 · 献州 | [gz_bq_xianzhou](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqing.js#L447-L465) | L2 | L3 估可疗和射程伤害人数。L2 交后按伤效重选 | 射程变化后 |  |
| 胡奋 · 威惠 | [gz_bq_weihui](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqing.js#L466-L474) | L1 | L1 主位明换默认摸 | 非主位 |  |
| 胡奋 · 练战 | [gz_bq_lianzhan](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqing.js#L475-L487) | L2 | L2 副位明换按额外目标杀价值发动 | 无正杀效 |  |
| 胡奋 · 转征 | [gz_bq_zhuanzheng](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqing.js#L488-L500) | L2 | L2 按胡奋槽位和杀价值自换，排他换 | 队友副将廉价 | [SR-055](issues.md#sr-055) |
| 成济&成倅 · 养刀 | [gz_bq_yangdao](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqingWeapons.js#L37-L61) | N/A | N/A 自动同步最长武器技能与距离，使用决策由实际装备定义 | 已有武器 |  |
| 成济&成倅 · 畜鸣 | [gz_bq_chuming](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqingWeapons.js#L62-L113) | L3 | L3 有友可借刀伤敌才送杀酒，重选借刀或拆 | 无借刀目标 |  |

## guozhan_bingqing_nu

| 武将与技能 | 实现 | 评级 | 各步及理由 | 对照条件 | 问题 |
|---|---|---|---|---|---|
| 陶谦 · 厉治 | [gz_bq_lizhi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqingNu.js#L65-L80) | L1 | L1 摸够三后强交按默认估值 | 友残血强失血 |  |
| 陶谦 · 州忧 | [gz_bq_zhouyou](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqingNu.js#L81-L101) | L2 | L2 濒死低价给牌，桃闪提高危友权重 | 不足三张 |  |
| 杨奉&韩暹 · 拔驾 | [gz_bq_bajia](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqingNu.js#L102-L169) | L3 | L3 选舆扣替换与伤狮代价，后续压换装顺序 | 仅余一血 |  |
| 曹纯 · 督锐 | [gz_bq_durui](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqingNu.js#L170-L191) | L2 | L2 原生杀选人，唯一受伤增伤在结算 | 增伤目标已死 |  |
| 曹真 · 司镇 | [gz_bq_sizhen](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqingNu.js#L192-L202) | L2 | L2 按阶段友伤定距离后原生择杀 | 友曾受伤 |  |
| 张嶷 · 越险 | [gz_bq_yuexian](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqingNu.js#L204-L258) | L3 | L3 危急时先比较能用闪与所需闪，足够则保留响应，否则在合法摸量中友取最大、敌取最小 | 所需两闪 |  |
| 张翼 · 殿军 | [gz_bq_dianjun](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqingNu.js#L259-L279) | L1 | L1 默认额外出牌，血超一才低价转杀 | 最后防牌 |  |
| 张翼 · 抗锐 | [gz_bq_kangrui](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqingNu.js#L280-L307) | L3 | L3 按阶段、弃压选疗或加伤清限 | 已跳弃牌 |  |
| 贺齐 · 闪击 | [gz_bq_shanji](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqingNu.js#L308-L326) | L3 | L3 防末闪，估可拆收益，重查脱距再取高价 | 弃后仍在范围 |  |
| 贺齐 · 华甲 | [gz_bq_huajia](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqingNu.js#L327-L334) | N/A | N/A 按丹阳装备总量增手限 | 无丹阳 |  |
| 韩当 · 弓骑 | [gz_bq_gongqi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqingNu.js#L335-L352) | L3 | L3 看扩距新增杀敌与拆益付费，重选敌装 | 无新增射程 |  |
| 韩当 · 驰援 | [gz_bq_chiyuan](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqingNu.js#L353-L367) | L2 | L3 按缺牌和可能弃武者折算摸数。L2 敌比武器价值 | 对方无武器 |  |
| 高顺 · 迅击 | [gz_bq_xunji](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqingNu.js#L368-L380) | L2 | L2 按公共攻击分依次杀 | 目标已离场 |  |
| 高顺 · 擐甲 | [gz_bq_huanjia](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqingNu.js#L381-L407) | L3 | L3 依火杀、增伤、藤甲和旧舆权衡暂借 | 火杀借藤甲 |  |
| 管亥 · 卸尾 | [gz_bq_xiewei](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqingNu.js#L408-L438) | L1 | L1 先闪后杀，偏低点低价存饵 | 轮内闪已用 |  |
| 管亥 · 诱阙 | [gz_bq_youque](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqingNu.js#L444-L472) | L1 | L1 固定最低饵拼负目标，未估败弃 | 低饵且手点高 | [SR-024](issues.md#sr-024) |
| 孟观 · 积弩 | [gz_bq_jinu](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqingNu.js#L473-L506) | L2 | L2 存弩避桃并按奖励扣牌价，黑判自动 | 仓已满 |  |
| 孟观 · 天述 | [gz_bq_tianshu](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqingNu.js#L507-L515) | L1 | L1 连续同色只助正态度 | 判色不同 |  |
| 李秀 · 替军 | [gz_bq_tijun](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqingNu.js#L516-L540) | L2 | L2 按移判友益或装备差选择，再验落点 | 接友乐 |  |
| 李秀 · 誓众 | [gz_bq_shizhong](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqingNu.js#L541-L560) | L1 | L2 按杀效追加。L1 无可加时查区域数差异 | 新目标区域重复 | [SR-027](issues.md#sr-027) |

## guozhan_bingqing_fa

| 武将与技能 | 实现 | 评级 | 各步及理由 | 对照条件 | 问题 |
|---|---|---|---|---|---|
| 董贵人 · 近宠 | [gz_bq_jinchong](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqingFa.js#L93-L126) | L1 | L1 默认看。L3 已见点数比较换牌改善并保救命牌 | 保末救命牌 |  |
| 董贵人 · 伤怜 | [gz_bq_shanglian](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqingFa.js#L127-L140) | L3 | L3 伤友拼敌按已知点与末救风险 | 伤友单牌 |  |
| 曹叡 · 兴宫 | [gz_bq_xinggong](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqingFa.js#L141-L171) | L1 | L1 已横恒自重置。L3 邀友评已知火攻与连环 | 敌有火攻 | [SR-056](issues.md#sr-056) |
| 曹叡 · 恢廓 | [gz_bq_huikuo](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqingFa.js#L172-L186) | L2 | L2 按失血、手缺和危急选友判 | 满血天妒 |  |
| 刘封 · 陷嗣 | [gz_bq_xiansi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqingFa.js#L187-L242) | L2 | L3 预判同色反杀与座序选逆。L2 他人按攻击分用逆 | 同色逆可反杀 |  |
| 孙皓 · 残蚀 | [gz_bq_canshi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqingFa.js#L243-L266) | L3 | L3 按放弃摸数和明区净值取二，空手方另核承受 | 两张皆负判 |  |
| 孙皓 · 仇海 | [gz_bq_chouhai](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqingFa.js#L267-L269) | N/A | N/A 击杀奖励自动加牌 | 无击杀奖励 |  |
| 袁谭&袁尚&袁熙 · 内伐 | [gz_bq_neifa](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqingFa.js#L270-L337) | L3 | L3 看留手可用类别、急桃选弃，再按疗效或锦囊效果修目标 | 仅救桃 |  |
| 司马衷 · 纯质 | [gz_bq_chunzhi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqingFa.js#L338-L349) | L1 | L1 伤牌按价转桃，禁用自动 | 先用桃 |  |
| 司马衷 · 凌夺 | [gz_bq_lingduo](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqingFa.js#L350-L381) | L1 | L2 按可转伤害牌收益换将。L1 再选高用值低价材料 | 已无伤害牌 |  |

## guozhan_buchen_shang

| 武将与技能 | 实现 | 评级 | 各步及理由 | 对照条件 | 问题 |
|---|---|---|---|---|---|
| 卫兹 · 兴武 | [gz_bc_xingwu](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchen.js#L51-L69) | L2 | L2 友方小手窗口结合危血和已知攻击交全手 | 友无攻击 |  |
| 卫兹 · 烈节 | [gz_bc_liejie](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchen.js#L70-L96) | L1 | L2 保基本红牌加分。L1 来源敌向低价弃否则让摸 | 红牌为末闪 |  |
| 张世平&苏双 · 赀累 | [gz_bc_zilei](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchen.js#L97-L128) | L0 | L1 低价存赀。L0 取旧赀按钮同分 | 取回破三类 | [SR-040](issues.md#sr-040) |
| 张世平&苏双 · 易械 | [gz_bc_yixie](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchen.js#L129-L139) | L2 | L2 敌装换赀，扣桃与破飞影成本 | 赀为唯一类别 |  |
| 虞翻 · 纵玄 | [gz_bc_zongxuan](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchen.js#L140-L165) | L0 | L0 置顶多选同分，顺序未结合下次摸判 | 下家为敌 | [SR-025](issues.md#sr-025) |
| 虞翻 · 直言 | [zhiyan](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/character/yijiang/skill.js#L12548-L12594) | L2 | L2 态度加残血权重，展示装强用 | 装备不可用 |  |
| 于夫罗 · 枭视 | [gz_bc_xiaoshi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchen.js#L166-L171) | N/A | N/A 一血目标自动无距直击 | 目标回血 |  |
| 于夫罗 · 利动 | [gz_bc_lidong](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchen.js#L172-L179) | N/A | N/A 出牌未得牌前杀改顺 | 已得牌 |  |
| 刘渊 · 跃渊 | [gz_bc_yueyuan](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchen.js#L180-L193) | L1 | L1 默认应变后按敌意强选移出者 | 目标不足 |  |
| 孟达 · 求安 | [qiuan](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/character/offline/skill.js#L39829-L39855) | L2 | L2 按当前伤效决定存函 | 受伤有益 |  |
| 孟达 · 量反 | [gz_bc_liangfan](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchen.js#L194-L211) | L1 | L1 强收函失血，造成伤害后默认选牌获取 | 函牌未伤 |  |
| 唐咨 · 浮海 | [gz_bc_fuhai](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchen.js#L212-L222) | L2 | L2 按有利移牌可行性筛源，限邻居委托移动 | 邻居无空位 |  |
| 张鲁 · 米教 | [gz_bc_mijiao](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchen.js#L223-L237) | L2 | L2 手差与已知高牌估调平。L2 雷伤看效果疗看友 | 调平无变化 |  |
| 张鲁 · 归安 | [gz_bc_guian](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchen.js#L238-L253) | L1 | L1 大势力变化后按态度补同规模 | 大势力未变 |  |
| 王基 · 奇制 | [gz_bc_qizhi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchen.js#L254-L270) | L2 | L2 非目标偏敌装或自换牌 | 敌无装备 |  |
| 王基 · 进趋 | [gz_bc_jinqu](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchen.js#L271-L290) | L1 | L2 按低价手和上限发动。L1 弃量委托 | 弃至上限已够 |  |
| 糜芳&傅士仁 · 锋势 | [mffengshi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/character/sp2/skill.js#L16916-L16991) | L2 | L2 敌伤且有廉价非桃才偏双拆加伤 | 友伤 |  |
| 刘琦 · 问计 | [gz_bc_wenji](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchen.js#L291-L318) | L2 | L2 按还牌压力索敌，异势避原牌低费还 | 敌给高牌 |  |
| 刘琦 · 屯江 | [gz_bc_tunjiang](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchen.js#L319-L326) | L1 | L1 无跨势目标默认按势力摸 | 已跨势攻击 |  |
| 谯周 · 汇命 | [gz_bc_huiming](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchen.js#L327-L341) | L1 | L1 通用卜算。L1 底伤牌两张且血足才受伤 | 自伤致死 |  |
| 谯周 · 寄国 | [gz_bc_jiguo](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchen.js#L342-L353) | L2 | L2 群疗量对比给来源贡牌 | 来源是敌 |  |
| 士燮 · 避乱 | [gzbiluan](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/rest.js#L12191-L12198) | N/A | N/A 按装备数自动增距 | 装备清空 |  |
| 士燮 · 礼下 | [gz_bc_lixia](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchen.js#L354-L385) | L1 | L2 拆装扣失血风险。L1 未拆默认同摸 | 拆装会死 |  |
| 吾彦 · 屏江 | [gz_bc_pingjiang](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchen.js#L386-L396) | L2 | L2 按伤害量与致命性扣弃牌价 | 横置引雷 |  |
| 吾彦 · 回澜 | [gz_bc_huilan](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchen.js#L397-L418) | L3 | L3 检有利杀再重置，命中后排已用者重算 | 首杀未中 |  |
| 向秀 · 空吟 | [gz_bc_kongyin](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchen.js#L419-L448) | L1 | L1 超额默认弃。L2 逐件看溢出加限或摸 | 已溢出 |  |
| 向秀 · 有化 | [gz_bc_youhua](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchen.js#L449-L458) | L2 | L2 护桃危闪，按缺血选四色疗 | 缺一花色 |  |
| 杨彪 · 让节 | [gz_bc_rangjie](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchen.js#L459-L476) | L1 | L1 默认让来源选手，非红桃按默认选牌置顶 | 副将不可变 |  |
| 杨彪 · 义叱 | [gz_bc_yichi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchen.js#L477-L489) | L1 | L3 估已知点异色摸与败价。L1 实际拼牌委托 | 对方明大点 |  |
| 董昭 · 扶霄 | [gz_bc_fuxiao](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchen.js#L490-L509) | L1 | L1 受令目标恒自身收益。L2 比较军令和补牌，拒后按友缺 | 执行成本低 |  |
| 董昭 · 导运 | [gz_bc_daoyun](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchen.js#L510-L524) | L3 | L3 合计距离费用、集火及后手再缩距 | 近邻免费 |  |
| 徐庶 · 诛害 | [gz_bc_zhuhai](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchen.js#L525-L555) | L2 | L2 原生限杀。L2 有闪按危血付基本 | 基本仅余闪 |  |
| 徐庶 · 惜别 | [gz_bc_xibie](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchen.js#L556-L566) | L1 | L1 致命且友即防，换副委托 | 副将关键 |  |
| 吴景 · 合击 | [gz_bc_heji](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchen.js#L567-L582) | L2 | L2 原生限定目标追杀决斗再摸 | 友为原目标 |  |
| 吴景 · 风扬 | [gz_bc_fengyang](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchen.js#L583-L598) | N/A | N/A 队列装备按对方首次移动自动护 | 阵法不足四人 |  |
| 严白虎 · 雉盜 | [gz_bc_zhidao](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchen.js#L599-L626) | L2 | L2 按敌意、可伤和装备锁目标 | 被迫选友 |  |
| 严白虎 · 寄篱 | [gz_bc_yijili](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchen.js#L627-L642) | N/A | N/A 红牌追加与二伤防移自动 | 第二伤可卖血 |  |
| 傅嘏 · 还朝 | [gz_bc_huanchao](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchen.js#L643-L664) | L1 | L1 默认得势力牌。L2 额外回合按态度和手量 | 友翻面 |  |
| 傅嘏 · 达显 | [gz_bc_daxian](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchen.js#L665-L674) | N/A | N/A 首锦囊摸与势力资格自动 | 第二锦囊 |  |

## guozhan_buchen_zhong

| 武将与技能 | 实现 | 评级 | 各步及理由 | 对照条件 | 问题 |
|---|---|---|---|---|---|
| 阎柔 · 归信 | [gz_bc_guixin](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenZhong.js#L88-L111) | L1 | L1 转远交限邻。L2 敌用除危友获益才取消还杀 | 危友空手 |  |
| 阎柔 · 地载 | [gz_bc_dizai](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenZhong.js#L112-L130) | L2 | L2 代伤看致死、复活与卖血 | 代伤致死 |  |
| 许靖 · 许名 | [gz_bc_xuming](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenZhong.js#L131-L153) | L3 | L3 按两路友敌和选终点方向分摸 | 两路同分 |  |
| 许靖 · 靖德 | [gz_bc_jingde](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenZhong.js#L154-L166) | L1 | L1 默认态度选明置人，槽位委托 | 来源暗置有害 |  |
| 刘基 · 居丧 | [gz_bc_jusang](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenZhong.js#L167-L199) | L2 | L2 检查诫言救一血才不降点 | 诫言保命 |  |
| 刘基 · 诫言 | [gz_bc_jieyan](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenZhong.js#L200-L214) | L2 | L2 危友或负效果才拼拦 | 输后失效 |  |
| 公孙瓒 · 逐塞 | [gz_bc_zhusai](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenZhong.js#L215-L233) | L3 | L3 先验可杀邻敌，受伤者按邻座与救牌选，再算攻击 | 邻友受伤 |  |
| 公孙瓒 · 雁行 | [gz_bc_yanhang](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenZhong.js#L234-L275) | L2 | L2 保稀缺响应，按缺手配赠后摸 | 禁获友 |  |
| 刘氏 · 躬亲 | [gz_bc_gongqin](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenZhong.js#L276-L284) | L1 | L1 濒死者态度为正才耗轮次。L1 save 摸四后按引擎弃四，再检测四色与仍濒死，未按救援目标配花色 | 无四色可凑 | [SR-008](issues.md#sr-008)、[SR-009](issues.md#sr-009) |
| 刘氏 · 结草 | [gz_bc_jiecao](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenZhong.js#L285-L299) | L1 | L1 旧桃受益者默认接。L1 复用躬亲强弃 | 曾救对象现为敌 | [SR-008](issues.md#sr-008)、[SR-009](issues.md#sr-009) |
| 黄权 · 谏疏 | [gz_bc_jianshu](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenZhong.js#L300-L343) | L1 | L1 低价存疏。L3 按达标与槽损换将，拒后重估替换 | 换槽失高技 |  |
| 黄权 · 忠勤 | [gz_bc_zhongqin](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenZhong.js#L344-L352) | L1 | L1 疏够血量整组转国无懈 | 疏不够 |  |
| 诸葛诞 · 功獒 | [gz_bc_gongao](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenZhong.js#L353-L365) | N/A | N/A 击杀奖惩替换及全灭加回合自动 | 势力仍存活 |  |
| 诸葛诞 · 举义 | [gz_bc_juyi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenZhong.js#L366-L389) | L2 | L2 若转野且有友则拒，否则卜算摸 | 无同势友 |  |
| 蔡瑁&张允 · 逐流 | [gz_bc_zhuliu](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenZhong.js#L390-L416) | L3 | L3 按连用计次调高回血伤牌并压第三张杂牌 | 第三张能救命 |  |
| 蔡瑁&张允 · 叠浪 | [gz_bc_dielang](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenZhong.js#L417-L424) | N/A | N/A 等血杀自动加伤 | 血量已变 |  |
| 鲁芝 · 卫境 | [gz_bc_weijing](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenZhong.js#L425-L443) | L1 | L1 轮限虚杀闪恒正，委托用牌 | 已用轮限 |  |
| 鲁芝 · 清忠 | [gz_bc_qingzhong](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenZhong.js#L444-L467) | L1 | L2 估换手风险摸二。L1 同最少者默认态度 | 最少者是自己 |  |
| 郝普 · 维谷 | [gz_bc_weigu](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenZhong.js#L468-L492) | L3 | L3 致死且可闪才找安全弃牌，避免封闪 | 必须留闪 |  |
| 李严 · 督运 | [gz_bc_duyun](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenZhong.js#L493-L515) | L1 | L3 连续座次双向估交付。L1 个人扣低价再委托使用 | 连段夹敌 |  |
| 李严 · 横恣 | [gz_bc_hengzi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenZhong.js#L516-L525) | L3 | L3 避群伤护友或移邻打通射程 | 新距离仍不够 |  |
| 罗宪 · 孑守 | [gz_bc_jieshou](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenZhong.js#L526-L552) | L0 | L2 按敌装与血拆。L1 他人默认亮。L0 无人时默认首项 | 一血勿自损 | [SR-041](issues.md#sr-041) |
| 祖郎 · 扰袭 | [gz_bc_raoxi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenZhong.js#L553-L567) | L2 | L2 未失牌按攻击分扰杀 | 未失牌但友 |  |
| 祖郎 · 恃力 | [gz_bc_shili](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenZhong.js#L568-L600) | L2 | L2 大点低费非桃才拼敌 | 仅高点桃 |  |
| 周处 · 除害 | [gz_bc_chuhai](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenZhong.js#L601-L625) | L2 | L2 护桃闪按决斗效果选敌，双伤授谋断 | 双伤未达 |  |
| 阮籍 · 行慎 | [gz_bc_xingshen](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenZhong.js#L638-L647) | L1 | L1 首次或够两廉价才换，递增弃费走默认 | 已发动三次 | [SR-057](issues.md#sr-057) |
| 阮籍 · 离伤 | [gz_bc_lishang](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenZhong.js#L648-L666) | L1 | L2 按负效果取消。L1 当前方默认移出 | 当前方愿保人 |  |
| 段珪 · 劫君 | [gz_bc_jiejun](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenZhong.js#L667-L690) | L1 | L2 按伤或锦囊效果救截。L1 后续偏本将暗置 | 期间再中锦囊 |  |
| 孙资&刘放 · 荐极 | [gz_bc_jianji](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenZhong.js#L691-L720) | L0 | L0 同势荐将保留按钮等分 | 同势只一荐 | [SR-042](issues.md#sr-042) |
| 孙资&刘放 · 摄诏 | [gz_bc_shezhao](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenZhong.js#L721-L748) | L2 | L2 评可换收益或敌无荐掉血。L2 危血加权换主 | 无荐可换 |  |
| 黄皓 · 寝情 | [gz_bc_qinqing](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenZhong.js#L749-L770) | L2 | L2 避危友末牌、保防重铸，另判换副 | 友全救牌 |  |
| 黄皓 · 贿生 | [gz_bc_huisheng](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenZhong.js#L771-L784) | L2 | L2 致死提高展示预算，来源拿高价 | 致命可交高牌 |  |
| 岑昏 · 兴筑 | [gz_bc_xingzhu](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenZhong.js#L785-L828) | L2 | L2 有同栏余装偏重铸，保护唯一甲 | 唯一护甲 |  |
| 岑昏 · 众矢 | [gz_bc_zhongshi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenZhong.js#L829-L839) | N/A | N/A 横置属性伤自动重置友并增伤 | 传导伤害 |  |
| 张宝&张梁 · 诡法 | [gz_bc_guifa](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenZhong.js#L840-L876) | L2 | L2 改火自动，抵消后按雷伤择人 | 未抵消者为友 |  |
| 张宝&张梁 · 异变 | [gz_bc_yibian](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenZhong.js#L877-L902) | L2 | L2 查正杀效后按攻击分追加 | 无合法杀 |  |
| 杨骏 · 截诏 | [gz_bc_jiezhao](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenZhong.js#L903-L957) | L0 | L2 友方助战低价置顶。L0 换锦囊按钮同分。L1 原目标默认态度 | 原牌已有利 | [SR-026](issues.md#sr-026) |

## guozhan_buchen_xia

| 武将与技能 | 实现 | 评级 | 各步及理由 | 对照条件 | 问题 |
|---|---|---|---|---|---|
| 鲍信 · 血路 | [gz_bc_xuelu](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenXia.js#L92-L130) | L1 | L3 看杀与过拆顺序，红基本换摸保防。L1 余杀拆敌 | 剩余次数为零 |  |
| 孙狼 · 拒役 | [gz_bc_juyi_shu](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenXia.js#L131-L155) | L3 | L3 有有效反杀或可扛血救一血友才拦 | 无杀可反 |  |
| 孙狼 · 应绶 | [gz_bc_yingshou](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenXia.js#L156-L169) | N/A | N/A 阵中首杀摸，否则红桃锦囊改杀 | 阵法外 |  |
| 留赞 · 踵乂 | [gz_bc_zhongyi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenXia.js#L170-L191) | L1 | L2 看自救和用值才失血。L1 低费转牌 | 一血无救 |  |
| 刘表 · 勘镇 | [gz_bc_kanzhen](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenXia.js#L192-L217) | L3 | L3 按压顶顺序、已知杀和未知量估宴伤 | 已知杀在敌手 |  |
| 刘表 · 偏安 | [gz_bc_pianan](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenXia.js#L218-L240) | L1 | L1 异色转闪走默认材料，后续封色自动 | 弃色封救牌 |  |
| 呼延氏 · 和附 | [gz_bc_hefu](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenXia.js#L241-L250) | N/A | N/A 应变成功自动双方摸 | 未触发应变 |  |
| 呼延氏 · 雍仪 | [gz_bc_yongyi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenXia.js#L251-L280) | L0 | L1 负态度施压。L0 对方默认暗置。L1 槽偏副 | 一血不能失 | [SR-043](issues.md#sr-043) |
| 夏侯霸 · 豹烈 | [gz_bc_baolie](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenXia.js#L281-L320) | L2 | L2 避已知杀偏空手可拆，强制人数兜底 | 空手敌 |  |
| 文钦 · 犷骜 | [gz_bc_guangao](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenXia.js#L321-L359) | L1 | L2 追加按杀收益。L1 偶手摸后取消友目标 | 偶手可护友 |  |
| 许攸 · 恃才 | [gz_bc_shicai](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenXia.js#L360-L367) | N/A | N/A 伤害分支自动摸或清手 | 多点伤害 |  |
| 许攸 · 成略 | [gz_bc_chenglve](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenXia.js#L368-L384) | L1 | L1 默认助摸，受伤按态度赠鱼 | 未被伤害 |  |
| 司马孚 · 彰定 | [gz_bc_zhangding](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenXia.js#L385-L413) | L1 | L1 最多项强弃走通用，零项自动跳 | 无最多项 |  |
| 司马孚 · 恸君 | [gz_bc_tongjun](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenXia.js#L414-L424) | L1 | L1 低值非救牌换危者随机暗手 | 目标手已知桃 |  |
| 潘濬 · 观微 | [gz_bc_guanwei](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenXia.js#L425-L449) | L2 | L2 supportCost 需正态度且可获牌，保基本，弃同花色预算9异色6。L2 同花色插入双阶段，异色且对方手牌至少三张时用真实可用牌判定是否给出牌阶段 | 同色无需选阶段 | [SR-001](issues.md#sr-001) |
| 潘濬 · 公清 | [gz_bc_gongqing](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenXia.js#L450-L468) | N/A | N/A 自动忽略防减 | 未发生减免 |  |
| 彭羕 · 忿傲 | [gz_bc_fenao](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenXia.js#L469-L489) | L2 | L2 危血保救闪，否则低值手转无中 | 危血留闪 |  |
| 彭羕 · 矜才 | [gz_bc_jincai](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenXia.js#L490-L517) | L2 | L3 避残血反噬，按锦囊效果追加。L2 比较清手成本与免损 | 空手无法拒 |  |
| 霍弋 · 忠绝 | [gz_bc_zhongjue](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenXia.js#L518-L530) | L1 | L1 强弃至少一，通用弃量未绑伤害 | 清空可复原 | [SR-011](issues.md#sr-011) |
| 霍弋 · 死拒 | [gz_bc_siju](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenXia.js#L531-L571) | L2 | L2 伤锦用值扣叠置代价 | 翻面额外代价 |  |
| 苏飞 · 数荐 | [gz_bc_shujian](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenXia.js#L573-L603) | L2 | L2 按支援费用和第三次收益弃。L2 伤时按危血估三牌换疗 | 第三次赠不起 |  |
| 陶璜 · 赂遗 | [gz_bc_luyi](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenXia.js#L604-L628) | L1 | L1 低价非基本，偏自己与负分对手 | 赢家是自己 |  |
| 陶璜 · 破伏 | [gz_bc_pofu](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenXia.js#L629-L657) | L0 | L1 响应按需互转。L0 有实体时默认获得 | 当前角色为友 | [SR-044](issues.md#sr-044) |
| 刘伶 · 悠悠 | [gz_bc_youyou](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenXia.js#L658-L670) | N/A | N/A 第二锦囊自动无效摸离场 | 回合内首次锦囊 |  |
| 刘伶 · 忽忽 | [gz_bc_huhu](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenXia.js#L671-L720) | L0 | L2 无桃或负血开。L0 酒材料按钮同分 | 已有自救桃 | [SR-045](issues.md#sr-045) |
| 马日磾 · 秉节 | [gz_bc_bingjie](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenXia.js#L721-L741) | L3 | L3 按军令种类自评，回击者合并牌效与令值 | 执行会死 |  |
| 马日磾 · 续传 | [gz_bc_xuchuan](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenXia.js#L742-L756) | L2 | L2 友弃牌按使用价值选，执行前重验 | 弃牌已离区 |  |
| 朱灵 · 急陷 | [gz_bc_jixian](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenXia.js#L757-L772) | L2 | L2 按条件数、藤甲与一血失手风险筛敌 | 敌有藤甲 |  |
| 刘巴 · 流转 | [gz_bc_liuzhuan](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenXia.js#L773-L808) | L3 | L3 按可获友数限收，结算先己后态度 | 友禁获 |  |
| 刘巴 · 浪迹 | [gz_bc_langji](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenXia.js#L809-L819) | N/A | N/A 未被指定双向增距 | 已被指定 |  |
| 诸葛恪 · 傲才 | [aocai](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/character/sp/skill.js#L39784-L39972) | L2 | L2 回合外看顶交原响应评分，濒死查态度 | 牌顶无基本 |  |
| 诸葛恪 · 黩武 | [gzduwu](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/rest.js#L9936-L10086) | L2 | L3 避濒死反噬选令。L2 执行方比令与拒伤 | 拒令后获救 |  |
| 黄祖 · 袭射 | [gz_bc_xishe](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenXia.js#L820-L846) | L3 | L3 每次复算敌方、藤甲、伤害和血差，直击一血费限10，否则直击6或普通4，击杀再询问换副 | 无直击 |  |
| 杨艳&杨芷 · 福极 | [gz_bc_fuji](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenXia.js#L847-L869) | L2 | L2 看剩余手限与存祸量再换摸 | 血低需留限 |  |
| 杨艳&杨芷 · 祸埋 | [gz_bc_huomai](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenXia.js#L870-L894) | L0 | L1 默认低使用价值牌存祸。L0 移祸按钮同分 | 移最后一祸 | [SR-046](issues.md#sr-046) |
| 郭槐 · 哲妇 | [gz_bc_zhefu](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenXia.js#L895-L910) | L1 | L2 偏空手敌。L1 同名弃走默认 | 对方有同名牌 |  |
| 郭槐 · 遗毒 | [gz_bc_yidu](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenXia.js#L911-L936) | L1 | L1 按敌意选未伤。L1 首张后归零保单色 | 明示异色 | [SR-058](issues.md#sr-058) |
