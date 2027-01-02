# Windows 局域网连续国战

电脑负责建房和托管，两部手机各控制一席。只在可信家庭局域网使用。网页和大厅是明文服务，没有登录、邀请或断线恢复保证。不要把端口映射到公网。双手机实机状态见[验收记录](results/DS-01E.md)。

## 首次安装

准备 Git、Node.js 24 LTS 和 Microsoft Edge。用 PowerShell 打开仓库根目录。已有仓库可跳过前两行。使用 Node 随附的 Corepack 时，启用命令如因安装目录权限失败，可单独在管理员终端执行该行。

```powershell
git clone https://github.com/WentaoHu/noname_guozhanai.git
cd noname_guozhanai
corepack enable pnpm
corepack install --global pnpm@10.32.1
pnpm --version
npm run setup
pnpm --filter @noname/dedicated-server install --frozen-lockfile
pnpm test:guozhan:prepare
```

确认版本是 10.32.1，依次完成网页和旧大厅依赖、独立主机依赖、静态网页构建。升级代码后停服，重新执行最后三行。安装时若出现依赖目录重建提示，先核对 pnpm 版本。只有 Chrome 时在启动前执行 `$env:HARNESS_BROWSER = "chrome"`。无需另开浏览器窗口。

## 日常启动

```powershell
pnpm dedicated:lan
```

1. 保留终端，电脑接电并关闭自动睡眠。出现“第 1 局，等待真人 0/2”后即可加入。防火墙只允许专用网络访问。空房或仅一人入座会一直等。
2. 两部手机连同一家庭网络，在浏览器打开终端打印的**手机网页**，例如 `http://192.168.1.20:8090/`。有多块网卡时选与手机同网段的电脑地址。不要用日志里的 127.0.0.1。
3. 各点「联机」，大厅地址填同一行的 `192.168.1.20:8083`，替换成实际地址。点「连接」，加入已有的「主机 AI」国战房。不要自己创建房间。大厅使用默认端口时，也可填写 `local`。
4. 看到 1/2 后等第二人。满员自动开局，各自选将、出牌。电脑托管席包含在六个 AI 内。保持网页在前台，锁屏或关页可能断线并交给 AI。
5. 房间默认允许旁观，管理员可在开局前关闭。阵亡后也可以留房观战或退房。当每位真人都已主动退出，或已阵亡并离房时，主机会结束旧局并立即开始建新房。仍存活的真人意外掉线时保留原局。
6. 正常结束后各自在手机上看结果。主机会等待在线客机确认显示，随后自动建下一局。点「退出房间」，回到同一大厅，分别加入新房。旧结算页不会自动入座。重复上述步骤即可，电脑无需再操作。
7. 停服时在启动终端按 Ctrl+C。若终端询问是否终止批处理，选 Y。停止会中断当前局。

## 其他人数和端口

```powershell
pnpm dedicated:lan --humans 3
pnpm dedicated:lan --humans 3 --max-ai 5 --web-port 9090 --lobby-port 9083
```

八席固定，真人 2～7，AI 上限 1～6，默认 6。三人时等到 3/3 再补五席。上限小于八减真人数会报错。两端口须为不同的 1～65535 整数。人数和端口是进程参数，房间配置文件只保存国战设置。

## Windows 双手机设置与试玩

安装和接入按上文操作。想在首局选将前调整，先在电脑启动：

```powershell
pnpm dedicated:lan --start-policy confirm-first
```

1. 两部手机连同一家庭网络。各自打开终端给出的网页，点「联机」，输入终端的大厅地址，先后加入「主机 AI」房。第一位入座的真人头像上有「管理员」标识。AI 主机负责运行对局。等待页底部常驻「房间设置」，其他玩家点「查看设置」核对生效值。默认 `auto` 满员即开，想调整需在满员前打开设置。
2. 管理员在「模式」选择候选数 8，在「卡牌」选择汉晋应变并开启应变，再在「武将」中开启晋和不臣上、中、下。开关分为势力、分包和特殊规则。牌堆可选原版、汉晋势备、汉晋应变。CLI 设置的其他牌堆保留到主动切换。逐将禁用、通用包和其余高级配置不在等待页编辑。
3. 编辑期间满员也会等待。「放弃修改」丢弃草稿，未修改时可点「返回房间」。需要确认时，保持原配置可在等待页点「确认开局」，改动后点「保存并确认」。可以早于第二人入座确认。自动开局时按钮显示「保存设置」。保存并应用成功后才会按人数开局。若写入失败可重试，版本冲突时关闭再打开。若显示尚未生效，先检查终端错误和下方备份恢复步骤。
4. 等待页点其他真人头像，核对昵称和席位后点「确认移交」。管理员离开时按在线入座顺序递补。右上角可分享、聊天，点「更多」可查看大厅地址和退出联机。两人分别核对本局候选、牌堆和实际发牌，正常打完一局。
5. 两人从结算页退出，再进下一房，核对第二局继承配置，满员自动开。若需要改下局，管理员在本局进行中点「房间设置」→「下局先设置」，等入口变成「下局已暂停」。下一房将等一次确认。旧房关闭前未看到受理回执时，请在下一房一人入座时先打开设置。
6. 电脑按 Ctrl+C 停服，再以相同档和 `--start-policy confirm-first` 启动，核对保存版本和首局等待。记录设备型号、系统和浏览器版本、房间号、终端 revision、两端牌堆和候选。可按[验收记录](results/DS-03C.md)填写 T34。

### 临时参数与手机保存

```powershell
pnpm dedicated:lan --start-policy confirm-first --packs buchen --choice 8
```

「本局临时覆盖」随本进程跨局保留。只改候选数并保存时，三个不臣包都继续临时生效。之后只关不臣上并保存，中、下仍为临时开启，重启时省略参数就恢复原档。手机明确编辑并成功保存的字段会解除对应覆盖。取消和保存失败保留覆盖。保存写入当前档，含用 `--config` 指定的文件。没有档案时首次成功写入会生成默认档。

## 用命令行设置房间

以下命令可以直接复制到 PowerShell。每条命令单独运行，换设置前先按 Ctrl+C 停服。

```powershell
pnpm dedicated:lan --help
pnpm dedicated:lan --deck yingbian --packs "buchen,bingqing"
pnpm dedicated:lan --deck hanjin --packs all --jin
pnpm dedicated:lan --packs "bq_shi,shi" --choice 8
pnpm dedicated:lan --packs "bingqing,zhenshibianquan"
pnpm dedicated:lan --packs buchen --save-config
```

| 参数 | 含义 |
| --- | --- |
| `--deck <ID>` | `normal` 原版、`hanjin_shibei` 汉晋势备、`yingbian` 应变、`hanjin` 汉晋应变、`old` 怀旧，干净档默认原版 |
| `--packs <ID,ID,...>` | 增量开包，保留其他包的原值。在干净档追加 `buchen` 会保留标准包并加开不臣上、中、下。手动关闭的包只有被点名时才开启 |
| `--jin` / `--no-jin` | 开启或关闭晋偏好。实际入池还须使用汉晋应变、开启应变和对应武将分包，含晋双势力同样受限 |
| `--choice <数量>` | 候选数 5～10，默认 7。将池较小时引擎可减少候选，为八席保留合法配对 |
| `--banned <ID,ID,...>` | 替换整张禁将名单。用 `--banned=` 清空。用 `--help` 查可禁的武将 ID |
| `--config <文件>` | 选用已有 JSON 文件，支持绝对路径和调用目录下的相对路径 |
| `--start-policy auto\|confirm-first` | 默认满员自动开局，或本次进程首局等待管理员确认 |
| `--save-config` | 八席配将预检通过后，把合并后的房间偏好提交一次 |
| `--help` | 显示参数和合法值，直接退出 |

| 系列 | 单包短名 | 整组别名 |
| --- | --- | --- |
| 国战标准 | `default` | |
| 矢、弩、发 | `bq_shi`、`bq_nu`、`bq_fa`，也可用 `bingqing_shi`、`bingqing_nu`、`bingqing_fa` | `bingqing` |
| 阵、势、变、权 | `zhen`、`shi`、`bian`、`quan` | `zhenshibianquan` |
| 不臣上、中、下 | `buchen_shang`、`buchen_zhong`、`buchen_xia` | `buchen` |
| 分壁 | `fenbi` | |

也可传入带 `guozhan_` 的规范分包 ID。`bq_shi,shi` 会追加矢和势。`all` 包含所有可玩分包及标准包，晋、君主和野心家各自遵循房间规则。

每个字段先取同版本干净联机默认值，再叠加配置档和明确传入的命令行参数。临时参数在正常结算和提前重建时均有效。再次启动时省略临时参数即可回到文件偏好。选将和盘面仍由每局独立生成。

## 保存、编辑和恢复配置

Windows 默认档位于 `%LOCALAPPDATA%\NonameGuozhan\dedicated-server\profiles\default.json`。没有文件时可以直接启动，首次从手机保存或使用 `--save-config` 时生成。其他平台的路径见[配置存储说明](config-store.md)。

停服后可复制一个家庭档，随后用记事本编辑。首次使用先运行上面的 `--save-config` 示例生成默认档，出现等待人数后按 Ctrl+C。

```powershell
$profileDir = Join-Path $env:LOCALAPPDATA "NonameGuozhan\dedicated-server\profiles"
$defaultProfile = Join-Path $profileDir "default.json"
$familyProfile = Join-Path $profileDir "family.json"
Copy-Item -LiteralPath $defaultProfile -Destination $familyProfile -ErrorAction Stop
notepad $familyProfile
```

保留 JSON 外层的 `schemaVersion`、`profileId` 和 `revision`，在 `settings` 内编辑。单房显式文件也使用 `"profileId": "default"`，不同文件独立保存。候选数用字符串，例如 `"choice_num": "8"`。关闭标准包可将 `settings.guozhanPool.packs.guozhan_default` 改成 `false`。文件缺少的设置取默认值。完整字段见[配置矩阵](config-matrix.md)。

```powershell
pnpm dedicated:lan --config "$familyProfile" --banned "gz_caocao,gz_liubei"
pnpm dedicated:lan --config "$familyProfile" --banned= --packs "buchen,bingqing" --save-config
pnpm dedicated:lan --config "$familyProfile"
```

这三条分别演示临时禁将、保存清空后的禁将和追加分包、重启读回。每次成功保存都会增加一个版本，已有主档的上一个有效版本保存在同目录的 `.bak`。配置文件在停服时编辑，保存前若预检失败会报告字段和原因。

要恢复备份，先停服，将备份复制到单独路径并启动验档。以默认档为例，出现等待人数即已通过房间预检和应用。按 Ctrl+C 停掉验档进程，再保存损坏副本并恢复。

```powershell
$profileDir = Join-Path $env:LOCALAPPDATA "NonameGuozhan\dedicated-server\profiles"
$defaultProfile = Join-Path $profileDir "default.json"
$restoreProfile = Join-Path $profileDir "restore-check.json"
Copy-Item -LiteralPath "$defaultProfile.bak" -Destination $restoreProfile -ErrorAction Stop
pnpm dedicated:lan --config "$restoreProfile"
```

```powershell
if (Test-Path -LiteralPath $defaultProfile) {
  Copy-Item -LiteralPath $defaultProfile -Destination "$defaultProfile.damaged" -ErrorAction Stop
}
Copy-Item -LiteralPath $restoreProfile -Destination $defaultProfile -ErrorAction Stop
pnpm dedicated:lan
```

若要恢复干净默认值，停服后把 `default.json` 和同目录的 `default.json.bak` 一起移至备份目录，再运行 `pnpm dedicated:lan`。若只缺主档而备份仍在，启动器会提示检查备份。报告已保存但未生效时，当前配置不会开局，可停服修正或按以上步骤恢复。

## 排错与回退

- 专用主机默认把录像事件和诊断实时写入仓库的 `logs/dedicated-8090-8083/latest-match.jsonl`。目录名随网页和大厅端口变化。当前局结算后保留同一个文件，直到下一局实际开局时替换。终端里的 `DS_EVENT` 仍用于查看房间进度。
- 手机在出牌记录面板点「标记并导出本局」。主机保存异常时的手牌数和事件位置，手机会尝试下载 JSONL。也可以点随后出现的「下载本局日志」。手机导出包含公开战报、手牌数诊断和标记。完整的录像事件和牌序保存在主机电脑的文件里。
- 在游戏的「录像」页使用「导入录像」，可打开主机电脑上的 `latest-match.jsonl` 并播放已记录的部分。

- 网页打不开时检查 IP、HTTP、专用网络防火墙和路由器的访客隔离。能开网页但没有房间时，检查大厅端口，等终端显示等待人数，再重新连接。
- 缺少 dist/web 时先运行 `pnpm test:guozhan:prepare`。出现 EADDRINUSE 时换空闲端口，并在手机上使用新的地址。启动失败不会借用旧大厅。
- 出现“主机异常中断”时当局无法恢复。页面错误或回执失败会中断该局，不报正常胜负。连续失败按 1、2、4 秒退避，仍失败时退出。大厅或浏览器进程退出时排除故障再运行启动命令。
- 旧模式仍可单独运行。在两个终端分别执行 `pnpm dev:lan` 和 `pnpm --filter @noname/server dev`，网页默认 8080、大厅默认 8083，由真人建房。两种模式同时运行时，需用 `LOBBY_PORT` 或 `--lobby-port` 给其中一个大厅指定不同端口，玩家填写对应地址。
