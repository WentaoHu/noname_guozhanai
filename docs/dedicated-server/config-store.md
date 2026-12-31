# DS-01F2 配置存储与恢复

F3 和后续管理员共用 [config/index.mjs](../../packages/dedicated-server/config/index.mjs)。调用方提供 [F1 字段投影](config-matrix.md) 与同版本引擎的八席配将预检。存储读取和写入都用同一套结构、枚举、目录及预检。预检返回 `{ok:true,value:{effective,restrictions}}` 或[协议规定的错误](contract.md#f1-字段投影和草稿)，收到的是偏好副本。成功写盘保存偏好，牌堆或势力条件裁剪后的有效值由 F3 用于建房。

## 合并和保存

以下函数由启动器在解析显式参数、取得干净联机投影后调用。预检通过后才可启动主机，任一错误由启动器报告并停止。分包助手接收已拆分的名称列表，返回 `guozhanPool.packs` 的稀疏补丁，完整 argv 和控制参数由 F3 处理。

```js
import { createConfigStore, expandPacks, normalize, validate } from "./config/index.mjs";

async function prepareRoom({ projection, preflight, configPath, cwd, packNames, patch = {}, save }) {
	const store = createConfigStore({ projection, preflight, configPath, cwd });
	const loaded = await store.load("default");
	if (!loaded.ok) return loaded;

	// patch 由 F3 传入，只含明确指定的联机字段。
	const explicit = packNames === undefined ? patch : {
		...patch,
		guozhanPool: { ...patch.guozhanPool, packs: expandPacks(projection, packNames) },
	};
	const merged = normalize(projection, loaded.value.settings, explicit);
	if (save) {
		// commit 自身先完成规则及八席预检，再执行一次写入。
		const committed = await store.commit("default", loaded.value.revision, merged.settings);
		if (!committed.ok) return committed;
		return {
			ok: true,
			value: { settings: committed.value.settings, temporaryPaths: [], revision: committed.value.revision },
		};
	}

	const checked = await validate(projection, merged.settings, preflight);
	if (!checked.ok) return checked;
	return {
		ok: true,
		value: { ...merged, ...checked.value, revision: loaded.value.revision },
	};
}
```

- `defaults(projection)` 复制投影提供的干净值。`normalize` 依次覆盖默认值、文件偏好和显式补丁，数组整组替换。补丁中的每个叶路径都会进入 `temporaryPaths`，包括和原值相同的项。禁将可显式清空，布尔值 `false` 保留。调用方可在每代读取新快照后重新叠加临时补丁。
- `expandPacks(projection, names)` 按投影展开并去重，在纯合并阶段只追加点名的分包。`bingqing,bq_shi,shi` 展开后含矢、弩、发、势各一次。`all` 包含标准包，也受引擎的势力和规则约束。
- `load`、`commit` 和 `loadBackup` 返回 Result。存储只接收已经归一化的完整偏好作为提交输入，可省略默认投影中本来就稀疏的装备禁用位。同步工具抛出带 `code`、`path` 和可选 `allowed` 的配置错误。F3 在入口统一报告和结束启动。
- F3 负责建立生产投影、提供真实预检并将有效值应用到引擎。每代回读有效配置和已应用版本，启动时只有显式保存提交一次。后续管理员可用叶路径合并明确编辑项，再调用同一 `commit`。

## 文件路径与初次使用

Windows 默认目录为 `%LOCALAPPDATA%\NonameGuozhan\dedicated-server\profiles`，环境变量缺失时使用用户目录下的 `AppData\Local`。macOS 使用 `~/Library/Application Support/NonameGuozhan/dedicated-server/profiles`。其他系统使用 `$XDG_DATA_HOME/noname-guozhan/dedicated-server/profiles`，无有效绝对路径时使用 `~/.local/share/noname-guozhan/dedicated-server/profiles`。

默认文件名为 `default.json`，其他逻辑档使用其 `profileId` 作文件名。ID 使用小写字母、数字、下划线或连字符，首字符为字母或数字，最多 64 字符，排除 Windows 保留名。调用方为任一显式文件路径选定一个匹配文件内容的 `profileId`。相对路径按调用目录解析。选择静态发布目录之外的私有目录存放文件，`.bak` 和 `.lock` 后缀保留给存储模块。

缺默认主文件且无备份时，`load` 返回内存中的 revision 0。首次显式提交才落盘并升至 1。显式指定的文件须预先存在，可停服后用以下 JSON 创建，再用同版本预检验证。文件内未列出的字段从干净联机默认值补齐。

```json
{
  "schemaVersion": 1,
  "profileId": "default",
  "revision": 0,
  "settings": {
    "guozhan_mode": "hanjin",
    "choice_num": "8",
    "banned": [],
    "guozhanPool": {
      "factions": { "jin": true },
      "packs": { "guozhan_buchen_shang": true }
    }
  }
}
```

v0 采用相同信封，迁移时将 `guozhanPool.packs.guozhan_single` 布尔值转成 `guozhan_buchen_xia`，两者同时出现时规范键优先。读档在内存中迁移并保留 revision，下次提交写入 v1。v1 只收规范键，缺版本和未知版本均报错。

## 中断与恢复

进程内对同一路径的写入排队。跨进程以同目录的 `<file>.lock` 排他，被占用时报 `WRITE_FAILED`。取得锁后重新读当前档并检查预期版本，冲突返回当前 revision。成功提交前以同目录临时文件同步写入并替换 `<file>.bak`，保留验证通过的上个文件。再以同样方式替换主文件，主文件重命名是提交点。失败的主文件替换保留原字节和 revision，此时备份可能已更新为原主文件。目录同步在平台支持时尽力执行。

1. **主档仍有效。** 中断后先停掉所有使用该路径的进程。确认持锁进程已退出后，移除空的 `<file>.lock` 目录。崩溃遗留的 `.noname-profile-*.tmp` 文件可在确认相关写入进程均已退出后清理。重新读取主档确认当前 revision。
2. **主档损坏或缺失。** 停服后以原档相同的投影、预检和 `profileId` 调用 `store.loadBackup(profileId)`。仅当返回 `ok:true` 时，将损坏主档另存为 `<file>.damaged`，把 `<file>.bak` 复制回原路径，再用 `load` 复验恢复的 revision。新进程从备份 revision 继续。若备份也未通过，保留诊断文件并从已知有效副本或上方示例重建。
3. **主档有效但应用失败。** 可先调用 `loadBackup` 读取旧偏好，然后用当前主档 revision 和备份偏好显式 `commit`，使旧偏好成为新版本。真正应用及回读由 F3 确认。
4. **未来版本。** 使用支持该版本的程序打开，或停服并保留原件后明确选择回退副本。模块遇到未知版本会返回 `VERSION`。

持久化目前是本地文件的单写者协议。跨进程锁异常退出后由操作者清理，进程自动重开时遇到残留锁应报告错误。目录同步、真实 Windows 文件权限以及断电后的文件系统保证取决于运行环境。F2 在 Linux 验证了真实进程中断和替身注入的权限错误。
