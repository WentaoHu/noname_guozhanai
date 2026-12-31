# 无名杀 · 汉晋+ 国战

基于[无名杀](https://github.com/libnoname/noname)的国战分支，支持浏览器单机对战和局域网联机。汉势力武将与规则仍在逐步补充。

## 快速开始

安装 [Git](https://git-scm.com/downloads) 和 [Node.js 24 LTS](https://nodejs.org/)。已有 pnpm 10.32.1 可跳过第一行。

```bash
npm install -g pnpm@10.32.1
git clone https://github.com/WentaoHu/noname_guozhanai.git
cd noname_guozhanai
npm run setup
```

在仓库根目录按需启动。用手机玩时，手机和电脑需连接同一局域网。

| 玩法 | 启动命令 | 打开方式 |
| --- | --- | --- |
| 电脑单机 | `pnpm dev` | 打开 <http://localhost:8080/> |
| 手机或平板单机 | `pnpm dev:lan` | 打开终端显示的局域网网址 |
| 多人自动开局 | `pnpm dedicated:lan` | 首次使用先完成下方的独立主机安装 |

## 与朋友联机

### 独立主机 · 自动连续开局

Windows 电脑需安装 Edge。首次使用时，在上面的 `npm run setup` 之后执行：

```powershell
pnpm --filter @noname/dedicated-server install --frozen-lockfile
pnpm test:guozhan:prepare
```

**日常只需运行 `pnpm dedicated:lan`**，保持电脑唤醒和终端开启。

1. 看到「等待真人 0/2」后，两部手机打开终端显示的手机网页，例如 `http://192.168.1.20:8090/`。
2. 点「联机」，填写对应的大厅地址，例如 `192.168.1.20:8083`，加入「主机 AI」房间。两人入座后自动开局，另六席由 AI 控制。
3. 结算后退出房间，回大厅加入新房。所有真人都阵亡并离房时，电脑也会自动重建。按 `Ctrl+C` 停服。

支持 2～7 名真人。三人局用 `pnpm dedicated:lan --humans 3`。锁屏可能断线。更新、换端口及排错见 [Windows 局域网指南](docs/dedicated-server/lan.md)。

### 传统模式 · 玩家手动建房

在两个终端分别运行 `pnpm dev:lan` 和 `pnpm --filter @noname/server dev`。手机打开网页（默认 8080），点「联机」，填写电脑的大厅地址（例如 `192.168.1.20:8082`）。一人建房，其他人加入。房主断开会解散房间。

两种模式都请使用电脑的实际局域网 IP。仅在可信网络使用，勿将端口映射到公网。

[静态网页测试与 GitHub Pages 发布](docs/test/static-web.md) · [国战测试指南](docs/test/README.md)

## 来源与许可

- **国战规则与武将设计参考**　Bilibili 紫髯的小乔《【汉晋+】国战的平行时空!!》。[汉势力标准包图鉴](https://www.bilibili.com/opus/1170704670728912919/) · [汉晋×新君 #9](https://www.bilibili.com/opus/863113191848149097)
- **游戏引擎**　[无名杀（libnoname/noname）](https://github.com/libnoname/noname)
- **代码许可**　[GPL-3.0](./LICENSE)
