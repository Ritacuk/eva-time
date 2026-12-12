#  EVA-UI-Pannel

**ACTIVE TIME REMAINING — Front View**

🌐 [中文说明](./README.md)

An Evangelion-inspired armored HUD countdown / clock. Pure HTML + CSS + inline SVG, with Canvas for the glitch effects — zero build step, just open the file.

![EOE](./image/EOE.jpg)
![ROE](./image/ROE.jpg)
![EVA-05](./image/EVA-05.jpg)

---

## ✨ Features

- **Three themes — EOE / ROE / ROE EVA-05** — EOE follows the TV series, ROE the Rebuild films, and EVA-05 is the locally limited provisional unit piloted by Mari in [2.0]. Cycle them from the diagonal notch at the bottom-left
- **Auto red / blue filters** — the final 7 seconds and "The Beast" share one red filter; in Reserve and after the Internal countdown reaches zero you can turn on the blue filter (**F key**). With no further reference material, EVA-05 currently has no extra effects
- **Charging armor background** — pitch black when off; sweeps in from bottom-left to top-right on power-on
- **Five power states** — OFF / External / Reserve / Internal / Zero
- **Three views** — countdown `5:00.00` (centisecond precision), 24H clock, 12H clock
- **Self-check + scramble boot** — powering up in External lights STOP → SLOW → NORMAL in sequence; entering Internal scrambles the digits, freezes on `5:00.00`, then starts counting
- **Danger / zero states** — turns blood-red and blinks for the final 7 seconds; on zero the STOP bar locks, the title blinks on its own rhythm, and the ROE / EVA-05 DANGER cell lifts and holds still
- **The Beast (獣化)** — in ROE while powered, click「裏コード」to enter the beast mode Mari triggers in [2.0]
- **Full keyboard accessible** — Tab to focus, Enter / Space to activate, `F` for the blue filter, `Esc` to leave The Beast

## 📁 Structure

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
        ├── EVA-Matisse_Classic.ttf  # Japanese font (place it yourself)
        ├── HelveticaNeue-Bold.otf   # English titles / large labels (place it yourself)
        └── Helvetica.ttf            # Small en labels (place it yourself)
```

## 🚀 Quick Start

```bash
git clone https://gitee.com/AmadeusC204/eva-ui-pannel.git
cd eva-ui-pannel/src
ls font/                          # make sure all three fonts are in place
open 活動限界まで.html            # double-click to run
```

Or use a static server (more reliable font loading):

```bash
python3 -m http.server 8080
# open http://localhost:8080/活動限界まで.html
```

## 🎮 Usage

| Action | Effect |
|---|---|
| Click `主電源供給システム` | Toggle main power. Powering up resets to External + countdown and runs the self-check |
| Click `内部` | Enter Internal: scramble → freeze `5:00.00` → count down. Clicking again at zero restarts |
| Click `外部` | From Internal, drop back to External standby; from External, switch to `予備 / AUXILIARY` (white hatching, all function bars dark, blue filter on by default). No Reserve in EVA-05 |
| Click the small block left of the title | Cycle: countdown → 24H → 12H (leaving Reserve when switching to clock) |
| Click the bottom-left notch | EOE → ROE → ROE EVA-05 → EOE |
| Click `STOP / SLOW / NORMAL / RACING` | Manually override the gear indicator (External defaults to NORMAL, Internal to RACING, zero locks STOP) |
| Click `裏コード / 登録する` | Toggle The Beast (ROE + powered only); no effect in EVA-05 |
| `Ctrl` / `⌘` / `Shift` + click the same box | Open the reference video (bilibili) |
| `F` | Blue filter on/off — only in Reserve and Internal-zero |
| `Esc` | Leave The Beast |
| Tab / Enter / Space | Full keyboard control |

> While powered off, the digits, mode boxes, buttons and DANGER box all hide — only the black armor silhouette stays. The ROE bottom-left notch still glows; that is intended.

> EVA-05 is a structural variant of ROE: all-English titles, yellow dots on black, and a yellow→orange segment gradient; no Reserve, no Beast, no blue filter, and Danger only pops the DANGER cell. At zero the DANGER cell lifts with red text and a frame on a red-plate side wall.

## 🧠 State Machine

The JS keeps a few source states; `render()` → `syncBody()` turns them into classes on `<body>`, and the CSS only reads those classes:

```js
mode      // MODE_OFF / MODE_EXTERNAL / MODE_RESERVE / MODE_INTERNAL / MODE_ZERO
viewMode  // VIEW_COUNTDOWN / VIEW_CLOCK_24 / VIEW_CLOCK_12
roe       // palette: true = ROE, false = EOE
eva05     // ROE EVA-05: roe + eva05 both true; no Beast / Reserve / blue filter
beast     // The Beast (only valid in ROE, powered, and not EVA-05)
barOverride            // manual gear index, null = follow state
blueOpt{reserve,zero}  // blue-skin switches per scenario (F key)
```

| class | Meaning | Triggered by |
|---|---|---|
| `pw` | Main power on: charge animation + UI fades in | power box click |
| `clk` | Clock view (hides countdown, shows HH:MM:SS) | title-block click |
| `roe` | ROE palette | bottom-left notch click |
| `eva05` | ROE EVA-05 (together with `roe`) | second notch click while in ROE |
| `reserve` | Reserve supply | second click on External |
| `danger` | Final 7 s: red blink | countdown ≤ 7000 ms |
| `edanger` | EVA-05 danger: only pops the DANGER cell | EVA-05 + countdown ≤ 7000 ms |
| `zero` | Limit reached | countdown = 0 |
| `cdrun` | RACING bar enters its blink loop | after Internal scramble freezes |
| `blue` | Blue filter active | Reserve by default / `F` at zero |
| `beast` | The Beast | 「裏コード」click |

There is also `body.dataset.mode = 'internal' | 'external'` for the two label sets.

To jump straight to a state, call `EVA.set({...})` in the console; `EVA.state()` reports the current state and `EVA.reset()` returns to the initial power-off state. The classes on `<body>` are computed by `syncBody()` from the state machine; Danger uses `edanger` in EVA-05 and `danger` in the other themes.

| Target | Code |
|---|---|
| Power on (External standby) | `EVA.set({mode:'external'})` |
| Power off | `EVA.set({mode:'off'})` |
| Internal / External | `EVA.set({mode:'internal'})` / `EVA.set({mode:'external'})` |
| Clock view | `EVA.set({clock:true})` (12H: `EVA.set({clock:12})`) |
| Back to countdown | `EVA.set({clock:false})` |
| Zero | `EVA.set({mode:'zero'})` |
| Reserve | `EVA.set({mode:'reserve'})` |
| Danger red | `EVA.set({danger:true})` |
| ROE palette | `EVA.set({roe:true})` |
| ROE EVA-05 | `EVA.set({roe:true, eva05:true})` |
| EVA-05 danger | `EVA.set({roe:true, eva05:true, danger:true})` |
| Back to EOE | `EVA.reset()` |
| Blue filter | `EVA.set({roe:true, blue:true})` |
| The Beast (needs powered ROE) | `EVA.set({mode:'external', roe:true, beast:true})` |
| Leave The Beast | `EVA.set({beast:false})` |
| Hand danger / blue back to the state machine | `EVA.set({danger:null, blue:null})` |

`danger` / `blue` stay locked when set to `true` / `false` until you pass `null`; the other keys keep their current values when omitted. Normal clicks on the slanted tab / buttons still run the full interaction.

## 🔤 Font

The Japanese title uses **EVA Matisse Classic**, English titles / large labels use **Helvetica Neue Bold** (`font-weight:700`), and the small en labels (internal / external, power supply, etc.) use **Helvetica.ttf** (`@font-face` name `EVA Helvetica`, exposed as `--enThin`). All three are self-hosted via `@font-face`. They are closed commercial fonts, so **none of the files is included in this repo**:

- Drop `EVA-Matisse_Classic.ttf`, `HelveticaNeue-Bold.otf` and `Helvetica.ttf` into `src/font/` yourself
- Missing? They fall back to `serif` / `Arial` / `Arial` respectively — layout stays intact, but you lose the intended glyph flavor
- EVA-05 uses Helvetica Neue Bold for both titles and labels (`--evaFont`); it does not use `--enThin`

## 🎨 Customization

### Sizing

```css
:root{
  --stageW:1300px; --stageH:600px;  /* visible stage */
  --bleed:200px;                    /* 200px extra on the left of the stage: hatches and the notch live there */
  --btnR:3px;                       /* button corner radius */
  --enFont:"Helvetica Neue",Arial,sans-serif;  /* English titles / large labels */
  --enThin:"EVA Helvetica",Arial,sans-serif;   /* small en labels */
}
```

`fitPanel()` scales the whole panel to fit the window, so these numbers are safe to edit.

### Colors

```css
body{
  --amber:#ffac1e;   /* EOE primary */
  --red:#ff2415;     /* danger red */
  --cyan:#3fd8ff;    /* ticks / separator base */
}
```

ROE does not use those three; its palette is a set of slots in `body.roe{…}` (roe.css chapter 17):

| Slot | Controls |
|---|---|
| `--plateTop / --plateMid / --plateBot` | panel glass, three stops of the `#gPanel` gradient |
| `--plateD0 / --plateD1` | armor brightness, two levels (`.floorPlate` / `.pshadow`) |
| `--plateCast` | glass shadow (`.castShadow / .castShadowLeg`, same value across all three skins) |
| `--plateRim` | `.prim` inner stroke |
| `--boxBg / --btnOnBg / --powerOnBg / --btnOffBg` | mode boxes and power key fills |
| `--glineBg` | divider bars |
| `--titleC / --titleEnC` | the two title colors (plus `--titleSh / --titleEnSh` glow) |

EVA-05 has its own slot set in `body.roe.eva05{…}` (eva05.css chapter 21); the red / blue filters live in red.css chapter 19 and blue.css chapter 20 respectively.

### Behavior constants (top of the JS)

| Constant | Purpose | Default |
|---|---|---|
| `DURATION_MS` | one round | 5 minutes |
| `DANGER_AT_MS` | danger threshold | 7000 |
| `SEG_LIGHT_MS` / `SCRAMBLE_MS` / `SCRAMBLE_HOLD` / `HOLD_MS` | boot scramble and freeze timing | 100 / 200 / 75 / 600 |
| `BOOT_OFF_MS` / `BOOT_DROP_MS` | digit blackout moments on power-up / internal start | 200 / 260 |
| `ROE_GAP_SCALE` | ROE segment-gap multiplier | 1.5 |

### Style chapters

```
01–16  shared base for EOE / ROE         base.css
17     ROE palette layer (body.roe)      roe.css
18     ROE 3D geometry and buttons       roe.css
19     red skin (Beast / Danger)         red.css
19a    Beast motion and glitch           red.css
20     blue filter (body.roe.blue)       blue.css
21     ROE EVA-05 (body.roe.eva05)        eva05.css
```

> Filter precedence is not source order: every red rule carries `:where(:not(.blue))`, so the whole chapter stops matching while the blue filter is on. Follow that pattern for new red rules.

## 📄 License

Interface code: MIT © 2026.

`EVA-Matisse_Classic.ttf`, `HelveticaNeue-Bold.otf` and `Helvetica.ttf` are the property of their respective authors / publishers. Do not redistribute them with this repo; make sure you have a valid license before using them.

---

> *「活動限界まで — あと 5:00.00」*
