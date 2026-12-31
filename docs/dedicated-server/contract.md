# 独立主机的公共接口与工作边界

[索引](README.md) · [依赖](tasks.yaml) · [验证](acceptance.md)

以下是首阶段约定，文件和导出由对应任务新增。采用 Node ESM，目录相对 `packages/dedicated-server/`。线程以参数注入协作，禁止依赖其他线程未提交的文件。若审计发现约定不可行，先在审计报告提出最小修订并同步消费者。

## 依赖方向与进程边界

- `packages/dedicated-server/` 是独立应用，调用已有大厅的进程入口并通过 WebSocket 通信。不要复制或直接导入带监听副作用的旧服务入口。禁止旧服务反向依赖独立应用，禁止两种模式共用进程内的连接表、房间表或计时器。
- A 拥有新包清单、独立安装说明及端口扩展。新包自行声明直接依赖，按仓库的分包锁文件约定安装。E 添加根目录便捷命令，验证全新安装并保留旧 `npm run setup` 的可用性。新功能不得依赖在旧启动命令里预先启动任何进程。
- [旧大厅](../../packages/server/src/index.ts) 的监听顺序按以下规则执行。已有 `NONAME_TEST_LOBBY_HOST` 优先，继续使用临时端口 0 并回报实际端口；普通进程显式配置 `LOBBY_PORT` 时校验为 1～65535 的整数，未设置时保留 8082。无效值报错，不回退。A 仅给所启动的独立大厅子进程传入指定端口，排除继承的测试覆盖，不修改全局环境。
- 独立模式只托管同版本的静态网页，主机显式连接 runtime.lobby。不要改旧 `local` 映射、默认连接记录或把 8083 写死在游戏内。启动冲突或子进程异常时只清理本实例已取得的资源，不按端口或进程名杀进程。
- 新策略、身份、邀请、会话与持久化归新包。若旧协议能力不足，先记录最小通用扩展、旧客户端行为和回退方法，再增加显式启用的接口。旧路径默认关闭新增能力，禁止复制大厅分叉维护。共享路径按实际 diff 核对 [兼容矩阵](acceptance.md) 的受影响项，复用本 PR 对应版本已通过的同目标证据。

## 模块所有权

| 任务 | 入口 | 职责 |
| --- | --- | --- |
| 01A | runtime/index.mjs | 参数、构建检查、网页、大厅、唯一 Chromium、资源采样 |
| 01B | host/index.mjs | 一局中的游戏页面、建房、控制本地 AI、原始信号转成快照 |
| 01C | session/index.mjs | 创建和关闭每局上下文、人数门槛、结束判定、再开、停止 |
| 01D | tests/guozhan/dedicated/e2e.mjs（仓库根目录下） | 独立客户与黑盒验证，不修改正式启动代码 |
| 01E | main.mjs 与根 package.json | 连接三个模块、统一退出处理、生产命令与验收记录 |

## 约定的调用方式

```js
// E 负责装配。A、B、C 各自导出下面用到的函数。
const options = parseOptions(process.argv.slice(2))
const runtime = await startRuntime({ options, signal, emit })
try {
  await runSessions({ runtime, options, createHost, signal, emit })
} finally {
  await runtime.stop()
}
```

- A 返回的 options 含 humans、maxAI、webPort、lobbyPort。命令行分别为 `--humans`、`--max-ai`、`--web-port`、`--lobby-port`，默认 2、6、8090、8083。只接受整数，真人 2～7，AI 上限 1～6，8 减真人数不得超过上限。测试传两个独立可用端口，端口冲突即退出，禁止借用现有房间。
- runtime 提供 browser、origin（主机访问的 HTTP 源）、lobby（主机访问的 host:port）、stop()。A 负责浏览器进程与基础服务，启动失败自行回滚。C 每轮用 browser.newContext() 并在 finally 中关闭该上下文。B 在上下文内建页面，禁止再启动浏览器。
- B 导出异步 createHost({ context, origin, lobby, options, generation, signal })。建房成功后返回 { roomId, snapshots, start, finish, dispose }。snapshots 为异步可迭代对象，首条是当前完整快照，变化时推送，关闭后结束。start() 返回 Promise<boolean>，座位变动则返回 false 并推送更新。finish(reason) 等待结算送达或停止剩余 AI，dispose() 移除页面监听并释放本局页面。重复释放安全。
- 快照含 generation、roomId、phase（waiting / playing / over）、humans 数组。每项含稳定 seatId、dead、left。等待期只列实际入座真人，开局后名单冻结，离房改标志。断线或托管不得把席位从名单删除。游戏端确认胜负才发 over；异常要抛出。B 核实身份映射，C 不读取 DOM。
- C 的 runSessions 返回 Promise，直到 signal 终止或不可恢复错误。每次创建新局递增 generation，先处理正常终局，再判非空名单全部 dead 且 left。finish 的原因取 normal 或 allHumansDeadAndLeft。保证每代只执行一次，最后 dispose 并关闭上下文。主动停止或崩溃不可冒充胜负。

## 观测协议

E 提供同步 emit(event)，在 stdout 每行输出 `DS_EVENT ` 加 JSON。A 发 ready（origin、lobby），C 发 waiting（generation、roomId、joined、target）、started（generation、roomId、humans、ai，后两项为数量）、ended（generation、roomId、reason），E 发 stopped 或 error（stage、message）。waiting 在创建和人数变化时发送。D 用 generation 关联不同局，房间标识允许复用。禁止写令牌、真实手牌或个人信息。

测试与正式环境隔离。D 可以用合成事件自测解析器，不能用替身替代 E 的真机或浏览器验收。专用测试不得开启玩家入口上的调试通道。主线版本变动时先核实真实脚本与路径。
