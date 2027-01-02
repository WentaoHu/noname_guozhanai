# AI-01 迁移影响与验收记录

基线：`ee66cfcdd3062db3b8fb6e808d6e74db7be3d70c`（#159 合并）。任务类型 `entrypoints`，无前置 PR。本项只替换开局主动 AI 选将，不修改规则、发将、Rank/协同表、势力声明、武将技能或战斗 AI。独立工作副本中的主线生产源码与该提交一致。

## 接口与后续复核线索

- `ai/draft/selection.js`：`scoreDraftPair` 对一个合法方向返回 rank、技能协同、真实初始体力、珠联奖励、`parts`（source/effectKey）、`total`、`supported`；`scoreDraftPairs` 每个无序组合保留最佳合法方向。顺序同分保留原 `guozhanReverse` 偏好，不让双向合法组合多获得一次权重。
- `sampleDraftPair(options, random, temperature)`：稳定 softmax，初始 T=4（经验起点，尚未经胜率/Benchmark 校准），T=0 时从最高分并列项均匀抽样。`selectDraftPair` 支持合法人工输入、注入随机源和 `onInvalid`。非有限/评分异常隔离到方向；全部无可用分数时原随机回退。默认日志只记录原因，不公开候选 ID。
- `patch/get.js`：`guozhanDraftRules` 只读取当前候选武将定义、局内开放势力及规则开关；`guozhanDraftOptions` 暴露分项、`guozhanSelectDraftPair` 是跨单机/联机的公共接入点；`guozhanDraftChoiceValid` 保护人工结果/联机初始化。已有 `guozhanRandomChoice` 保持默认行为，可注入 RNG 用于离线对照。
- 体力分初值为 1.5×初始 HP + 0.5×初始上限 + 半体力标记 0.35，采用引擎 `Player.init` 的体力组合规则和 `getInitialMaxHpBonus`。珠联 1.25 是独立的明置摸牌/回复奖励，不是重复计算技能联动；关张协同只计算一次。位置和冲突的额外估值留给 AI-04，不在本项编造分数。
- 回退：`mode: "fallback"` 仅走合法人工结果或旧随机；主动选将失败也走旧随机。回退不重新加入含晋或本局禁用的武将；不修改原始 `doubleGroup`。撤回本 PR 即恢复旧随机，本项不引入永久并行引擎。

## 迁移范围

用 `character/sort.js`、`pool.js` 及公开目录加载器核对：标准 75、阵势变权 40、分壁 5、矢弩发 25、不臣上中下各 15（45），合计 **190/190**，排除全部含晋武将。190 是共享选将入口覆盖范围，不是实际出场率、技能覆盖或逐将 AI 质量。本项使用通用入口，没有武将专属评分消费者需要逐将重写。检索国战 `guozhanRandomChoice`、`guozhanGetOrderedPair`、`guozhanLegalPairs`、`chooseCharacterAi`、`chooseCharacterCheck`、`event.ai` 及相关选将提交/过滤路径。14 个去重物理调用/保护路径：已复用 3 + 本次迁移 4 + 保留特例 2 + 无需迁移 5 + 能力缺口 0 + 未分类 0。

| 入口（全部公开 ID 共用，除特别标注） | 文件 / 函数或位置 | 旧判断 → 新接口 | 分类（数量） | 复查与测试证据 |
| --- | --- | --- | --- | --- |
| 单机电脑、开局托管 | `patch/game.js` / `check` | 随机 → `guozhanSelectDraftPair` | 本次迁移 1 | Node 实际 `check` 回调与固定 RNG 对照 |
| 单机开局托管、切换托管、其他电脑 | `patch/content.js` / `chooseCharacterContent` 三处 `event.ai` | 已委托同一个 `check` | 已复用 3 | 共用回调实测；真实托管跑局待 CI |
| 联机电脑/主动托管 | `patch/content.js` / `chooseCharacterCheck` | 随机 → `guozhanSelectDraftPair` | 本次迁移 1 | Node 实际 `chooseCharacterOLContent` 捕获 `processAI`，同 RNG 同结果 |
| 联机选将结果收集、无效/超时兜底 | `patch/content.js` / `chooseCharacterOLContent` 的 `offered` 循环 | 直接合法性/随机 → `guozhanSelectDraftPair` 的 fallback 模式 | 本次迁移 1 | 实际结果循环保留低分人工输入，无效输入沿原随机 |
| 联机客户端或本机结果回调 | `patch/content.js` / `chooseButtonOL` 回调 | 直接 init → `guozhanDraftChoiceValid` 后 init | 本次迁移 1 | actual callback 人工输入仍原顺序，undefined 不 init |
| 原随机策略与异常/超时回退 | `patch/get.js` / `guozhanRandomChoice` | 保持，增加可注入 RNG | 保留特例 1 | fallback、空集、非有限分全部隔离测试 |
| 乱斗自定义选将 | `patch/game.js` / `chooseCharacterAi` | 原回调不变 | 保留特例 1 | Node 实际 check 验证自定义路径优先及 false 委托；独立乱斗非本项常规范围 |
| 单机玩家直接选将、再战记录 | `patch/content.js` / `result.buttons`、`chosen.length` | 原路径不变 | 无需迁移 2 | 直选不应重评分；手动 UI/再战未改 |
| 发放候选保留其他席合法对 | `patch/game.js` / `getCharacterChoice` | `guozhanLegalPairs` 和 reserve 不变 | 无需迁移 1 | 不允许改变抽将；将池目录回归通过 |
| 单机/联机玩家按钮合法性 | `patch/content.js` / 两处 `filterButton` | 原规则不变 | 无需迁移 2 | 现有引擎 `guozhanCanChoosePair` 共用；禁用侧、空集、人工顺序断言 |

后续 AI-04 可复用 `guozhanDraftOptions`，替换位置/协同评分差额时复查 `guozhanReverse`、体力和珠联独立收益；AI-02B 复用下方冻结案例做 L0 对照和独立可接受组合标注。本项无遗留等价入口，不提前实施全池技能迁移或策略 Benchmark。

## 冻结选将题（供 AI-02B）

- `AI-01-1`: 公开候选，顺序 `gz_guanyu,gz_zhangfei,gz_huangzhong`；合法开放魏蜀吴群汉，珠联打开、平均体力。独立题目目标是优先选关张（武圣供应咆哮的杀），其余两组并非非法。基线为主线 `guozhanRandomChoice`（每个合法无序对同权；原顺序优先）。候选与基线各自从同一个 LCG seed 42 开始：`state=(1664525*state+1013904223) mod 2^32; rng=state/2^32`。
- 1,000 次结果：关张 318→726（命中 31.8%→72.6%）；关黄 341→120；张黄 341→154。两种策略都保留其他合法组合概率。单题偏好命中不代表实战胜率；后续 AI-02B 独立冻结更多正反例。
- `AI-01-2`: 合成合法无序对 A|B（双方向）和 A|C（单方向）等分；1,000 个分层输入 `(i+0.5)/1000` 各 500。
- `AI-01-3`: 实际孟达只开放魏，关羽不可配、曹操可配；原始 `[wei,shu]` 不变。合成含晋双势力对照始终排除。
- `AI-01-4`: 16 与 15，T=1 分层抽样 731:269；T=0 最高分并列均匀。有效方向保留、失效方向隔离，全无有效分数回退。
- `AI-01-5`: 低分合法直选保持原顺序、空候选与重复候选不补造武将；无效输入走原随机。
- `AI-01-6`: 固定候选和 RNG，实际单机 check 与实际联机 processAI 同选；改变另一席暗将无影响。模拟入口测试不替代真联机传输或八人整局验收。

## 当前验收记录

- `node --test tests/guozhan/draft-selection.test.mjs`：11/11；覆盖上述六题、真实入口适配、体力、回退。固定 7 张候选，热身 100 次，1,000 次/策略 Node 适配器计时（毫秒）：旧 p50 0.029/p95 0.061/max 0.214，新 p50 0.366/p95 0.700/max 1.033，回退 0/1100。选将只在开局触发，初步成本小于 1 ms p95；未测浏览器/iPhone，不能据此判定运行时预算。
- `node --test tests/guozhan/hanjin-pile.test.mjs tests/guozhan/coverage.test.mjs tests/guozhan/summary.test.mjs`：14/14。
- `pnpm build:web` 本机 Corepack 下载因 DNS/网络不可用；使用已安装依赖和 TSX 执行相同 `scripts/build.ts --static-web` / `apps/core/scripts/build.ts` 成功，网页约 346 MB，低于 1,000,000,000 bytes。不是声称 pnpm 原命令通过。
- `node tests/guozhan/run.mjs "AI-01"` 与 `node tests/guozhan/auto.mjs 10 --packs guozhan_default,guozhan_han --deck normal --verbose` 均已尝试，Windows 沙箱 Edge/Playwright 启动即退出（crashpad named pipe ended），实际 0 场景、0/10 局，未产生有效 summary.json。**整局验收仍未完成，须待浏览器/CI 运行通过，不可直接认定可合并。**
- 本地源码副本和日志：`D:\workspace\guozhan-ai01-a12e529`，`build-ai01.log`、`pnpm-ai01.log`、`scenario-ai01.log`、`auto-ai01.log`；运行器创建了 `test-results/guozhan/2026-12-29T20-44-39.869Z` 但没有对局报告。构建及报告不提交。
