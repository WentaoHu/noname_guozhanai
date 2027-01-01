# AI-19A · 印无懈与实体救援

主线 ceb9c51ee2c625c50041432b52f211dfb969f934，已含 #202 和 #312 的 ce6a56dfa。普通牌堆，seed 521，明置，统领开启，机器人实际走决斗的无懈、支付和求桃。真人对照只改可信席位标记。固定输入要求队友无漏救、无非法槽、无新增异常，沿用场景 20 秒结算上限。用 Cloud Chromium 156，Node 24，串行运行各阶段。

## 先验判据与结果

旧网页先跑 AI-14B 印无懈 5/5。旧策略在首批 9 个不同输入中符合 8 个，另有一条旧动作对照。王平一血，另一槽为士兵。三血赵云手中有一桃，庞统仍有涅槃，旧策略牺牲庞统，换白马挡决斗。候选在原 9 题中符合 9 个，保留两将，实际进入求救，用桃救至一血。禁桃时仍印。关闭 AI-19A，保留 AI-14B，恢复原支付。其余对照如下。

- 赵云一血，王平已用将略且无后手，保留涅槃。仅改为真人席或保留将略则印。赵云三血无桃或涅槃已用也印。两血王平受一点伤害不印。
- 有实体无懈则实际打出，保留庞统。追加三题覆盖已用涅槃的低净损失、龙胆与咆哮组合损失、裸衣增伤。依次印、用桃保组合、印。追加题未另跑旧网页，不计入改善。
- 13 次全部通过。逐题核对主副将、涅槃技能、再次印牌资格、出牌历史和存活。比较记录来自真实托管的 get.guozhanRecordPrint 可选钩子，按决策席调用 get.guozhanStrategyEnabled(player, "AI-19A")，默认开启。无可调实验参数。没有测手机或整局性能分位数。

## 迁移与边界

按 public-roster 238 ID（含晋 48）交叉检查 commanders 注册，40 个统领来源，印无懈为 gz_zhaoyun、gz_caoren、gz_ganning。任何合法同伴均可支付。按决策去重 5 处，已复用 1（实体牌同窗 filterCard），迁移 2（wantsToPrint 及 payPrintCost 共用 paymentPlans），特例 2（真实濒死求桃、穿心的 generalLoss 默认签名），无需迁移、能力缺口、未分类各 0。order、result、按钮共享同一判断。印牌失将沿用 AI-04 边际值，组合仅一次，保命技能不再叠同一限定技溢价，减可招翼从收益，加限一印牌机会成本。最便宜净损失大于 3 才考虑留将，3 为单桃比较的启发阈值。无替代时保留 AI-14B 的主动放弃边界。无规则、席位同步或规划器变更。

只在安全救援者面对单目标普通决斗、同势力 AI 一血且本人有当前合法桃时才考虑推迟。多目标、额外伤害、未知席、真人不依赖事后求桃。不能保证未来响应和伤害触发不变。印桃无来源。下一批复核救援竞争、翼从和士兵。局部选择证据不能推断胜率。

```sh
node --test --test-concurrency=5 tests/guozhan/ai{04,05,14}.test.mjs
node tests/guozhan/check-ai-architecture.mjs
pnpm build:web
node tests/guozhan/run.mjs AI-19A --parallel 5
node tests/guozhan/run.mjs "AI-14B 印无懈" --parallel 5
node tests/guozhan/run.mjs AI-05-6 --parallel 5
```
