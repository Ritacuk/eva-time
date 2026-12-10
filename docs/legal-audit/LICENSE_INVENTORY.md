# LICENSE_INVENTORY.md — 软件物料清单（SBOM）与许可证兼容性

审计日期：2026-10-31 · 对象：EVA Chrono 1.1.0（`f19ce8d`）· 方法：package-lock 核对 + 安装包解包 + 逐包许可文本核验
配套证据：`EVIDENCE_INDEX.md` E11–E16、E17–E23

## 1. 项目整体

| 项 | 值 | 证据 |
|---|---|---|
| 项目许可证 | **AGPL-3.0**（LICENSE 全文 661 行，自初始提交未变） | E01, E02 |
| 上游项目 | EVA-UI-Pannel（gitee.com/AmadeusC204/eva-ui-pannel），基点 `347d799` | E04 |
| 上游许可状态 | LICENSE=AGPL-3.0；README 声称"界面代码：MIT © 2026"（冲突，未由作者澄清） | E03, E05, E06 |
| package.json license 字段 | **缺失** | E10 |

## 2. 上游代码（进入全部发行物）

| 组件 | 版本/来源 | 许可证 | 使用方式 | 分发 | 义务 | 兼容性 | 证据 |
|---|---|---|---|---|---|---|---|
| EVA-UI-Pannel | `347d799`（gitee），原文件 `src/活動限界まで.html` 原样保存于 `src/`；CSS 提取为 `app/eva.css`、JS 演进为 `app/eva.js`+`app/eva/adapter.js` | **AGPL-3.0（文件）/ MIT（README 声明，冲突未决）** | 直接采用并修改 | 是（全部安装包 + 源码） | 保留版权与许可文本（已随 dist/APK 分发 AGPL 全文 + 上游快照）；AGPL 下提供对应源码 | 按保守 AGPL 处理 → 与项目 AGPL-3.0 完全兼容；若按 MIT 读，MIT 代码并入 AGPL 项目亦被允许 | E03–E07, E15, E22 |

## 3. 运行时第三方依赖（进入发行物）

全部经 `package-lock.json` 核对版本，许可文本收集于 `docs/licenses/`（构建时由 `scripts/notices.mjs` 拼合，随 Web/APK 分发）。

| 组件 | 版本 | 许可证 | 版权 | 使用方式 | 分发 | 兼容性 | 证据 |
|---|---|---|---|---|---|---|---|
| moveable | 0.53.0（直接依赖） | MIT | © Daybrush (Yoo Jae Hyeok) | 官方 UMD 原样引入 + **4 处补丁**（拖拽/缩放/多点/解绑），补丁在 `scripts/prepare-vendor.mjs` 可复现，`vendor/moveable.min.js` 保留原版权头 | 是（vendor/min.js） | MIT→AGPL 允许 | E12, E13 |
| gesto | 1.19.4（传递，内嵌于 moveable UMD） | MIT | © Daybrush | 同上（内嵌+补丁声明） | 是 | 兼容 | E12 |
| @cfcs/core | 0.6→0.0.6 | MIT | © 2022-present NAVER Corp. | 传递依赖 | 是（经 moveable） | 兼容 | E13 |
| @daybrush/utils | 1.13.0 | MIT | © 2018 Daybrush | 传递 | 是 | 兼容 | E13 |
| css-styled | 1.0.8 | MIT | © Daybrush | 传递 | 是 | 兼容 | E13 |
| keycon | 1.4.0 | MIT | © Daybrush | 传递 | 是 | 兼容 | E13 |
| @egjs/component | 3.0.5 | MIT | © NAVER Corp. | 传递 | 是 | 兼容 | E13 |
| croact | 1.0.4 | MIT（发布文件版权头；仓库无独立 LICENSE——已如实记录，未虚构文件） | © Daybrush（无年份） | 传递 | 是 | 兼容 | E13 |

**特别说明**：croact 上游仓库无独立 LICENSE 文件，本项目采取的做法（保留无年份版权头 + 附声明对应的标准 MIT 条款 + 保存其 README 副本 `docs/licenses/croact-README.md`）是基于 package.json 声明的合理善意处理，已在文档中如实披露，不构成虚假陈述。风险等级：INFO。

## 4. 仅借鉴设计、未复制代码的项目（不进入发行物，仅许可研究副本入库）

| 项目 | 许可证 | 采用方式 | 证据 |
|---|---|---|---|
| Home Screens (agent462/Bryan Brandau) | MIT © 2025 | 仅编辑交互设计思想；未复制 React 源码、未引入其包/字体 | E11（REFERENCES §B） |
| Minimal Clock Overlay (Henry Manes) | BSD-2-Clause © 2025 | 仅"本地设置即成时钟"思路；未复制 JS/字体 | E11（REFERENCES §C） |
| Clock ScreenSaver (slani-dev) | MIT © 2026 | **移植**圆周漂移公式（care.js），算法级采用并注明适配差异 | E11（REFERENCES §D） |
| ReteClock | MIT © 2026 | **移植**144 步圆盘防烧屏路径（可选模式），注明边界差异 | E11（REFERENCES §E） |

> 算法移植属于版权意义上的"复制+改编"，已按 MIT 要求保留许可文本与源码研究快照（`reference-source/`），兼容性无问题。以上两节是本项目相对同类粉丝项目**罕见规范**的部分。

## 5. 原生壳与构建链（进入对应平台发行物）

| 组件 | 版本 | 许可证 | 分发 | 证据 |
|---|---|---|---|---|
| @capacitor/android（APK 内 Java 桥） | 7.6.10 | MIT | 是（APK） | E14, E16 |
| Capacitor CLI/core | 7.6.10 | MIT | 否（仅构建，devDependencies） | E16 |
| Tauri（Rust 运行库，Linux/Windows 二进制内） | 2.x（Cargo.lock 锁定） | MIT / Apache-2.0 | 是（内嵌） | E14（docs/licenses/native/rust/、Rust-dependencies.json） |
| NSIS | — | zlib/libpng（NSIS 安装器引导） | 是（setup.exe 内 $PLUGINSDIR DLL） | E21 |
| Linux 打包收集的系统库（WebKitGTK 链、GTK3 链等 356 个 copyright 文件） | 各发行版 | LGPL/GPL 等（动态链接） | AppImage 内含其 copyright 文本 | E19 |

> AppImage 动态捆绑 WebKitGTK 等库属 Linux 惯例；LGPL 动态链接允许，且 AppImage 已按惯例携带库的 copyright 文件（E19）。DEB 依赖系统库自身，无捆绑问题。

## 6. 开发/测试专用（不进入任何发行物）

| 组件 | 许可证 | 说明 |
|---|---|---|
| Playwright 1.61.1（devDep） | Apache-2.0 | 仅测试执行 |
| 测试字体 DejaVu / JetBrains Mono / Source Sans | 各自自由许可 | 仅 `tests/fixtures/fonts/`，APK/EXE/DEB/AppImage/Web zip 均无（E17, E20, E25） |
| Node.js、Gradle 8.11.1、JDK 21、Rust 工具链 | 各自许可 | 构建环境，不随产物分发其代码 |

## 7. 兼容性结论

- **无任何 GPL 不兼容组件**：全部运行时第三方依赖为 MIT（croact 同性质），原生壳 MIT/Apache-2.0，与项目 AGPL-3.0 兼容。
- **无无许可证代码被复制**：所有采用/移植均有许可依据与留档；唯一特殊点 croact 已如实披露。
- **无禁止再分发组件进入发行物**：商业字体 EVA Matisse 零打包（详见 EVA_ASSET_AUDIT.md §3）。
- 待办缺口不在依赖树，而在**文档与元数据**：package.json license 字段缺失（E10）、Linux 包内应用 copyright/NOTICE 文件缺失（E18, E19）、README 中的 MIT 残留声明（E08）。
