# 静态网页测试与 GitHub Pages 发布

按[快速开始](../../README.md#快速开始)安装依赖。以下命令在仓库根目录执行。

## 本地或 Cloud Desktop 预览

需要 Python 3。构建静态网页后，启动仅供本机访问的服务器。

```bash
pnpm build:web
python3 -m http.server 3001 --bind 127.0.0.1 --directory dist/web
```

在 Chrome 打开 <http://localhost:3001/> 测试单机国战。修改代码后重新运行 `pnpm build:web` 并刷新页面。

## GitHub Pages 发布

在仓库 **Settings → Pages → Build and deployment** 将 **Source** 设为 **GitHub Actions**。合入 `main` 后，在 **Publish Guozhan web** 工作流的 **github-pages** 部署记录中查看正式网址。

Pages 只托管静态网页。通过 HTTPS 网页联机需另行配置可访问的 `wss://` 大厅。家庭局域网请使用[电脑提供的本地网页和大厅](../../README.md#与朋友联机)。

更换站点前，在原地址「导出游戏设置」并保留备份，再到新地址「导入游戏设置」。
