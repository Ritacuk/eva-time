#  EVA-UI-Pannel

**ACTIVE TIME REMAINING — 正面视图**

🌐 **[English version](./README.en.md)**

EVA 风格的装甲风 HUD 倒计时／时钟界面。纯 HTML + CSS + 内联 SVG，獣化特效走 Canvas，无需构建、双击即开。

![EOE](./image/EOE.jpg)
![ROE](./image/ROE.jpg)
![EVA-05](./image/EVA-05.jpg)

---

## ✨ 特性

- **三主题 EOE / ROE / ROE EVA-05**：EOE 是 TV 版主题，ROE 是新剧场版主题，EVA-05 是[破]里真希波驾驶的局地限用型暂设机体；点左下角斜槽按 EOE → ROE → EVA-05 循环
- **滤镜 红/蓝自动接管**：最后 7 秒与「獣化」共用一套红滤镜；予備状态与内部状态倒计时归零后可开蓝滤镜（**F 键**）。EVA-05因无更多参考，目前不加入更多特效。
- **充电式装甲背景**：断电纯黑，通电后沿「左下 → 右上」扫掠充能显现
- **五种供电状态**：主電源 OFF ／ 外部 ／ 予備 ／ 内部 ／ 归零
- **三视图**：倒计时 `5:00.00`（厘秒）／ 24H 时钟 ／ 12H 时钟
- **开机自检 + 乱码启动**：外部通电时 STOP → SLOW → NORMAL 依次点亮；切内部先随机乱码，定格 `5:00.00` 再起跑
- **警戒 / 归零**：最后 7 秒整体切红闪烁；归零锁 STOP 红条，标题分组异步闪烁，ROE / EVA-05 的 DANGER 格抬起后静止
- **獣化（The Beast）**：ROE 通电下点「裏コード」，进入[破]里真希波启动的野兽模式
- **全键盘可操作**：Tab 聚焦、Enter / Space 触发、F 切蓝、Esc 退獣化

## 📁 文件结构

```
.
├── README.md / README.en.md
├── image/
│   ├── EOE.jpg
│   ├── ROE.jpg
│   └── EVA-05.jpg
└── src/
    ├── 活動限界まで.html
    ├── css/
    │   ├── base.css
    │   ├── roe.css
    │   ├── red.css
    │   ├── blue.css
    │   └── eva05.css
    └── font/
        ├── EVA-Matisse_Classic.ttf  # 日文字体（需自行放入）
        ├── HelveticaNeue-Bold.otf   # 英文标题/大字（需自行放入）
        └── Helvetica.ttf            # 英文 en 小字（需自行放入）
```

## 🚀 快速开始

```bash
git clone https://gitee.com/AmadeusC204/eva-ui-pannel.git
cd eva-ui-pannel/src
ls font/                          # 确认三个字体已就位
open 活動限界まで.html            # 双击打开即可
```

想用静态服务器（字体加载更稳）：

```bash
python3 -m http.server 8080
# 访问 http://localhost:8080/活動限界まで.html
```

## 🎮 用法

| 操作 | 效果 |
|---|---|
| 点 `主電源供給システム` | 通電／断电。开机回初始态（外部 · 倒计时）并触发自检 |
| 点 `内部` | 进入内部供电：乱码 → 定格 `5:00.00` → 倒计时；归零时再点 = 重新开始 |
| 点 `外部` | 内部时退回外部待机；外部时切到 `予備 / AUXILIARY`（选中块转白斜纹、功能条全灭、蓝滤镜默认开）。EVA-05 下无予備 |
| 点标题左侧小方块 | 循环：倒计时 → 24H → 12H（切时钟会退出予備） |
| 点左下角斜槽 | EOE → ROE → ROE EVA-05 → EOE 循环 |
| 点 `STOP / SLOW / NORMAL / RACING` | 手动覆盖档位指示（外部默认 NORMAL，内部默认 RACING，归零锁定 STOP） |
| 点 `裏コード / 登録する` | ROE + 通电下切换獣化；EVA-05 下无效 |
| `Ctrl` / `⌘` / `Shift` + 点同一个框 | 打开参考视频（B 站） |
| `F` | 蓝滤镜开／关（只在「予備」「内部归零」两个场景有效） |
| `Esc` | 退出獣化 |
| Tab / Enter / Space | 全功能键盘操作 |

> 断电时数码管、模式框、按钮、DANGER 框一律隐藏，只留黑色装甲轮廓；ROE 左下斜槽仍会亮，这是既定观感。

> EVA-05 是 ROE 的结构变体：全英文标题、黑底黄点背景、数码管黄→橙渐变；无予備、无獣化、无蓝滤镜，告急只弹出 DANGER 格。

## 🧠 状态机

JS 只维护几个源头状态，`render()` → `syncBody()` 把它们算成 `<body>` 上的 class，CSS 只看类：

```js
mode      // MODE_OFF / MODE_EXTERNAL / MODE_RESERVE / MODE_INTERNAL / MODE_ZERO
viewMode  // VIEW_COUNTDOWN / VIEW_CLOCK_24 / VIEW_CLOCK_12
roe       // 配色：true = ROE，false = EOE
eva05     // ROE EVA-05：roe + eva05 同时为 true；无獣化 / 予備 / 蓝滤镜
beast     // 獣化（只在 ROE + 通电、且非 EVA-05 下成立）
barOverride            // 功能条手动档位，null = 跟随状态
blueOpt{reserve,zero}  // 蓝滤镜在各场景的开关（F 键切）
```

| class | 含义 | 触发 |
|---|---|---|
| `pw` | 主电源接通，充能动画 + 全 UI 淡入 | 点主電源 |
| `clk` | 时钟视图（隐藏倒计时，显示 HH:MM:SS） | 点标题左侧方块 |
| `roe` | ROE 配色 | 点左下角斜槽 |
| `eva05` | ROE EVA-05（与 `roe` 同在） | 在 ROE 下再点一次斜槽 |
| `reserve` | 予備供电 | 外部再点一次 |
| `danger` | 最后 7 秒：切红闪烁 | 倒计时 ≤ 7000ms |
| `edanger` | EVA-05 告急：只弹出 DANGER 格 | EVA-05 + 倒计时 ≤ 7000ms |
| `zero` | 活動限界到達 | 倒计时 = 0 |
| `cdrun` | RACING 红条进入闪烁循环 | 内部乱码定格后 |
| `blue` | 蓝滤镜生效（EVA-05 无此类） | 予備默认开 / 归零按 F |
| `beast` | 獣化 | 点「裏コード」 |

另有一个 `body.dataset.mode = 'internal' | 'external'`，给内部/外部两套文案用。

想直接切到某个状态，在控制台调 `EVA.set({...})` 即可；`EVA.state()` 看当前状态，`EVA.reset()` 回初始断电态。body 上的 class 由 `syncBody()` 按状态机算出，告急态 EVA-05 用 `edanger`、其他主题用 `danger`。

| 目标 | 代码 |
|---|---|
| 开机（外部待机） | `EVA.set({mode:'external'})` |
| 断电 | `EVA.set({mode:'off'})` |
| 内部 / 外部 | `EVA.set({mode:'internal'})` / `EVA.set({mode:'external'})` |
| 时钟视图 | `EVA.set({clock:true})`（12H 用 `EVA.set({clock:12})`） |
| 回倒计时 | `EVA.set({clock:false})` |
| 归零 | `EVA.set({mode:'zero'})` |
| 予備 | `EVA.set({mode:'reserve'})` |
| 告急红 | `EVA.set({danger:true})` |
| ROE 配色 | `EVA.set({roe:true})` |
| ROE EVA-05 | `EVA.set({roe:true, eva05:true})` |
| EVA-05 告急 | `EVA.set({roe:true, eva05:true, danger:true})` |
| 回 EOE | `EVA.reset()` |
| 蓝滤镜 | `EVA.set({roe:true, blue:true})` |
| 獣化（需通电的 ROE） | `EVA.set({mode:'external', roe:true, beast:true})` |
| 退出獣化 | `EVA.set({beast:false})` |
| 交还告急 / 蓝滤镜给状态机 | `EVA.set({danger:null, blue:null})` |

`danger` / `blue` 传 `true` / `false` 会锁定，直到传 `null`；其余键未传时保持原值。正常点斜槽 / 按钮时照旧走完整交互。

## 🔤 字体

日文标题用 **EVA Matisse Classic**，英文标题/大字用 **Helvetica Neue Bold**（`font-weight:700`），内部/外部、主电源等 en 小字用 **Helvetica.ttf**（`@font-face` 名为 `EVA Helvetica`，对应 `--enThin`）。三者都通过 `@font-face` 自托管。均为闭源商业字体，**仓库不含字体文件**：

- 请自行把 `EVA-Matisse_Classic.ttf`、`HelveticaNeue-Bold.otf` 和 `Helvetica.ttf` 放进 `src/font/`
- 缺失时分别回退到系统 `serif` / `Arial` / `Arial`，布局不崩但失去原有字形味道
- EVA-05 的标题和标签都是英文，走 Helvetica Neue Bold（`--evaFont`），不使用 `--enThin`

## 🎨 自定义

### 尺寸

```css
:root{
  --stageW:1300px; --stageH:600px;  /* 可见舞台 */
  --bleed:200px;                    /* 舞台左侧多出的 200px：左黑条刻度与斜槽画在这块 */
  --btnR:3px;                       /* 按钮圆角 */
  --enFont:"Helvetica Neue",Arial,sans-serif;  /* 英文标题/大字字体 */
  --enThin:"EVA Helvetica",Arial,sans-serif;   /* en 小字字体 */
}
```

JS 的 `fitPanel()` 按窗口等比缩放，改数值不用管缩放。

### 调色

```css
body{
  --amber:#ffac1e;   /* EOE 主色 */
  --red:#ff2415;     /* 警戒红 */
  --cyan:#3fd8ff;    /* 青线 / 刻度基准 */
}
```

ROE 的配色不走这三个，而是 `body.roe{…}` 里的槽位（roe.css 第 17 章）：

| 槽位 | 管什么 |
|---|---|
| `--plateTop / --plateMid / --plateBot` | 面板玻璃三档（`#gPanel` 渐变） |
| `--plateD0 / --plateD1` | 装甲两档明度（`.floorPlate` / `.pshadow`） |
| `--plateCast` | 玻璃投影（`.castShadow / .castShadowLeg`，三套皮肤同值） |
| `--plateRim` | `.prim` 内描边 |
| `--boxBg / --btnOnBg / --powerOnBg / --btnOffBg` | 模式框与主電源底色 |
| `--glineBg` | 分界彩条 |
| `--titleC / --titleEnC` | 标题两档字色（另有 `--titleSh / --titleEnSh` 字光） |

EVA-05 另有一套槽位，在 `body.roe.eva05{…}`（eva05.css 第 21 章）；红/蓝滤镜分别在 red.css 第 19 章、blue.css 第 20 章。

### 行为常量（JS 顶部）

| 常量 | 作用 | 默认 |
|---|---|---|
| `DURATION_MS` | 一轮时长 | 5 分钟 |
| `DANGER_AT_MS` | 警戒阈值 | 7000 |
| `SEG_LIGHT_MS` / `SCRAMBLE_MS` / `SCRAMBLE_HOLD` / `HOLD_MS` | 开机乱码与定格节奏 | 100 / 200 / 75 / 600 |
| `BOOT_OFF_MS` / `BOOT_DROP_MS` | 开机/内部启动时数码管熄灭时刻 | 200 / 260 |
| `ROE_GAP_SCALE` | ROE 数码管段缝倍数 | 1.5 |

### 样式分区

```
01–16  EOE / ROE 共用的底座         base.css
17     ROE 配色层（body.roe）        roe.css
18     ROE 立体与按钮                roe.css
19     红滤镜（獣化 / 告急共用一套红） red.css
19a    獣化动效与花屏                red.css
20     蓝滤镜（body.roe.blue）       blue.css
21     ROE EVA-05（body.roe.eva05）  eva05.css
```

> 滤镜优先级不靠源码顺序：红滤镜每条规则都带 `:where(:not(.blue))`，蓝滤镜在场即整节失效。新增红滤镜规则照这个格式写。

## 📄 许可

界面代码：MIT © 2026。

`EVA-Matisse_Classic.ttf`、`HelveticaNeue-Bold.otf` 与 `Helvetica.ttf` 版权归各自原作者／发行方，请勿随仓库再分发，使用前请确保已获合法授权。

---

> *「活動限界まで — あと 5:00.00」*
