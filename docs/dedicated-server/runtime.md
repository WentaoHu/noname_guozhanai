# DS-01A 本地运行环境

从仓库根目录运行。需要 Node.js 24 LTS、Git 和 Chromium 系浏览器。Windows 默认使用已安装的 Microsoft Edge。若电脑只有 Chrome，先在 PowerShell 运行 `$env:HARNESS_BROWSER = "chrome"`。macOS 和 Linux 默认使用 Chrome。

## 首次安装与构建

```sh
npm run setup
npx --yes pnpm@10.32.1 --filter @noname/dedicated-server install --frozen-lockfile
npx --yes pnpm@10.32.1 test:guozhan:prepare
```

第一步安装原网页和大厅。第二步按独立锁文件安装运行环境。第三步校验并按需构建当前版本的 `dist/web`。切换版本后重新执行第三步，服务运行时请保持构建目录稳定。

Linux 无 Chrome 时，安装 [测试指南](../test/README.md) 指定的 Playwright Chromium，并在运行时及测试终端设置浏览器。

```sh
npx --yes pnpm@10.32.1 exec playwright-core install chromium
export HARNESS_BROWSER=chromium
```

## 独立验证

```sh
node --test tests/guozhan/dedicated/runtime.test.mjs
```

测试分配临时端口。T13 在调用系统监听前拦截默认值，避免占用玩家的 8083。T14、T15 用原网页预览和两份大厅，在同一房间键下建立两组独立连接，并验证双向停服后的消息转发。完整游戏验证见[验收协议](acceptance.md)。

在根目录运行以下命令可单独启动基础服务，按 Ctrl+C 退出。启动前请确认所选端口空闲。示例按默认窗口采集一次空闲数据，保持服务直到中止。

```sh
node --input-type=module -e "import {parseOptions,startRuntime} from './packages/dedicated-server/runtime/index.mjs'; const controller = new AbortController(); process.once('SIGINT', () => controller.abort()); const runtime = await startRuntime({options:parseOptions([]),signal:controller.signal,emit:console.log}); try { console.log(await runtime.sample()); if (!controller.signal.aborted) await new Promise(resolve => controller.signal.addEventListener('abort', resolve, {once:true})); } finally { await runtime.stop(); }"
```

网页监听所有 IPv4 接口，大厅沿用旧服务的通配监听。手机连接同一局域网，在终端列出的网卡中选择电脑的 Wi-Fi 或有线地址，例如网页 `http://192.168.1.20:8090/` 和大厅 `192.168.1.20:8083`。Windows 防火墙提示时选择专用网络。无局域网地址时可通过回环地址在本机验证。`local` 使用当前网页的主机名和默认大厅端口 8083。

## 接入 DS-01E

根命令和退出信号由 E 装配，按[公共接口](contract.md)导入 `packages/dedicated-server/runtime/index.mjs`。

- `parseOptions(argv)` 接收去掉 Node 和脚本路径的参数。默认 `--humans 2 --max-ai 6 --web-port 8090 --lobby-port 8083`。三人局可传 `--humans 3 --max-ai 5`。
- `startRuntime({ options, signal, emit })` 在静态网页可读、大厅回报所选端口并完成 roomlist 握手、浏览器连接后同步调用 `emit({ type: "ready", origin, lobby })`。手机地址写到 stderr。主机使用 `origin` 和 `lobby` 的 127.0.0.1 地址。
- 每代在同一 `runtime.browser` 上创建独立上下文并在 finally 关闭。浏览器用私有管道。大厅由 Node 24 直接运行 `packages/server/src/index.ts`，端口变量只传给子进程。普通大厅默认 8083，测试地址优先，显式 `LOBBY_PORT` 取 1 至 65535。
- 启动异常自动回滚。中止信号会取消大厅就绪和握手等待。若中止时 Playwright 正在启动，运行环境等启动返回后关闭已取得的浏览器。运行时中止、浏览器断开或大厅退出触发清理，意外退出写到 stderr。E 在 finally 中始终 `await runtime.stop()`，多次调用共享关闭操作。大厅仅终止持有的子进程，浏览器通过 Playwright 关闭。上层将服务断开视为中断。
- 静态资源只来自 `dist/web`。网页或大厅冲突时更换对应端口再启动。Chromium 缺失时检查 Edge 安装及 `HARNESS_BROWSER`。

## 空闲采样

`await runtime.sample(5000)` 返回 `elapsedMs`、`cpuPercent`、`rssBytes`、`contexts` 和 `pids`。两个端点通过浏览器 CDP 的 SystemInfo.getProcessInfo 定位实例进程，加上当前 Node 主进程和大厅。Windows 读取 PowerShell Get-Process 的累计处理器时间和工作集。Linux 读取 `/proc/<pid>/stat` 的 CPU 时钟滴答和 RSS 页数，单位由 `getconf` 提供。Cloud 实测每滴答 10 ms，避免 `ps time` 的整秒分辨率掩盖空闲 CPU。其他平台从 `ps` 读取 CPU 时间与 RSS。

CPU 是两端都存在的 PID 的累计 CPU 时间差除以实测墙钟间隔，单核满载为 100%。内存是末次进程工作集之和，共享页可能重复计算。采样包含启动器自身开销，专项测试还包含同进程的测试框架。采样命令的辅助进程、窗口内短命进程和 CDP 未返回的辅助进程未计。空闲时浏览器已启动，上下文为零。页面建房、对局负载、跨局峰值和容量留待集成与 DS-05。

| 零上下文样本 | 浏览器和 Node | 实测窗口 | CPU（单核口径） | 进程 RSS / 工作集之和 |
| --- | --- | ---: | ---: | ---: |
| Windows 交接记录 | Edge、Node 24 | 约 8.85 秒 | 约 0.88% | 约 514 MiB |
| Cloud Debian 13 x64，就绪后立即采样 | Chromium 156.0.8078.79、Node 24.22.3 | 8.595 秒 | 2.21% | 351.6 MiB |
| Cloud Debian 13 x64，就绪后等待 3 秒 | Chromium 156.0.8078.79、Node 24.22.3 | 8.521 秒 | 0.47% | 351.5 MiB |

Cloud 使用两个临时端口，采样期间该实例无客户端。首个 Cloud 样本采集时机器上另有国战回归，第二个 Cloud 样本为独立串行复测。Cloud 网络拒绝 Playwright Chromium v1194 下载，本次使用环境预装的系统 Chromium。Windows 与 Cloud 使用不同的系统和浏览器，分别记录空闲基线。Cloud 两次采样后均以 SIGINT 中止，每次检查该实例的 10 个进程均已退场，两端口均可重新绑定 IPv4 和 IPv6。
