# DS-01E · 接线、连续两局与发布验收

**直接执行本任务并开 PR。** 交付一条命令即可反复玩的版本。确认 A/B/C/D 已落地，验收通过后再说明哪些设备实际可用。

建议模型为 Astra High。直接合并前置为[DS-01A](DS-01A.md)、[DS-01B](DS-01B.md)、[DS-01C](DS-01C.md)、[DS-01D](DS-01D.md)。本任务的交付范围为 package.json 的 dedicated:lan、packages/dedicated-server/main.mjs、docs/dedicated-server/lan.md 与 results/DS-01E.md。修复集成中复现的阻塞问题。

## 架构边界

新增业务放在 `packages/dedicated-server/`，复用 `packages/server/` 的独立进程实例。共享改动只允许向后兼容的扩展，旧单机与联机保持独立可用。根命令只转发至新包入口。验证旧安装流程独立可用、新包首次安装可复现，按 T13～T16 实跑双实例隔离与旧模式回归。若任一必验项失败或未运行，不得把整个 DS-01 标记为验收通过。

## 开工检查

1. 读根目录 [AGENTS.md](../../AGENTS.md)、[依赖清单](tasks.yaml)、[公共接口](contract.md)、[验收矩阵](acceptance.md) 和 [路线图](roadmap.md)。无需聊天记录。核对当前 main 上的真实路径和既有实现。
2. 确认前置能力已合入、没有重复进行的 DS-01E PR。若缺前置，报告具体缺口和仍可独立验证的部分，不伪造依赖或接管其他任务。
3. 从最新 origin/main 创建独立 worktree 和分支 `ds/01e-lan`。沿用仓库安装与构建流程。下方新增文件与命令均为本项交付约定，缺少时由本项实现。

## 执行步骤

1. 连接 runtime、host、session 的真实导出，传入终止信号。启动日志给出局域网 URL、实际大厅地址（默认 8083）、人数和局号。默认两人、三人覆写、Ctrl+C 退出。首次安装和普通启动分开写。
2. 按照 acceptance.md 跑单测、原联机回归、隔离双客两局与提前结束分支。遇到失败定位并修复后复跑。不要在测试时覆盖玩家服务或强制启用晋。
3. 记录空闲和对局进程组资源、跨局回收、终局到新房耗时。写手机操作与排错说明，实际设备不可用时明确标记双手机待验，保留自动化结果。

## 验收和证据

先完成本项实现，再从仓库根目录执行以下专项命令，补跑下列场景。

```sh
node tests/guozhan/dedicated/e2e.mjs --lan-test
```

- [ ] 提供 pnpm dedicated:lan 和 pnpm dedicated:lan --humans 3 两条可运行入口，按 T01～T16 给出证据和遗留项。
- [ ] 旧联机、单机及测试脚本可独立使用。关闭后确认子进程和端口释放，无需 Azure 或管理后台。

## 交接

提交本项代码、测试和必要文档，向 main 开独立 PR，标题以 `[DS-01E]` 开头。写清基线 SHA、变更文件、实际命令与结果、未验项、复现步骤和接口影响。按 [合入检查](acceptance.md) 列出共享文件、旧模式验证及未验风险。向 [DS-02](DS-02.md) 交接可复用入口与已知限制。不自动合并。

[返回任务索引](README.md)
