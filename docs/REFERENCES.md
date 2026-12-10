# 源码研究与采用记录

以下仓库均实际克隆、阅读 README、许可证及所列源码。日期为 2026-10-30，以下固定提交链接是本次检查的版本。只采用与时钟和本地编辑相关的机制，没有移植服务端、账户或集成。

## EVA-UI-Pannel

- 仓库：https://gitee.com/AmadeusC204/eva-ui-pannel ，提交 `347d799973d47dfa86bbd0712e65479ce0effa32`。
- 文件：`src/活動限界まで.html`，原 CSS 全部提取至 `app/eva.css`，原 SVG/DOM 留在 `index.html`，原 JS 保留为 `app/eva.js`。
- 实际采用并修改：数码管生成、充能、pw/clk/danger/zero、配色/獣化、供电语义、键盘激活、标题切时钟；补共享访问接口、暂停与存储、epoch 截止时间、隐藏恢复、手机重排。
- 许可证冲突与具体视觉差异见 [BASELINE.md](BASELINE.md)。原版文件未被改写，便于核对。

## A. Moveable：直接采用官方原生 JavaScript 库

- 固定源码：[75069102/packages/moveable/src/MoveableManager.tsx](https://github.com/daybrush/moveable/blob/75069102f30c88cd89ecaaa8ca7e5f7434e54807/packages/moveable/src/MoveableManager.tsx)。同时阅读该包 README、`InnerMoveable.tsx`、`packages/react-moveable/src/ables/{Scalable.ts,Pinchable.ts,Snappable.tsx}` 和 `gesto/getAbleGesto.ts`。
- 其原生封装把 drag/scale/pinch 事件透传给同一实现，通过 setState 更新 target/属性，并提供 updateRect/destroy；Snappable 计算参考线与边界，Scalable 把 pinch 距离映射到 scale。
- 本项目直接使用 `moveable@0.53.0` 官方 UMD，`draggable + scalable + pinchable + snappable`，只保留四个角。scale 等比例改变文字对象，横纵中心线用于吸附。应用根据真实文字尺寸限制最终位置，触屏与鼠标走同一算法。样式修改即时调用 updateRect。
- 适合单个时间对象，无须实现多对象/图层/旋转。手柄缩放的是整段文字与框体，字号滑杆另行控制文字基准大小。
- 实测所需的 Gesto 多点与解绑修复见 [VENDOR-PATCH.md](VENDOR-PATCH.md)。未谎称未修改库。
- MIT © Daybrush；保留库头、`licenses/Moveable.txt` 和完整传递版权 `licenses/Runtime-dependencies.txt`。没有迁移成 React 应用。

## B. Home Screens：仅借鉴编辑交互

- 固定源码：[dd16dba8/src/components/editor/EditorCanvas.tsx](https://github.com/home-screens/home-screens/blob/dd16dba847f63e92a04982a69dc66d8cebc61b7b/src/components/editor/EditorCanvas.tsx)。另阅读 `BackgroundPicker.tsx`、`PropertyGroup.tsx`、`src/components/modules/clock/ClockClassicView.tsx`。
- 原实现把画布坐标乘预览 scale，选择与属性设置分开；背景属性有独立颜色、适配、轮播与遮罩；时钟使用固定数位、容器 fitFactor、日期小字。
- 借鉴选中对象才显示操作、按组折叠属性、以背景预览为主、文字宽度预留等设计；EVA Chrono 用原生 details/表单和单个本地时间框重新实现，未复制 React 源码。背景亮度/透明度/模糊在 CSS 分别控制。
- 不采用它的服务端、本地网络管理、集成与任何遥测代码；没有引入它的包或字体。
- MIT © 2025 Bryan Brandau (agent462)，许可证研究副本 `licenses/Home-Screens.txt`。

## C. Minimal Clock Overlay：仅借鉴轻量设置方式

- 固定源码：[17d1fb04/js/clock-overlay.js](https://github.com/detekoi/minimal-clock-overlay/blob/17d1fb045312a93be3135744fa31a95d1af13ebb/js/clock-overlay.js)，实际阅读 saveSettings/loadSettings（约 1488–1565 行）、鼠标定位（约 2146–2195 行）及 README/LICENSE/字体说明。
- 原实现收集表单值为 JSON 存 localStorage，按场景键恢复；鼠标拖动以 clientX-offset 定位。其拖动主要面向鼠标，本项目采用 Moveable 处理触摸与边界，没有抄入这段拖动实现。
- 借鉴少量本地设置即可形成独立时钟的思路；EVA Chrono 加 schema 清洗、存储失败提示、IndexedDB 图片、横竖分开的位置，未采用场景管理和 OBS 功能。
- BSD-2-Clause © 2025 Henry Manes；研究副本 `licenses/Minimal-Clock-Overlay.txt`。没有复制其附带字体或 JavaScript 代码。

## D. Clock ScreenSaver：圆周漂移的直接移植依据

- 固定源码：[ee30ccfc/ClockScreenView.kt](https://github.com/slimani-dev/clock-screensaver-native/blob/ee30ccfccc1940de7cb207433fa4a499bbd8456b/app/src/main/java/dev/witec/clockscreensaver/ClockScreenView.kt)，以及同目录 `Prefs.kt`、`ClockDreamService.kt`，实际阅读 updateDrift、driftTicker 与 attach/detach。
- 原算法：半径 `burnoutRadiusUnits * 4 * density`，默认 units=6；周期 `burnoutCycleMinutes * 60`，默认 5 分钟；角度 `elapsed / cycle * 2π`；x=cos(angle)*radius、y=sin(angle)*radius。每 10,000ms 更新一次，分离于 1 秒时钟 ticker，离开 view 时移除回调。
- `app/care.js` 移植圆周公式和 10 秒采样。Web 默认 24 CSS px（dp 到 CSS px 的逻辑像素近似，不把 Android density 当网页设备像素比再乘一次），5 分钟一圈，默认开启；相位用 wall clock 保证重载后可连续推算，CSS 用 9 秒过渡平滑相邻采样（这是本项目为避免明显跳动的适配，并非原项目参数）。
- EVA 整块视图移动；照片背景不动，时间框临时漂移。图片时间框的基础布局永不由漂移写回。
- `DreamService` 的 `isScreenBright`、系统屏保注册、WindowManager KEEP_SCREEN_ON、充电监听/自动启动不适用于浏览器，未移植，也不宣称网页能替代 Android 系统屏保。网页只提供可降级的 Fullscreen / Wake Lock、黑色覆盖层。
- MIT © 2026 slimani-dev，保留 `licenses/Clock-ScreenSaver.txt`，关键研究源码快照在 `reference-source/{ClockScreenView.kt,Prefs.kt}`。本项目没有它的 Android 工程或字体。

## E. ReteClock：圆盘路径及边界预留

- 由 [F-Droid 源码入口](https://f-droid.org/packages/com.reteclock/) 找到仓库 rubidus-api/reteclock_apk。
- 固定源码：[025b980d/src/core/java/com/reteclock/core/BurnInShift.java](https://github.com/rubidus-api/reteclock_apk/blob/025b980d05b13838472bc9e07f154d56df95d0e8/src/core/java/com/reteclock/core/BurnInShift.java)。另阅读 `OledCare.java`、`ClockLayout.java` 的 PADDING_FRACTION 和 `src/android/java/com/reteclock/ClockView.java` 的 translate/背景绘制顺序。
- 原算法每 60 秒一步，144 个角度一圈（144 分钟），半径 `R*(.4+.6*(1+cos(2π*3*index/144))/2)`；屏幕短边 6% 的幅度，上限 96px。ClockLayout 预留幅度 1.2 倍的边距，ClockView 移动整个绘制但不动全屏背景，OledCare 叠加暗色/细字与分钟淡入淡出。
- `app/care.js` 直接移植其分钟采样、144 步、3 次径向变化、.4..1 圆盘模式，作为可选模式；幅度沿用全局用户设置（默认 24px 来自 D），不是同时声称用了两套不同默认值。圆盘模式周期固定 144 分钟，界面明确说明。
- 借鉴“预留空间后移动整个绘图、背景留在原处、不覆盖用户设置”的边界设计。EVA 预留 min(用户幅度,短边8%)，按可见矩形进一步限制；图片框按 safe area 内边界 clamp。取8%是用于容纳短边6%幅度及余量的网页适配，不是 ReteClock 原数值。与它的精确 1.2 倍策略有区别，实际不会强行越界。
- 借鉴低亮度方向，实现单独黑色覆盖层；未复制 OledCare 的暖色强制覆盖和每分钟透明度动画，避免擅改用户配色和 EVA 默认警戒。Android 充电与屏保服务未移植。
- MIT © 2026 reteclock contributors；保留 `licenses/ReteClock.txt`，直接采用的纯算法源码快照在 `reference-source/`，与 Android 系统 API 明确分开。

所有原算法的网页实现都不能保证 OLED 永不烧屏。静态照片本身仍可能带来风险；轮播、视觉变暗、系统亮度和适当关闭屏幕仍有意义。

## 传递依赖版权补充

部分 npm 包没有带独立 LICENSE 文件，已实际核对上游：`naver/cfcs`、`daybrush/css-styled`、`daybrush/keycon` 的根 LICENSE；`naver/egjs-component` README 内嵌的完整 MIT 文本；`croact@1.0.4` 发布文件版权头与 package.json 的 MIT 声明。Croact 仓库没有独立 LICENSE，不声称下载到了不存在的文件；保留其无年份的 Daybrush 版权头，并附声明对应的标准 MIT 条款。研究 README 副本也在 licenses/ 中。完整拼合由 `scripts/notices.mjs` 可重现，没有用一行“见上游”替代所需版权。UMD 原有版权注释（包括 TypeScript helper 通知）也保留。

## 1.1.0 增量

保留以上五个项目的真实源码研究和防烧屏公式，不更换其参数来源。场景管理仅围绕单个时钟文字，未引入 Home Screens 服务端。Moveable 仍为 0.53.0 / Gesto 1.19.4，四个补丁不丢弃。

字体直接采用浏览器 FontFace(ArrayBuffer).load / document.fonts.add/delete；日期采用 Intl.DateTimeFormat 及限定 token 替换，不执行脚本，不引入日期框架。规范：[CSS Font Loading](https://www.w3.org/TR/css-font-loading-3/)、[ECMA-402 DateTimeFormat](https://tc39.es/ecma402/#datetimeformat-objects)。实现分别在 app/core/fonts.js、format.js。

原生构建采用 Capacitor 7.6.10（MIT）、Tauri 2（MIT/Apache-2.0，确切 Rust 版本锁定 Cargo.lock），标准 API 的轻量适配分别在 platforms/android 与 platforms/desktop。阅读并核对 node_modules/@capacitor/android/capacitor/build.gradle、Bridge.java、CapConfig.java：该版本最低 Android API 23，默认 WebView 最低版本并不能代表本应用全部 API；本应用明确要求 WebView 89+，为 structuredClone 和 dvh 提供回退，实际旧 WebView 仍需设备验证。官方[7.0 升级要求](https://capacitorjs.com/docs/v7/updating/7-0)、[Tauri WebView 机制](https://v2.tauri.app/reference/webview-versions/)、[Windows 打包](https://v2.tauri.app/distribute/windows-installer/)。构建工具版本不意味着五个平台均已运行通过，见 TESTING.md。

新增依赖的完整许可文本、锁定 Rust 包清单与 Ubuntu 动态库 copyright 在 docs/licenses/native。测试字体 DejaVu、JetBrains Mono、Source Sans 的许可在 tests/fixtures/fonts；它们只用于测试，不作为应用字体或壁纸分发。原项目授权冲突仍未擅自裁定。
