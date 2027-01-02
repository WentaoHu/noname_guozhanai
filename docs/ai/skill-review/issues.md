# 决策问题与反例

[回到报告](README.md) · [逐技能目录](catalog.md) · [原始数据](issues.jsonl)

频度均未知。当前基线没有全池合法机会与决策错误分母。请先用局面和反例验证，再按结论决定是否改策略。

## SR-001

**潘濬 · 观微** · P0 · 信息越界 · 已确认越界读取 · 回调对照

- **局面**　观微弃牌与出牌花色不同，队友三张全暗，仅一局有正收益牌
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenXia.js#L440)**　hasCard 读取真手，插入出牌或摸牌随之改变
- **验收方向**　改用已知牌和手数，公开信息相同时所选阶段一致
- **保留反例**　同花色本来就给两阶段
- **去向**　SKILL-02 · AI-09

## SR-002

**吕布 · 无双** · P0 · 信息越界 · 已确认越界读取 · 回调对照

- **局面**　吕布杀同手数暗敌，暗闪一张换两张
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/character/standard/skill.js#L2024)**　直击标签读取实际闪数，返回由未否决变为否决
- **验收方向**　只用已知闪、未知量和公开防具，查标签调用者
- **保留反例**　双闪已展示可改变评估
- **去向**　SKILL-02 · AI-09

## SR-003

**吕布 · 无双** · P0 · 信息越界 · 已确认越界读取 · 回调对照

- **局面**　吕布手中无杀，对方相同手数中一张暗杀换成两张
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/character/standard/skill.js#L2065)**　决斗标签用真实杀数除二比较
- **验收方向**　同观察结果相同，沿决斗响应路径查透传
- **保留反例**　本人杀数变化允许重算
- **去向**　SKILL-02 · AI-09

## SR-004

**关羽 · 武圣** · P1 · 高 · 定向复现并修正，泛化待复核 · AI-07 扩展 a416f61d0 → fdcae047b

- **局面**　关羽张飞普通杀后余红闪，仍能再杀致死
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L1526)**　原主动材料为 5 减价值。关张首杀后，红闪从 −2 调整为 6，第二杀实际击杀。保留一血防御反例
- **验收方向**　记录二次候选、顺序和材料分，确认可杀则续杀
- **保留反例**　次数用完或无把握且需末闪
- **去向**　SKILL-02 · AI-10
- **回调对照**　seed 521 固定第 3 题原版只出普通杀，候选追加武圣。第 4 题两版均保留红闪。未放开无次数、需保留第三方等情形
- **历史分母**　AI-07 原生六题中五个致死机会漏一，非武圣单技分母

## SR-005

**刘备 · 仁德** · P1 · 高 · 定向复现并修正，泛化待复核 · AI-07 扩展 a416f61d0 → fdcae047b

- **局面**　刘备可交杀，张飞能接杀打到敌人
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L1390)**　末张杀无法有效自用时检查下家获牌、行动与射程。五个可交窗口从 0/5 到 5/5，翻面反例两版均 5/5
- **验收方向**　比较自用与友军可达追击，检查赠牌后实际消费
- **保留反例**　张飞翻面或被乐
- **去向**　SKILL-02 · AI-07B
- **回调对照**　seed 521 刘备交杀候选由 −1 到 8，张飞使用原牌攻击第三席。下家有乐或无射程的固定题仍保留杀
- **历史分母**　AI-07 第1组交杀和翻面反例共两题，通过一题

## SR-006

**张春华 · 扼绝** · P1 · 高 · 待验证假设 · 源码

- **局面**　空手伤敌不致死，可失去保命技或低收益技
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/jinStandard.js#L421)**　无额外检查，控制默认第一项，移除跟随将牌
- **验收方向**　比较可见槽损，普通增伤不足则不发动
- **保留反例**　增伤立即终局
- **去向**　SKILL-02 · AI-08

## SR-007

**杜预 · 三陈、杜预 · 破竹** · P1 · 高 · 待验证假设 · 回调对照

- **局面**　三类已弃，主杜预尚有廉价材料及合法破竹敌人
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinZhen.js#L468)**　控制回调恒0，只摸一，不清次数也不增加破竹额度
- **验收方向**　比较再循环与破竹净值，复原须同时验证两计数
- **保留反例**　无后手或接收者是敌
- **去向**　SKILL-02 · AI-10

## SR-008

**刘氏 · 躬亲、刘氏 · 结草** · P1 · 高 · 待验证假设 · 源码

- **局面**　友零血，摸四后可低价凑四色但最便宜四张重复
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenZhong.js#L60)**　save 通用强弃未奖励四色
- **验收方向**　枚举可弃四色，确认桃可用且能救则择低成本组合
- **保留反例**　缺花色或被完杀阻断
- **去向**　SKILL-02 · AI-10

## SR-009

**刘氏 · 结草、刘氏 · 躬亲** · P1 · 高 · 待验证假设 · 源码

- **局面**　结草第一名应答者有四色，次位仍能救
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenZhong.js#L292)**　默认答应后复用普通强弃，答应即截断
- **验收方向**　看当前关系和救援能力，接手后复用四色求解
- **保留反例**　无后援时可以尝试过牌
- **去向**　SKILL-02 · AI-10

## SR-010

**曹丕 · 放逐** · P1 · 高 · 待验证假设 · 源码

- **局面**　一血被放逐，四张低价牌名字数和超过七，无救
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L1095)**　平置只按6减牌价，未核失血
- **验收方向**　比较整组字数，拒绝致死平置或换短名
- **保留反例**　有安全组合且下一回合关键
- **去向**　SKILL-02 · AI-10

## SR-011

**霍弋 · 忠绝** · P1 · 高 · 待验证假设 · 源码

- **局面**　横置受一点伤，多张低价且弃完也不能复原
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenXia.js#L523)**　强弃上限无限，减伤最低为零
- **验收方向**　弃至防住为止，另算清手复原
- **保留反例**　清手解除叠置有更高收益
- **去向**　SKILL-02 · AI-10

## SR-012

**羊祜 · 顺流** · P1 · 高 · 待验证假设 · 源码

- **局面**　属性伤敌后多名横友各只有一件关键装备
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/jinStandard.js#L282)**　默认接受后依次强拆，未汇总友损
- **验收方向**　按座次计算友损和拆敌净益，可拒绝
- **保留反例**　友负装或失装摸牌
- **去向**　SKILL-02 · AI-07B

## SR-013

**小乔 · 天香** · P1 · 高 · 待验证假设 · 源码

- **局面**　两项可用，敌多伤且卖血，弃的是废红桃
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L2781)**　首项造成伤害并补敌多牌
- **验收方向**　同时比较失血给牌与伤害摸牌，联合选人
- **保留反例**　友卖血且能存活
- **去向**　SKILL-02 · AI-10

## SR-014

**伏完 · 谋溃** · P1 · 高 · 待验证假设 · 源码

- **局面**　对敌直击，敌有高价可拆装备且无失装收益
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/han.js#L774)**　默认只摸，不利用无反拆风险
- **验收方向**　可两项都做并核实直击未失效
- **保留反例**　对面可闪且我唯一装备贵重
- **去向**　SKILL-02 · AI-09

## SR-015

**田丰 · 随势** · P1 · 高 · 待验证假设 · 源码

- **局面**　四血多桃闪友亡，无失血附加风险
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L3643)**　有可弃手牌时布尔默认真，全弃
- **验收方向**　估整手防御和血值，允许掉一血
- **保留反例**　一血无救应弃
- **去向**　SKILL-02 · AI-10

## SR-016

**张春华 · 伤逝** · P1 · 高 · 待验证假设 · 源码

- **局面**　无补摸缺口，当前回合者为明友且手更多
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/jinStandard.js#L407)**　可冰杀时选材强制，发动前未比较友伤
- **验收方向**　无益友杀先拒，敌杀只付必要材料
- **保留反例**　友能卖血获益
- **去向**　SKILL-02 · AI-09

## SR-017

**张华 · 复礼** · P2 · 中 · 待验证假设 · 源码

- **局面**　复礼多摸后最低价牌与唯一救命桃同花色，另有闲花色
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/jinStandard.js#L588)**　默认接受并按单牌选，整花色受禁
- **验收方向**　按本回合封锁总损与交友收益选花色
- **保留反例**　本回合已无该花色用途
- **去向**　SKILL-02 · AI-09

## SR-018

**张辽 · 突袭** · P2 · 中 · 待验证假设 · 源码

- **局面**　突袭获得唯一闪且本回合杀已饱和
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L204)**　只要无桃无中就倾向展示转杀
- **验收方向**　先验杀余量与防御缺口再展示
- **保留反例**　有连弩可转化斩杀
- **去向**　SKILL-02 · AI-10

## SR-019

**曹仁 · 伪溃** · P2 · 中 · 待验证假设 · 源码

- **局面**　伪溃看见敌无闪，手牌有桃和废牌
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L1297)**　明牌按钮默认同分，顺序可决定弃牌
- **验收方向**　按目标已公开价值拆救援或威胁牌
- **保留反例**　存在失牌收益或只有一张
- **去向**　SKILL-02 · AI-09

## SR-020

**黄月英 · 藏机** · P2 · 中 · 待验证假设 · 源码

- **局面**　一次弃两件非马，负装先于救命防具
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L2394)**　强选按钮等分，可能留下负装
- **验收方向**　按留装净值并比较放弃
- **保留反例**　伤狮离场可回血
- **去向**　SKILL-02 · AI-10

## SR-021

**唐姬 · 诀别** · P2 · 中 · 待验证假设 · 源码

- **局面**　友亡只剩一张低值牌，受益者可正常摸牌
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/han.js#L886)**　有遗牌默认给全而非摸三
- **验收方向**　比较已知遗牌与三张期望，未知仅用数量
- **保留反例**　唯一桃可以立即救命
- **去向**　SKILL-02 · AI-10

## SR-022

**何进 · 谋诛** · P2 · 中 · 待验证假设 · 源码

- **局面**　被谋诛者杀与决斗皆可用，敌明示闪而无杀
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/han.js#L510)**　默认首项杀，再强制选人
- **验收方向**　受令者比较两牌效果与弃牌惩罚
- **保留反例**　杀可直击
- **去向**　SKILL-02 · AI-09

## SR-023

**贾充 · 通法** · P2 · 中 · 待验证假设 · 源码

- **局面**　自然条件已满足且无附加项，同势有低价弃牌
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/jinStandard.js#L226)**　付费使用普通估值，grantAdaptation 可在支付后发现没有待处理项
- **验收方向**　零边际收益保牌，另计交友用途
- **保留反例**　交友可救急
- **去向**　SKILL-02 · AI-10

## SR-024

**管亥 · 诱阙** · P2 · 中 · 待验证假设 · 源码

- **局面**　最低饵一点，自己多张高点救牌，敌明示高点
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqingNu.js#L471)**　目标负常量，败后弃高手风险未定价
- **验收方向**　同时算雷杀反打与败弃成本
- **保留反例**　空手反打可获益
- **去向**　SKILL-02 · AI-09

## SR-025

**虞翻 · 纵玄** · P2 · 中 · 待验证假设 · 源码

- **局面**　弃牌有桃和废牌，下一摸为敌方
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchen.js#L144)**　置顶按钮默认同分累选
- **验收方向**　按下一判摸和直言安排顺序，必要时不置顶
- **保留反例**　己方即将摸取
- **去向**　SKILL-02 · AI-10

## SR-026

**杨骏 · 截诏** · P2 · 中 · 待验证假设 · 源码

- **局面**　原锦囊对己方有益，可替换成首项伤害锦囊
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenZhong.js#L941)**　替换牌按钮同分，原目标按态度
- **验收方向**　按实际使用者和观察者联合评牌与目标，保留原牌可选
- **保留反例**　原锦囊有害且替换有利
- **去向**　SKILL-02 · AI-10

## SR-027

**李秀 · 誓众** · P2 · 中 · 待验证假设 · 源码

- **局面**　誓众可追加两敌，其中一人与原目标场牌数相同
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqingNu.js#L552)**　追加分只看杀效，摸牌靠最终去重
- **验收方向**　比较保留不同计数摸牌与多杀收益
- **保留反例**　重数敌一血可击杀
- **去向**　SKILL-02 · AI-10

## SR-028

**李傕、郭汜 · 凶算** · P2 · 中 · 待验证假设 · 源码

- **局面**　友有两个已耗限定，只有后者近期可用
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinBian.js#L325)**　目标本人重置控制默认列表首项
- **验收方向**　按可发动窗口和公开局势排序
- **保留反例**　仅雄异可重置
- **去向**　SKILL-02 · AI-10

## SR-029

**邹氏 · 祸水** · P2 · 中 · 待验证假设 · 源码

- **局面**　双明敌副将有关键防技，主将已无收益
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/qun.js#L259)**　暗置槽位默认首项
- **验收方向**　比较明槽移除代价和再亮收益
- **保留反例**　主将有更高威胁
- **去向**　SKILL-02 · AI-08

## SR-030

**王平 · 将略** · P2 · 中 · 待验证假设 · 源码

- **局面**　同势可亮两槽，次槽能立即救人
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinQuan.js#L209)**　响应将略默认第一个可亮槽
- **验收方向**　比较暴露成本、技能收益与拒绝
- **保留反例**　只亮首槽可避免暴露保命技
- **去向**　SKILL-02 · AI-08

## SR-031

**张让 · 滔乱** · P3 · 低 · 待验证假设 · 源码

- **局面**　暗张让有数种合法锦囊，只有后项可救场
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/han.js#L438)**　虚拟列表无check走恒1，亮将未计价
- **验收方向**　按使用价值扣明置成本，允许保留
- **保留反例**　只剩单一响应
- **去向**　SKILL-02 · AI-08

## SR-032

**张让 · 滔乱** · P3 · 低 · 待验证假设 · 源码

- **局面**　红多需暗置，首槽有持续防护
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/han.js#L492)**　双明可暗时默认第一槽
- **验收方向**　按暴露与再亮收益选槽
- **保留反例**　只有一槽可暗
- **去向**　SKILL-02 · AI-08

## SR-033

**王元姬 · 识人** · P3 · 低 · 待验证假设 · 源码

- **局面**　三家声明，一家全手已知与宣称矛盾
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/jinStandard.js#L306)**　揭示按钮无差别，未利用已知矛盾
- **验收方向**　优先验证可确定的错报，再查拿牌结算
- **保留反例**　无公开线索不应读暗手
- **去向**　SKILL-02 · AI-09

## SR-034

**夏侯徽 · 宜室** · P3 · 低 · 待验证假设 · 源码

- **局面**　同势残血弃牌者可收桃，牌堆里先列杀
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/jinStandard.js#L337)**　两步按钮同分
- **验收方向**　先匹配受赠者需求再取自用牌
- **保留反例**　仅一张可分
- **去向**　SKILL-02 · AI-09

## SR-035

**张虎&乐綝 · 果毅** · P3 · 低 · 待验证假设 · 源码

- **局面**　先一人只可给手牌，第二人可弃甲或给废手牌
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/jinStandard.js#L447)**　默认弃装可能凑齐两项触发追加伤害
- **验收方向**　按前人公开选择和拆装代价应答
- **保留反例**　负装离场能救命
- **去向**　SKILL-02 · AI-10

## SR-036

**徐盛 · 疑城** · P3 · 低 · 待验证假设 · 源码

- **局面**　受杀摸到负收益装备，末尾可弃废牌
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinZhen.js#L317)**　控制首选用装，失败才转弃
- **验收方向**　按替换净值与回合末费用选，核实是否真的使用
- **保留反例**　空栏有救命甲
- **去向**　SKILL-02 · AI-10

## SR-037

**陆抗 · 决堰** · P3 · 低 · 待验证假设 · 源码

- **局面**　有多杀但所有目标在距离内
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinQuan.js#L313)**　摸点倾向全用，加距离默认首档
- **验收方向**　联合算可达敌人数与可用杀，保留次数或取消加距
- **保留反例**　缺手且无余杀
- **去向**　SKILL-02 · AI-10

## SR-038

**陆抗 · 恪守** · P3 · 低 · 待验证假设 · 源码

- **局面**　独吴已有鱼且濒危空手
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinQuan.js#L354)**　默认再拿标记
- **验收方向**　比较立即摸防和留鱼
- **保留反例**　后续有更值钱的标记用法
- **去向**　SKILL-02 · AI-10

## SR-039

**程普 · 醇义** · P3 · 低 · 待验证假设 · 源码

- **局面**　多种国战标记均可转酒
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqing.js#L339)**　按钮同分，未核各标记用途
- **验收方向**　优先花冗余标记保留救援
- **保留反例**　只一标记且酒能救命
- **去向**　SKILL-02 · AI-10

## SR-040

**张世平&苏双 · 赀累** · P3 · 低 · 待验证假设 · 源码

- **局面**　取走唯一类别会让全队失去飞影
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchen.js#L110)**　可拿旧赀时等分
- **验收方向**　若造成敌人可达则保三类或拒拿
- **保留反例**　拿桃可救人
- **去向**　SKILL-02 · AI-10

## SR-041

**罗宪 · 孑守** · P3 · 低 · 待验证假设 · 源码

- **局面**　满血空手、无人肯明置
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenZhong.js#L544)**　默认失效，不能主动换两牌
- **验收方向**　结合后续伤害风险与缺牌估失血
- **保留反例**　一血无救应失效
- **去向**　SKILL-02 · AI-08

## SR-042

**孙资&刘放 · 荐极** · P3 · 低 · 待验证假设 · 源码

- **局面**　同势两荐价值悬殊且下轮有摄诏对象
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenZhong.js#L711)**　选留按钮同分
- **验收方向**　按可见换主收益与双势力冲突保留
- **保留反例**　没有可靠换将对象
- **去向**　SKILL-02 · AI-08

## SR-043

**呼延氏 · 雍仪** · P3 · 低 · 待验证假设 · 源码

- **局面**　高血目标仅明置关键防技
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenXia.js#L261)**　默认暗置而非付血
- **验收方向**　比较本回合被集火风险和失血代价
- **保留反例**　一血无救应暗置
- **去向**　SKILL-02 · AI-08

## SR-044

**陶璜 · 破伏** · P3 · 低 · 待验证假设 · 源码

- **局面**　唯一目标牌已落区，当前回合敌仅一血无防
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenXia.js#L651)**　默认拿牌
- **验收方向**　比较立即伤害和回收净值
- **保留反例**　当前角色是友
- **去向**　SKILL-02 · AI-10

## SR-045

**刘伶 · 忽忽** · P3 · 低 · 待验证假设 · 源码

- **局面**　暂存牌含桃和低价牌，濒死者可选酒材料
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenXia.js#L697)**　同分选牌可能消耗可归还的关键牌
- **验收方向**　只按选择者可见信息和归还关系定成本
- **保留反例**　不可见时不按实际牌名排序
- **去向**　SKILL-02 · AI-09

## SR-046

**杨艳&杨芷 · 祸埋** · P3 · 低 · 待验证假设 · 源码

- **局面**　多祸可移，移牌可能触发不同弃堆联动
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenXia.js#L890)**　同分移首张
- **验收方向**　先验证有无可观察差异，等价则关闭
- **保留反例**　仅比较祸数时完全等价
- **去向**　SKILL-02 · AI-10

## SR-047

**曹操 · 奸雄、崔琰 · 代行** · P3 · 低 · 待验证假设 · 源码

- **局面**　两实体合成伤害，首张价值低第二张为关键牌
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L45)**　换牌只比首张
- **验收方向**　按仍在区的整组总收益决定
- **保留反例**　第二张已被截取
- **去向**　SKILL-02 · AI-10

## SR-048

**夏侯惇 · 刚烈** · P3 · 低 · 待验证假设 · 源码

- **局面**　多势力暗将尚无敌对证据且在对抗大势力
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L84)**　非正态度即判，未知也可受击
- **验收方向**　区分弱疑与确敌，比较反制代价
- **保留反例**　单挑或已知敌
- **去向**　SKILL-02 · AI-07B

## SR-049

**周瑜 · 反间** · P3 · 低 · 待验证假设 · 源码

- **局面**　已知敌手有多张同花色救牌
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L2961)**　只避送桃并按价值付，未配已知花色
- **验收方向**　估强弃与掉血两路并选花色
- **保留反例**　送不同花色可直接击杀
- **去向**　SKILL-02 · AI-09

## SR-050

**马腾 · 雄异** · P3 · 低 · 待核规则 · 源码

- **局面**　雄异小势力但非最低血
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/character/sp/skill.js#L39458)**　文案写最低体力，国战结算查isMinor，时机按血手
- **验收方向**　确认国战规则后再核回血预期
- **保留反例**　非国战分支确按最低体力
- **去向**　技能维护 · AI-08

## SR-051

**司马师 · 夷灭** · P3 · 低 · 待验证假设 · 源码

- **局面**　普通敌将已必死且无锁血
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/jinStandard.js#L167)**　敌意即开翻倍
- **验收方向**　比较溢伤和下一窗口，允许留限定
- **保留反例**　需要压低至负血防救
- **去向**　SKILL-02 · AI-10

## SR-052

**司马懿 · 权变** · P3 · 低 · 待验证假设 · 源码

- **局面**　首次用红桃，尚有红桃桃可救命
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/jinStandard.js#L369)**　默认封当阶段同花色换卜算
- **验收方向**　核余牌可用次序与锁色成本
- **保留反例**　本阶段无同花色后手
- **去向**　SKILL-02 · AI-10

## SR-053

**卞夫人 · 约俭** · P3 · 低 · 待验证假设 · 源码

- **局面**　轮内首友满血将大量弃牌，后友重伤
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinBian.js#L97)**　默认首个同势准备使用
- **验收方向**　比较上限增量和未弃补摸可能性
- **保留反例**　首友能稳定不弃摸一
- **去向**　SKILL-02 · AI-07B

## SR-054

**荀勖 · 拨律** · P3 · 低 · 待验证假设 · 源码

- **局面**　友有明示应变且能满足对应条件，自己无收益
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/hanjinBian.js#L426)**　只给自己，重铸看最低价
- **验收方向**　将可见条件与材料花色配对再择人
- **保留反例**　对方未明示应变不得假定有
- **去向**　SKILL-02 · AI-09

## SR-055

**胡奋 · 转征** · P3 · 低 · 待验证假设 · 源码

- **局面**　公开友副将互换可分别解锁副将技
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqing.js#L494)**　rotation 对他人给零
- **验收方向**　评双方槽收益后交对方自决
- **保留反例**　友暗副无依据时保留
- **去向**　SKILL-02 · AI-08

## SR-056

**曹叡 · 兴宫** · P3 · 低 · 待验证假设 · 源码

- **局面**　自己横置，无公开属性威胁且友多
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/bingqingFa.js#L147)**　可重置时布尔恒真
- **验收方向**　比较邀友摸牌净益与解链收益
- **保留反例**　已知敌火攻应重置
- **去向**　SKILL-02 · AI-09

## SR-057

**阮籍 · 行慎** · P3 · 低 · 待验证假设 · 源码

- **局面**　本回合第三次机会，仅两张废牌其余为桃
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenZhong.js#L645)**　重复发动仍只查两张可支付
- **验收方向**　按实际递增张数和留牌下限决策
- **保留反例**　摸后全可低费支付
- **去向**　SKILL-02 · AI-10

## SR-058

**郭槐 · 遗毒** · P3 · 低 · 待验证假设 · 源码

- **局面**　未伤敌有两张同色明牌
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/buchenXia.js#L927)**　第二按钮归零，通常只取一张
- **验收方向**　已知两张同色可一起弃，查按钮是否可辨
- **保留反例**　两张颜色未知取一可保证弃
- **去向**　SKILL-02 · AI-09

## SR-059

**关羽 · 武圣** · P3 · 低 · 待核规则 · 源码

- **局面**　红桃非杀伤害单一有装敌
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L1552)**　文字写红桃牌，心子技额外要求杀
- **验收方向**　先核规则，再判断是否存在追击窗口
- **保留反例**　红桃杀仍正常进过滤
- **去向**　技能维护 · AI-10

## SR-060

**蒋钦 · 鸟翔** · P3 · 低 · 已确认引用缺口 · 回调对照

- **局面**　四人围攻杀，检查全局声明和主效果
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/zhen.js#L370)**　全局键未注册，主结算仍将闪数设二或递增
- **验收方向**　核清是否有额外职责再清理或补注册
- **保留反例**　不足四人不触发是规则
- **去向**　技能维护 · 技能维护

## SR-061

**夏侯渊 · 神速** · P3 · 中 · 待核引用 · 源码

- **局面**　暗将关闭神速预亮，判定前仍有第一段机会
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L461)**　group 为 gz_shensu_1，preHidden 列作 gz_hensu_1，界面按数组写预隐藏集合
- **验收方向**　核对 hiddenskill 开关与触发事件，确认是否影响提示或 AI
- **保留反例**　已明置或不走预隐藏路径
- **去向**　技能维护 · AI-08

## SR-062

**夏侯渊 · 神速** · P3 · 中 · 待验证假设 · 源码

- **局面**　无弃牌压力，自己三血，最后一敌一血且公开不能闪
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L486)**　弃牌前因 needsToDiscard 为假拒绝无距杀
- **验收方向**　比较支付一血后的终局收益，允许无溢出击杀
- **保留反例**　伤害被防或失血会危及自身
- **去向**　SKILL-02 · AI-10

## SR-063

**曹丕 · 放逐** · P3 · 中 · 待验证假设 · 源码

- **局面**　曹丕已损三血，敌下回合即将爆发且无法弃四平置
- **[当前路径](https://github.com/WentaoHu/noname_guozhanai/blob/8f8cf08a24502c562e954b6755b21db1e7ffd16f/apps/core/mode/guozhan/src/skill/character/normal.js#L1081)**　损血达三时直接拒绝叠置敌人，现行目标固定摸二
- **验收方向**　比较阻止行动与送两牌损益，不让旧血差阈值独自否决
- **保留反例**　敌有余牌可立即平置或受益于翻面
- **去向**　SKILL-02 · AI-07B
