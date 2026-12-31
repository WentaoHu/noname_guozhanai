# DS-01A · 本地启动与资源基线

**直接执行本任务并开 PR。** 提供可独立启动和停止的运行环境，完成 DS-05 的空闲采样基础。最终命令由 E 接线。

建议模型为 Sol High。直接合并前置为无。本任务的交付范围为 packages/dedicated-server/runtime/、tests/guozhan/dedicated/runtime.test.mjs、docs/dedicated-server/runtime.md。若确需新增依赖，仅此任务负责对应清单与锁文件。

## 架构边界

新增业务放在 `packages/dedicated-server/`，复用 `packages/server/` 的独立进程实例。共享改动只允许向后兼容的扩展，旧单机与联机保持独立可用。创建新包清单、运行环境和独立安装路径。在旧大厅只增加通用 LOBBY_PORT 解析，保留测试分支及 8082 默认值。用子进程启动同一份大厅代码，默认网页 8090、大厅 8083。按影响验证 T13～T16 的组件部分；新启动器不得依赖已开着的旧大厅。

## 开工检查

1. 读根目录 [AGENTS.md](../../AGENTS.md)、[依赖清单](tasks.yaml)、[公共接口](contract.md)、[验收矩阵](acceptance.md) 和 [路线图](roadmap.md)。无需聊天记录。核对当前 main 上的真实路径和既有实现。
2. 确认前置能力已合入、没有重复进行的 DS-01A PR。若缺前置，报告具体缺口和仍可独立验证的部分，不伪造依赖或接管其他任务。
3. 从最新 origin/main 创建独立 worktree 和分支 `ds/01a-lan`。沿用仓库安装与构建流程。下方新增文件与命令均为本项交付约定，缺少时由本项实现。

## 执行步骤

1. 参考 scripts/dev.ts、tests/guozhan/harness/browser.mjs、packages/server/src/index.ts。用现有 playwright-core 发现 Chromium，说明 Windows 首次安装。仅向局域网提供游戏静态资源和大厅，不暴露开发文件服务、测试注入或调试端口。
2. 实现 contract.md 中的 parseOptions 与 startRuntime。检查构建、可用地址、端口与就绪状态。打印手机 URL，区分监听地址和本机访问地址。测试使用隔离端口，不触碰玩家的 8082。
3. 只创建一个浏览器，允许上层反复创建独立上下文。处理启动中途失败、重复停止、Windows 子进程回收。记录空闲 CPU、进程组内存及采样口径，缺测项写明。

## 验收和证据

按 [验收协议](acceptance.md) 先查实际 diff 和本 PR 对应版本的 Actions 证据。记录链接、实测 SHA、分支头或合并预览、命令、覆盖和结果。同目标通过则复用，缺口按影响补验。组件合入前核实旧安装与独立新包冻结安装、原入口可用性、默认 8082、新端口覆盖与非法值、测试端口优先、8090/8083 冲突回滚及进程隔离。T16 分列原联机自然结算和 owner 离房销房。原联机 CI 已覆盖同版本自然结算时只补其余缺口。仅改基础设施不跑无关全量单机或 Skill AI。

本项专项入口如下，在仓库根目录运行。

```sh
node --test tests/guozhan/dedicated/runtime.test.mjs
```

- [ ] 覆盖默认值、三人、非法数字、AI 不足、端口冲突、浏览器缺失与启动失败回滚。
- [ ] 真实启动后访问网页、完成大厅握手、创建并释放两个上下文，停止两次仍可重启。交付 runtime/index.mjs 和独立验证方法，不依赖 B/C。

## 交接

提交本项代码、测试和必要文档，向 main 开独立 PR，标题以 `[DS-01A]` 开头。写清基线 SHA、变更文件、实际命令与结果、未验项、复现步骤和接口影响。按 [合入检查](acceptance.md) 列出共享文件、旧模式验证及未验风险。向 [DS-01E](DS-01E.md) 交接可复用入口与已知限制。不自动合并。

[返回任务索引](README.md)
