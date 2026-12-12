# Changelog

## 1.3.0-rc.1 (2026-12-12)

### 上游同步（EVA-UI-Pannel 1.4 `eae8b90` → 1.8 `4019b7f` + `0687fec` 宽档修复）
- **新增第三主题 `ROE EVA-05`（暂设 5 号机）**：点击左下角斜槽按 `EOE → ROE → ROE EVA-05 → EOE` 循环，完整还原全英文标题、黑底黄橙圆点背景、黄→橙径向渐变数码管、半透明玻璃盖板与 `edanger` 告急行为。
- **新增蓝滤镜（予备滤镜）与 A.T. Field（Dusk 紫红渐变滤镜）**：支持 `F` / `G` 快捷键及统一设置抽屉触屏切换，遵守内置 7 秒红告急铁律。
- **同步上游 1.5–1.7 视觉与交互修复**：
  - 修复断电左下角遮罩漏光（`--maskOnY: -2.1`）及 ROE 装甲板玻璃拼缝（`#panelBody` + `#dangerGlass`）。
  - 重做獣化 `DANGER` 21 帧 880ms 动效，移除旧版整屏 `beastFlick` 与 `inactive` 噪点，RACING 红条由 `body.cdrun` 驱动 1.3s 循环。
  - 同步暗红亚克力侧壁、`glitch.js` 正档固定暗底 `rgb(7,6,3)`、ROE 按钮透明描边（保留 EVA-05 DANGER 边框）与 ROE 蓝/红开机瞬闪。
- **宽档倒计时（1 秒～24 小时）与定时触发规则**：
  - 保留 `TimeEngine` 为唯一计时源，扩展上限至 24 小时，10 分钟以上自动切换 6 位数码管（`MM:SS.cc` / `HH:MM:SS`），EVA 模式与图片相册时钟保持毫秒级同步。
  - 定时触发规则（内部剩余 / 现在时刻 → 红 / 予备 / AT / 獣化）与「恢复 EVA 默认参数」完整整合进 EVA-Time 统一设置抽屉及 `.evabackup` 本地备份。
- **兼容与无障碍**：
  - 兼容旧版配置与备份（自动映射 `eva`→`eva05`、`eva2`→`roe`，旧备份缺失 `settings.eva` 时安全回退默认）。
  - 不劫持标准键盘 `Tab` 焦点导航，保持完整无障碍访问。
- **长期上游同步机制**：
  - 新增 `UPSTREAM-LOCK.json`、`UPSTREAM-SYNC.md`、`npm run upstream:check` 只读更新检查与 `scripts/upstream/visual-regression.mjs` 真实截图像素回归对比。

## 1.2.1 (2026-11-08)
- 公开开源初始版本（Tag `v0.0.1`），基于上游 EVA-UI-Pannel 1.4 (`eae8b90`)。
