# 国战独立主机任务入口

[Windows 安装和连续开局](lan.md) · [DS-01E 验收记录](results/DS-01E.md)

给新线程发一句话即可，例如「读取并执行 `docs/dedicated-server/DS-03C.md`，按任务书完成验证并开 PR」。替换文件名即可切换任务。每份任务书都包含执行指令，线程自行读取引用文件。

[产品目标与手动基线](roadmap.md) · [依赖清单](tasks.yaml) · [接口与分工](contract.md) · [验收矩阵](acceptance.md)

## 所有线程共用的架构边界

[架构决策](roadmap.md)采用独立应用复用旧大厅。新增业务放在 `packages/dedicated-server/`，复用 `packages/server/` 的实现并启动独立实例。传统网页和大厅默认使用 8080 / 8083，独立主机默认使用 8090 / 8083。同机同时启动时需给其中一个大厅指定其他端口。公共改动仅允许向后兼容的扩展。每个任务按 [接口约定](contract.md) 分工，并在 PR 说明对旧模式的影响及 [兼容性验证](acceptance.md) 结果。

## 验收分工

按 [验收协议](acceptance.md) 先查 diff 和同版本 Actions 证据，组件补本项风险，DS-01E 汇总原主机证据，DS-03C 汇总手机设置，DS-03D 验证跨房隔离。不要让每个线程重复跑全量单机或 Skill AI。触及共享游戏行为时保留对应回归。

## 调度与交接

- 已合入独立主机、[命令行配置](lan.md#用命令行设置房间)和手机设置菜单组件。03B 使用模拟传输，手机端真实提交与双手机验收仍待完成。
- [DS-03A](DS-03A.md) 已合入，[组件复验](results/DS-03A-review.md)通过。下一项为 [DS-03C](DS-03C.md)，随后依次执行 [DS-04](DS-04.md)、[DS-06](DS-06.md)、[DS-07](DS-07.md)。单房目标是家中电脑关机后，两部手机从 GitHub Pages 进入 Azure 私人房间。
- [DS-02](DS-02.md) 延至 DS-07 合入后，完成后可并行做 [DS-03D](DS-03D.md)、[DS-05](DS-05.md)。DS-08、DS-09 是独立远期任务，不占用单房上线排期。
- DS-01F 与 [DS-03](DS-03.md) 是分组，直接选下表子项执行。表中“无”仅表示没有前置依赖。已合并项保留历史任务书。
- 每项一个独立分支和 PR。前置按 [tasks.yaml](tasks.yaml) 的直接合并依赖判断。开工前核实最新 main、在途 PR 和交接记录。状态是规划时快照，未自动同步。已完成的任务不要重复实现，先检查遗漏证据。
- 创建 PR 后，读取 GitHub 返回的实际编号，立即将当前 Codex 线程重命名为 `PR<编号>: <简述>`，例如 `PR285: DS03A`，遵循根目录 AGENTS.md。保留 PR 标题中的任务编号。若环境不支持改名或操作失败，交接时注明未改名和目标名称，仍返回 PR 链接与验收结果。
- 报告本项结果与后续可启动任务。不要求多个线程同时修改索引；依赖变动时一起更新清单、表格和受影响任务书。模型为建议，可按可用额度调整。

| 任务书 | 必须先合入 | 建议模型 |
| --- | --- | --- |
| [DS-00 主机与座位审计](DS-00.md) · [已合入 #237](https://github.com/WentaoHu/noname_guozhanai/pull/237) | 无 | Astra High |
| [DS-01A 本地启动与资源基线](DS-01A.md) · [已合入 #239](https://github.com/WentaoHu/noname_guozhanai/pull/239) | 无 | Sol High |
| [DS-01B 无界面主机与真人入座](DS-01B.md) · [已合入 #247](https://github.com/WentaoHu/noname_guozhanai/pull/247) | [DS-00](DS-00.md) | Astra High |
| [DS-01C 对局循环与提前结束](DS-01C.md) · [已合入 #245](https://github.com/WentaoHu/noname_guozhanai/pull/245) | [DS-00](DS-00.md) | Astra Medium |
| [DS-01D 双客机黑盒验收](DS-01D.md) · [已合入 #240](https://github.com/WentaoHu/noname_guozhanai/pull/240) | 无 | Sol High |
| [DS-01E 接线、连续两局与发布验收](DS-01E.md) · [已合入 #256](https://github.com/WentaoHu/noname_guozhanai/pull/256) | [DS-01A](DS-01A.md)、[DS-01B](DS-01B.md)、[DS-01C](DS-01C.md)、[DS-01D](DS-01D.md) | Astra High |
| [DS-01F1 联机选项审计与 CLI 映射](DS-01F1.md) · [已合入 #268](https://github.com/WentaoHu/noname_guozhanai/pull/268) | [DS-01E](DS-01E.md) | Astra High |
| [DS-01F2 配置合并与文件持久化](DS-01F2.md) · [已合入 #271](https://github.com/WentaoHu/noname_guozhanai/pull/271) | [DS-01F1](DS-01F1.md) | Sol High |
| [DS-01F3 CLI 设房、主机应用与跨局继承](DS-01F3.md) · [已合入 #275](https://github.com/WentaoHu/noname_guozhanai/pull/275) | [DS-01F2](DS-01F2.md) | Astra High |
| [DS-03A 单房管理员与开局控制](DS-03A.md) · [已合入 #285](https://github.com/WentaoHu/noname_guozhanai/pull/285) | [DS-01F3](DS-01F3.md) | Astra High |
| [DS-03B 手机复用传统设置菜单](DS-03B.md) · [已合入 #272](https://github.com/WentaoHu/noname_guozhanai/pull/272) | [DS-01F1](DS-01F1.md) | Astra High |
| [DS-03C 手机配置集成与实机验收](DS-03C.md) | [DS-03A](DS-03A.md)、[DS-03B](DS-03B.md) | Sol High |
| [DS-04 断线、临时托管与恢复](DS-04.md) | [DS-03C](DS-03C.md) | Sol High |
| [DS-06 单房间邀请与鉴权](DS-06.md) | [DS-04](DS-04.md) | Sol High |
| [DS-07 Azure 单房部署与 GitHub Pages 接入](DS-07.md) | [DS-06](DS-06.md) | Sol High |
| [DS-02 多房间与会话隔离](DS-02.md) | [DS-07](DS-07.md) | Sol High |
| [DS-03D 多房间管理权限隔离](DS-03D.md) | [DS-02](DS-02.md) | Sol Medium |
| [DS-05 多房间容量评测与资源回收](DS-05.md) | [DS-02](DS-02.md) | Sol Medium |
| [DS-08 无座位主机与八真人](DS-08.md) | [DS-04](DS-04.md) | Astra High |
| [DS-09 快照与进程重启恢复](DS-09.md) | [DS-04](DS-04.md)、[DS-08](DS-08.md) | Astra High |

## 交付边界

第一阶段到 DS-01E 为止。玩家只需一次启动，两部手机可以反复加入新局。手动基线、已合并的规划文档和自动化模拟均不能替代两部手机的试玩记录。后续多房间、云端和无座位主机分别验收。
