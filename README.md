# 无名杀 · 汉晋+ 国战

这是一个基于[无名杀](https://github.com/libnoname/noname)的国战分支，玩法参考 Bilibili 创作者紫髯的小乔推出的《【汉晋+】国战的平行时空!!》。项目精简了其他游戏模式以及相关的武将包和卡牌包，游戏入口只保留国战。可以在浏览器里打单机，和电脑一起玩，未来打算也可以自行开联机大厅邀请朋友（反正服务器你自行搞定，局域网可以联机目前）。汉势力武将和规则仍在逐步补充。

2026/12/18 - 加入阵势变权

## 快速开始

先安装 [Git](https://git-scm.com/downloads) 和 [Node.js 24 LTS](https://nodejs.org/)。推荐用 Chrome、Edge 或新版 Safari 打开游戏。

```bash
git clone https://github.com/WentaoHu/noname_guozhanai.git
cd noname_guozhanai
npm run setup
```

`npm run setup` 会通过 npm 调用固定版本的 pnpm，并按仓库锁文件安装网页版和联机大厅依赖。首次安装需要联网，Windows、macOS 和 Linux 使用同一条命令。

安装完成后，在仓库根目录启动网页：

```bash
npx --yes pnpm@10.32.1 dev
```

打开 <http://localhost:8080/> 即可玩单机国战。已经安装 pnpm 10 的话，也可以直接运行 `pnpm dev:lan`。如果默认端口被占用，以终端里的 Vite 地址为准。

## 手机和平板访问

让电脑和 iPhone 或 iPad 连上同一个 Wi-Fi。在电脑上用下面的命令启动网页：

```bash
npx --yes pnpm@10.32.1 dev:lan
```

在 Safari 打开电脑的局域网地址，例如 `http://192.168.1.159:8080/`。把示例 IP 换成电脑的实际 IPv4 地址，Windows 下可以用 `ipconfig` 查看。若手机打不开，检查电脑防火墙是否允许来自专用网络的访问。启动成功会告诉你地址的
<img width="325" height="92" alt="image" src="https://github.com/user-attachments/assets/3ddf01c6-221e-436a-85eb-6187f9e867f4" />

## 静态网页版与 Cloud Desktop 测试

首次在仓库根目录执行 `npm run setup`。构建后，用纯静态服务器打开 `dist/web`：

```bash
npx --yes pnpm@10.32.1 build:web
python3 -m http.server 3001 --bind 127.0.0.1 --directory dist/web
```

在 Cloud Desktop 的 Chrome 打开 <http://localhost:3001/>，选择国战即可测试单机。修改代码后重新运行 `build:web` 并刷新网页。这个端口可以和日常开发预览同时使用。

首次发布时，在 GitHub 仓库的 **Settings → Pages → Build and deployment** 把 **Source** 设为 **GitHub Actions**。之后合入 `main` 会触发 **Publish Guozhan web** 发布静态站点。发布成功后，从工作流的 **github-pages** 部署记录打开正式 HTTPS 网址。单机直接在浏览器运行，联机需要另行配置公开的大厅地址。这个网页版构建面向国战，桌面客户端的打包和文件管理功能沿用原有流程。

从本地地址迁移到 HTTPS 站点时，可在原地址使用「导出游戏设置」，然后在新地址使用「导入游戏设置」。请保留导出的原始文件，便于恢复。

## 与朋友联机

网页启动后，在电脑上另开一个终端，进入仓库根目录并启动联机大厅：

```bash
npx --yes pnpm@10.32.1 --filter @noname/server dev
```

在游戏的「联机」入口填写大厅地址，然后创建或加入房间。

| 游玩设备 | 大厅地址示例 |
| --- | --- |
| 开大厅的电脑 | `localhost:8082` |
| 同一 Wi-Fi 下的手机或电脑 | `192.168.1.159:8082` |

网页默认用 `8080`，联机大厅用 `8082`。如果大厅启动时提示 `EADDRINUSE`，请检查是否已经有一个大厅或其他服务占用了 `8082`。跨网络游玩需要部署公网可访问的网页和大厅。网页使用 HTTPS 时，大厅也要用 `wss://` 地址。

## 来源与许可

- **国战规则与武将设计参考**　Bilibili 紫髯的小乔《【汉晋+】国战的平行时空!!》。[汉势力标准包图鉴](https://www.bilibili.com/opus/1170704670728912919/) · [汉晋×新君 #9](https://www.bilibili.com/opus/863113191848149097)
- **游戏引擎**　[无名杀（libnoname/noname）](https://github.com/libnoname/noname)
- **代码许可**　[GPL-3.0](./LICENSE)
