# 国战技能场景测试

用例从一个已知局面执行一项操作，按真实牌区、技能发动次数和事件顺序验收。每个用例运行在独立的 Playwright 浏览器上下文中。测试入口位于 [tests/guozhan/run.mjs](../tests/guozhan/run.mjs)，游戏网页和 PWA 不包含此入口。

## 运行

使用仓库的 Node 和 pnpm 环境。首次安装后运行以下命令。

```sh
pnpm install --frozen-lockfile
pnpm test:guozhan
```

默认使用 Windows 上的 Edge，其他平台默认使用 Chrome。没有系统浏览器时可用 `pnpm exec playwright-core install chromium` 安装 Chromium 并设置环境变量 `HARNESS_BROWSER=chromium`。运行器使用 playwright-core，安装依赖时不会一并下载浏览器。

```sh
pnpm test:guozhan 涉猎
pnpm test:guozhan:built 枭姬
pnpm test:guozhan:built
```

第一条会重新打包。后两条复用现有的 `dist/web`，适合只改了测试时使用。改过游戏源码后重新运行 `pnpm test:guozhan`。可选参数按用例名称包含的文字筛选，零匹配、异常、超时或断言失败均返回非零退出码。设置 `HARNESS_TRACE=1` 可以打印通过用例的事件记录。

## 怎样加一个用例

武将技能按武将 ID 分文件，同一武将的所有场景放在同一个文件。例如 [蒋琬](../tests/guozhan/skills/gz_jiangwan.test.mjs)、[吕蒙](../tests/guozhan/skills/gz_lvmeng.test.mjs) 和 [孙尚香](../tests/guozhan/skills/gz_sunshangxiang.test.mjs)。公共机制在 [rules](../tests/guozhan/rules) 下按规则组织。新增 `*.test.mjs`，导出 `scenarios` 数组即可。下面是一个可独立复制的例子。座位从 1 开始，选择按钮和牌的下标从 0 开始。

```js
export const scenarios = [{
    name: "孙尚香失去八卦阵，回合外发动枭姬",
    seed: 12345,
    players: [
        { main: "gz_sunshangxiang", vice: "gz_ganning", equip: ["bagua:club"] },
        { main: "gz_caocao", vice: "gz_zhangliao" },
    ],
    deck: ["sha:spade", "tao:heart", "shan:diamond", "jiu:club"],
    action: { type: "discardEquip", player: 1, turn: 2 },
    decisions: [{ player: 1, skill: "gz_xiaoji", type: "chooseBool", result: true }],
    expect: { hand: ["sha:spade", "tao:heart", "shan:diamond"], equip: [], deck: ["jiu:club"], skills: { gz_xiaoji: 1 } },
}];
```

- **初始状态**。按座位写明置的主副将。可选 `hp`、`maxHp`、`identity`、`hand`、`equip`、`judge`、`skills`、`marks`。卡牌用 `牌名:花色:点数[:属性]`，省略点数默认 7。例如 `sha:heart:4:fire` 是红桃 4 火杀。按牌堆顶到堆底列出 `deck`，用 `discard` 预置弃牌堆。为摸牌、亮牌和判定留足牌。每个页面使用相同算法按种子重置 Math.random，牌堆顺序单独指定。
- **操作**。标准六阶段名依次为 `phaseZhunbei`、`phaseJudge`、`phaseDraw`、`phaseUse`、`phaseDiscard`、`phaseJieshu`。单阶段直接调用相应 Player 方法。需要回合历史、开始和结束时机时用 `{ type: "turn", player: 1 }`，可传 `phases: ["phaseDraw", "phaseDiscard"]` 限定阶段。用 `{ type: "useCard", player: 2, card: "nanman", target: 1 }` 从座位 2 的手牌中选取指定牌名的第一张，对座位 1 使用。本操作适用于明确指定一个目标的场景。另有 `discardEquip` 丢弃该角色装备和 `damage` 对 target 座位造成 amount 点伤害。turn 指当前回合座位，默认为行动者。 同一角色连续用牌可写 `{ type: "useCards", player: 1, plays: [{ card: "lianjunshengyan", target: 3 }, { card: "sha", target: 3 }] }`，逐张检查合法性并等待结算。
- **决策**。按顺序匹配玩家、技能或父事件和事件名。chooseBool 接受布尔值，chooseButton 按亮出的按钮下标选择，chooseToDiscard 按实际可见牌区下标选择，chooseCard 可用 `result: { card: "shan" }` 选择一张合法的实体牌，或用 false 取消可选操作。chooseToUse 支持用 false 放弃非强制询问。在由父事件负责结算的响应窗口（例如无懈可击），用 `result: { card: "wuxie" }` 选择合法手牌。可用 `skillOptions` 指定待检查的技能 ID 及其预期可用性。没有答案、答案顺序错误、选择不合法或留有多余答案都会失败。新选择类型应在 [decisions.mjs](../tests/guozhan/harness/decisions.mjs) 中添加处理，保留真实结算步骤。
- **断言**。expect 默认检查 action.player，可用场景顶层的 `expectPlayer` 指定其他座位，按需指定 hp、hand、equip、judge、deck、discard、skills、phases。牌区比较牌名和花色，保留重复张数。牌堆与阶段按顺序比较。skills 统计同名技能内容事件的执行次数。测试失败会打印初始场景、种子、决策、实际状态和最近 50 条事件。操作超时 20 秒，事件超过 1000 条视为异常。

## 验收场景与规则依据

| 场景 | 触发动作 | 验收依据 |
| --- | --- | --- |
| 吕蒙选择涉猎 | 已拥有涉猎，进入摸牌阶段，亮五张，选第二和第三张 | 所选牌花色不同，可少取。剩余三张进弃牌堆，第六张留在牌堆顶，发动一次 |
| 吕蒙放弃涉猎 | 选择不发动 | 正常摸顶上两张，涉猎发动零次 |
| 孙尚香失去装备 | 在另一名角色回合弃置装备区的八卦阵 | 装备离区，回合外摸三张，回合内同条件摸一张 |
| 蒋琬备武 | 空装备区、旧装备、无懈响应和出牌阶段 | 黄盖使用南蛮入侵时，蒋琬用手牌无懈可击抵消，保留玉玺且体力不变。备武只有合法转化入口。 |
| 阶段复用 | 乐不思蜀判红桃、手牌超限、正常回合 | 检查判定牌与延时锦囊去向、实际弃牌、六个阶段的顺序 |

技能依据见 [枭姬说明](../apps/core/mode/guozhan/src/translate/skill/character/normal.js) 和 [涉猎说明](../apps/core/mode/guozhan/src/translate/skill/character/wushuang.js)。吕蒙用例通过 addSkill 预置已获得的涉猎，独立验证摸牌替代。谋断的获得条件需要另一组用牌历史场景。孙尚香用例用真实弃装备事件和指定的当前回合角色隔离触发条件，尚未覆盖顺手牵羊等特定来源。

## 引擎接入调查

以下路径相对于 `apps/core/`。

| 环节 | 源码入口与接入方式 |
| --- | --- |
| 启动 | `noname/init/index.ts` 的模式加载、startBefore、ui.create.arena、game.createEvent("game", false) 和 game.loop。运行器只对浏览器收到的 `mode/guozhan/index.js` 替换 start 属性，保留国战补丁、翻译、技能包及 startBefore。对照 `mode/guozhan/src/main.js` 的 start 跳过随机选将和无限 phaseLoop。 |
| 武将与座位 | `noname/game/index.js` 的 prepareArena 调用 `noname/ui/create/index.js` 的 players、me、cardsAsync 和 game.finishCards。用 `noname/library/element/player.js` 的 getId、setSeatNum、init 注册两名武将和技能。暗将流程见 `mode/guozhan/src/patch/content.js` 的 hiddenSkills、addSkillTrigger 与 `patch/player.js` 的 $showCharacter。单独写 identity 不能模拟完整的暗将和野心家规则。 |
| 牌区与状态 | `noname/game/index.js` 的 createCard2 生成实体牌。初始化用 directgain、directequip、addVirtualJudge 和 ui.cardPile。发牌前清除 `noname/ui/create/index.js` 中 cardsAsync 的延迟建堆任务。使用真实 gameDraw 空目标完成 gameDrawEnd，避免 `gameEvent.ts` 的 gameDrawed 守卫屏蔽 lose 等事件。 |
| 出牌与技能 | `noname/library/element/player.js` 的 useCard、discard、damage、phaseDraw 等生成事件。`noname/library/element/content.js` 的 phaseDraw 依次触发 phaseDrawBegin1 和 phaseDrawBegin2，再检查摸牌数。trigger 和 arrangeTrigger 分发到 `mode/guozhan/src/skill/character/normal.js` 的 gz_xiaoji 及 `wushuang.js` 的 gz_shelie。新增出牌操作要先用 canUse 检查合法性，再 await useCard。 |
| 选择 | player.js 的 chooseBool、chooseButton 等创建事件，content.js 负责对话框、本地输入及 AI。测试页只为选择事件注入 result。选牌使用实际窗口和 filterButton。chooseToDiscard 仅替换第一步，保留原有后续弃牌和触发逻辑。 |
| 队列 | `noname/game/index.js` 的 createEvent 把子事件加入 parent.next。`noname/library/element/gameEvent.ts` 的 then、start、loop、waitNext 和 trigger 处理子事件、Before/Begin/End/After、after 及暂停。场景在真实根事件内 await 操作。通过 `noname/library/element/GameEvent/GameEventManager.ts` 发布的 Noname.Game.Event.Changed 记录首次入栈，以 WeakSet 排除出栈时重复公告的父事件。 |
| 浏览器依赖 | Player 继承 HTMLDivElement。牌堆是 DOM 容器，涉猎用 ui.create.dialog、ui.selected.buttons、广播和 game.delay，初始化依赖 localStorage 和浏览器模块映射。Node 负责调度和报告，Playwright 在无头浏览器中运行引擎。 |
| 调试复用 | `noname/library/index.js` 的 lib.cheat.pt、lib.cheat.e 展示堆顶插牌和装备区处理，适合手动调试。自动场景复用底层建牌和装备方法，避免依赖 window.cheat、开发者开关和随机补装备。 |

## 边界与下一步

每例独立页面和存储。Playwright 仅从本地网页构建及测试目录提供文件，禁用服务工作线程和外部请求。应用源码与构建产物均无需加入测试分支。当前入口依赖国战模块导出格式、选牌对话框和弃牌步骤数组。升级引擎时先跑 [阶段回归](../tests/guozhan/rules/phases.test.mjs)。事件记录反映真实入栈，异步动画、浏览器时钟和网络联机仍需另测。

1. 按技能需求补充目标、响应、使用牌和明置的决策适配，增加暗将与势力断言。先用一条合法和一条非法决策验证每种适配。
2. 在 skills 里按势力分文件，加用牌、伤害、距离和次数重置的场景。优先从现有回归问题提取用例，规则歧义写入用例说明等待确认。
3. 在批量场景稳定后接入 CI，复用网页构建，失败时保存可重放的场景。可视化沙盒复用场景结构。大规模 AI 对局与规则解耦单独评估。
