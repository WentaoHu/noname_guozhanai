# AI-16A 当前意图

冻结基线 ceb9c51ee，普通牌堆 seed 521。两侧均可达，3v3v1 单人方优先压制持公开杀且能打到自己的敌人。互换持杀席，翻面撤销压力，空手一血可安全收掉时优先减员。未知牌替换不得影响评分。各批沿用 AI-10 20 ms，普通新增判断热身后 p95 上限 5 ms。非法行动、漏救、确定漏杀、无收益友伤或暗牌泄漏均阻止采用。只评局部行为。

## 结果

`node tests/guozhan/run.mjs AI-16A --parallel 5`，HARNESS_TRACE=1 输出每题 METRIC。旧版前座打魏，后座仍打魏，翻面双方无压力则留杀，一血魏先杀。新版仅后座改打蜀，体力 3→2，四项符合，关闭 AI-16A 回退打魏。暗牌替换评分一致。旧版首轮误把整个 focus 耗时套入新增判断预算，4 页 p95 9.9～25.1 ms，单列不删。新判断单测每题预热 5 次后 50 次，p50 0、p95 和最大均 ≤0.1 ms，5 次执行无异常回退。未做八人胜率推断。

全池沿维护表 238 ID（晋 48，不臣非晋 45、含晋 19）查 src 的 guozhanFocus、guozhanFocusScore、guozhanAttackScore。均由公共入口间接受益，逐将直接修改 ID 为空。按用途合并，board.evaluate 一处接入，scoreTarget 一处复用 exposure 的最大值，直接伤害及代他人出杀两类保留原语义，未分类和等价缺口 0。未改纯评分器与参数。可见一杀压力取 1.5（固定，沿用 0～4 上限），不叠加连弩或必杀。由 get.guozhanRecordFocus 记录 action.intent。新批默认启用，get.guozhanStrategyEnabled = (_, key) => key !== "AI-16A" 可回退，后继批次按依赖一起停用。下一批验证响应与连续结算。
