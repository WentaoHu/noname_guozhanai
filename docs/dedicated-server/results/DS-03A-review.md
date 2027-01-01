# DS-03A 组件复验与手机端交接

[任务](../DS-03A.md) · [PR #285](https://github.com/WentaoHu/noname_guozhanai/pull/285) · [下一步 DS-03C](../DS-03C.md)

**结论：组件复验通过。** 复验时 main 为 `d980768f7e42295bddf64377030550dca4bfbb18`，GitHub 显示 #285 仍开放。开发 03C 前核实合并记录和 main 中的 `room-control.md`，不重复启动 03A。

## 本次复验

从 [PR 分支头](https://github.com/WentaoHu/noname_guozhanai/commit/f48b88b174910e9f381a1efed542d36eda1812b7) 读取测试入口及其相对依赖，在独立临时目录用 Node.js 24.24.0 运行以下命令。

```sh
node --test tests/guozhan/dedicated/roles/control.test.mjs
```

14 项通过，0 失败，0 跳过。覆盖可信身份和移交、旧连接与跨房拒绝、满员编辑竞争、重复确认、保存与应用失败、等待房重建、主机中断与迟到回执、临时配置逐项保留。主机页校验使用隔离执行，未在本次复验中启动浏览器。

## 已有证据

- 同一分支头的 [Lint](https://github.com/WentaoHu/noname_guozhanai/actions/runs/53077008934)、[网页构建](https://github.com/WentaoHu/noname_guozhanai/actions/runs/53077009013)、[国战汉晋牌堆](https://github.com/WentaoHu/noname_guozhanai/actions/runs/53077008947) 和[原联机](https://github.com/WentaoHu/noname_guozhanai/actions/runs/53077008949/job/164357639434) 均成功。按 PR 记录，原联机合并预览为 `b1992288773c335f2088b6792f99bb5f07aaa62e`，UI 和双端自然结算通过。
- [原专项记录](https://github.com/WentaoHu/noname_guozhanai/blob/f48b88b174910e9f381a1efed542d36eda1812b7/docs/dedicated-server/results/DS-03A.md) 记录了 `53adf0fb97544eb16c3382c4d17523c093ed829f` 上的受控双客、正常及提前重建和兼容性证据。管理命令由 Node 入口注入，尚未覆盖手机真实消息。

## 待验

03C 接通 [控制入口](https://github.com/WentaoHu/noname_guozhanai/blob/f48b88b174910e9f381a1efed542d36eda1812b7/docs/dedicated-server/room-control.md) 和 03B 菜单，验证默认自动开局、首局确认、下局暂停、重入和管理员离房。T34 需 Windows 与两部手机实测。此次未复跑全量单机或 Skill AI。
