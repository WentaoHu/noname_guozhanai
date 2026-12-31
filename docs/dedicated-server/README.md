# 国战独立主机任务入口

[Windows 安装和连续开局](lan.md) · [DS-01E 验收记录](results/DS-01E.md)

给新线程发一句话即可，例如「读取并执行 `docs/dedicated-server/DS-01A.md`，按任务书完成验证并开 PR」。替换文件名即可切换任务。每份任务书都包含执行指令，线程自行读取引用文件。

[产品目标与手动基线](roadmap.md) · [依赖清单](tasks.yaml) · [接口与分工](contract.md) · [验收矩阵](acceptance.md)

## 所有线程共用的架构边界

[架构决策](roadmap.md)采用独立应用复用旧大厅。新增业务放在 `packages/dedicated-server/`，复用 `packages/server/` 的实现并启动独立实例。传统网页和大厅保留 8080 / 8082，独立主机使用 8090 / 8083。公共改动仅允许向后兼容的扩展。每个任务按 [接口约定](contract.md) 分工，并在 PR 说明对旧模式的影响及 [兼容性验证](acceptance.md) 结果。任务依赖与并行次序不变。

## 验收分工

按 [验收协议](acceptance.md) 先查 diff 和同版本 Actions 证据，组件补本项风险，DS-01E 汇总集成与实机证据。不要让每个线程重复跑全量单机或 Skill AI。触及共享游戏行为时保留对应回归。

## 调度与交接

- 文档合入后，首批可并行交给三个线程：[DS-00](DS-00.md)、[DS-01A](DS-01A.md)、[DS-01D](DS-01D.md)。只有两个线程时先做前两项，空出线程再做 D。
- DS-00 合并后 B 和 C 可各用独立线程，也可复用审计线程依次执行。D 先用合成记录测试验收工具，E 在真实入口接好后执行完整验收。DS-01 是阶段名，完成标志为 E 的结果报告。
- 每项一个独立分支和 PR。前置按 [tasks.yaml](tasks.yaml) 的直接合并依赖判断。开工前核实最新 main、在途 PR 和交接记录。状态是规划时快照，未自动同步。已完成的任务不要重复实现，先检查遗漏证据。
- 任务 PR 标题带编号，报告本项结果与后续可启动任务。不要求多个线程同时修改索引；依赖变动时一起更新清单、表格和受影响任务书。模型为建议，可按可用额度调整。

| 任务书 | 必须先合入 | 建议模型 |
| --- | --- | --- |
| [DS-00 主机与座位审计](DS-00.md) | 无 | Astra High |
| [DS-01A 本地启动与资源基线](DS-01A.md) | 无 | Sol High |
| [DS-01B 无界面主机与真人入座](DS-01B.md) | [DS-00](DS-00.md) | Astra High |
| [DS-01C 对局循环与提前结束](DS-01C.md) | [DS-00](DS-00.md) | Astra Medium |
| [DS-01D 双客机黑盒验收](DS-01D.md) | 无 | Sol High |
| [DS-01E 接线、连续两局与发布验收](DS-01E.md) | [DS-01A](DS-01A.md)、[DS-01B](DS-01B.md)、[DS-01C](DS-01C.md)、[DS-01D](DS-01D.md) | Astra High |
| [DS-02 多房间与会话隔离](DS-02.md) | [DS-01E](DS-01E.md) | Sol High |
| [DS-03 管理权限与房主移交](DS-03.md) | [DS-02](DS-02.md) | Astra Medium |
| [DS-04 断线、临时托管与恢复](DS-04.md) | [DS-03](DS-03.md) | Astra High |
| [DS-05 容量评测与资源回收](DS-05.md) | [DS-02](DS-02.md) | Sol Medium |
| [DS-06 私人大厅与房间邀请](DS-06.md) | [DS-03](DS-03.md)、[DS-04](DS-04.md) | Sol High |
| [DS-07 Azure 部署与按需启动](DS-07.md) | [DS-05](DS-05.md)、[DS-06](DS-06.md) | Sol High |
| [DS-08 无座位主机与八真人](DS-08.md) | [DS-04](DS-04.md) | Astra High |
| [DS-09 快照与进程重启恢复](DS-09.md) | [DS-04](DS-04.md)、[DS-08](DS-08.md) | Astra High |

## 交付边界

第一阶段到 DS-01E 为止。玩家只需一次启动，两部手机可以反复加入新局。手动基线、已合并的规划文档和自动化模拟均不能替代两部手机的试玩记录。后续多房间、云端和无座位主机分别验收。
