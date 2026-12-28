# 国战网页音频

网页构建直接复制本目录下的 audio 到 dist/web/audio，再生成 web-files.json。将池试听与游戏沿用相同的相对路径。该目录独立入库，通用客户端构建仍发布完整素材。

将池按标准（含汉）、分壁、阵势变权、矢弩发、不臣上共 178 将为基线。不臣中完整接入后增加 21 将，不臣下含补遗增加 22 将。两包均接入为 221 将。按国战 ID 去重，归档占位名单不计。翼从从统领关系获得。技能、阵亡、牌包和界面菜单由浏览器中的真实国战配置解析。卡牌按性别、属性和牌堆取音，快捷语音按编号取音。普通和鏖战音乐保留菜单内的可选项。

汉将阵亡音频来自本仓库 apps/core/audio/die，去掉 gz_han_ 前缀后按同名文件复制，蹇硕使用 tw_jianshuo.mp3。刘宠和骆俊仅有合将录音，暂不播放。界袁绍直接使用库内 yuanshao.mp3。

马腾阵亡直接引用本仓库 apps/core/audio/die/mateng.mp3。定澜夜明珠的制衡沿用 skill/zhiheng1.mp3 和 skill/zhiheng2.mp3。桃、诏书和党锢之祸暂不播放卡牌人声，桃回复体力时沿用 effect/recover.mp3。

## 更新流程

1. 在 audio/skill 或 audio/die 添加本地语音，更新技能或角色对应的配音配置。卡牌按 audio/card/male 和 audio/card/female 分类。公共音效、快捷语音和背景音乐分别放在 effect、voice 和 background。
2. 执行 pnpm build:web 更新网页，再运行 pnpm test:guozhan:audio 检查国战目录、构建结果和网页索引，并抽样解码。使用与国战 Harness 相同的浏览器。
3. 若需要从旧库补配音，可在构建后运行 node tests/guozhan/audio.mjs --compare 核对可补入的文件。使用 --import 仅补入缺少的文件。导入后重新构建并检查，随代码提交新增文件。

构建和核验均使用国战独立库。只有显式使用 --compare 或 --import 才读取 apps/core/audio。引擎会为部分未录制语音推导默认文件名，导入时只复制实际存在的文件。运行中拼接的新文件名、技能动态获得以及语音条件分支需要在 tests/guozhan/harness/audio.mjs 核对，调整分包时同步更新人数。
