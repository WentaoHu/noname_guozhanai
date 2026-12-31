// online.mjs 的 Vite 与旧大厅放到同一独立进程，便于核验监听者。
// 原大厅仍使用临时端口和 IPC 回报，不加载独立主机。
import { createRequire } from "node:module";
import { resolve } from "node:path";
const { preview } = createRequire(resolve("apps/core/package.json"))("vite");
const web = await preview({
	configFile: false,
	build: { outDir: resolve("dist/web") },
	preview: { host: "127.0.0.1", port: 0 },
});
process.send({ web: web.httpServer.address().port });
await import("../../../../packages/server/src/index.ts");
