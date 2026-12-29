# 汉晋国战 AI 架构与执行约定

[路线图](roadmap.md) · [实验协议](benchmark.md) · [国战测试指南](../test/README.md)

**MUST** 表示规则、信息边界和验收要求。**SHOULD** 是优先采用的方案，替代时说明理由和对比结果。**EXAMPLE** 表示尚未校准的数值、路径草案、伪代码或假想局面。例子的行为条件需要验证，示例常数不能直接当作实测结论。设计中的新接口以合并后的实现为准。

## 一次决策怎样完成

1. **引擎提供合法候选。** 选将走 `patch/game.js` 与 `patch/content.js`，卡牌和技能继续走已有的 order、result、check、effect 和事件选择回调。只接入当前 PR 指定的国战入口。强制事件、无候选和玩家操作各走原路径。
2. **战略层决定当下目标。** `patch/get.js` 的公开势力、态度、威胁与集火判断先得到阵营局势和合作条件。例如，魏三人装备齐全、蜀二人有一残血、吴群各一、另有一名暗将。蜀方优先保队友、压魏、暂缓消耗弱方。暗将仍保留未知状态。
3. **战术层比较操作。** 估算本次伤害、救援、击杀、防御资源和下回合风险。短期击杀、长期威胁与势力胜势各自记录。选择结束出牌也是合法结果。
4. **武将层修正收益。** 张飞增加后续杀的边际价值，关羽要保留可转换红牌，孙尚香失去装备可能过牌，郭嘉受到非致命伤害会反馈资源。分包 AI 提供特例，不重写整套战略。特殊技能可拒绝不适用的通用估算并回退原处理。
5. **执行前复核。** 选择后只提交一个合法动作。对方响应、技能打断、血量或资源变化后重建上下文。记录理由和备选，不在打分中执行实际技能。

<a id="context"></a>

## 数据与依赖方向

EXAMPLE 下例描述决策中的只读视图。战略和预测是由可见输入派生的附加结果，构造快照时不反调战略层。

```json
{
  "decisionId": "r3-s4-e82",
  "viewer": 4,
  "self": {"hp": 2, "maxHp": 4, "handCount": 5},
  "resources": {"sha": 2, "shan": 1, "tao": 1},
  "players": [{"seat": 6, "knownCards": ["sha"], "unknownCount": 2, "publicGroup": "unknown"}],
  "strategy": {"objective": "protectAlly", "primaryEnemy": "wei", "focusSeat": 6},
  "estimates": [{"seat": 6, "threat": 8.5, "pShan": 0.3}]
}
```

```mermaid
flowchart TD
    V[可见快照] --> C[资源与规则查询]
    C --> B[身份与手牌估计]
    B --> S[战略目标]
    S --> T[行动净收益]
    T --> K[武将修正]
    K --> P[选择与复核]
```

MUST 底层不得走 `attitude → threat → get.effect → attitude` 环。把不含立场的资源查询和依赖立场的行动评价拆开。按观察者、事件和决策序号隔离缓存，嵌套响应分开存放，退出时释放。禁止把缓存跨越用牌、移动、摸牌、掉血、换将、明置和洗牌。记牌与推断的跨回合证据单独由事件更新。

| 数据 | 允许 | 禁止 |
| --- | --- | --- |
| 本人 | 自己的手牌、主副将、合法身份选择 | 从其他 AI 的缓存借用情报 |
| 对手 | 明置信息、公开数量、按规则仍有效的已知牌 | 未明置武将、未知手牌、未来牌序、未公开策略版本 |
| 测试工具 | 终局真值、重跑清单、结算后标签 | 在决策调用前把真值或未来动作传给策略 |

## 评分接口与兼容性

SHOULD `evaluate(action, view, policy)` 返回 `{score, parts, reasons, supported}`。每个分项带来源和 effectKey。对同一效果采用一项主估值加必要的差额修正。禁止将已计算敌友态度的 `get.effect` 再乘同一态度。若使用引擎返回的综合值，先列明其中已经包含的修正。

```text
utility = baseEffect + strategyDelta + skillDelta − resourceCost − risk
if unsupported or nonFinite: use original legal policy
if deterministic test: inject rng and clock
if current legal set changed: discard decision and recompute
```

EXAMPLE 残血需留桃时对消耗桃扣分。若这一动作是救援即将阵亡的核心队友，比较救援与保留价值。禁止通用保牌规则一票否决所有救援。确定胜利、强制规则和信息边界不参与随机调权。

## 交付与回退

- MUST 遵循仓库 AGENTS.md。以 group 和 doubleGroup 排除任一侧含晋的武将及其技能，跳过归档内容。全池按公开维护范围，不臣上中下各 15，合计 45。禁用某势力只影响配将和声明。禁止改变选将池、规则、联机同步、素材和玩家选择权。
- MUST 测试时验证每项真实调用入口，直接测 helper 之外至少覆盖一条集成路径。`run.mjs` 按场景名筛选，纯 Node 测试另用 `node --test`。浏览器由 `dist/web` 启动，变更后先构建。分开报告技能发动、被动效果和策略质量。
- SHOULD 同设备同构建测热身后耗时、p50、p95、最大值、样本数和回退率。普通回调与规划器分开计时。比较基线前先冻结可接受增幅，规划器按 AI-10 的额外预算验收。桌面结果不可替代 iPhone PWA 实测。
- MUST 单次评分失败时保证能回到原合法选择，实验侧则显式记录异常和真实生效版本。保留可关闭的策略接入点或可单独回退的提交，避免永久维护两套引擎。每项单独 worktree 和 PR，不顺带实施下游。
