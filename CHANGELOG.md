# Changelog

## v0.0.2 (2026-12-12)

### 跨平台软件更新检查系统（零服务器）
- 新增独立更新模块 [app/core/updater.js](app/core/updater.js) 与设置抽屉「关于与更新」页面。
- 支持基于 GitHub Releases 官方 API 与机器可读 `update.json` 的版本检查、SemVer 2.0 精确比较、按操作系统/CPU 架构自动匹配官方安装包及 SHA-256 校验元数据。
- 默认关闭自动检查更新（保持 100% 离线原则）；手动开启后每 24 小时延迟静默检查一次，绝不打断倒计时、轮播与防烧屏。
- 严格安全边界：仅信任 `RiSASic/eva-time` 官方 HTTPS 源、纯文本渲染更新说明、网络异常/限流绝不误报「已是最新版本」。

### 上游同步（EVA-UI-Pannel 1.4 `eae8b90` → 1.8 `4019b7f` + `0687fec` 宽档修复）
- **新增第三主题 `ROE EVA-05`（暂设 5 号机）**：点击左下角斜槽按 `EOE → ROE → ROE EVA-05 → EOE` 循环，完整还原全英文标题、黑底黄橙圆点背景、黄→橙径向渐变数码管、半透明玻璃盖板与 `edanger` 告急行为。
- **新增蓝滤镜（予备滤镜）与 A.T. Field（Dusk 紫红渐变滤镜）**：支持 `F` / `G` 快捷键及统一设置抽屉触屏切换，遵守内置 7 秒红告急铁律。
- **同步上游 1.5–1.7 视觉与交互修复**：
  - 修复断电左下角遮罩漏光（`--maskOnY: -2.1`）及 ROE 装甲板玻璃拼缝（`#panelBody` + `#dangerGlass`）。
  - 重做獣化 `DANGER` 21 帧 880ms 动效，移除旧版整屏 `beastFlick` 与 `inactive` 噪点，RACING 红条由 `body.cdrun` 驱动 1.3s 循环。
  - 同步暗红亚克力侧壁、`glitch.js` 正档固定暗底 `rgb(7,6,3)`、ROE 按钮透明描边（保留 EVA-05 DANGER 边框）与 ROE 蓝/红开机瞬闪。
- **宽档倒计时（1 秒～24 小时）与定时触发规则**：
  - 保留 `TimeEngine` 为唯一计时源，扩展上限至 24 小时，10 分钟以上自动切换 6 位数码管（`MM:SS.cc` / `HH:MM:SS`），EVA 模式与图片相册时钟保持毫秒级同步。
  - 定时触发规则（内部剩余 / 现在时刻 → 红 / 予备 / AT / 獣化）与「恢复 EVA 默认参数」完整整合进统一设置抽屉及 `.evabackup` 本地备份。
- **兼容与长期维护**：
  - 正式版本号统一为 `v0.0.2`（Android `versionCode = 13002`，保留同签名覆盖升级路径）；兼容旧版配置与备份（自动映射 `eva`→`eva05`、`eva2`→`roe`）。
  - 新增 `version.json` 单一版本源、`scripts/release/` 发布脚本、`UPSTREAM-LOCK.json`、`UPSTREAM-SYNC.md` 与每日只读上游监测工作流 `.github/workflows/upstream-check.yml`。

## v0.0.1 (2026-12-11)
- 公开开源初始版本，基于上游 EVA-UI-Pannel 1.4 (`eae8b90`)。
