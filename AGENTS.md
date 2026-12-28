# 国战武将维护范围

除非用户明确指定其他范围，新增功能、技能修复、配音映射、AI 调整和批量回归都按以下将池安排。先按分包筛选，再看势力。无需逐一检查全部武将。

| 分包 | 维护范围 |
| --- | --- |
| 国战标准 | `guozhan_default` 和 `guozhan_han`，魏、蜀、吴、群、汉各 15 名，共 75 名 |
| 阵势变权 | `guozhan_zhen`、`guozhan_shi`、`guozhan_bian`、`guozhan_quan`，上述五个势力每包各 2 名，共 40 名 |
| 分壁 | `guozhan_fenbi` 全包 6 名，含晋将胡烈 |
| 阵势变权的晋将 | 额外维护马隆、杜预、牵弘、王浑、荀勖、陈骞 6 名。即使默认隐藏也计入 |
| 矢弩发 | `guozhan_bingqing_shi` 和 `guozhan_bingqing_nu` 各 12 名，`guozhan_bingqing_fa` 6 名，含晋将司马衷、孟观、李秀、胡奋、成济&成倅 |
| 不臣·上 | `guozhan_buchen_shang` 全包 21 名，含晋势力配将与傅嘏 |
| 不臣·中 | `guozhan_buchen_zhong` 全包 21 名，含 15 名双势力武将和 6 名单势力武将 |
| 不臣·下 | `guozhan_buchen_xia` 全包 22 名，含补遗郭槐（`gz_jin_guohuai`） |

当前合计 221 名。名单按 [国战分包表](apps/core/mode/guozhan/src/character/sort.js) 和 [将池分类](apps/core/mode/guozhan/src/pool.js) 核对。按国战武将 ID 区分同名版本，已移到分壁的武将只统计一次。新增晋将需先确认归属。

其余武将作为归档保留，包括独立晋国包「文德武备」「紫气东来·受命于天」、EX 和其他隐藏的未维护包。默认跳过这些武将的逐将检查、修复和回归。保留现有文件、开关和可见性。本约定只指导开发和测试选取样本。

## 扩包约定

- 不臣按上、中、下独立分包、展示和开关。上、中、下三包均纳入维护范围，合计 64 名。
- 暂缓新增野心家专属武将、其效忠形态与专属联动。已有野心家和开关按原规则保留。
- 新技能开发时查阅 [国战技能术语表](docs/guozhan-terms.md)。仅补充本次实际用到的术语、时机、边界及代码引用，逐次积累。

兵情篇按矢、弩、发独立分包、展示和开关。当前只实现普通武将及其统领、翼从。暂不实现客将（含客势力）、君主、君主装备及相应联动。保留原有双势力规则和已有内容。

弩包的杨奉&韩暹只属于汉势力，主副将均按汉处理。

## 国战立绘与 PWA 发布

- 优先从本机 `D:\Projects\Free-kill-hanjin\image\generals` 取图。按设计文档的势力和编号找 `qiao_heg__wu028.jpg` 这类原图，核对上游姓名与版本。翼从按 `qiao_heg__retinue_wudang_feijun.jpg` 这类名称匹配。
- 将原图复制到本仓库 `apps/core/image/guozhan/character/`，按国战武将 ID 或 `gz_shibing_` 加翼从拼音命名。文件名使用小写 ASCII，重名加编号，如张翼 `gz_bq_zhangyi_shu054.jpg` 与张嶷 `gz_bq_zhangyi.jpg`。保留游戏 ID，更新 img 路径，记录编号和来源。参考[矢弩发归档表](archive/guozhan/bingqing/README.md)。
- 国战立绘逐步迁到独立目录。旧图保留在发布目录外的 archive 中或按原路径共用。网页构建优先打包国战专用图，其他将需要的共用图继续保留。不要把整个外部素材库打进 PWA。
- 发布前检查 `pnpm build:web` 的图片路径、实际加载和 `dist/web` 总字节数，保持低于 1,000,000,000 字节。
- 标准、阵势变权和分壁的武将及翼从编号见[立绘归档表](archive/guozhan/standard/README.md)。刘宠对应 HAN016，韩遂对应 QUN027。诸葛亮丞相和卧龙分别对应 SHU004 和 SHU011。

## 国战网页音频

网页音频维护在 [国战独立音频库](assets/guozhan/README.md)。改动技能配音、阵亡语音或武将分包时，构建后运行 pnpm test:guozhan:audio。新增媒体随国战目录提交，发布包只从该目录读取音频。

## 分支与 PR

- 所有新功能和问题修复默认先获取最新的 `origin/main`，从该提交创建独立分支。
- 每个问题修复并测试后，推送该分支并向 `main` 创建 PR，向用户返回 PR 链接和测试结果。
