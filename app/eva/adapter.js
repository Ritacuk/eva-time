import { readLocal, writeLocal } from "../storage.js";
export const CONTRACT_VERSION = 1;
export const REQUIRED_IDS = [
  "panel",
  "segWrap",
  "clockDig",
  "powerBox",
  "modeInternal",
  "modeExternal",
  "clockHot",
  "themeHot",
  "themeTag",
  "subBox",
  "dangerCell",
  "fxBg",
  "fxTop",
];
export function verifyEvaContract(document) {
  const missing = REQUIRED_IDS.filter((id) => !document.getElementById(id));
  if (missing.length)
    throw Error("EVA upstream contract incompatible: " + missing.join(", "));
  return true;
}
export function createEvaView(clock) {
  verifyEvaContract(document);
  const abort = new AbortController();
  let powered = false,
    internal = false,
    zero = false,
    reserve = false,
    viewMode = 0,
    isDanger = false,
    beast = false;
  let barOverride = null; /* 功能条手动档位：null=跟随模式推导；模式一变即清空 */
  let lastPhase = "";
  const stored = readLocal("eva-chrono-eva-view"),
    legacy = readLocal("eva-chrono-engine");
  /* 上游 eae8b90 起第二主题类名 eva2→roe 且标签对调：roe=true 即蓝色 ROE 主题。
     存储键 variant 沿用 "roe"/"eoe"，与上游新命名一致，无需迁移。 */
  let roe = stored ? stored.variant === "roe" : !!legacy?.eva2;
  let active = true,
    disposed = false,
    frame = 0,
    clockTimer = 0,
    bootFrame = 0,
    lastPaint = 0,
    lastScramble = 0;
  const powerTimers = new Set();
  const setText = (el, value) => {
    if (el.textContent !== value) el.textContent = value;
  };
  const SVG_NS = "http://www.w3.org/2000/svg";
  const STAGE_W = 1300;
  const STAGE_H = 600;

  /* 计时参数（对齐上游 eae8b90：开机自检档位、掉数阈值、通电预亮） */
  const SCRAMBLE_HOLD = 75; /* 乱码帧间隔 */
  const POWER_STEP_DELAYS = [120, 220, 320]; /* 通电自检：STOP→SLOW→NORMAL */
  const BOOT_OFF_MS = 200; /* 4:59:80 灭灯 */
  const BOOT_DROP_MS = 260; /* 4:59:74 落下 */
  const SEG_LIGHT_MS = 100; /* ROE：乱码前全部数码管点亮 */

  /* 视图模式 */
  const VIEW_COUNTDOWN = 0;
  const VIEW_CLOCK_24 = 1;
  const VIEW_CLOCK_12 = 2;
  const VIEW_COUNT = 3;

  const TITLE_JP = ["活動限界まで", "現在の時間は"];
  const TITLE_EN = ["ACTIVE TIME REMAINING:", "CURRENT TIME COUNTING:"];
  /* 段位布局：l=left  top=顶边  w/h=尺寸  th=笔画粗细  g=段间缝隙 */
  /* 倒计时 5 位：3 位大字（分 / 秒十 / 秒个）+ 2 位小字（百分秒十 / 个） */
  const COUNTDOWN_LAYOUT = [
    { l: 0, top: 0, w: 115, h: 229, th: 26, g: 4 },
    { l: 153, top: 0, w: 115, h: 229, th: 26, g: 4 },
    { l: 284, top: 0, w: 115, h: 229, th: 26, g: 4 },
    { l: 443, top: 64, w: 77, h: 165, th: 20, g: 3 },
    { l: 538, top: 64, w: 77, h: 165, th: 20, g: 3 },
  ];
  const COUNTDOWN_DOTS = [
    [127.5, 60],
    [127.5, 166],
    [414.5, 109],
    [414.5, 177],
  ];

  const CLOCK_LAYOUT = [
    { l: 0, top: 15.5, w: 95, h: 198, th: 22, g: 3.5 },
    { l: 109, top: 15.5, w: 95, h: 198, th: 22, g: 3.5 },
    { l: 242, top: 15.5, w: 95, h: 198, th: 22, g: 3.5 },
    { l: 351, top: 15.5, w: 95, h: 198, th: 22, g: 3.5 },
    { l: 484, top: 86.5, w: 60, h: 127, th: 15, g: 2.5 },
    { l: 556, top: 86.5, w: 60, h: 127, th: 15, g: 2.5 },
  ];
  const CLOCK_DOTS = [
    [216.5, 67],
    [216.5, 159],
    [458.5, 67],
    [458.5, 159],
  ];

  const SEG_MASK = [
    "abcdef",
    "bc",
    "abged",
    "abgcd",
    "fgbc",
    "afgcd",
    "afgedc",
    "abc",
    "abcdefg",
    "abfgcd",
  ].map((letters) => {
    let mask = 0;
    for (let i = 0; i < letters.length; i++)
      mask |= 1 << (letters.charCodeAt(i) - 97);
    return mask;
  });

  const ui = {
    panel: document.getElementById("panel"),
    segWrap: document.getElementById("segWrap"),
    clockDig: document.getElementById("clockDig"),
    powerBox: document.getElementById("powerBox"),
    modeInt: document.getElementById("modeInternal"),
    modeExt: document.getElementById("modeExternal"),
    dangerCell: document.getElementById("dangerCell"),
    clockHot: document.getElementById("clockHot"),
    themeHot: document.getElementById("themeHot"),
    themeTag: document.getElementById("themeTag"),
    subBox: document.getElementById("subBox"),
    fxBg: document.getElementById("fxBg"),
    fxTop: document.getElementById("fxTop"),
    titleJP: document.querySelector(".jpL"),
    titleEN: document.querySelector(".enL"),
    titleAto: document.querySelector(".atoL"),
    extJP: null,
    extEN: null,
    bars: [...document.querySelectorAll(".cell[data-bar]")].map((cell) => ({
      cell,
      barEl: cell.querySelector(".redbar"),
    })),
  };
  ui.extJP = ui.modeExt.querySelector(".jp");
  ui.extEN = ui.modeExt.querySelector(".en");

  const FADE_TARGETS = [ui.titleJP, ui.titleEN, ui.titleAto, ui.segWrap];

  /* 标题逐字抖动（上游 eae8b90）：状态→DOM 唯一出口，文本不变不重建 span */
  function syncTitle(el, txt) {
    if (el._raw === txt) return;
    el._raw = txt;
    const frag = document.createDocumentFragment();
    for (const ch of txt) {
      const s = document.createElement("span");
      s.className = "j" + Math.floor(1 + Math.random() * 3);
      s.style.setProperty("--td", (Math.random() * 1.6).toFixed(2) + "s");
      s.style.setProperty("--jd", (1.4 + Math.random() * 1.6).toFixed(2) + "s");
      s.appendChild(document.createTextNode(ch === " " ? "\u00a0" : ch));
      frag.appendChild(s);
    }
    el.textContent = "";
    el.appendChild(frag);
  }

  function reshuffleTitles() {
    for (const el of [ui.titleJP, ui.titleEN, ui.titleAto]) {
      const txt = el._raw;
      if (!txt) continue;
      el._raw = null;
      syncTitle(el, txt);
    }
  }

  let fadeTimer = 0;
  function fadeTick() {
    if (document.body.classList.contains("zero")) return;
    const pool = [
      ...document.querySelectorAll(".jpL>span,.enL>span,.atoL>span"),
    ].filter((s) => s.textContent.trim());
    if (!pool.length) return;
    for (let i = pool.length - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      const t = pool[i];
      pool[i] = pool[j];
      pool[j] = t;
    }
    const n = Math.min(pool.length, 2 + ((Math.random() * 2) | 0));
    for (let k = 0; k < n; k++) {
      const s = pool[k];
      s.classList.add("dim");
      setTimeout(() => s.classList.remove("dim"), 1320);
    }
  }
  function startFadeTick() {
    if (fadeTimer) return;
    fadeTick();
    fadeTimer = setInterval(fadeTick, 1400);
  }
  function stopFadeTick() {
    if (!fadeTimer) return;
    clearInterval(fadeTimer);
    fadeTimer = 0;
    for (const s of document.querySelectorAll(".jpL .dim,.enL .dim,.atoL .dim"))
      s.classList.remove("dim");
  }

  function buildSegGeometry(width, height, thickness, gap) {
    const d = gap * 0.7071;
    const h = thickness / 2;
    const xl = h,
      xr = width - h;
    const yt = h,
      ym = height / 2,
      yb = height - h;
    const horizontal = (x1, x2, y) => [
      [x1 + d, y],
      [x1 + d + h, y - h],
      [x2 - d - h, y - h],
      [x2 - d, y],
      [x2 - d - h, y + h],
      [x1 + d + h, y + h],
    ];
    const vertical = (x, y1, y2) => [
      [x, y1 + d],
      [x + h, y1 + d + h],
      [x + h, y2 - d - h],
      [x, y2 - d],
      [x - h, y2 - d - h],
      [x - h, y1 + d + h],
    ];
    return {
      a: horizontal(xl, xr, yt),
      b: vertical(xr, yt, ym),
      c: vertical(xr, ym, yb),
      d: horizontal(xl, xr, yb),
      e: vertical(xl, ym, yb),
      f: vertical(xl, yt, ym),
      g: horizontal(xl, xr, ym),
    };
  }

  /* ROE 专用七段（上游 eae8b90）：圆角外轮廓裁剪 + 斜缝；与 EOE 形状并存，换主题时切换 points */
  const ROE_GAP_SCALE = 1.5;
  function buildSegGeometryROE(width, height, thickness, gapBase) {
    const gap = gapBase * ROE_GAP_SCALE;
    const W = width,
      H = height,
      T = thickness,
      ym = H / 2;
    const hq = gap * 0.7071;
    const hg = T / 2;
    const m = hg / T;
    const Gv = gap * Math.sqrt(1 + m * m);
    const dxr = 0.27 * T;
    const slope = dxr / T;
    const hx = (gap / 2) * Math.sqrt(1 + slope * slope);
    const xr = W - T,
      E = 10;
    const yBt = (dxr + hx) / slope;

    const top = {
      a: [
        [hq - E, -E],
        [xr + dxr + E * slope - hx, -E],
        [xr - hx, T],
        [T + hq, T],
      ],
      f: [
        [-E, -E + hq],
        [T, T + hq],
        [T, ym - Gv - hg],
        [0, ym - Gv],
        [-E, ym - Gv],
      ],
      b: [
        [xr + dxr + hx + E * slope, -E],
        [W + E, -E],
        [W + E, ym - Gv],
        [W, ym - Gv],
        [xr, ym - Gv - hg],
        [xr, yBt],
      ],
    };
    const flip = (pts) => pts.map(([x, y]) => [x, H - y]);
    const raw = {
      a: top.a,
      f: top.f,
      b: top.b,
      g: [
        [0, ym],
        [T, ym - hg],
        [xr, ym - hg],
        [W, ym],
        [xr, ym + hg],
        [T, ym + hg],
      ],
      d: flip(top.a),
      e: flip(top.f),
      c: flip(top.b),
    };

    const R = Math.min(0.17 * W, H / 4),
      N = 8,
      outline = [];
    for (const [cx, cy, a0] of [
      [R, R, 180],
      [W - R, R, 270],
      [W - R, H - R, 0],
      [R, H - R, 90],
    ]) {
      for (let i = 0; i <= N; i++) {
        const t = ((a0 + (90 * i) / N) * Math.PI) / 180;
        outline.push([cx + R * Math.cos(t), cy + R * Math.sin(t)]);
      }
    }
    const clip = (subject) => {
      let out = subject;
      for (let i = 0; i < outline.length && out.length; i++) {
        const A = outline[i],
          B = outline[(i + 1) % outline.length];
        const side = (P) => (B[0] - A[0]) * (P[1] - A[1]) - (B[1] - A[1]) * (P[0] - A[0]);
        const input = out;
        out = [];
        for (let j = 0; j < input.length; j++) {
          const P = input[j],
            Q = input[(j + 1) % input.length];
          const sp = side(P),
            sq = side(Q);
          if (sp >= 0) out.push(P);
          if ((sp >= 0) !== (sq >= 0)) {
            const t = sp / (sp - sq);
            out.push([P[0] + (Q[0] - P[0]) * t, P[1] + (Q[1] - P[1]) * t]);
          }
        }
      }
      return out;
    };
    const geo = {};
    for (const k in raw) geo[k] = clip(raw[k]);
    return geo;
  }

  function createDigit(spec, extraClass) {
    const geometry = buildSegGeometry(spec.w, spec.h, spec.th, spec.g);
    const geometryROE = buildSegGeometryROE(spec.w, spec.h, spec.th, spec.g);
    const fmt = (pts) => pts.map((p) => p[0].toFixed(2) + "," + p[1].toFixed(2)).join(" ");
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("class", "digit" + (extraClass ? " " + extraClass : ""));
    svg.setAttribute("viewBox", `0 0 ${spec.w} ${spec.h}`);
    svg.setAttribute("aria-hidden", "true");
    svg.style.cssText = `left:${spec.l}px;top:${spec.top}px;width:${spec.w}px;height:${spec.h}px`;

    const segs = new Array(7);
    for (let i = 0; i < 7; i++) {
      const key = String.fromCharCode(97 + i);
      const polygon = document.createElementNS(SVG_NS, "polygon");
      polygon.setAttribute("class", "seg");
      polygon._ptsE = fmt(geometry[key]);
      polygon._ptsR = fmt(geometryROE[key]);
      polygon.setAttribute("points", polygon._ptsE);
      svg.appendChild(polygon);
      segs[i] = polygon;
    }
    return { el: svg, segs, mask: 0 };
  }

  function mountDigits(host, digits, dots, dotClass) {
    const fragment = document.createDocumentFragment();
    for (const digit of digits) fragment.appendChild(digit.el);
    for (const [x, y] of dots) {
      const dot = document.createElement("i");
      dot.className = dotClass;
      dot.style.cssText = `left:${x}px;top:${y}px`;
      fragment.appendChild(dot);
    }
    host.appendChild(fragment);
  }

  function setDigitMask(digits, index, mask) {
    const digit = digits[index];
    if (digit.mask === mask) return;
    const changed = digit.mask ^ mask;
    digit.mask = mask;
    for (let bit = 0; bit < 7; bit++) {
      if ((changed >> bit) & 1)
        digit.segs[bit].classList.toggle("on", !!((mask >> bit) & 1));
    }
  }

  ui.segWrap.querySelectorAll(".digit,.dot").forEach((el) => el.remove());
  const countdownDigits = COUNTDOWN_LAYOUT.map((spec) =>
    createDigit(spec, "cd"),
  );
  const clockDigits = CLOCK_LAYOUT.map((spec) => createDigit(spec, ""));
  mountDigits(ui.segWrap, countdownDigits, COUNTDOWN_DOTS, "dot cd");
  mountDigits(ui.clockDig, clockDigits, CLOCK_DOTS, "dot");

  /* EOE / ROE 切换时换段形状（只在主题变化时才写 DOM） */
  let segShapeRoe = null;
  function applySegShape(isRoe) {
    if (segShapeRoe === isRoe) return;
    segShapeRoe = isRoe;
    for (const digit of countdownDigits.concat(clockDigits))
      for (const seg of digit.segs)
        seg.setAttribute("points", isRoe ? seg._ptsR : seg._ptsE);
  }

  /* 只取倒计时冒号点（.dot.cd）。#clockDig 是 #segWrap 的子元素，
     用 .dot 会把时钟 4 个点一起选进来 —— 乱码透明度残留到时钟视图（上游 eae8b90 修复） */
  const countdownDotEls = [...ui.segWrap.querySelectorAll(".dot.cd")];
  let dotsDithered = false;

  function clearDotDither() {
    if (!dotsDithered) return;
    dotsDithered = false;
    for (const dot of countdownDotEls) dot.style.opacity = "";
  }

  function drawCountdown(ms) {
    clearDotDither();
    const centis = Math.floor((ms > 0 ? ms : 0) / 10);
    const seconds = Math.floor(centis / 100) % 60;
    setDigitMask(
      countdownDigits,
      0,
      SEG_MASK[Math.min(Math.floor(centis / 6000), 9)],
    );
    setDigitMask(countdownDigits, 1, SEG_MASK[(seconds / 10) | 0]);
    setDigitMask(countdownDigits, 2, SEG_MASK[seconds % 10]);
    setDigitMask(countdownDigits, 3, SEG_MASK[Math.floor(centis / 10) % 10]);
    setDigitMask(countdownDigits, 4, SEG_MASK[centis % 10]);
  }

  function clearCountdown() {
    clearDotDither();
    for (let i = 0; i < countdownDigits.length; i++)
      setDigitMask(countdownDigits, i, 0);
  }

  let timeMarker = "";
  function drawClock(is12Hour) {
    const now = new Date();
    let hour = now.getHours();
    const meridiem = hour < 12 ? "AM" : "PM";
    if (is12Hour) {
      hour %= 12;
      if (hour === 0) hour = 12;
    }
    const minute = now.getMinutes();
    const second = now.getSeconds();

    setDigitMask(clockDigits, 0, SEG_MASK[(hour / 10) | 0]);
    setDigitMask(clockDigits, 1, SEG_MASK[hour % 10]);
    setDigitMask(clockDigits, 2, SEG_MASK[(minute / 10) | 0]);
    setDigitMask(clockDigits, 3, SEG_MASK[minute % 10]);
    setDigitMask(clockDigits, 4, SEG_MASK[(second / 10) | 0]);
    setDigitMask(clockDigits, 5, SEG_MASK[second % 10]);

    const marker = is12Hour ? meridiem : "24";
    if (marker !== timeMarker) {
      timeMarker = marker;
      syncTitle(ui.titleAto, marker);
    }
  }

  function countSegs(mask) {
    let n = 0;
    while (mask) {
      mask &= mask - 1;
      n++;
    }
    return n;
  }

  function makeGlitchMask() {
    const roll = Math.random();
    if (roll < 0.16) return SEG_MASK[(Math.random() * 10) | 0];
    if (roll < 0.88) {
      let mask = SEG_MASK[Math.random() < 0.42 ? 8 : (Math.random() * 10) | 0];
      let cuts = 1 + ((Math.random() * 3) | 0);
      for (let guard = 0; cuts > 0 && guard < 16; guard++) {
        const bit = 1 << ((Math.random() * 7) | 0);
        if (mask & bit) {
          mask &= ~bit;
          cuts--;
        }
      }
      return mask;
    }
    let random;
    do {
      random = (Math.random() * 128) | 0;
    } while (countSegs(random) < 2 || countSegs(random) > 6);
    return random;
  }

  function drawScramble() {
    const deadSeg = 1 << ((Math.random() * 7) | 0);
    for (let i = 0; i < countdownDigits.length; i++) {
      let mask = makeGlitchMask();
      if (Math.random() < 0.3) mask &= ~deadSeg;
      for (let guard = 0; countSegs(mask) < 2 && guard < 8; guard++)
        mask |= 1 << ((Math.random() * 7) | 0);
      setDigitMask(countdownDigits, i, mask);
    }
    for (const dot of countdownDotEls)
      dot.style.opacity = Math.random() < 0.45 ? "0" : "";
    dotsDithered = true;
  }

  function applyDangerClass() {
    document.body.classList.toggle("danger", isDanger && viewMode === 0);
  }
  function setActiveBar(index, hideRest) {
    ui.bars.forEach(({ cell, barEl }, i) => {
      barEl.classList.toggle("on", i === index);
      cell.classList.toggle("sel", i === index);
      cell.classList.toggle("gone", !!hideRest && i !== index);
    });
  }
  function clearPowerSequence() {
    for (const id of powerTimers) clearTimeout(id);
    powerTimers.clear();
  }
  /* 开机掉数：乱码一开始点亮 DANGER 开关，随后由 syncBootLook 收尾（先灭灯、再落下） */
  function bootDanger() {
    ui.dangerCell.classList.remove("raised");
    ui.dangerCell.classList.add("boot");
  }
  function clearBootDanger() {
    ui.dangerCell.classList.remove("boot", "raised");
  }
  function syncBootLook(remainingMs, durationMs) {
    const elapsed = durationMs - remainingMs;
    if (elapsed < BOOT_OFF_MS) return;
    const el = ui.dangerCell;
    if (el.classList.contains("boot")) {
      el.classList.remove("boot");
      el.classList.add("raised");
    }
    if (elapsed >= BOOT_DROP_MS) el.classList.remove("raised");
  }
  function runPowerSequence() {
    clearPowerSequence();
    setActiveBar(-1);
    POWER_STEP_DELAYS.forEach((delay, index) => {
      const id = setTimeout(() => {
        powerTimers.delete(id);
        if (powered && !internal && !zero && active) setActiveBar(index);
      }, delay);
      powerTimers.add(id);
    });
  }
  function crossFade() {
    for (const el of FADE_TARGETS) el.classList.remove("vswap");
    void ui.panel.offsetWidth;
    for (const el of FADE_TARGETS) el.classList.add("vswap");
  }
  function setLive(on) {
    ui.segWrap.classList.toggle("live", on);
  }
  function stopVisuals() {
    if (frame) cancelAnimationFrame(frame);
    if (clockTimer) clearTimeout(clockTimer);
    frame = clockTimer = 0;
    clearPowerSequence();
    clearBootDanger();
    stopBeast();
  }
  function paintCountdown(now) {
    frame = 0;
    if (disposed || !active || document.hidden) return;
    clock.advance();
    if (frame) return;
    const state = clock.snapshot();
    if (state.phase === "scramble") {
      if (lastPhase !== "scramble") bootDanger();
      setLive(false);
      if (now - lastScramble >= SCRAMBLE_HOLD) {
        lastScramble = now;
        drawScramble();
      }
    } else {
      setLive(state.internal || state.zero);
      if (now - lastPaint >= 1000 / (window.evaRenderHz || 60) - 1) {
        lastPaint = now;
        drawCountdown(state.remainingMs);
        syncBootLook(state.remainingMs, state.runDurationMs);
      }
    }
    lastPhase = state.phase;
    if (state.isRunning && state.phase !== "hold")
      frame = requestAnimationFrame(paintCountdown);
  }
  function paintClock() {
    clockTimer = 0;
    if (disposed || !active || document.hidden) return;
    drawClock(viewMode === 2);
    clockTimer = setTimeout(paintClock, 1000 - (Date.now() % 1000) + 8);
  }
  function refreshVisuals() {
    stopVisuals();
    if (disposed || !active || document.hidden) return;
    const state = clock.snapshot();
    if (state.viewMode !== 0) {
      if (state.powered) paintClock();
    } else if (state.isRunning) {
      if (state.phase === "hold") {
        setLive(true);
        drawCountdown(state.remainingMs);
      } else frame = requestAnimationFrame(paintCountdown);
    } else if (state.zero || state.isFrozen || state.reserve) {
      setLive(!state.reserve);
      drawCountdown(state.remainingMs);
    } else {
      setLive(false);
      clearCountdown();
    }
    if (beast) startBeast();
  }
  function renderState(state = clock.snapshot()) {
    const wasPowered = powered,
      oldView = viewMode,
      oldInternal = internal,
      oldZero = zero,
      oldReserve = reserve;
    ({ powered, internal, zero, reserve, viewMode, isDanger } = state);
    const isClock = viewMode !== VIEW_COUNTDOWN;
    const isInternal = powered && internal;
    const isReserve = powered && !internal && reserve;
    /* 模式/状态一变立即清空功能条手动档位，避免与模式自相矛盾（对齐上游 eae8b90） */
    if (
      wasPowered !== powered ||
      oldInternal !== internal ||
      oldZero !== zero ||
      oldReserve !== reserve ||
      oldView !== viewMode
    )
      barOverride = null;

    if (!roe || !powered) beast = false;
    document.body.classList.toggle("roe", roe);
    applySegShape(roe);
    document.body.classList.toggle("beast", beast);
    ui.themeTag.textContent = roe ? "ROE" : "EOE";
    document.body.classList.toggle("pw", powered);
    document.body.classList.toggle("clk", isClock);
    document.body.classList.toggle("zero", zero);
    document.body.classList.toggle("reserve", isReserve);
    document.body.dataset.mode = internal ? "internal" : "external";
    applyDangerClass();

    syncTitle(ui.titleJP, TITLE_JP[isClock ? 1 : 0]);
    syncTitle(ui.titleEN, TITLE_EN[isClock ? 1 : 0]);
    setText(ui.extJP, isReserve ? "予備" : "外部");
    setText(ui.extEN, isReserve ? "AUXILIARY" : "EXTERNAL");

    for (const [el, isOn] of [
      [ui.modeExt, powered && !internal],
      [ui.modeInt, isInternal],
    ]) {
      el.classList.toggle("active", isOn);
      el.classList.toggle("inactive", !isOn);
      el.classList.toggle("dead", !powered);
      el.tabIndex = powered ? 0 : -1;
    }
    ui.modeExt.classList.toggle("resv", isReserve);
    ui.segWrap.classList.toggle("idle", !isClock && !isInternal && !isReserve);
    ui.dangerCell.classList.toggle("on", isInternal && !isClock);
    ui.powerBox.classList.toggle("off", !powered);

    const zeroLook = zero && !isClock;
    const barIndex = zeroLook
      ? 0
      : barOverride !== null
        ? barOverride
        : internal
          ? 3
          : 2;
    setActiveBar(!powered || isReserve ? -1 : barIndex, zeroLook);

    if (!isClock) syncTitle(ui.titleAto, "あと");
    refreshVisuals();
    if (oldView !== viewMode) crossFade();
    if (!wasPowered && powered && active) runPowerSequence();
    if (!powered) clearPowerSequence();
    window.dispatchEvent(new Event("eva-change"));
  }

  function bindActivate(el, handler) {
    el.addEventListener("click", handler, { signal: abort.signal });
    el.addEventListener(
      "keydown",
      (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          handler(event);
        }
      },
      { signal: abort.signal },
    );
  }
  bindActivate(ui.powerBox, () => clock.power());
  bindActivate(ui.modeInt, () => clock.internal());
  bindActivate(ui.modeExt, () => clock.external());
  bindActivate(ui.clockHot, () =>
    clock.setView((clock.snapshot().viewMode + 1) % 3),
  );
  bindActivate(ui.themeHot, () => {
    roe = !roe;
    writeLocal("eva-chrono-eva-view", { variant: roe ? "roe" : "eoe" });
    renderState();
  });
  ["pointerenter", "focus"].forEach((type) =>
    ui.themeHot.addEventListener(
      type,
      () => ui.themeTag.classList.add("show"),
      { signal: abort.signal },
    ),
  );
  ["pointerleave", "blur"].forEach((type) =>
    ui.themeHot.addEventListener(
      type,
      () => ui.themeTag.classList.remove("show"),
      { signal: abort.signal },
    ),
  );
  /* 功能条：只是「当前档位」的手动覆盖，不参与计时（对齐上游 eae8b90） */
  ui.bars.forEach(({ cell }, index) =>
    bindActivate(cell, () => {
      if (!powered || zero || reserve) return;
      barOverride = index;
      setActiveBar(index);
    }),
  );
  /* ══ 獣化 ══ */
  const FX_FRAME_MS = 33;
  const FX_W = 1500,
    FX_H = 600; /* 两张 fx 画布的坐标空间（绘制代码一律按逻辑坐标书写） */
  const fxReduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fxBgCtx = ui.fxBg.getContext("2d");
  const fxTopCtx = ui.fxTop.getContext("2d");
  /* 画布位图按 devicePixelRatio 光栅化：面板是矢量、transform 缩放无损，
     但 canvas 位图会被 CSS 拉伸——固定 1500x600 时大窗口/高 DPI 下花屏块
     呈锯齿低清（1.2.1 清晰度修复）。上限 2 兜底性能。 */
  const fxFitCanvas = () => {
    const dpr = Math.min(2, devicePixelRatio || 1);
    for (const [c, ctx] of [
      [ui.fxBg, fxBgCtx],
      [ui.fxTop, fxTopCtx],
    ]) {
      const w = Math.round(FX_W * dpr),
        h = Math.round(FX_H * dpr);
      if (c.width !== w || c.height !== h) {
        c.width = w;
        c.height = h;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
    }
  };
  fxFitCanvas();
  const fxDigits = [...ui.segWrap.querySelectorAll(".digit")].map((d) => [
    ...d.querySelectorAll(".seg"),
  ]);
  const fxSegs = fxDigits.flat();
  const fxRnd = (n) => Math.random() * n;

  /* ① 撕裂：标题 A / D 组（上游 eae8b90 移除了盒子 C 组，改由下方花屏子系统负责） */
  const fxTearGroups = [
    { key: "A", els: [ui.titleJP, ui.titleAto], p: 0.8 },
    { key: "D", els: [ui.titleEN], p: 0.45 },
  ];
  for (const g of fxTearGroups)
    g.turb = document.getElementById("fxTurb" + g.key);
  function fxTear() {
    for (const g of fxTearGroups) {
      if (!g.turb) continue;
      g.turb.setAttribute("seed", (Math.random() * 1000) | 0);
      g.turb.setAttribute(
        "baseFrequency",
        "0 " + (0.03 + Math.random() * 0.09).toFixed(3),
      );
      for (const el of g.els)
        el.style.filter =
          Math.random() < g.p ? "url(#fxTear" + g.key + ")" : "";
    }
  }

  function fxHollow() {
    for (const seg of fxSegs) {
      seg.classList.toggle(
        "hl",
        seg.classList.contains("on") && Math.random() < 0.08,
      );
    }
    if (Math.random() < 0.5) return;
    for (const seg of fxDigits[(Math.random() * fxDigits.length) | 0]) {
      if (seg.classList.contains("on")) seg.classList.add("hl");
    }
  }

  let fxBlocks = [];
  function fxMakeBlock() {
    const topBias = Math.random() < 0.55;
    const x = topBias
      ? 205 + Math.random() * 1000
      : 205 + Math.pow(Math.random(), 1.2) * 820;
    const y = topBias
      ? 48 + Math.pow(Math.random(), 1.6) * 160
      : 48 + Math.pow(Math.random(), 1.4) * 520;
    const w = (1 + Math.floor(Math.pow(Math.random(), 2.2) * 10)) * 8;
    const h = Math.random() < 0.82 ? 8 : Math.random() < 0.7 ? 16 : 24;
    const r = Math.random();
    const c =
      r < 0.52
        ? "#0b0206"
        : r < 0.74
          ? "#6e0a18"
          : r < 0.92
            ? "#ff3640"
            : "rgba(255,140,150,.85)";
    return { x: Math.round(x / 8) * 8, y: Math.round(y / 8) * 8, w, h, c };
  }
  function fxDrawBg() {
    fxBgCtx.clearRect(0, 0, FX_W, FX_H);
    for (const b of fxBlocks) {
      fxBgCtx.fillStyle = b.c;
      fxBgCtx.fillRect(b.x, b.y, b.w, b.h);
    }
  }
  function fxDrawTop() {
    fxTopCtx.clearRect(0, 0, FX_W, FX_H);
    const bars = Math.random() < 0.6 ? 1 + ((Math.random() * 2) | 0) : 0;
    for (let i = 0; i < bars; i++) {
      fxTopCtx.fillStyle = `rgba(255,${(40 + fxRnd(60)) | 0},${(50 + fxRnd(40)) | 0},${(0.14 + fxRnd(0.26)).toFixed(2)})`;
      fxTopCtx.fillRect(
        590 + fxRnd(500),
        200 + fxRnd(200),
        90 + fxRnd(300),
        6 + fxRnd(10),
      );
    }
    const rects = (Math.random() * 4) | 0;
    fxTopCtx.fillStyle = "rgba(28,0,6,.3)";
    for (let i = 0; i < rects; i++)
      fxTopCtx.fillRect(
        590 + fxRnd(560),
        190 + fxRnd(210),
        30 + fxRnd(110),
        16 + fxRnd(46),
      );
  }

  let fxOn = false,
    fxRaf = 0,
    fxLast = 0,
    fxFrame = 0;
  function fxStep() {
    if (fxFrame % 2 === 0) {
      fxTear();
      fxHollow();
      for (let i = 0; i < fxBlocks.length; i++)
        if (Math.random() < 0.3) fxBlocks[i] = fxMakeBlock();
      fxDrawBg();
      fxDrawTop();
    }
    fxFrame++;
  }
  function fxLoop(now) {
    fxRaf = requestAnimationFrame(fxLoop);
    if (now - fxLast < 1000 / (window.evaBeastHz || 30)) return;
    fxLast = now;
    fxStep();
  }
  /* ══ 獣化：内部 / 外部 / 主電源 花屏 + 亮度硬切（上游 eae8b90 第二 IIFE 的
     适配器化移植：不使用 MutationObserver，由 renderState 直接驱动；
     定时器全部登记，stop/dispose 时清理，满足监听与定时器有界约束） ══ */
  const boxGlitch = (() => {
    const boxes = ["modeInternal", "powerBox", "modeExternal"]
      .map((id) => document.getElementById(id))
      .filter(Boolean);
    if (!boxes.length) return { start() {}, stop() {} };
    const R = (a, b) => a + Math.random() * (b - a);
    const RI = (a, b) => Math.round(R(a, b));
    const pick = (a) => a[(Math.random() * a.length) | 0];
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const S = boxes.map((box) => {
      const gl = document.createElement("div");
      gl.className = "gl";
      gl.setAttribute("aria-hidden", "true");
      box.appendChild(gl);
      const lv = document.createElement("div");
      lv.className = "glv";
      lv.setAttribute("aria-hidden", "true");
      box.insertBefore(lv, gl);
      return { box, gl, lv, timer: 0, lvTimer: 0, isPower: box.id === "powerBox" };
    });
    const weak = (s) => s.box.classList.contains("inactive");
    const running = () => beast && active && !disposed;

    function spawn(s, css, frames, opt) {
      const e = document.createElement("i");
      e.style.cssText = css;
      s.gl.appendChild(e);
      s.box.style.zIndex = 30;
      const a = e.animate(frames, opt);
      a.onfinish = a.oncancel = () => {
        e.remove();
        if (!s.gl.childElementCount) s.box.style.zIndex = "";
      };
    }
    const steps = (n) => "steps(" + n + ",end)";

    function tint(s, k) {
      const c =
        "rgba(255," +
        RI(60, 100) +
        "," +
        RI(140, 190) +
        "," +
        (R(0.22, 0.36) * k).toFixed(2) +
        ")";
      spawn(
        s,
        "inset:0;background:" + c,
        [{ opacity: 0 }, { opacity: 1 }, { opacity: 0.25 }, { opacity: 0.9 }, { opacity: 0 }],
        { duration: R(140, 280), easing: steps(5) },
      );
    }

    function blocks(s, k) {
      const W = s.box.clientWidth,
        H = s.box.clientHeight;
      const n = RI(2, 4);
      for (let i = 0; i < n; i++) {
        const dark = Math.random() < 0.55;
        const w = dark ? Math.round(R(0.06, 0.15) * W) : Math.round(R(0.25, 0.65) * W);
        const h = dark
          ? Math.max(4, Math.round(R(0.1, 0.28) * H))
          : Math.round(R(0.35, 1) * H);
        const x = Math.round(R(0, W - w)),
          y = Math.round(R(0, H - h));
        const c = dark
          ? "rgba(20,0,6," + (R(0.35, 0.55) * k).toFixed(2) + ")"
          : "rgba(255,50,70," + (R(0.16, 0.28) * k).toFixed(2) + ")";
        spawn(
          s,
          "left:" + x + "px;top:" + y + "px;width:" + w + "px;height:" + h + "px;background:" + c,
          [{ opacity: 0 }, { opacity: 1 }, { opacity: 0.4 }, { opacity: 1 }, { opacity: 0 }],
          { duration: R(110, 260), delay: R(0, 90), easing: steps(5) },
        );
      }
    }

    function mosaic(s, k) {
      const W = s.box.clientWidth,
        H = s.box.clientHeight;
      const m = Math.max(3, Math.round(H * R(0.06, 0.12)));
      const cx = Math.round(R(0.05, 0.75) * W / m) * m,
        cy = Math.round(R(0.05, 0.7) * H / m) * m;
      const n = RI(4, 12),
        seen = new Set();
      for (let i = 0; i < n; i++) {
        const gx = clamp(cx + RI(-3, 3) * m, 0, W - m),
          gy = clamp(cy + RI(-2, 2) * m, 0, H - m);
        const key = gx + "," + gy;
        if (seen.has(key)) continue;
        seen.add(key);
        const c = pick(["#ff2a40", "#ff2a40", "#d01428", "#ff7a88", "#ff2a40", "#5a0816"]);
        spawn(
          s,
          "left:" + gx + "px;top:" + gy + "px;width:" + m + "px;height:" + m + "px;background:" + c,
          [
            { opacity: 0 },
            { opacity: 0.9 * k + 0.1 },
            { opacity: 0, offset: 0.55 },
            { opacity: 0.8 * k },
            { opacity: 0 },
          ],
          { duration: R(90, 220), delay: R(0, 70), easing: steps(4) },
        );
      }
    }

    function bars(s, k) {
      const W = s.box.clientWidth,
        H = s.box.clientHeight;
      const n = weak(s) ? RI(1, 2) : RI(1, 3);
      const overflow = Math.random() < 0.22;
      let y = R(0.05, 0.8) * H;
      for (let i = 0; i < n; i++) {
        const h = Math.max(3, Math.round(H * R(0.11, 0.27)));
        const kind = pick(["sq", "short", "short", "long", "long"]);
        const w =
          kind === "sq" ? h : kind === "short" ? Math.round(R(0.14, 0.36) * W) : Math.round(R(0.5, 0.95) * W);
        let x = R(0, Math.max(0, W - w));
        let yy = y;
        if (overflow && i === 0) {
          if (Math.random() < 0.65) x = pick([-1, 1]) > 0 ? W - w * R(0.5, 0.9) : -w * R(0.1, 0.5);
          else yy = pick([-1, 1]) > 0 ? H - h * R(0.2, 0.6) : -h * R(0.4, 0.9);
        } else {
          yy = clamp(yy, 0, H - h);
        }
        const dx = pick([-1, 1]) * R(0.04, 0.2) * W;
        const a = (0.78 * k + 0.15).toFixed(2);
        spawn(
          s,
          "left:" + x.toFixed(1) + "px;top:" + yy.toFixed(1) + "px;width:" + w + "px;height:" + h + "px;background:#ff1f36",
          [
            { opacity: 0, transform: "translateX(0)" },
            { opacity: a, transform: "translateX(0)", offset: 0.18 },
            { opacity: a * 0.55, transform: "translateX(" + dx * 0.5 + "px)", offset: 0.5 },
            { opacity: a, transform: "translateX(" + dx + "px)", offset: 0.78 },
            { opacity: 0, transform: "translateX(" + dx + "px)" },
          ],
          { duration: R(100, 300), delay: R(0, 90), easing: steps(5) },
        );
        y += pick([-1, 1]) * h * R(1.1, 2.4);
        y = clamp(y, 0, H - h);
      }
    }

    function burst(s) {
      const k = weak(s) ? 0.55 : 1;
      const fx = [];
      if (Math.random() < 0.75) fx.push(bars);
      if (Math.random() < 0.4) fx.push(mosaic);
      if (Math.random() < 0.35) fx.push(blocks);
      if (Math.random() < 0.25) fx.push(tint);
      if (!fx.length) fx.push(bars);
      fx.forEach((f) => f(s, k));
      if (Math.random() < 0.3)
        setTimeout(() => {
          if (running()) bars(s, k);
        }, RI(70, 180));
    }

    /* 亮度硬切：内部≈稳定偏亮、主電源≈偶尔掉档、未激活≈频繁起伏（GIF 实测档位） */
    const LV_K = 1;
    const FRAME = 40;
    const LV_PROFILE = {
      bright: { base: 180, levels: [[0, 0.7], [36, 0.21], [-36, 0.07], [-72, 0.02]], hold: (d) => (d === 0 ? RI(3, 9) : RI(1, 2)) },
      power: { base: 180, levels: [[0, 0.62], [-36, 0.33], [-72, 0.05]], hold: (d) => (d === 0 ? RI(2, 8) : d === -36 ? RI(3, 6) : 1) },
      dim: { base: 108, levels: [[-36, 0.3], [0, 0.27], [36, 0.37], [72, 0.06]], hold: () => RI(1, 5) },
    };
    const lvProfile = (s) => (s.isPower ? LV_PROFILE.power : weak(s) ? LV_PROFILE.dim : LV_PROFILE.bright);
    function wpick(levels) {
      let r = Math.random();
      for (const [v, w] of levels) {
        if ((r -= w) < 0) return v;
      }
      return levels[0][0];
    }
    function lvApply(s, d, base) {
      const el = s.lv;
      d *= LV_K;
      if (!d) {
        el.style.background = "transparent";
        el.style.mixBlendMode = "normal";
        return;
      }
      if (d > 0) {
        el.style.mixBlendMode = "plus-lighter";
        el.style.background =
          "rgb(" + Math.round(d) + "," + Math.round(d * 0.12) + "," + Math.round(d * 0.18) + ")";
      } else {
        el.style.mixBlendMode = "normal";
        el.style.background = "rgba(0,0,0," + Math.min(0.8, -d / base).toFixed(2) + ")";
      }
    }
    function lvLoop(s) {
      const pf = lvProfile(s);
      const d = wpick(pf.levels);
      lvApply(s, d, pf.base);
      s.lvTimer = setTimeout(() => {
        s.lvTimer = 0;
        if (!running()) {
          lvApply(s, 0, 1);
          return;
        }
        if (!document.hidden) lvLoop(s);
        else
          s.lvTimer = setTimeout(() => {
            s.lvTimer = 0;
            if (running()) lvLoop(s);
            else lvApply(s, 0, 1);
          }, 300);
      }, pf.hold(d) * FRAME);
    }

    function loop(s) {
      s.timer = setTimeout(() => {
        s.timer = 0;
        if (!running()) return;
        if (getComputedStyle(s.gl).display !== "none") burst(s);
        if (running()) loop(s);
      }, weak(s) ? R(1200, 3200) : R(380, 1500));
    }
    function sync() {
      for (const s of S) {
        if (running()) {
          if (!s.timer) {
            loop(s);
            setTimeout(() => {
              if (running()) burst(s);
            }, R(0, 250));
          }
          if (!s.lvTimer) lvLoop(s);
        } else {
          if (s.timer) {
            clearTimeout(s.timer);
            s.timer = 0;
          }
          if (s.lvTimer) {
            clearTimeout(s.lvTimer);
            s.lvTimer = 0;
          }
          lvApply(s, 0, 1);
        }
      }
    }
    function stop() {
      for (const s of S) {
        if (s.timer) {
          clearTimeout(s.timer);
          s.timer = 0;
        }
        if (s.lvTimer) {
          clearTimeout(s.lvTimer);
          s.lvTimer = 0;
        }
        lvApply(s, 0, 1);
        s.gl.replaceChildren();
        s.box.style.zIndex = "";
      }
    }
    return { start: sync, stop };
  })();

  function startBeast() {
    if (fxOn) return;
    fxOn = true;
    fxFrame = 0;
    fxBlocks = Array.from({ length: 120 }, fxMakeBlock);
    reshuffleTitles();
    startFadeTick();
    boxGlitch.start();
    if (fxReduce) fxStep();
    else fxRaf = requestAnimationFrame(fxLoop);
  }
  function stopBeast() {
    if (!fxOn) return;
    fxOn = false;
    stopFadeTick();
    boxGlitch.stop();
    if (fxRaf) {
      cancelAnimationFrame(fxRaf);
      fxRaf = 0;
    }
    fxBgCtx.clearRect(0, 0, FX_W, FX_H);
    fxTopCtx.clearRect(0, 0, FX_W, FX_H);
    for (const seg of fxSegs) seg.classList.remove("hl");
    for (const g of fxTearGroups) for (const el of g.els) el.style.filter = "";
  }

  /* 「裏コード」：ROE+通电时点按切换獣化。与上游的差异：修饰键打开外部链接的
     行为不移植，保持全应用离线、零外部请求的产品约束。 */
  bindActivate(ui.subBox, () => {
    if (!roe || !powered) return;
    beast = !beast;
    renderState();
  });
  addEventListener(
    "keydown",
    (event) => {
      if (event.key === "Escape" && beast) {
        beast = false;
        renderState();
      }
    },
    { signal: abort.signal },
  );
  function fitPanel() {
    const margin = window.chronoMargin || 0;
    ui.panel.style.width = "";
    ui.panel.style.height = "";
    const scale = Math.min(
      (innerWidth - 16 - 2 * margin) / STAGE_W,
      (innerHeight - 64 - 2 * margin) / STAGE_H,
    );
    ui.panel.style.transform = `translate(-50%,-50%) scale(${Math.max(0.1, scale)})`;
    fxFitCanvas(); /* resize 可能伴随跨屏 DPR 变化；位图变化即清空,獣化中下一帧立即重绘 */
    if (fxOn) {
      fxBgCtx.clearRect(0, 0, FX_W, FX_H);
      fxTopCtx.clearRect(0, 0, FX_W, FX_H);
      fxDrawBg();
      fxDrawTop();
    }
  }
  addEventListener("resize", fitPanel, { passive: true, signal: abort.signal });

  const unsubscribe = clock.subscribe(renderState);
  document.addEventListener(
    "visibilitychange",
    () => {
      document.body.classList.toggle("page-hidden", document.hidden);
      if (document.hidden) {
        clock.persist();
        stopVisuals();
      } else {
        clock.advance();
        refreshVisuals();
      }
    },
    { signal: abort.signal },
  );
  addEventListener(
    "pagehide",
    () => {
      clock.persist();
      stopVisuals();
    },
    { signal: abort.signal },
  );
  addEventListener(
    "pageshow",
    () => {
      clock.advance();
      refreshVisuals();
    },
    { signal: abort.signal },
  );
  const api = {
    contractVersion: CONTRACT_VERSION,
    snapshot: () => {
      clock.advance();
      /* roe=蓝色 ROE 主题；eva2 为 v1.x 契约兼容别名（同一布尔） */
      return { ...clock.snapshot(), roe, eva2: roe, beast };
    },
    fitPanel,
    setVisualActive(on) {
      if (active === !!on) return;
      active = !!on;
      refreshVisuals();
    },
    restoreView(value) {
      if (value) {
        roe = value.variant === "roe";
        writeLocal("eva-chrono-eva-view", { variant: roe ? "roe" : "eoe" });
        renderState();
      }
    },
    dispose() {
      disposed = true;
      stopVisuals();
      if (bootFrame) cancelAnimationFrame(bootFrame);
      unsubscribe();
      abort.abort();
    },
  };
  for (const method of [
    "setView",
    "setDuration",
    "togglePause",
    "restart",
    "power",
    "internal",
    "external",
    "restore",
  ])
    api[method] = (...args) => clock[method](...args);
  renderState();
  fitPanel();
  if (!legacy)
    bootFrame = requestAnimationFrame(() => {
      bootFrame = requestAnimationFrame(() => {
        bootFrame = 0;
        if (!disposed) clock.power();
      });
    });
  return api;
}
