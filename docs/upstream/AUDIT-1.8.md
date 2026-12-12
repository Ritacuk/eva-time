# EVA-UI-Pannel 上游三方差异审计报告（1.4 → 1.8 + main 补丁）

> **审计日期**：2026-12-12  
> **审计基准（真实 Git 仓库验证）**：
> - **A（EVA-Time 原锁定上游快照）**：Tag `1.4` / Commit `eae8b90afc0bdb8d600d7fea34ee433e0db50761`（2026-11-02），单文件 `活動限界まで.html` SHA-256 = `b7fc7c2f391f682b0eefa4c5aa76c563b81da7e19d07c5f149c98580fdfef19e`（已与上游 Git 原始 Blob 逐字节校验一致）。
> - **B（上游最新稳定版本）**：Tag `1.8` / Commit `4019b7f61aabe14908f2cc0d7b8b5c0657d932ba`（2026-12-08，`update:扩展配置功能`）。
> - **B+（上游 `main` HEAD 未发布提交审查）**：`e4f4f055821a2f4ed8e28e0c3a8e82f0e986f421`（领先 1.8 共 3 个提交）：
>   1. `463ad3505e7493b14b8a38b00fae626f82efabc5`（`feat:更新wallpaper engine桥接`）— 仅适用于 Steam Wallpaper Engine，**不引入**生产运行层。
>   2. `0687fecb9d12341e7f85fb27cde4cdd505e00684`（`fix:缩放修复`）— 修复了 `body.cd-wide:not(.clk) .clockdig{display:block}`（10 分钟以上宽档倒计时复用 6 位数码管的显示缺陷），**选择性引入**该 CSS 修复，并单独在 `UPSTREAM-LOCK.json` 中记录。
>   3. `e4f4f055821a2f4ed8e28e0c3a8e82f0e986f421`（`fix:修正注释`）— 仅注释微调，无逻辑变化。
> - **其他上游分支审查（均不合并至生产）**：
>   - `origin/dev`（`463ad35`）：已合入 `main`。
>   - `origin/3dfun`（`eb0d66d`，基于 1.0）：实验性 3D 尝试，不引入。
>   - `origin/EOE`（`227018d`，基于 1.1）：早期 EOE 分支，已被主线覆盖，不引入。
>   - `origin/battery`（`15dd3ac`，基于 1.4）：实验性电池电量显示，未合入主线，不引入。
>   - `origin/v20261027`、`origin/v20261111单文件版`：历史归档分支。
> - **C（EVA-Time 当前实现）**：分支 `public-main`（Tag `v0.0.1` / `package.json` `1.2.1`），安全恢复点 Tag `backup/pre-upstream-sync-20261212`，开发分支 `feat/upstream-sync`。基线测试：单元测试 11/11 通过，Playwright E2E 36/36 通过。

---

## 一、A → B 上游源码逐项差异清单

### 1. 上游架构与文件拆分（1.5 → 1.8）
- 单文件内联 `<style>` / `<script>` 拆分为：
  - CSS：`src/css/base.css`、`roe.css`、`red.css`、`blue.css`、`eva05.css`、`dusk.css`
  - JS：`src/js/random.js`、`src/js/glitch.js`、`src/js/config.js`（以及 `main` 上的 `wallpaper-bridge.js`）
- DOM 类名规范化（ID 均保持不变）：
  - `fx-fixed` → `fxfixed`
  - `pRim` → `prim`
  - `blk0` → `floorPlate` / `dangerPlate`（新增 `eva05Glass`、`dangerGlass`、`panelBody`、`legCut`、`mCast`、`mCastLeg`、`mRimOff`）
  - `themeHot`（类）→ `themehot`（`id="themeHot"` 不变）
  - `yHot` → `yhot`
  - `jpL` / `enL` / `atoL` → `titlejp` / `titleen` / `titleato`
  - `seg-wrap` → `segwrap`
  - `clock-dig` → `clockdig`
  - `themeTag`（类）→ `themetag`（`id="themeTag"` 不变）
  - `danger-cell` → `dangercell`（`id="dangerCell"` 不变）

### 2. 上游新增功能
1. **第三主题 `ROE EVA-05`**（1.6：`08ed608`、`af9a500`）：
   - 点击左下角斜槽循环 `EOE → ROE → ROE EVA-05 → EOE`。
   - 全英文标题（`ACTIVE TIME / REMAINING:`、`CURRENT TIME / COUNTING:`）、右列英文（`INTERNAL / POWER SUPPLY`、`MAIN POWER / SUPPLY SYSTEM`、`EXTERNAL / CURRENT COLLECTOR`）、黑底圆点点阵背景、黄→橙径向渐变数码管（`#evaG0`–`#evaG5`）、半透明玻璃盖板 `eva05Glass`、隐藏 `subBox`、无予備/无獣化/无蓝滤镜/无 A.T. 滤镜，告急仅触发 `edanger` 弹出 DANGER 格。
2. **蓝滤镜（予备滤镜 `blue.css`）**（1.5：`4b5dc03`、`2d7e11a`）：
   - 仅在 `ROE`（非獣化、非 EVA-05）下的 `reserve`（默认开）与 `zero`（默认关）场景生效，`F` 键或配置面板切换。
3. **A.T. Field 紫红渐变滤镜（Dusk Skin `dusk.css`）**（1.8：`0842283`、`4019b7f`）：
   - 仅在 `ROE`（非獣化、非 EVA-05）下允许，整块数码管共用一条 45° 对角线性渐变（`DUSK_DIGIT_STOPS` / `--duskFill`），优先级高于蓝滤镜，倒计时最后 7 秒内置铁律（`ironDanger`）下让位给红告急；规则触发告急时挂 `ddanger` 仅弹 DANGER 格。
4. **宽档倒计时（10 分钟以上）**（1.8：`4019b7f` + `0687fec`）：
   - 倒计时时长扩展至 `1 秒 ~ 24 小时`：
     - `short`（`< 10 分钟`）：5 位 `M:SS.cc`
     - `mid`（`10 分钟 ~ 59 分钟`）：复用 6 位时钟数码管 `MM:SS.cc`（`body.cd-wide`）
     - `long`（`≥ 60 分钟`）：复用 6 位时钟数码管 `HH:MM:SS`（`body.cd-wide`）
5. **定时触发规则（Rules）**（1.8：`4019b7f`）：
   - 支持按 `countdown`（内部剩余）或 `clock`（现在时刻）触发 `danger`（红）/ `blue`（予备）/ `dusk`（AT）/ `beast`（獣化），作为独立 `ruleForce` 层，不破坏内置 7 秒告急铁律。
6. **控制台调试 API（`EVA.set` / `EVA.state` / `EVA.reset`）**（1.6：`af9a500`）。

### 3. 上游视觉变化与错误修复
- **1.5**：
  - 修复断电/通电左下角遮罩漏光（`--maskOnY: calc(var(--stageH) * -2.1)`，即 `-1260px`）。
  - 修正 ROE 装甲 `.blk` 颜色与形状优化、玻璃体统一为 `#panelBody`（大板 + `#dangerGlass`），避免拼缝露线。
- **1.6 / 1.7**：
  - 去掉侧壁边缘多份 translate 描边，改用单一 `#panelBody` 的 `drop-shadow` + `mCast` / `mCastLeg` 投影。
  - 獣化 DANGER 按《破》重做 `dAlert` / `dStkJit` / `dVanish` 21 帧 880ms 节奏。
  - 删除旧版整屏 `beastFlick` 闪烁与 `inactive` 噪点；`RACING` 红条在獣化下改由 `body.cdrun` 驱动 1.3s `racingCycle` 循环。
  - 獣化与告急侧壁改暗红亚克力；`glitch.js` 正档亮度对 `.mode` 改用固定暗底 `rgb(7,6,3)`。
  - ROE `内部/外部/主電源` 及非 EVA-05 的 `DANGER/裏コード` 描边置透明；EVA-05 DANGER 边框保留。
  - 开机瞬闪 `bootDangerPop()` + `bootDangerTint(blue)`（ROE 普通内部走蓝档 `blueboot`，其余走红档 `redboot`）。
  - 修复外部状态下不显示数码管（`da6f0db`）与间隙问题（`9305c9e`）。
  - 修正 EVA-05 DANGER 按钮样式（`88b4a4c`）。

### 4. 上游状态机变化
- 主状态收敛为 5 个互斥模式：`MODE_OFF / MODE_EXTERNAL / MODE_RESERVE / MODE_INTERNAL / MODE_ZERO`。
- 新增 `eva05`、`duskOpt`、`blueOpt{reserve, zero}`、`racingLive`（→ `body.cdrun`）、`debugForce{danger, blue}`、`ruleForce{danger, blue, dusk, beast}`。
- `body` 类统一由 `syncBody()` 派生：`roe`、`eva05`、`beast`、`pw`、`clk`、`cd-wide`、`cdrun`、`zero`、`reserve`、`blue`、`dusk`、`danger`、`ddanger`、`edanger`。

---

## 二、A → C 自定义修改与冲突适配决策

| 项目 | 分类 | 适配决策 |
|---|---|---|
| 统一计时核心 `app/core/time-engine.js` | EVA-Time 独有核心 | **保留为唯一计时源**；扩展时长上限至 24 小时并增加宽档格式化辅助，绝不引入上游独立 `requestAnimationFrame` 倒计时源。 |
| 图片相册时钟、场景/字体/备份/防烧屏/省电/PWA/桌面/Android 适配 | EVA-Time 独有功能 | **100% 保留**，扩展 `settings.eva` 持久化并兼容旧版配置与 `.evabackup`。 |
| 字体加载（`@font-face`） | 版权与离线约束 | **不打包商业字体**，继续通过 `refresh-view.mjs` 转换为 `local(...)` + 系统回退，零外部请求。 |
| `Ctrl/Cmd/Shift + 点击 subBox` 打开 B 站外链 | 离线隐私约束 | **不引入**，保持零外链/零网络请求原则。 |
| 上游 `config.js` 独立左侧抽屉与全局劫持 `Tab` 键 | 冲突 / 无障碍约束 | **不建立双设置系统、不劫持 Tab 键**；将所有有效配置（主题、时长 HH:MM:SS、蓝/AT/獣化滤镜、定时触发规则、恢复上游默认）整合进 EVA-Time 统一设置抽屉 `#drawer`，保持标准键盘 Tab 焦点导航完整可用。 |
| `src/js/wallpaper-bridge.js`（`463ad35`） | 平台特定 | **不引入生产代码**（仅 Steam Wallpaper Engine 使用）。 |
| `.panel { filter: none; }`（`app/chrono.css`） | EVA-Time P0 性能优化 | **保留**（黑底背景无视觉差异，避免整面板每帧离屏光栅化）。 |
| 旧存储键兼容（`eva`→`eva05`、`eva2`→`roe`） | 迁移兼容 | 在 `adapter.js` 与 `scenes.js` 中完整支持旧键读取与自动迁移。 |
