<div align="center">

# ⏱️ EVA-Time (EVA Chrono)

**把闲置手机、平板或电脑桌面变成《新世纪福音战士》经典「活动限界」时钟 & 自定义图片相册时钟**

*免费开源 · 纯本地离线运行 · 无账号无云端无广告 · Windows / macOS / Linux / Android / 网页全平台支持*

[![Release](https://img.shields.io/github/v/release/RiSASic/eva-time?include_prereleases&label=Release&color=EA580C)](https://github.com/RiSASic/eva-time/releases)
[![License: AGPL-3.0](https://img.shields.io/badge/License-AGPL%203.0-10B981.svg)](./LICENSE)
[![Platform](https://img.shields.io/badge/Platform-Windows%20%7C%20macOS%20%7C%20Linux%20%7C%20Android%20%7C%20Web-2563EB)](#下载与安装)

**简体中文** | [English](./README.en.md) | [🌐 项目介绍页](https://risasic.github.io/eva-time/)

</div>

---

## 这软件到底是干嘛的？（讲人话版）

如果你手里有一台**闲置的旧手机 / 平板**想当桌面摆件时钟，或者想在电脑屏幕上放一个**超帅的倒计时 / 番茄钟 / 个性壁纸时钟**，但又讨厌市面上那些**满屏广告、要登录注册、甚至要按月付费**的时钟 App——

**EVA-Time 就是为你做的：**
- **双模式随心切**：一面是原汁原味的 **EVA 装甲「活动限界」数码管面板**（保留经典开机、警戒、兽化动画与内部/外部电源切换），另一面是**高度自由的自定义图片相册时钟**（导入你喜欢的照片、壁纸，随便拖放时间位置、换字体、设多张轮播）；
- **两个模式共享同一份计时**：你在 EVA 面板里开了一个 25 分钟专注倒计时，切到图片相册模式依然精准同步在走，不会重置；
- **100% 本地离线、零隐私上传**：所有图片、导入的字体和配置全都只存在你自己的设备本地，断网也能用，没有服务器、没有账号、没有遥测。

---

## 核心功能亮点

### 1. ⚡ 原味 EVA「活动限界」面板（已同步上游 EVA-UI-Pannel 1.8）
- 完整保留并同步三套主题 **EOE / ROE / ROE EVA-05（暂设 5 号机）**、经典装甲边框、数码管数字、开机瞬闪、警戒红灯、`POWER`、`INTERNAL / EXTERNAL / 予備`、**予备蓝滤镜（`F` 键）**、**A.T. Field 紫红渐变滤镜（`G` 键）**、`兽化 (THE BEAST)` 与 `Escape` 交互；
- 支持 **1 秒至 24 小时宽档倒计时**（10 分钟以上自动切换 6 位数码管）与 **定时触发规则**（按内部剩余/当前时刻触发红/予备/AT/兽化效果），全部整合进统一设置抽屉（手机触屏同样可访问）；
- 点击标题方块即可在 **倒计时 → 24 小时制 → 12 小时制** 之间一键切换；
- 手机切入 EVA 模式自动横屏，切回图片模式自动恢复竖屏/横屏自由旋转。

### 2. 🖼️ 自由度拉满的「图片相册时钟」
- 批量导入本地壁纸或照片（支持纯色背景、拖拽排序、顺序/随机轮播、淡入淡出过渡）；
- 点击编辑按钮即可**直接用手指或鼠标拖拽时间框、缩放大小**，方向键微调位置；每个场景可单独保存横屏与竖屏两套独立布局；
- 支持导入你自己的本地字体文件（`TTF / OTF / WOFF / WOFF2`），自由定制中文/英文/日文日期格式、颜色、字号与字距。

### 3. 🛡️ 贴心的 OLED 屏幕保护（防烧屏）
- 内置柔和的**圆周像素漂移**（每 5 分钟缓慢移动一圈）与可选的 144 分钟圆盘路径；
- 支持自动调暗覆盖、闲置黑屏（轻触即唤醒）、屏幕常亮控制以及智能省电档位，尽量降低老手机/OLED 屏长期亮屏的烧屏风险。

### 4. 📦 一键本地备份与跨设备迁移
- 在「设置 → 本地备份与恢复」中一键导出 `.evabackup` 文件（包含所有场景、原图、自定义字体、样式与计时状态，带 SHA-256 完整性校验）；
- 换手机、换电脑或者从网页版换到桌面版，直接把备份文件导入就能完整还原。

### 5. 🖥️ 桌面端贴心小挂件模式（Windows / macOS / Linux）
- 支持普通窗口 / 无边框贴片 / 全屏展示、窗口置顶、任意拖动窗口、最小化；右键菜单随时呼出设置。

### 6. 🔄 零服务器跨平台版本更新检查
- 在「设置 → 关于与更新」中可手动检查更新或开启每 24 小时自动检查（默认关闭，保持完全离线原则）；
- 直接查询 GitHub Releases 官方接口与 `update.json` 清单，按操作系统和 CPU 架构精准匹配官方安装包并提供 SHA-256 校验与发布说明。

---

## 下载与安装

直接前往 [**Releases 页面 (`v0.0.2`)**](https://github.com/RiSASic/eva-time/releases/tag/v0.0.2)（或 [最新正式版入口](https://github.com/RiSASic/eva-time/releases/latest)）下载对应平台的安装包：

| 平台 | 下载文件 | 签名状态与使用方式 |
| :--- | :--- | :--- |
| **Windows 10 / 11 (x64)** | `EVA-Time-v0.0.2-windows-x64-setup.exe`（安装版）<br>`EVA-Time-v0.0.2-windows-x64-portable.zip`（绿色便携版） | 未签名（SmartScreen 首次运行可能提示确认）；安装版双击安装，便携版解压即用 |
| **macOS (Apple Silicon arm64)** | `EVA-Time-v0.0.2-macos-arm64.dmg` | ad-hoc 签名 / 未公证（首次打开可能需在访达右键“打开”）；拖入 `Applications` 即可 |
| **Android 手机 / 平板** | `EVA-Time-v0.0.2-android-universal.apk` | 已使用项目正式发布证书签名，支持与 `v0.0.1` 同签名覆盖升级 |
| **Linux (x86_64)** | `EVA-Time-v0.0.2-linux-x86_64.AppImage` / `.deb` | 未签名；`chmod +x` 运行 AppImage，或 `dpkg -i` 安装 `.deb` |
| **网页 / PWA 离线版** | `EVA-Time-v0.0.2-web-pwa.zip` | 解压后运行 `python3 -m http.server 8080` 并浏览器打开 |

> **旧仓库 / 旧域名迁移说明**：本仓库已统一迁移至 `RiSASic/eva-time`（GitHub Pages：`https://risasic.github.io/eva-time/`）。若您曾在旧域名网页版保存过图片与设置，由于浏览器按 Origin 隔离本地存储，请先在旧站点「设置 → 本地备份与恢复」导出 `.evabackup`，再于新站点一键导入即可无损迁移。

---

## 从源码本地运行与开发

```bash
# 1. 克隆仓库
git clone https://github.com/RiSASic/eva-time.git
cd eva-time

# 2. 安装依赖并启动本地开发预览（需 Node.js 20+）
npm ci
npm run dev
# 浏览器打开 http://localhost:4173

# 3. 构建生产版与运行测试
npm run build
npm test
```

更多关于跨平台原生构建、本地存储格式与测试报告的细节，见 [docs/](./docs/) 目录。

---

## 致谢与开源协议

- 本项目基于并致谢上游开源项目 [EVA-UI-Pannel](https://gitee.com/AmadeusC204/eva-ui-pannel)，完整保留上游源码与 [AGPL-3.0 协议](./LICENSE)。
- 本项目不打包任何商业版权字体；如需使用商业 EVA 字体，请自行合法获取并在应用内「字体管理」导入本地使用。
- 欢迎提 Issue、PR 或 Star 支持！
