# 无名杀 · 汉晋+ 国战

这是一个基于[无名杀](https://github.com/libnoname/noname)的国战分支，玩法参考 Bilibili 创作者紫髯的小乔推出的《【汉晋+】国战的平行时空!!》。项目精简了其他游戏模式以及相关的武将包和卡牌包，游戏入口只保留国战。可以在浏览器里和 AI 打单机，也可以[与朋友联机](#与朋友联机)。局域网支持电脑自动建房、连续开局，也保留了玩家手动建房的方式。汉势力武将和规则仍在逐步补充。

2026/12/18 - 加入阵势变权

## 快速开始

先安装 [Git](https://git-scm.com/downloads) 和 [Node.js 24 LTS](https://nodejs.org/)。推荐用 Chrome、Edge 或新版 Safari 打开游戏。

```bash
git clone https://github.com/WentaoHu/noname_guozhanai.git
cd noname_guozhanai
npm run setup
```

`npm run setup` 会通过 npm 调用固定版本的 pnpm，并按仓库锁文件安装网页版和联机大厅依赖。首次安装需要联网，Windows、macOS 和 Linux 使用同一条命令。

想用电脑自动建房，安装后直接看[与朋友联机](#与朋友联机)。玩单机时，在仓库根目录启动网页：

```bash
npx --yes pnpm@10.32.1 dev
```

打开 <http://localhost:8080/> 即可玩单机国战。已经安装 pnpm 10 的话，也可以直接运行 `pnpm dev:lan`。如果默认端口被占用，以终端里的 Vite 地址为准。

## 手机和平板访问

以下步骤适用于单机和手动建房。使用独立主机时，直接打开主机终端打印的手机网页。

让电脑和 iPhone 或 iPad 连上同一个 Wi-Fi。在电脑上用下面的命令启动网页：

```bash
npx --yes pnpm@10.32.1 dev:lan
```

在 Safari 打开电脑的局域网地址，例如 `http://192.168.1.159:8080/`。把示例 IP 换成电脑的实际 IPv4 地址，Windows 下可以用 `ipconfig` 查看。若手机打不开，检查电脑防火墙是否允许来自专用网络的访问。启动成功后，终端会显示可访问的地址。

<img width="325" height="92" alt="image" src="https://github.com/user-attachments/assets/3ddf01c6-221e-436a-85eb-6187f9e867f4" />

## 静态网页版与 Cloud Desktop 测试

首次在仓库根目录执行 `npm run setup`。构建后，用纯静态服务器打开 `dist/web`：

```bash
npx --yes pnpm@10.32.1 build:web
python3 -m http.server 3001 --bind 127.0.0.1 --directory dist/web
```

在 Cloud Desktop 的 Chrome 打开 <http://localhost:3001/>，选择国战即可测试单机。修改代码后重新运行 `build:web` 并刷新网页。这个端口可以和日常开发预览同时使用。

首次发布时，在 GitHub 仓库的 **Settings → Pages → Build and deployment** 把 **Source** 设为 **GitHub Actions**。之后合入 `main` 会触发 **Publish Guozhan web** 发布静态站点。发布成功后，从工作流的 **github-pages** 部署记录打开正式 HTTPS 网址。GitHub Pages 只提供静态网页。通过 HTTPS 网页联机需要另行配置可访问的 `wss://` 大厅。家庭局域网联机请使用下方的本地网页地址。这个网页版构建面向国战，桌面客户端的打包和文件管理功能沿用原有流程。

从本地地址迁移到 HTTPS 站点时，可在原地址使用「导出游戏设置」，然后在新地址使用「导入游戏设置」。请保留导出的原始文件，便于恢复。

## 与朋友联机

让电脑和手机连上同一个可信局域网。**两人用手机玩、希望连续开局，推荐独立主机。** 想由玩家自己建房和选配置，可以用传统模式。

| 模式 | 手机浏览器打开 | 游戏内「联机」填写 | 谁建房 |
| --- | --- | --- | --- |
| 独立主机 | `http://192.168.1.20:8090/` | `192.168.1.20:8083` | 电脑自动建房 |
| 传统模式 | `http://192.168.1.20:8080/` | `192.168.1.20:8082` | 一名玩家手动建房 |

表中 IP 仅为示例，请使用电脑终端显示的实际局域网地址。手机上不要填 `localhost` 或 `127.0.0.1`。本地服务使用明文连接，请勿将端口映射到公网。

### 独立主机 · 自动连续开局

在 Windows 电脑上准备好 Microsoft Edge，按[快速开始](#快速开始)完成 `npm run setup`。在仓库根目录打开 PowerShell，首次使用时安装独立主机依赖并构建网页。

```powershell
npx --yes pnpm@10.32.1 --filter @noname/dedicated-server install --frozen-lockfile
npx --yes pnpm@10.32.1 test:guozhan:prepare
```

**日常只需运行一条命令**，无需另开网页服务或大厅。

```powershell
npx --yes pnpm@10.32.1 dedicated:lan
```

已安装 pnpm 10.32.1 时可简写为 `pnpm dedicated:lan`。默认等两名真人，支持 2～7 人。三人局改用 `pnpm dedicated:lan --humans 3`。

1. 电脑保持唤醒，保留终端。看到「第 1 局，等待真人 0/2」后，两部手机分别打开终端显示的**手机网页**。
2. 点「联机」，填写同一行的大厅地址，点「连接」，加入已有的**「主机 AI」**房间。不要自己建房，也不要填 `local`，它指向传统大厅。
3. 两人入座后自动开局，各自选将、出牌。八席中有两名真人和六个 AI，电脑托管席已计入六个 AI。游玩时保持页面在前台，锁屏或关页可能导致 AI 接管，暂不保证断线恢复。
4. 阵亡后可以离房，其他玩家继续。若所有真人均已阵亡并离房，电脑会立即结束剩余 AI 的对局并新建房间。
5. 正常结算后，点「退出房间」，回到原大厅加入新房。电脑会一直等到人数凑齐。结束游玩时在电脑终端按 `Ctrl+C` 停服。

更新代码后，请先停服，重新执行 `npm run setup` 和上面的两条首次安装命令。更换端口、使用 Chrome 或排查连接问题，见 [Windows 局域网指南](docs/dedicated-server/lan.md)。双手机实测进度见[验收记录](docs/dedicated-server/results/DS-01E.md)。

### 传统模式 · 玩家手动建房

完成 `npm run setup` 后，在电脑的仓库根目录打开两个终端，分别运行以下两条命令。若已按[手机和平板访问](#手机和平板访问)启动网页，只需运行第二条。

```bash
npx --yes pnpm@10.32.1 dev:lan
npx --yes pnpm@10.32.1 --filter @noname/server dev
```

玩家从「联机」进入同一个大厅，由一人创建房间，其他人加入。在开大厅的电脑上可填 `localhost:8082`。房主需要保持游戏页面在线，房主断开会解散房间。若提示 `EADDRINUSE`，请检查端口是否已被占用。

## 来源与许可

- **国战规则与武将设计参考**　Bilibili 紫髯的小乔《【汉晋+】国战的平行时空!!》。[汉势力标准包图鉴](https://www.bilibili.com/opus/1170704670728912919/) · [汉晋×新君 #9](https://www.bilibili.com/opus/863113191848149097)
- **游戏引擎**　[无名杀（libnoname/noname）](https://github.com/libnoname/noname)
- **代码许可**　[GPL-3.0](./LICENSE)
