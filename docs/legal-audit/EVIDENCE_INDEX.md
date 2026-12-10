# EVIDENCE_INDEX.md — 审计证据索引

审计对象：EVA Chrono 1.1.0（提交 `f19ce8dcc5f1ed25c8d6e7aab96fda6b2a10c85e`，标签 `v1.1.0`）
审计日期：2026-10-31（Asia/Shanghai）
审计方式：只读源码/Git 历史/安装包静态分析 + 官方公开资料查询。未修改源码、未改动标签、未推送、未联系任何第三方。

除特别注明外，文件路径均相对 `/mnt/MintData1/AI/eva-time/`（任务书中的 `/ai/eva-time` 实际路径）。

## A. 仓库与许可核心证据

| # | 证据 | 位置 / 链接 | 检查日期 | 证明内容 |
|---|---|---|---|---|
| E01 | 本仓库 LICENSE 为 AGPL-3.0 全文（661 行） | `LICENSE`；`git log --follow -- LICENSE` 仅 `7212429 Initial commit` 一次添加 | 2026-10-31 | 项目整体许可证为 AGPL-3.0，从未声明过其他许可证 |
| E02 | 初始提交即含 AGPL LICENSE | `git show 7212429 --stat`（LICENSE 661 行） | 2026-10-31 | 上游仓库自 2026-10-24 创建起 LICENSE 即为 AGPL-3.0 |
| E03 | 上游 README 与 LICENSE 冲突持续存在 | `upstream/eva-ui-pannel/README.zh-CN.md:100-102`（"界面代码：MIT © 2026。"）；同文件英文版 `README.en.md:100-104` | 2026-10-31 | 上游作者未澄清 MIT/AGPL 冲突 |
| E04 | 派生基点提交 | `upstream/eva-ui-pannel/lock.json`：commit `347d799973d47dfa86bbd0712e65479ce0effa32`，快照 SHA-256 `fdc8f5f2…` | 2026-10-31 | EVA Chrono 基于上游 `347d799`（"update:优化ui"） |
| E05 | 基点提交时的许可状态 | `git show 347d799:LICENSE`（AGPL 头两行）；`git show 347d799:README.zh-CN.md` 100-104 行 | 2026-10-31 | 派生时上游已同时存在 AGPL LICENSE 与 MIT README 声明 |
| E06 | 上游 gitee 仓库当前状态 | https://gitee.com/AmadeusC204/eva-ui-pannel （2026-10-31 抓取） | 2026-10-31 | 徽章/简介/LICENSE 均 AGPL-3.0；README 仍称 MIT；最新提交 `f9e053a`（共 37 提交，标签 v20261027）；描述仅"EVA"；0 Issues |
| E07 | 本项目对冲突的既有记录 | `docs/UPSTREAM.md`（末段）；`docs/BASELINE.md:13`；`README.md:66-70` | 2026-10-31 | 项目已知冲突并采取保守 AGPL 策略，未擅自改 MIT |
| E08 | 仓内自相矛盾的 MIT 声明（继承自上游） | `README.zh-CN.md:100-102`、`README.en.md:100-104`（"Interface code: MIT © 2026"） | 2026-10-31 | 本仓库自带文档与自身 LICENSE 矛盾 → 整改项 |
| E09 | Git 作者归属 | `git log --all --format='%an <%ae>' \| sort \| uniq -c`：salieri/栗悟饭与龟波功 `<849200800@qq.com>` 共 34 提交（上游全部）；Ritacuk `<lzg4869@gmail.com>` 7 提交（EVA Chrono 1.0.0–1.1.0） | 2026-10-31 | 上游代码著作权人 = 原作者本人；本项目新增代码著作权人 = 本仓库作者 |
| E10 | package.json 无 license 字段 | `package.json`（仅 name/version） | 2026-10-31 | 元数据缺许可证声明 → 整改项 |

## B. 源码来源与第三方采用证据

| # | 证据 | 位置 | 检查日期 | 证明内容 |
|---|---|---|---|---|
| E11 | 五个参考项目的固定提交研究记录 | `docs/REFERENCES.md`（EVA-UI-Pannel/Moveable/Home-Screens/Minimal-Clock-Overlay/Clock-ScreenSaver/ReteClock 各节，附 GitHub 固定链接） | 2026-10-31 | 何处复制、何处仅借鉴，均有记录 |
| E12 | Moveable vendor 补丁声明 | `vendor/provenance.json`（moveable 0.53.0 + embedded gesto 1.19.4、originalSHA256、patch=scripts/prepare-vendor.mjs）；`docs/VENDOR-PATCH.md` | 2026-10-31 | 修改过的第三方代码如实声明 |
| E13 | 传递依赖许可全文拼合 | `docs/licenses/Runtime-dependencies.txt`（28,265 B）；`docs/licenses/` 其余 12 个文件 | 2026-10-31 | MIT 义务（保留版权与许可文本）已履行 |
| E14 | 原生层许可文档 | `docs/licenses/native/`（Capacitor-android/core.txt、rust/、Rust-dependencies.json、linux/ 发行版 copyright 收集） | 2026-10-31 | Capacitor/Tauri/Rust/系统库许可已收集 |
| E15 | 上游原文件原样保存 | `src/活動限界まで.html`（上游唯一入口文件）；`upstream/eva-ui-pannel/`（含原 README×2 与完整 LICENSE） | 2026-10-31 | 上游作品与许可证据完整留存 |
| E16 | 谱系登记 | `docs/REFERENCES.md` 1.1.0 增量节：Capacitor 7.6.10（MIT）、Tauri 2（MIT/Apache-2.0） | 2026-10-31 | 原生壳依赖已登记 |

## C. 安装包静态分析（2026-10-31 解包）

| # | 证据 | 位置 / 命令 | 结果 |
|---|---|---|---|
| E17 | APK 内容 | `unzip release/1.1.0/android/eva-chrono-1.1.0-android-universal.apk`（1213 文件） | 无 .ttf/.otf/.woff 字体、无音频；`assets/public/LICENSE`（AGPL 全文）+ `assets/public/notices/`（docs/licenses 全套）；图片仅 app 图标 192/512 + Capacitor 框架 res |
| E18 | DEB 内容 | `dpkg-deb -c …deb`（11 项） | 仅 `usr/bin/eva-chrono`、`usr/share/applications/Chrono.desktop`、图标 PNG；**无 usr/share/doc/eva-chrono/copyright**（Debian 政策要求项缺失） |
| E19 | AppImage 内容 | `--appimage-extract`（369 文件） | 应用部分同 DEB；含 356 个系统库 `usr/share/doc/*/copyright`（linuxdeploy 收集），无应用自身 copyright/NOTICE 文件 |
| E20 | Web zip 内容 | `unzip -l …web-pwa.zip`（970 文件） | 含 `LICENSE`（34,523 B AGPL 全文）+ `docs/licenses/` 多份；PWA `sw.js` 预缓存 LICENSE |
| E21 | NSIS setup.exe 内容 | `7z l …setup.exe`（7 条目） | 仅 eva-chrono.exe + NSIS 运行时 DLL；前端资源内嵌于 exe（Tauri 压缩嵌入 dist/） |
| E22 | 发行 JS 为未压缩源码形态 | `wc -c dist/releases/1.1.0-b9ee82fcc696/app/main.js` = 51,539 B = 源码 `app/main.js` 字节数；快照含 `import` 语句、0 个 `function(` 混淆特征 | AGPL"对应源码"极强地位：应用自有 JS 以原始 ES 模块随二进制分发 |
| E23 | dist 内嵌许可 | `ls dist/`（LICENSE、docs/licenses/、README×3）；`dist/sw.js` 预缓存 LICENSE | Windows/Linux 桌面 exe 内嵌（压缩）完整许可文本 |

## D. 字体与视觉资产证据

| # | 证据 | 位置 | 结果 |
|---|---|---|---|
| E24 | EVA Matisse 仅 local() 引用 | `app/eva.css:7`（`@font-face{font-family:"EVA Matisse";src:local("EVA Matisse"),local("EVA-Matisse_Classic");}`）；`:25,315,318` 使用 | 商业字体零打包，仅尝试本机已装字体，回退 serif |
| E25 | 仓库无字体文件 | `git ls-files \| grep -iE '\.(ttf\|otf\|woff)'` = 0（仅 `tests/fixtures/fonts/` 测试字体：DejaVu/JetBrains Mono/Source Sans，不入发行物） | 仓内无商业字体 |
| E26 | EVA Matisse 字体性质 | Fontworks 官方公告 https://fontworks.co.jp/news/2022/01/26/11517 ；mojimo-EVA（2022-01-26 上线，官方收录 EVA-Matisse Classic/Standard 两书体） | 非官方流传版 = Fontworks 商业明朝体「マティス-EB」的粉丝加工版，个人使用性质，禁止再分发 |
| E27 | 应用图标为原创矢量 | `public/icon.svg`（暗底 + 橙色 E 形条 + 青色点缀的抽象标记）；DEB/APK 同图 | 非 NERV 标志、非官方 Logo |
| E28 | 代码零 NERV 引用 | `grep -ci nerv index.html app/eva.js app/eva.css` = 0,0,0 | 未使用 NERV 名称/标志 |
| E29 | 页面无外部资源、无内嵌位图 | `grep` src=/href=http 无输出；`grep -c "data:image" index.html` = 0；9 个内联 SVG 均为矢量几何图形（viewBox 1500×600 面板/装饰 + 24×24 图标） | 完全离线；视觉为上游作者自绘 SVG，非官方素材复制/截图/描摹位图 |
| E30 | 仓库截图为应用自渲染 | `docs/screenshots/`（38 个 PNG，均为本项目运行截图） | 截图内容=应用自身画面（EVA 风格），随仓库分发的风险等级见 EVA_ASSET_AUDIT |
| E31 | 应用名与包名 | `capacitor.config.json`（appName "EVA Chrono"、appId `app.eva.chrono`）；README 全文 | 名称含 "EVA"，商标/仿冒风险议题单独评估 |

## E. 官方政策与法律资料

| # | 证据 | 链接 | 检查日期 |
|---|---|---|---|
| E32 | Khara（カラー）官方粉丝创作指南（2020-12-28 发布） | https://www.khara.co.jp/guideline/ | 2026-10-31 |
| E33 | mojimo-EVA 官方提供公告（Fontworks/Monotype） | https://fontworks.co.jp/news/2022/01/26/11517 | 2026-10-31 |
| E34 | GNU AGPL-3.0 许可证全文（FSF 官方文本，与仓库 LICENSE 一致） | https://www.gnu.org/licenses/agpl-3.0.txt | 2026-10-31（对照仓库文件） |

## F. 证据可信度边界

- E06/E32/E33 为网页抓取快照，内容以权利方页面当前版本为准（khara 指南自述"可能随时更改"）。
- Windows 便携版/安装版内部资源经 Tauri 压缩嵌入，本审计以 `dist/` 构建输入 + 7z 列表佐证，未逐字节解压 exe 资源段（已注明方法限制）。
- 尚未核实事项：上游作者对 MIT/AGPL 冲突的真实意图；"EVA"字样在目标分发地区的商标注册明细（未做官方商标库全文检索）。
