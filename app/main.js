import {
  APP_VERSION,
  APP_TAG,
  REPO_URL,
  UPSTREAM_VERSION,
} from "./version.js";
import * as updater from "./core/updater.js";
import * as platform from "./platform/runtime.js";
import { registerPwa } from "./platform/pwa.js";
import { defaults, pendingWarning } from "./storage.js";
import * as scenes from "./core/scenes.js";
import * as media from "./core/media.js";
import * as db from "./core/db.js";
import { FontPool, fontList, importFont, renameFont } from "./core/fonts.js";
import {
  formatDate,
  formatTime,
  PRESETS,
  validPattern,
} from "./core/format.js";
import { exportBackup, importBackup } from "./core/backup.js";
import {
  setPowerMode,
  observePower,
  powerLimits,
  effectiveMode,
  powerSubscribe,
} from "./core/power.js";
import { driftAt, boundOffset } from "./care.js";
import { eva } from "./eva.js";
import { clock, formatCountdownText } from "./core/time-engine.js";
const $ = (s) => document.querySelector(s),
  engine = clock;
let settings = scenes.normalize(),
  editing = false,
  selected = false,
  moveable = null,
  photoImages = [],
  imageURLs = new Map(),
  lastInput = Date.now(),
  lastSlide = Date.now(),
  awakeLock = null,
  storageOK = true;
const imagePool = new media.ImagePool(),
  fontPool = new FontPool();
let fontMeta = [],
  displayKey = null,
  displayId = null,
  imageRequest = null,
  imageBusy = false,
  fadeAnimation = null,
  thumbObserver = null,
  thumbQueue = Promise.resolve(),
  previewFont = null;
fontPool.onFailure = (message) => toast(message);
const box = $("#timeBox"),
  text = $("#timeText"),
  date = $("#dateText"),
  wall = $("#wallpaper"),
  drawer = $("#drawer");
let toastTimer;
function toast(message) {
  $("#toast").textContent = message;
  $("#toast").hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("#toast").hidden = true), 5000);
}
addEventListener("storage-warning", (e) => {
  storageOK = false;
  toast(e.detail);
});
if (pendingWarning) {
  storageOK = false;
  toast(pendingWarning);
}
function save() {
  const ok = scenes.save(settings);
  $("#saveStatus").textContent =
    ok && storageOK ? "已保存在此设备" : "本次可用 · 未能持久保存";
}
function orientation() {
  return innerHeight > innerWidth ? "portrait" : "landscape";
}
function layout() {
  return settings.layouts[orientation()];
}
function safeBounds() {
  const cs = getComputedStyle(document.documentElement);
  const top = parseFloat(cs.getPropertyValue("--safe-top")) || 0,
    bottom = parseFloat(cs.getPropertyValue("--safe-bottom")) || 0;
  return {
    left: 10,
    top: top + 10,
    right: innerWidth - 10,
    bottom: innerHeight - bottom - 10,
  };
}
function metrics() {
  return { w: box.offsetWidth, h: box.offsetHeight };
}
function place() {
  const l = layout(),
    { w, h } = metrics(),
    b = safeBounds();
  // Fit the longest possible line once per style/resize, never on every second.
  l.scale = Math.max(
    0.15,
    Math.min(l.scale, (b.right - b.left) / w, (b.bottom - b.top) / h),
  );
  const x = Math.max(
    b.left,
    Math.min(b.right - w * l.scale, l.x * innerWidth - (w * l.scale) / 2),
  );
  const y = Math.max(
    b.top,
    Math.min(b.bottom - h * l.scale, l.y * innerHeight - (h * l.scale) / 2),
  );
  box.style.left = x + "px";
  box.style.top = y + "px";
  box.style.transform = `scale(${l.scale})`;
  if (moveable) {
    moveable.verticalGuidelines = [innerWidth / 2];
    moveable.horizontalGuidelines = [innerHeight / 2];
    moveable.updateRect();
  }
}
function updatePosition(x, y, scale = layout().scale) {
  const { w, h } = metrics(),
    b = safeBounds();
  scale = Math.max(
    0.15,
    Math.min(scale, (b.right - b.left) / w, (b.bottom - b.top) / h),
  );
  x = Math.max(b.left, Math.min(b.right - w * scale, x));
  y = Math.max(b.top, Math.min(b.bottom - h * scale, y));
  Object.assign(layout(), {
    x: (x + (w * scale) / 2) / innerWidth,
    y: (y + (h * scale) / 2) / innerHeight,
    scale,
  });
  place();
}
function applyBackground() {
  const b = settings.background,
    limits = powerLimits();
  $("#background").style.backgroundColor = b.color;
  Object.assign(wall.style, {
    objectFit: b.fit === "contain" ? "contain" : "cover",
    objectPosition: `${b.x}% ${b.y}%`,
    transform: `scale(${b.fit === "crop" ? b.zoom : 1})`,
    transformOrigin: `${b.x}% ${b.y}%`,
    opacity: b.opacity,
    filter: `brightness(${b.brightness}) blur(${Math.min(b.blur, limits.blurLimit)}px)`,
  });
  const id = settings.scenes.find(
    (x) => x.id === settings.activeScene,
  )?.imageId;
  if (!id || settings.theme !== "photo") {
    imageRequest = null;
    displayId = null;
    displayKey = null;
    wall.hidden = true;
    wall.removeAttribute("src");
    fadeAnimation?.cancel();
    document
      .querySelectorAll(".previous-wallpaper")
      .forEach((el) => el.remove());
    imagePool.dispose();
    return;
  }
  const size = `${Math.ceil(innerWidth / 64)}x${Math.ceil(innerHeight / 64)}:${effectiveMode()}`;
  if (displayId === id + size && wall.src) return;
  imageRequest = {
    id,
    size,
    width: innerWidth * Math.min(devicePixelRatio || 1, 1.5),
    height: innerHeight * Math.min(devicePixelRatio || 1, 1.5),
  };
  if (!imageBusy) flushImage();
}
async function flushImage() {
  imageBusy = true;
  try {
    while (imageRequest) {
      const request = imageRequest;
      imageRequest = null;
      const acquired = await imagePool.acquire(
        request.id,
        request.width,
        request.height,
        effectiveMode(),
      );
      const preload = new Image();
      preload.src = acquired.url;
      await preload.decode();
      if (
        imageRequest ||
        settings.theme !== "photo" ||
        settings.scenes.find((x) => x.id === settings.activeScene)?.imageId !==
          request.id
      ) {
        imagePool.releaseExcept([displayKey]);
        continue;
      }
      fadeAnimation?.cancel();
      document
        .querySelectorAll(".previous-wallpaper")
        .forEach((x) => x.remove());
      const duration =
        settings.playback.fade && settings.theme === "photo"
          ? powerLimits().fade
          : 0;
      let previous;
      if (duration && wall.src && !wall.hidden) {
        previous = wall.cloneNode();
        previous.removeAttribute("id");
        previous.className = "previous-wallpaper";
        $("#background").prepend(previous);
      }
      wall.src = acquired.url;
      wall.hidden = false;
      displayKey = acquired.key;
      displayId = request.id + request.size;
      if (previous) {
        fadeAnimation = previous.animate(
          [{ opacity: Number(previous.style.opacity) || 1 }, { opacity: 0 }],
          { duration, easing: "ease-out" },
        );
        fadeAnimation.finished
          .catch(() => {})
          .finally(() => {
            previous.remove();
            imagePool.releaseExcept([displayKey]);
          });
      } else imagePool.releaseExcept([displayKey]);
    }
  } catch (error) {
    wall.hidden = true;
    if (error.name !== "AbortError") toast("图片无法读取，已使用纯色背景。");
  } finally {
    imageBusy = false;
    if (imageRequest) flushImage();
  }
}
wall.addEventListener("error", () => {
  wall.hidden = true;
  toast("图片无法读取，已使用纯色背景。");
});
function applyText() {
  const t = settings.text;
  Object.assign(box.style, {
    fontFamily: fontPool.family(t.font),
    fontSize: t.size + "px",
    fontWeight: t.weight,
    color: t.color,
    letterSpacing: t.spacing + "px",
    opacity: t.opacity,
    textShadow: t.shadow ? `0 2px ${t.shadow}px #000b` : "none",
    webkitTextStroke: t.stroke ? `${t.stroke}px ${t.strokeColor}` : "0px",
    borderRadius: t.radius + "px",
    padding: t.padding + "px",
    background:
      t.box === "none"
        ? "transparent"
        : hexAlpha(t.boxColor, t.box === "solid" ? 1 : t.boxOpacity),
  });
  date.hidden = !t.date;
  const d = settings.date,
    dateFont = d.font === "inherit" ? t.font : d.font;
  Object.assign(date.style, {
    fontFamily: fontPool.family(dateFont),
    fontSize: d.size + "px",
    color: d.color,
    marginTop: d.gap + "px",
  });
  const required =
    settings.theme === "photo"
      ? [t.font, dateFont, ...(previewFont ? [previewFont] : [])]
      : [];
  const before = required.map((id) => fontPool.family(id)).join("|");
  fontPool.use(required).then(() => {
    if (required.map((id) => fontPool.family(id)).join("|") !== before)
      applyText();
  });
  drawTime();
  measure();
  place();
}
function hexAlpha(color, alpha) {
  return /^#[0-9a-f]{6}$/i.test(color)
    ? color +
        Math.round(alpha * 255)
          .toString(16)
          .padStart(2, "0")
    : "#00000000";
}
function measure() {
  const current = text.textContent;
  const st = engine.snapshot();
  text.textContent =
    st.viewMode === 0 && st.internal
      ? st.tier === "short"
        ? "9:59.99"
        : st.tier === "mid"
          ? "59:59.99"
          : "23:59:59"
      : settings.text.seconds
        ? "88:88:88" +
          (settings.text.timeFormat === "12" ||
          (settings.text.timeFormat === "inherit" && st.viewMode === 2)
            ? " PM"
            : "")
        : "88:88" +
          (settings.text.timeFormat === "12" ||
          (settings.text.timeFormat === "inherit" && st.viewMode === 2)
            ? " PM"
            : "");
  box.style.width = "max-content";
  box.style.minWidth = "0";
  const width = box.offsetWidth;
  box.style.minWidth = width + "px";
  text.textContent = current;
}
let lastDateKey = "";
function drawTime() {
  const state = engine.snapshot(),
    now = new Date();
  let value;
  if (state.viewMode === 0 && (state.internal || state.zero || state.reserve)) {
    const dur =
      state.isRunning || state.isFrozen ? state.runDurationMs : state.duration;
    value = formatCountdownText(state.remainingMs, dur);
  } else {
    const format =
      settings.text.timeFormat === "inherit"
        ? state.viewMode === 2
          ? "12"
          : "24"
        : settings.text.timeFormat;
    value = formatTime(now, { ...settings.text, timeFormat: format });
  }
  if (text.textContent !== value) text.textContent = value;
  const key =
    now.getFullYear() +
    "-" +
    now.getMonth() +
    "-" +
    now.getDate() +
    JSON.stringify(settings.date) +
    (settings.date.preset === "custom" &&
    /HH|hh|mm|ss|A/.test(settings.date.pattern)
      ? Math.floor(now.getTime() / 1000)
      : "");
  if (key !== lastDateKey) {
    lastDateKey = key;
    date.textContent = formatDate(now, settings.date);
  }
}
function applyCare() {
  const c = settings.care;
  document.body.classList.toggle("reduce-flash", c.reduceFlash);
  $("#dimLayer").style.opacity = c.dim;
  window.chronoMargin = c.enabled
    ? Math.min(c.range, Math.min(innerWidth, innerHeight) * 0.08)
    : 0;
  eva.fitPanel();
  updateDrift();
}
function applyTheme() {
  const photo = settings.theme === "photo";
  document.body.classList.toggle("photo", photo);
  $("#photoView").hidden = !photo;
  $("#evaView").inert = photo;
  $("#editButton").hidden = !photo;
  $("#themeSwitch").title = photo ? "切回 EVA 原版" : "切换图片时钟";
  if (!photo && editing) finishEditing();
  updateOrientationPolicy();
  platform
    .setDisplayOrientation(settings.theme)
    .catch(() => toast("方向切换未获系统允许，请横放设备。"));
  applyText();
  applyBackground();
  applyCare();
}
function updateOrientationPolicy() {
  const blocked =
    settings.theme === "eva" &&
    platform.isMobileDisplay() &&
    innerHeight > innerWidth;
  document.body.classList.toggle("eva-rotation-required", blocked);
  $("#rotateNotice").hidden = !blocked;
  $("#evaView").inert = settings.theme === "photo" || blocked;
  eva.setVisualActive(
    settings.theme === "eva" && !blocked && $("#blackout").hidden,
  );
}
$("#rotateEva").onclick = () =>
  platform
    .requestLandscape()
    .catch(() => toast("请横放手机，或选择图片时钟。"));
$("#portraitPhoto").onclick = () => $("#themeSwitch").click();
function updateDrift(now = Date.now()) {
  const active = settings.care.enabled && !editing;
  const offset = active ? driftAt(now, settings.care) : { x: 0, y: 0 };
  const target = settings.theme === "photo" ? $("#driftLayer") : $("#evaView");
  const other = settings.theme === "photo" ? $("#evaView") : $("#driftLayer");
  other.style.setProperty("--drift-x", "0px");
  other.style.setProperty("--drift-y", "0px");
  let r;
  if (settings.theme === "photo") {
    const l = layout(),
      { w, h } = metrics();
    r = { left: parseFloat(box.style.left), top: parseFloat(box.style.top) };
    r.right = r.left + w * l.scale;
    r.bottom = r.top + h * l.scale;
  } else {
    const r0 = $("#panel").getBoundingClientRect(),
      parent = $("#evaView").getBoundingClientRect();
    r = {
      left: r0.left - parent.left,
      top: r0.top - parent.top,
      right: r0.right - parent.left,
      bottom: r0.bottom - parent.top,
    };
  }
  const p = active ? boundOffset(offset, r, safeBounds()) : { x: 0, y: 0 };
  // Disabling or editing must return immediately to the user's base position.
  target.style.transition = active ? "" : "none";
  target.style.setProperty("--drift-x", p.x + "px");
  target.style.setProperty("--drift-y", p.y + "px");
}
function selectBox() {
  selected = true;
  document.body.classList.add("box-selected");
  if (!moveable) {
    moveable = new window.Moveable($("#clockSpace"), {
      target: box,
      draggable: true,
      scalable: true,
      keepRatio: true,
      pinchable: true,
      pinchOutside: true,
      pinchThreshold: 50,
      origin: false,
      snappable: true,
      snapThreshold: 7,
      snapDirections: {
        left: true,
        right: true,
        center: true,
        top: true,
        bottom: true,
        middle: true,
      },
      elementSnapDirections: { center: true, middle: true },
      verticalGuidelines: [innerWidth / 2],
      horizontalGuidelines: [innerHeight / 2],
      renderDirections: ["nw", "ne", "sw", "se"],
      throttleDrag: 0,
      throttleScale: 0,
    });
    let base;
    moveable.on("dragStart", (e) => {
      if (!editing || !selected) {
        e.stop();
        return;
      }
      base = { x: parseFloat(box.style.left), y: parseFloat(box.style.top) };
      e.set([base.x, base.y]);
    });
    moveable.on("drag", (e) => {
      updatePosition(e.beforeTranslate[0], e.beforeTranslate[1]);
    });
    moveable.on("scaleStart", (e) => {
      if (!editing || !selected) {
        e.stop();
        return;
      }
      e.set([layout().scale, layout().scale]);
      e.dragStart &&
        e.dragStart.set([
          parseFloat(box.style.left),
          parseFloat(box.style.top),
        ]);
    });
    moveable.on("scale", (e) => {
      const xy = e.drag.beforeTranslate;
      updatePosition(xy[0], xy[1], e.scale[0]);
    });
    moveable.on("dragEnd", save);
    moveable.on("scaleEnd", save);
  }
  place();
}
function deselect() {
  selected = false;
  document.body.classList.remove("box-selected");
}
function startEditing() {
  if (settings.theme !== "photo") return;
  editing = true;
  document.body.classList.add("editing");
  $("#editBadge").hidden = false;
  updateDrift();
  selectBox();
  openDrawer("editor");
}
function finishEditing() {
  editing = false;
  document.body.classList.remove("editing");
  $("#editBadge").hidden = true;
  deselect();
  drawer.hidden = true;
  previewFont = null;
  lastSlide = Date.now();
  applyText();
  save();
  updateDrift();
}
box.addEventListener("pointerdown", () => {
  if (editing && !selected) selectBox();
});
box.addEventListener("keydown", (e) => {
  if (
    !editing ||
    !["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)
  )
    return;
  e.preventDefault();
  const n = e.shiftKey ? 10 : 1;
  updatePosition(
    parseFloat(box.style.left) +
      (e.key === "ArrowLeft" ? -n : e.key === "ArrowRight" ? n : 0),
    parseFloat(box.style.top) +
      (e.key === "ArrowUp" ? -n : e.key === "ArrowDown" ? n : 0),
  );
  save();
});
$("#photoView").addEventListener("pointerdown", (e) => {
  if (editing && !e.target.closest("#timeBox,.moveable-control-box"))
    deselect();
});
$("#themeSwitch").onclick = () => {
  if (editing) finishEditing();
  settings.theme = settings.theme === "eva" ? "photo" : "eva";
  drawer.hidden = true;
  applyTheme();
  save();
};
$("#editButton").onclick = startEditing;
$("#finishEdit").onclick = finishEditing;
$("#propertiesButton").onclick = () => openDrawer("editor");
$("#settingsButton").onclick = () => openDrawer("settings");
$("#closeDrawer").onclick = () => {
  drawer.hidden = true;
  previewFont = null;
  applyText();
};
$("#doneDrawer").onclick = () => {
  if (editing) finishEditing();
  else {
    drawer.hidden = true;
    save();
  }
};
$("#fullscreenButton").onclick = async () => {
  try {
    await platform.toggleFullscreen();
  } catch (error) {
    toast(error.message || "全屏请求未成功");
  }
};
function wakeControls() {
  lastInput = Date.now();
  document.body.classList.remove("controls-idle");
}
addEventListener("pointerdown", wakeControls, { passive: true });
addEventListener("keydown", (e) => {
  wakeControls();
  if (e.key === "Escape") {
    if (!drawer.hidden) drawer.hidden = true;
    else if (editing) finishEditing();
  }
});
$("#blackout").onclick = (e) => {
  e.stopPropagation();
  $("#blackout").hidden = true;
  lastInput = Date.now();
  wakeControls();
  document.body.classList.remove("screen-black");
  updateOrientationPolicy();
  pulse();
  keepAwake();
};
async function keepAwake() {
  try {
    if (awakeLock) {
      await awakeLock.release();
      awakeLock = null;
    }
    if (settings.care.awake && !document.hidden && $("#blackout").hidden)
      awakeLock = await platform.keepScreenOn(true);
  } catch (error) {
    toast(error.message || "系统未允许保持常亮，仍可正常计时。");
  }
}
// One scheduler for wallpaper/UI/idle; countdown precision stays in the original shared engine.
let uiTimer = 0,
  lastDriftSample = "";
function pulse() {
  clock.advance();
  clearTimeout(uiTimer);
  if (document.hidden) return;
  if ($("#blackout").hidden && (settings.theme === "photo" || editing))
    drawTime();
  const now = Date.now();
  observePower(now);
  if (!editing && drawer.hidden && now - lastInput > 5000)
    document.body.classList.add("controls-idle");
  if (
    settings.care.idle &&
    !editing &&
    drawer.hidden &&
    now - lastInput > settings.care.idle * 60000 &&
    $("#blackout").hidden
  ) {
    $("#blackout").hidden = false;
    document.body.classList.add("screen-black");
    eva.setVisualActive(false);
    if (awakeLock) {
      awakeLock.release().catch(() => {});
      awakeLock = null;
    }
  }
  if (
    settings.playback.enabled &&
    !settings.playback.paused &&
    !editing &&
    settings.scenes.length > 1 &&
    now - lastSlide >= settings.playback.interval * 1000
  ) {
    chooseScene(scenes.nextScene(settings));
  }
  const sample =
    settings.theme +
    editing +
    settings.care.enabled +
    settings.care.mode +
    Math.floor(now / (settings.care.mode === "disc" ? 60000 : 10000));
  if (sample !== lastDriftSample) {
    lastDriftSample = sample;
    updateDrift(now);
  }
  const s = engine.snapshot();
  uiTimer = setTimeout(
    pulse,
    !$("#blackout").hidden
      ? 1000
      : settings.theme === "photo" && s.isRunning && s.viewMode === 0
        ? powerLimits().eco
          ? 66
          : 33
        : 500,
  );
}
document.addEventListener("visibilitychange", () => {
  clearTimeout(uiTimer);
  if (!document.hidden) {
    drawTime();
    place();
    pulse();
    keepAwake();
  }
});
addEventListener("resize", () => {
  updateOrientationPolicy();
  place();
  applyCare();
});
addEventListener("pagehide", () => {
  save();
  imageRequest = null;
  displayId = null;
  displayKey = null;
  wall.removeAttribute("src");
  imagePool.dispose();
  fontPool.dispose();
  thumbObserver?.disconnect();
  for (const url of imageURLs.values()) URL.revokeObjectURL(url);
});
addEventListener("pageshow", (e) => {
  if (e.persisted) {
    refreshImages().then(applyTheme);
    pulse();
    keepAwake();
  }
});
async function refreshImages() {
  try {
    photoImages = await media.listImages();
    applyBackground();
    renderImageList();
  } catch {
    storageOK = false;
    toast("图片存储不可用；纯色时钟和本次设置仍可使用。");
  }
}
async function importImages(files, replace = false) {
  const old = settings.scenes.find(
    (x) => x.id === settings.activeScene,
  )?.imageId;
  let imported = 0;
  for (const file of files) {
    try {
      const imageId = await media.importImage(file);
      if (
        (replace && imported === 0) ||
        (settings.scenes.length === 1 && settings.scenes[0].placeholder)
      ) {
        const current = settings.scenes.find(
          (x) => x.id === settings.activeScene,
        );
        current.imageId = imageId;
        current.name = file.name;
        delete current.placeholder;
        settings.background.active = imageId;
      } else scenes.addScene(settings, imageId, file.name);
      imported++;
    } catch (e) {
      toast(e.message);
    }
  }
  if (
    replace &&
    imported &&
    old &&
    !settings.scenes.some((x) => x.imageId === old)
  )
    await media.deleteImage(old);
  save();
  await refreshImages();
  applyText();
}
function chooseScene(id) {
  scenes.activate(settings, id);
  lastSlide = Date.now();
  applyText();
  applyBackground();
  updateDrift();
  save();
  renderImageList();
}
function renderImageList() {
  const list = $("#imageList");
  if (!list) return;
  thumbObserver?.disconnect();
  for (const url of imageURLs.values()) URL.revokeObjectURL(url);
  imageURLs.clear();
  list.replaceChildren();
  thumbObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        thumbObserver.unobserve(entry.target);
        const target = entry.target,
          id = target.dataset.imageId;
        thumbQueue = thumbQueue
          .catch(() => {})
          .then(async () => {
            if (!target.isConnected || !id) return;
            const blob = await media.thumbnail(id);
            if (!blob || !target.isConnected) return;
            const url = URL.createObjectURL(blob);
            imageURLs.set(target.dataset.sceneId, url);
            target.querySelector("img").src = url;
          });
      }
    },
    { root: list, rootMargin: "60px" },
  );
  let dragged = null;
  for (const scene of settings.scenes) {
    const card = document.createElement("div");
    card.className = "scene-card";
    card.dataset.sceneId = scene.id;
    card.draggable = true;
    const button = document.createElement("button");
    button.dataset.sceneId = scene.id;
    button.dataset.imageId = scene.imageId || "";
    button.className = scene.id === settings.activeScene ? "selected" : "";
    button.title = scene.name;
    button.setAttribute("aria-label", "使用背景：" + scene.name);
    const img = document.createElement("img");
    img.alt = "";
    if (scene.imageId) button.append(img);
    else button.textContent = "纯色";
    const name = document.createElement("small");
    name.textContent = scene.name;
    button.onclick = () => chooseScene(scene.id);
    card.append(button, name);
    const handle = document.createElement("span");
    handle.className = "scene-handle";
    handle.textContent = "⠿";
    handle.tabIndex = 0;
    handle.setAttribute("role", "button");
    handle.setAttribute("aria-label", "拖动排序 " + scene.name);
    let targetId;
    handle.onpointerdown = (e) => {
      e.preventDefault();
      dragged = scene.id;
      targetId = scene.id;
      handle.setPointerCapture(e.pointerId);
      card.classList.add("sorting");
    };
    handle.onpointermove = (e) => {
      if (!dragged) return;
      targetId =
        document.elementFromPoint(e.clientX, e.clientY)?.closest(".scene-card")
          ?.dataset.sceneId || targetId;
    };
    handle.onpointerup = () => {
      scenes.reorder(settings, dragged, targetId);
      dragged = null;
      save();
      renderImageList();
    };
    handle.onkeydown = (e) => {
      if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return;
      e.preventDefault();
      const index = settings.scenes.indexOf(scene),
        target = settings.scenes[index + (e.key === "ArrowLeft" ? -1 : 1)];
      if (target) {
        scenes.reorder(settings, scene.id, target.id);
        save();
        renderImageList();
      }
    };
    card.append(handle);
    card.ondragstart = (e) => {
      dragged = scene.id;
      e.dataTransfer.setData("text/plain", scene.id);
    };
    card.ondragover = (e) => e.preventDefault();
    card.ondrop = (e) => {
      e.preventDefault();
      scenes.reorder(settings, e.dataTransfer.getData("text/plain"), scene.id);
      save();
      renderImageList();
    };
    list.append(card);
    if (scene.imageId) thumbObserver.observe(button);
  }
  const copy = $("#copyStyleFrom");
  if (copy) {
    const value = copy.value;
    copy.replaceChildren(
      ...settings.scenes
        .filter((x) => x.id !== settings.activeScene)
        .map((x) => {
          const o = document.createElement("option");
          o.value = x.id;
          o.textContent = x.name;
          return o;
        }),
    );
    if ([...copy.options].some((o) => o.value === value)) copy.value = value;
  }
}
async function refreshFonts() {
  try {
    fontMeta = await fontList();
  } catch {
    fontMeta = [];
  }
}
// Small native controls, no UI framework. Schema binds only local settings.
function escapeHTML(value) {
  return String(value).replace(
    /[&"<>]/g,
    (char) => ({ "&": "&amp;", '"': "&quot;", "<": "&lt;", ">": "&gt;" })[char],
  );
}
function field(path, label, type = "range", options = {}) {
  const value = path.split(".").reduce((o, k) => o[k], settings);
  let input;
  if (type === "select")
    input = `<select data-setting="${path}" aria-label="${label}">${options.values.map(([v, t]) => `<option value="${escapeHTML(v)}" ${String(v) === String(value) ? "selected" : ""}>${escapeHTML(t)}</option>`).join("")}</select>`;
  else if (type === "checkbox")
    input = `<input type="checkbox" data-setting="${path}" aria-label="${label}" ${value ? "checked" : ""}>`;
  else
    input = `<input type="${type}" data-setting="${path}" aria-label="${label}" value="${escapeHTML(value)}" ${options.min !== undefined ? `min="${options.min}" max="${options.max}" step="${options.step || 1}"` : ""}>`;
  return `<label class="field"><span>${label}</span>${type === "range" ? `<span class="range-wrap">${input}<output>${value}</output></span>` : input}</label>`;
}
const range = (p, l, min, max, step = 1) =>
    field(p, l, "range", { min, max, step }),
  check = (p, l) => field(p, l, "checkbox"),
  select = (p, l, values) => field(p, l, "select", { values }),
  color = (p, l) => field(p, l, "color");
function timeControls() {
  const s = engine.snapshot();
  return `<details open><summary>时钟与倒计时</summary><label class="field"><span>显示内容</span><select id="sharedView" aria-label="显示内容"><option value="0" ${s.viewMode === 0 ? "selected" : ""}>倒计时 / 外部待机</option><option value="1" ${s.viewMode === 1 ? "selected" : ""}>24 小时时钟</option><option value="2" ${s.viewMode === 2 ? "selected" : ""}>12 小时时钟</option></select></label><label class="field"><span>倒计时（秒）</span><input id="duration" aria-label="倒计时秒数" type="number" min="1" max="86400" value="${Math.round(s.duration / 1000)}"></label><div class="actions"><button type="button" data-dur="300">5分</button><button type="button" data-dur="600">10分</button><button type="button" data-dur="1500">25分</button><button type="button" data-dur="3600">1小时</button></div><div class="actions"><button id="startCountdown">重新开始</button><button id="pauseCountdown">${s.isFrozen ? "恢复" : "暂停"}</button></div><p>支持 1 秒至 24 小时（10 分钟以上自动切换 6 位数码管）。INTERNAL 开始，EXTERNAL 重置。修改时长对下一次开始生效。切换 EVA / 图片保持计时。</p></details>`;
}
function splitRuleHMS(atMin) {
  const total = Math.round(atMin * 60);
  return {
    h: Math.floor(total / 3600),
    m: Math.floor((total % 3600) / 60),
    s: total % 60,
  };
}
function evaControls() {
  const s = eva.snapshot();
  return `<details open><summary>EVA 面板与滤镜</summary><label class="field"><span>EVA 配色主题</span><select id="evaVariant" aria-label="EVA 配色主题"><option value="eoe" ${s.variant === "eoe" ? "selected" : ""}>EOE（TV / 旧剧场版）</option><option value="roe" ${s.variant === "roe" ? "selected" : ""}>ROE（新剧场版）</option><option value="eva05" ${s.variant === "eva05" ? "selected" : ""}>ROE EVA-05（暂设 5 号机）</option></select></label><div class="actions"><button type="button" id="evaBlueBtn" class="eva-toggle-btn" aria-pressed="${s.blue ? "true" : "false"}" ${s.blueScope ? "" : "disabled"}>予备蓝滤镜 (F)</button><button type="button" id="evaDuskBtn" class="eva-toggle-btn" aria-pressed="${s.dusk ? "true" : "false"}" ${s.duskScope ? "" : "disabled"}>A.T. Field 滤镜 (G)</button><button type="button" id="evaBeastBtn" class="eva-toggle-btn" aria-pressed="${s.beast ? "true" : "false"}" ${s.roe && !s.eva05 && s.powered ? "" : "disabled"}>獣化模式</button></div><div id="evaRulesHost"></div><div class="actions"><button type="button" id="evaAddRule">+ 添加定时触发规则</button><button type="button" id="resetEvaDefaults">恢复 EVA 默认参数</button></div><p>内置：倒计时剩余 0:00:07 自动进入红告急（始终生效）。蓝滤镜仅在 ROE 予備/归零可用；A.T. Field 与獣化仅在 ROE（非 EVA-05）可用。</p></details>`;
}
function careControls() {
  return `<details open><summary>屏幕保护</summary>${check("care.enabled", "启用像素漂移")}${select(
    "care.mode",
    "漂移模式",
    [
      ["circle", "圆周 · 5 分钟默认"],
      ["disc", "圆盘 · 每分钟一步"],
    ],
  )}${range("care.range", "漂移范围（像素）", 1, 96)}${range("care.period", "圆周周期（分钟）", 1, 60)}<p>圆盘模式固定 144 分钟一圈。自动限制在可见范围内，编辑时暂停。</p>${range("care.dim", "视觉变暗", 0, 0.9, 0.05)}${select(
    "care.idle",
    "闲置自动黑屏",
    [
      ["0", "关闭"],
      ["1", "1 分钟"],
      ["5", "5 分钟"],
      ["15", "15 分钟"],
      ["30", "30 分钟"],
      ["60", "60 分钟"],
    ],
  )}${check("care.awake", "请求保持屏幕常亮")}${check("care.reduceFlash", "减少警戒闪烁")}<p>视觉变暗不改变硬件亮度；自动黑屏是黑色网页覆盖，触摸唤醒，并非系统息屏。漂移只能降低烧屏风险，不能保证不会烧屏。</p></details>`;
}
function backgroundControls() {
  return (
    sceneControls() +
    `<details open><summary>背景图片</summary><div class="actions"><button id="uploadImages">添加图片</button><button id="replaceImage">更换当前</button><button id="deleteImage">删除当前</button></div><input id="imageInput" type="file" accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/bmp" multiple hidden><div id="imageList"></div>${color("background.color", "纯色背景")}${select(
      "background.fit",
      "图片适配",
      [
        ["cover", "铺满"],
        ["contain", "完整显示"],
        ["crop", "自由裁剪"],
      ],
    )}${range("background.zoom", "裁剪缩放", 1, 5, 0.05)}${range("background.x", "水平位置", 0, 100)}${range("background.y", "垂直位置", 0, 100)}${range("background.opacity", "图片透明度", 0, 1, 0.01)}${range("background.brightness", "图片亮度", 0, 2, 0.05)}${range("background.blur", "图片模糊", 0, 30)}${check("background.slideshow", "多张图片轮播")}${range("background.interval", "轮播间隔（秒）", 10, 3600, 10)}<p>仅从设备导入。背景图片留在此浏览器，不上传。</p></details>`
  );
}
function textControls() {
  return (
    dateControls() +
    fontControls() +
    `<details><summary>时间文字</summary>${select("text.font", "字体系列", [
      ["system-ui", "系统无衬线"],
      ["monospace", "系统等宽"],
      ["serif", "系统衬线"],
      ['"EVA Matisse", serif', "本机 EVA Matisse（需自备）"],
      ...fontMeta.map((f) => [f.id, f.name]),
    ])}${select("text.timeFormat", "图片时间格式", [
      ["inherit", "跟随共享时钟"],
      ["24", "24 小时"],
      ["12", "12 小时"],
    ])}${range("text.size", "字体大小", 18, 240)}${select(
      "text.weight",
      "字体粗细",
      [
        [100, "纤细"],
        [300, "细体"],
        [400, "常规"],
        [600, "中粗"],
        [700, "粗体"],
        [900, "特粗"],
      ],
    )}${color("text.color", "文字颜色")}${range("text.spacing", "字符间距", -5, 30, 0.5)}${range("text.opacity", "文字透明度", 0, 1, 0.01)}${range("text.shadow", "文字阴影", 0, 40)}${range("text.stroke", "简单描边", 0, 3, 0.25)}${color("text.strokeColor", "描边颜色")}${check("text.seconds", "时钟显示秒数")}${check("text.date", "显示本地日期")}<p>12/24 小时格式在「时钟与倒计时」中设置，两种主题共用。</p></details><details><summary>时间框外观</summary>${select(
      "text.box",
      "背景样式",
      [
        ["none", "无背景纯文字"],
        ["translucent", "半透明背景"],
        ["solid", "实色背景"],
      ],
    )}${color("text.boxColor", "背景颜色")}${range("text.boxOpacity", "背景透明度", 0, 1, 0.01)}${range("text.radius", "圆角", 0, 64)}${range("text.padding", "内边距", 0, 64)}</details><details><summary>位置与大小</summary><div class="actions"><button id="centerBox">恢复居中</button><button id="alignX">水平居中</button><button id="alignY">垂直居中</button></div><p>点选时间框后拖动，拖动边角或双指缩放。靠近屏幕中心时显示对齐线。也可聚焦时间框，用方向键微调，Shift 加速。横竖屏分别保存位置。</p></details>`
  );
}
function openDrawer(kind) {
  drawer.dataset.kind = kind;
  drawer.hidden = false;
  $("#drawerTitle").textContent =
    kind === "editor" ? "编辑图片时钟" : "显示设置";
  $("#drawerBody").innerHTML =
    kind === "editor"
      ? backgroundControls() +
        textControls() +
        timeControls() +
        careControls() +
        powerControls()
      : timeControls() +
        evaControls() +
        careControls() +
        powerControls() +
        desktopControls() +
        backupControls() +
        aboutUpdateControls() +
        `<details><summary>本地设置</summary><button id="resetSettings">恢复默认设置</button><p>将清除本设备的时钟设置与背景图片。</p></details>`;
  $("#drawerBody").scrollTop = 0;
  $("#drawerBody")
    .querySelectorAll("[data-setting]")
    .forEach((el) =>
      el.addEventListener("input", () => {
        const path = el.dataset.setting.split("."),
          key = path.pop(),
          parent = path.reduce((o, k) => o[k], settings);
        const previous = parent[key];
        parent[key] =
          el.type === "checkbox"
            ? el.checked
            : typeof parent[key] === "number"
              ? Number(el.value)
              : el.value;
        if (el.nextElementSibling?.tagName === "OUTPUT")
          el.nextElementSibling.value = el.value;
        if (el.dataset.setting === "background.slideshow")
          settings.playback.enabled = el.checked;
        if (el.dataset.setting === "background.interval")
          settings.playback.interval = Number(el.value);
        if (el.dataset.setting.startsWith("playback.")) {
          settings.background.slideshow = settings.playback.enabled;
          settings.background.interval = settings.playback.interval;
          lastSlide = Date.now();
        }
        if (el.dataset.setting === "date.preset" && PRESETS[el.value]) {
          settings.date.locale = PRESETS[el.value][0];
          settings.date.uppercase = ["english", "compact"].includes(el.value);
        }
        if (el.dataset.setting === "date.pattern" && !validPattern(el.value)) {
          parent[key] = previous;
          el.setCustomValidity("仅支持安全日期标记与分隔符");
          el.reportValidity();
          return;
        } else el.setCustomValidity("");
        if (
          [
            "date.year",
            "date.month",
            "date.weekday",
            "date.order",
            "date.separator",
          ].includes(el.dataset.setting)
        )
          settings.date.preset = "builder";
        if (el.dataset.setting === "date.pattern")
          settings.date.preset = "custom";
        if (el.dataset.setting.startsWith("date.")) {
          const preset = document.querySelector('[data-setting="date.preset"]'),
            locale = document.querySelector('[data-setting="date.locale"]');
          if (preset) preset.value = settings.date.preset;
          if (locale) locale.value = settings.date.locale;
        }
        if (
          el.dataset.setting.startsWith("text.") ||
          el.dataset.setting.startsWith("date.")
        )
          applyText();
        if (el.dataset.setting === "performance.mode") setPowerMode(el.value);
        if (el.dataset.setting.startsWith("background.")) applyBackground();
        if (el.dataset.setting.startsWith("care.")) applyCare();
        if (key === "awake") keepAwake();
        save();
      }),
    );
  $("#sharedView").onchange = (e) => {
    engine.setView(Number(e.target.value));
    applyText();
  };
  $("#duration").onchange = (e) =>
    engine.setDuration(Number(e.target.value) * 1000);
  $("#drawerBody")
    .querySelectorAll("[data-dur]")
    .forEach((btn) => {
      btn.onclick = () => {
        const sec = Number(btn.dataset.dur);
        $("#duration").value = String(sec);
        engine.setDuration(sec * 1000);
      };
    });
  $("#startCountdown").onclick = () => {
    engine.restart();
    applyText();
    $("#pauseCountdown").textContent = "暂停";
  };
  $("#pauseCountdown").onclick = () => {
    engine.togglePause();
    $("#pauseCountdown").textContent = engine.snapshot().isFrozen
      ? "恢复"
      : "暂停";
    drawTime();
  };
  bindExtraControls(kind);
  if (kind === "editor") {
    let replace = false;
    $("#uploadImages").onclick = () => {
      replace = false;
      $("#imageInput").multiple = true;
      $("#imageInput").click();
    };
    $("#replaceImage").onclick = () => {
      replace = true;
      $("#imageInput").multiple = false;
      $("#imageInput").click();
    };
    $("#imageInput").onchange = async (e) => {
      await importImages(e.target.files, replace);
      e.target.value = "";
    };
    $("#deleteImage").onclick = async () => {
      try {
        const id = settings.scenes.find(
          (x) => x.id === settings.activeScene,
        )?.imageId;
        if (!id) return;
        for (const scene of settings.scenes)
          if (scene.imageId === id) scene.imageId = null;
        settings.background.active = "";
        await media.deleteImage(id);
        save();
        await refreshImages();
      } catch {
        toast("未能删除图片，请稍后再试。");
      }
    };
    $("#centerBox").onclick = () => {
      Object.assign(layout(), { x: 0.5, y: 0.5, scale: 1 });
      place();
      save();
    };
    $("#alignX").onclick = () => {
      layout().x = 0.5;
      place();
      save();
    };
    $("#alignY").onclick = () => {
      layout().y = 0.5;
      place();
      save();
    };
    renderImageList();
  } else {
    $("#resetSettings").onclick = async () => {
      try {
        const clean = scenes.normalize(defaults);
        await db.replaceAll({ settings: clean });
        settings = clean;
        setPowerMode(settings.performance.mode);
        await keepAwake();
        eva.resetEvaDefaults();
        engine.setDuration(300000);
        engine.power();
        if (!engine.snapshot().powered) engine.power();
        settings.eva = eva.getEvaConfig();
        await refreshImages();
        await refreshFonts();
        fontPool.dispose();
        applyTheme();
        save();
        drawer.hidden = true;
      } catch {
        toast("存储未能清理，原数据保持不变。");
      }
    };
  }
}
// Preserve the title square's function in the portrait reflow with a 44px touch target.
function syncEvaDrawerControls() {
  if (drawer.hidden || drawer.dataset.kind !== "settings") return;
  const s = eva.snapshot();
  const sel = $("#evaVariant");
  if (sel && sel.value !== s.variant) sel.value = s.variant;
  const blueBtn = $("#evaBlueBtn");
  if (blueBtn) {
    blueBtn.setAttribute("aria-pressed", s.blue ? "true" : "false");
    blueBtn.disabled = !s.blueScope;
  }
  const duskBtn = $("#evaDuskBtn");
  if (duskBtn) {
    duskBtn.setAttribute("aria-pressed", s.dusk ? "true" : "false");
    duskBtn.disabled = !s.duskScope;
  }
  const beastBtn = $("#evaBeastBtn");
  if (beastBtn) {
    beastBtn.setAttribute("aria-pressed", s.beast ? "true" : "false");
    beastBtn.disabled = !(s.roe && !s.eva05 && s.powered);
  }
}
function renderEvaRules() {
  const host = $("#evaRulesHost");
  if (!host) return;
  const cfg = eva.getEvaConfig();
  host.replaceChildren();
  const ACTIONS = [
    ["danger", "红"],
    ["blue", "予备"],
    ["dusk", "AT"],
    ["beast", "獣化"],
  ];
  cfg.rules.forEach((rule, idx) => {
    const row = document.createElement("div");
    row.className = "eva-rule-row";
    const axis = document.createElement("select");
    axis.setAttribute("aria-label", "触发类型");
    for (const [val, label] of [
      ["countdown", "内部剩余"],
      ["clock", "现在时刻"],
    ]) {
      const opt = document.createElement("option");
      opt.value = val;
      opt.textContent = label;
      if (rule.axis === val) opt.selected = true;
      axis.append(opt);
    }
    const hms = document.createElement("span");
    hms.className = "eva-rule-hms";
    const parts = splitRuleHMS(rule.at);
    const inputs = {};
    for (const [k, max, label] of [
      ["h", rule.axis === "clock" ? 23 : 24, "时"],
      ["m", 59, "分"],
      ["s", 59, "秒"],
    ]) {
      const inp = document.createElement("input");
      inp.type = "number";
      inp.min = "0";
      inp.max = String(max);
      inp.value = String(parts[k]);
      inp.setAttribute("aria-label", label);
      inputs[k] = inp;
      hms.append(inp);
      if (k !== "s") hms.append(":");
    }
    const acts = document.createElement("span");
    acts.className = "eva-rule-acts";
    for (const [key, label] of ACTIONS) {
      const lab = document.createElement("label");
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.checked = !!rule.act[key];
      cb.onchange = () => {
        const next = eva.getEvaConfig();
        if (!next.rules[idx]) return;
        next.rules[idx].act[key] = cb.checked;
        eva.setEvaConfig({ rules: next.rules });
        settings.eva = eva.getEvaConfig();
        save();
      };
      lab.append(cb, label);
      acts.append(lab);
    }
    const del = document.createElement("button");
    del.type = "button";
    del.className = "eva-rule-del";
    del.textContent = "×";
    del.setAttribute("aria-label", "删除规则");
    del.onclick = () => {
      const next = eva.getEvaConfig();
      next.rules.splice(idx, 1);
      eva.setEvaConfig({ rules: next.rules });
      settings.eva = eva.getEvaConfig();
      save();
      renderEvaRules();
    };
    const commitTime = () => {
      const next = eva.getEvaConfig();
      const target = next.rules[idx];
      if (!target) return;
      const hh = Math.max(
        0,
        Math.min(target.axis === "clock" ? 23 : 24, Number(inputs.h.value) || 0),
      );
      const mm = Math.max(0, Math.min(59, Number(inputs.m.value) || 0));
      const ss = Math.max(0, Math.min(59, Number(inputs.s.value) || 0));
      target.at = Math.max(1 / 60, hh * 60 + mm + ss / 60);
      eva.setEvaConfig({ rules: next.rules });
      settings.eva = eva.getEvaConfig();
      save();
    };
    axis.onchange = () => {
      const next = eva.getEvaConfig();
      if (!next.rules[idx]) return;
      next.rules[idx].axis = axis.value;
      next.rules[idx].at = axis.value === "clock" ? 540 : 1;
      eva.setEvaConfig({ rules: next.rules });
      settings.eva = eva.getEvaConfig();
      save();
      renderEvaRules();
    };
    inputs.h.onchange = inputs.m.onchange = inputs.s.onchange = commitTime;
    row.append(axis, hms, acts, del);
    host.append(row);
  });
}
addEventListener("eva-change", () => {
  settings.eva = eva.getEvaConfig();
  syncEvaDrawerControls();
  drawTime();
  measure();
  place();
});
powerSubscribe(() => {
  document.body.classList.toggle("power-eco", powerLimits().eco);
  window.evaRenderHz = powerLimits().countdownHz;
  window.evaBeastHz = powerLimits().beastHz;
  imagePool.limit = powerLimits().preload ? 2 : 1;
  applyBackground();
});
async function bootstrap() {
  document
    .querySelectorAll("#controls button")
    .forEach((b) => (b.disabled = true));
  settings = await scenes.initialize();
  if (settings.eva && (settings.eva.variant !== "eoe" || settings.eva.dusk || settings.eva.rules?.length || !settings.eva.blueReserve || settings.eva.blueZero)) {
    eva.setEvaConfig(settings.eva);
  } else {
    settings.eva = eva.getEvaConfig();
  }
  await refreshFonts();
  await refreshImages();
  setPowerMode(settings.performance.mode);
  applyTheme();
  pulse();
  if (settings.care.awake) keepAwake();
  document
    .querySelectorAll("#controls button")
    .forEach((b) => (b.disabled = false));
  window.EVA_UPDATER = updater;
  window.chronoReady = true;
  platform.nativeReady().catch(() => {});
  if (settings.updater?.autoCheck) {
    updater.setAutoCheckEnabled(true);
    if (settings.updater.dismissedVersion)
      updater.dismissVersion(settings.updater.dismissedVersion);
  }
  if (updater.shouldAutoCheck()) {
    setTimeout(() => {
      const s = engine.snapshot();
      if (document.hidden || (s.isRunning && s.viewMode === 0)) return;
      updater
        .checkForUpdates()
        .then((res) => {
          lastUpdateView = res;
          if (
            res.status === "update-available" &&
            res.latestVersion !== updater.getDismissedVersion()
          ) {
            $("#settingsButton").classList.add("has-update");
          }
        })
        .catch(() => {});
    }, 8000);
  }
}
bootstrap().catch(() => {
  applyTheme();
  pulse();
  document
    .querySelectorAll("#controls button")
    .forEach((b) => (b.disabled = false));
  toast("部分本地数据不可用，已安全启动");
  window.chronoReady = true;
});
registerPwa(async () => {
  if (editing) finishEditing();
  save();
  clock.persist();
  await scenes.flushSaves();
}).catch(() => toast("离线缓存未就绪；请使用 localhost 或 HTTPS 打开。"));

function sceneControls() {
  return `<details open><summary>场景播放</summary><div class="actions"><button id="previousScene">上一张</button><button id="nextScene">下一张</button><button id="pauseSlides">${settings.playback.paused ? "继续轮播" : "暂停轮播"}</button></div><div class="actions"><button id="addSolidScene">新增纯色</button><button id="duplicateScene">复制场景</button><button id="removeScene">删除场景</button><button id="fixScene">固定当前</button></div>${select(
    "playback.mode",
    "播放顺序",
    [
      ["sequential", "顺序"],
      ["random", "随机 · 不连续重复"],
    ],
  )}<label class="field"><span>复制其他场景样式</span><select id="copyStyleFrom" aria-label="复制其他场景样式"></select></label><button id="copySceneStyle">复制样式并编辑</button><p>每张图片保存独立样式。拖动缩略图，或拖动 ⠿ 手柄排序；手柄也可用左右方向键。</p></details>`;
}
function fontOptions(inherit = false) {
  return [
    ...(inherit ? [["inherit", "跟随时间字体"]] : []),
    ["system-ui", "系统无衬线"],
    ["monospace", "系统等宽"],
    ["serif", "系统衬线"],
    ...fontMeta.map((f) => [f.id, f.name]),
  ];
}
function dateControls() {
  return `<details><summary>日期样式</summary>${select(
    "date.preset",
    "日期预设",
    [
      ["zh", "2026年10月30日"],
      ["iso", "2026-10-30"],
      ["dots", "2026.10.30"],
      ["weekday", "10月30日 星期五"],
      ["english", "OCT 30, 2026"],
      ["compact", "2026.10.30 FRI"],
      ["japanese", "日语日期"],
      ["builder", "自由排列"],
      ["custom", "安全模板"],
    ],
  )}${select("date.locale", "日期语言", [
    ["zh-CN", "中文"],
    ["en-US", "English"],
    ["ja-JP", "日本語"],
  ])}${check("date.year", "显示年份")}${check("date.month", "显示月份")}${check("date.weekday", "显示星期")}${select(
    "date.order",
    "日期顺序",
    [
      ["ymd", "年 月 日"],
      ["dmy", "日 月 年"],
      ["mdy", "月 日 年"],
    ],
  )}${select("date.separator", "日期分隔符", [
    ["-", "横线 -"],
    [".", "圆点 ."],
    ["/", "斜线 /"],
    [" ", "空格"],
  ])}${field("date.pattern", "自定义日期模板", "text")}${select("date.font", "日期字体", fontOptions(true))}${range("date.size", "日期字号", 8, 96)}${color("date.color", "日期颜色")}${range("date.gap", "日期与时间距离", 0, 100)}<p>模板支持 YYYY、YY、MM、M、DD、D、MMM、MMMM、ddd、dddd，不执行代码。年月/星期开关和分隔符会启用自由排列。</p></details>`;
}
function fontControls() {
  return `<details><summary>本地字体</summary><button id="addFonts">导入字体</button><input id="fontInput" type="file" accept=".ttf,.otf,.woff,.woff2" multiple hidden><label class="field"><span>字体文件</span><select id="managedFont" aria-label="字体文件">${fontMeta.map((f) => `<option value="${escapeHTML(f.id)}">${escapeHTML(f.name)}</option>`).join("")}</select></label><input id="fontName" aria-label="字体显示名称" type="text" maxlength="80" placeholder="字体名称"><div class="actions"><button id="renameFont">重命名</button><button id="deleteFont">删除字体</button></div><p id="fontPreview">12:34:56 · 本地字体预览</p><p>单个不超过 10 MB，总量 32 MB。字体仅存在本机；删除后相关场景自动回退。</p></details>`;
}
function powerControls() {
  return `<details><summary>运行与省电</summary>${select(
    "performance.mode",
    "运行模式",
    [
      ["auto", "自动 · 根据实际帧间隔"],
      ["standard", "标准 · 保留全部效果"],
      ["eco", "省电 · 减少非关键动画"],
    ],
  )}<p>当前：${powerLimits().eco ? "省电" : "标准"}。自动模式采样实际渲染情况，不按设备名称猜测性能。省电时保留计时精度，降低绘制频率并限制背景模糊。</p><p>版本 ${APP_VERSION} · 本地运行</p></details>`;
}
function desktopControls() {
  if (!platform.isDesktop()) return "";
  return `<details><summary>桌面窗口</summary><div class="actions"><button data-window="normal">普通窗口</button><button data-window="borderless">无边框时钟</button><button data-window="fullscreen">切换全屏</button><button id="dragWindow">按住移动窗口</button></div><label class="field"><span>窗口置顶</span><input id="windowTopmost" type="checkbox"></label><label class="field"><span>允许窗口获得焦点</span><input id="windowFocusable" type="checkbox" checked></label><div class="actions"><button data-window="minimize">最小化</button><button data-window="quit">退出应用</button></div><p>右键可随时打开设置；关闭不获取焦点可作为安静的桌面时钟。窗口大小、位置和外观在退出时保留。</p></details>`;
}
function backupControls() {
  return `<details><summary>本地备份与恢复</summary><div class="actions"><button id="exportBackup">导出完整备份</button><button id="importBackup">导入备份</button></div><input id="backupInput" type="file" accept=".evabackup,application/x-eva-chrono-backup" hidden><p>包含场景、原图片、字体、样式与计时状态。导入成功后替换当前数据；结构、文件和校验失败时保持原数据。不同平台需手动导入，不能自动同步。</p></details>`;
}
let lastUpdateView = null;
function formatCheckedTime(ts) {
  if (!ts) return "尚未检查";
  try {
    return new Date(ts).toLocaleString("zh-CN", { hour12: false });
  } catch {
    return new Date(ts).toISOString();
  }
}
function aboutUpdateControls() {
  const plat = updater.getPlatformInfo();
  const cached = lastUpdateView || updater.getLastCheckResult();
  const autoOn = updater.getAutoCheckEnabled();
  return `<details id="aboutUpdateSection"><summary>关于与更新</summary><dl class="about-meta"><dt>应用名称</dt><dd>EVA-Time</dd><dt>当前版本</dt><dd>${escapeHTML(APP_TAG)} (${escapeHTML(APP_VERSION)})</dd><dt>上游原型</dt><dd>EVA-UI-Pannel ${escapeHTML(UPSTREAM_VERSION)}</dd><dt>运行平台</dt><dd>${escapeHTML(plat.label)}</dd><dt>上次检查</dt><dd id="updateLastChecked">${escapeHTML(formatCheckedTime(cached?.checkedAt))}</dd></dl><div class="actions"><button type="button" id="checkUpdateBtn">检查更新</button><button type="button" id="openReleasePageBtn">更新日志</button></div><label class="field"><span>自动检查更新（每 24 小时）</span><input type="checkbox" id="autoUpdateCheck" aria-label="自动检查更新" ${autoOn ? "checked" : ""}></label><div id="updateStatusBox" class="update-card" hidden></div><div class="actions"><button type="button" id="openRepoBtn">GitHub 主页</button></div><p>仅在您主动检查或开启自动检查时访问 GitHub Releases 官方接口；默认保持完全离线。许可证：AGPL-3.0 · 原型项目 EVA-UI-Pannel (AmadeusC204)。</p></details>`;
}
function renderUpdateStatus(result) {
  const box = $("#updateStatusBox");
  const lastEl = $("#updateLastChecked");
  if (lastEl && result?.checkedAt) {
    lastEl.textContent =
      formatCheckedTime(result.checkedAt) + (result.cached ? "（缓存）" : "");
  }
  if (!box || !result) return;
  box.hidden = false;
  box.replaceChildren();
  const addLine = (text, strong = false) => {
    const div = document.createElement("div");
    if (strong) {
      const s = document.createElement("strong");
      s.textContent = text;
      div.append(s);
    } else {
      div.textContent = text;
    }
    box.append(div);
  };
  if (result.status === "checking") {
    addLine("正在检查更新…");
    return;
  }
  if (result.status === "up-to-date") {
    addLine(`当前版本：v${result.currentVersion}`);
    addLine(`最新版本：v${result.latestVersion}`);
    addLine("当前已是最新版本。", true);
    if (result.cached) addLine("（上次缓存检查结果，点击「检查更新」可重新获取）");
    return;
  }
  if (result.status === "local-version-newer") {
    addLine(`当前版本：v${result.currentVersion}`);
    addLine(`公开稳定版：v${result.latestVersion}`);
    addLine("当前本地版本高于已公开稳定版。", true);
    return;
  }
  if (result.status === "update-available") {
    addLine(`发现新版本 v${result.latestVersion}`, true);
    addLine(`当前版本：v${result.currentVersion}`);
    if (result.publishedAt)
      addLine(`发布日期：${formatCheckedTime(Date.parse(result.publishedAt))}`);
    const assets = Array.isArray(result.assets) ? result.assets : [];
    if (assets.length) {
      addLine(
        `安装包大小：${assets.map((a) => `${a.kind || a.name} (${updater.formatBytes(a.size)})`).join(" / ")}`,
      );
    }
    if (result.notes) {
      const pre = document.createElement("pre");
      pre.className = "update-notes";
      pre.textContent = result.notes.slice(0, 2000);
      box.append(pre);
    }
    const actions = document.createElement("div");
    actions.className = "actions";
    if (assets.length) {
      assets.forEach((asset, idx) => {
        const dl = document.createElement("button");
        dl.type = "button";
        dl.textContent =
          assets.length === 1
            ? "下载更新"
            : `下载 ${asset.kind || `安装包 ${idx + 1}`}`;
        dl.onclick = () => {
          try {
            updater.downloadUpdate(asset);
            toast("已通过浏览器打开官方下载链接；请在安装前核对校验值。");
          } catch (err) {
            toast(err.message || "下载链接未通过安全校验");
          }
        };
        actions.append(dl);
      });
    } else {
      const dl = document.createElement("button");
      dl.type = "button";
      dl.textContent = "前往下载";
      dl.onclick = () => updater.openReleasePage(result.releaseUrl);
      actions.append(dl);
    }
    const detail = document.createElement("button");
    detail.type = "button";
    detail.textContent = "查看发布详情";
    detail.onclick = () => updater.openReleasePage(result.releaseUrl);
    const later = document.createElement("button");
    later.type = "button";
    later.textContent = "稍后提醒";
    later.onclick = () => {
      updater.dismissVersion(result.latestVersion);
      settings.updater = {
        autoCheck: updater.getAutoCheckEnabled(),
        dismissedVersion: result.latestVersion,
      };
      save();
      $("#settingsButton").classList.remove("has-update");
      box.hidden = true;
    };
    actions.append(detail, later);
    box.append(actions);
    return;
  }
  // offline / rate-limited / unsupported-platform / invalid-response / error
  addLine("暂时无法连接更新服务器。", true);
  addLine("本地功能不受影响。");
  if (result.message) addLine(`原因：${result.message}`);
  const actions = document.createElement("div");
  actions.className = "actions";
  const retry = document.createElement("button");
  retry.type = "button";
  retry.textContent = "重试";
  retry.onclick = () => runManualUpdateCheck();
  actions.append(retry);
  box.append(actions);
}
async function runManualUpdateCheck() {
  const btn = $("#checkUpdateBtn");
  if (btn) btn.disabled = true;
  renderUpdateStatus({ status: "checking" });
  try {
    const res = await updater.checkForUpdates();
    lastUpdateView = res;
    renderUpdateStatus(res);
    const hasNew =
      res.status === "update-available" &&
      res.latestVersion !== updater.getDismissedVersion();
    $("#settingsButton").classList.toggle("has-update", hasNew);
    return res;
  } finally {
    if (btn) btn.disabled = false;
  }
}
function bindExtraControls(kind) {
  document
    .querySelectorAll("[data-window]")
    .forEach(
      (button) =>
        (button.onclick = () =>
          platform
            .windowAction(button.dataset.window)
            .catch((error) => toast(error.message))),
    );
  const topmost = $("#windowTopmost"),
    focusable = $("#windowFocusable");
  if (topmost) {
    platform
      .windowPreferences()
      .then((p) => {
        topmost.checked = p.topmost;
        focusable.checked = p.focusable;
      })
      .catch(() => {});
    topmost.onchange = () =>
      platform
        .windowAction("topmost", topmost.checked)
        .catch((error) => toast(error.message));
    focusable.onchange = () =>
      platform
        .windowAction("focusable", focusable.checked)
        .catch((error) => toast(error.message));
    $("#dragWindow").onpointerdown = () =>
      platform.startWindowDrag().catch((error) => toast(error.message));
  }
  if (kind === "editor") {
    $("#previousScene").onclick = () =>
      chooseScene(
        scenes.nextScene(
          {
            ...settings,
            playback: { ...settings.playback, mode: "sequential" },
          },
          -1,
        ),
      );
    $("#nextScene").onclick = () => chooseScene(scenes.nextScene(settings));
    $("#pauseSlides").onclick = () => {
      settings.playback.paused = !settings.playback.paused;
      settings.playback.enabled = true;
      settings.background.slideshow = true;
      lastSlide = Date.now();
      save();
      $("#pauseSlides").textContent = settings.playback.paused
        ? "继续轮播"
        : "暂停轮播";
    };
    $("#addSolidScene").onclick = () => {
      scenes.addScene(settings, null, "纯色场景");
      chooseScene(settings.activeScene);
    };
    $("#duplicateScene").onclick = () => {
      scenes.duplicate(settings);
      chooseScene(settings.activeScene);
    };
    $("#removeScene").onclick = async () => {
      const removed = scenes.deleteScene(settings, settings.activeScene);
      if (
        removed?.imageId &&
        !settings.scenes.some((x) => x.imageId === removed.imageId)
      )
        await media.deleteImage(removed.imageId);
      chooseScene(settings.activeScene);
    };
    $("#fixScene").onclick = () => {
      settings.playback.enabled = false;
      settings.background.slideshow = false;
      save();
      toast("已固定当前场景");
    };
    $("#copySceneStyle").onclick = () => {
      scenes.copyStyle(settings, $("#copyStyleFrom").value);
      applyText();
      applyBackground();
      save();
      openDrawer("editor");
    };
    $("#addFonts").onclick = () => $("#fontInput").click();
    $("#fontInput").onchange = async (e) => {
      for (const file of e.target.files) {
        try {
          await importFont(file);
        } catch (error) {
          toast(error.message || "字体损坏，未导入");
        }
      }
      await refreshFonts();
      openDrawer("editor");
      const group = [...$("#drawerBody").querySelectorAll("details")].find(
        (d) => d.querySelector("summary")?.textContent === "本地字体",
      );
      if (group) group.open = true;
    };
    const preview = async () => {
      const id = $("#managedFont").value;
      previewFont = id || null;
      $("#fontName").value = fontMeta.find((x) => x.id === id)?.name || "";
      await fontPool.use([
        settings.text.font,
        settings.date.font === "inherit"
          ? settings.text.font
          : settings.date.font,
        id,
      ]);
      if ($("#fontPreview"))
        $("#fontPreview").style.fontFamily = fontPool.family(id) || "system-ui";
    };
    $("#managedFont").onchange = preview;
    $("#renameFont").onclick = async () => {
      await renameFont($("#managedFont").value, $("#fontName").value);
      await refreshFonts();
      openDrawer("editor");
    };
    $("#deleteFont").onclick = async () => {
      const id = $("#managedFont").value;
      if (!id) return;
      await fontPool.remove(id);
      for (const scene of settings.scenes) {
        if (scene.text.font === id) scene.text.font = "system-ui";
        if (scene.date.font === id) scene.date.font = "inherit";
      }
      if (settings.text.font === id) settings.text.font = "system-ui";
      if (settings.date.font === id) settings.date.font = "inherit";
      previewFont = null;
      await refreshFonts();
      save();
      applyText();
      openDrawer("editor");
    };
  } else {
    $("#evaVariant").onchange = (e) => {
      eva.setVariant(e.target.value);
      settings.eva = eva.getEvaConfig();
      save();
      syncEvaDrawerControls();
    };
    $("#evaBlueBtn").onclick = () => {
      eva.toggleBlue();
      settings.eva = eva.getEvaConfig();
      save();
      syncEvaDrawerControls();
    };
    $("#evaDuskBtn").onclick = () => {
      eva.toggleDusk();
      settings.eva = eva.getEvaConfig();
      save();
      syncEvaDrawerControls();
    };
    $("#evaBeastBtn").onclick = () => {
      eva.toggleBeast();
      syncEvaDrawerControls();
    };
    $("#evaAddRule").onclick = () => {
      const cfg = eva.getEvaConfig();
      cfg.rules.push({
        id: "r" + Date.now() + Math.random().toString(36).slice(2, 6),
        axis: "countdown",
        at: 1,
        act: { danger: false, blue: false, dusk: true, beast: false },
      });
      eva.setEvaConfig({ rules: cfg.rules });
      settings.eva = eva.getEvaConfig();
      save();
      renderEvaRules();
    };
    $("#resetEvaDefaults").onclick = () => {
      eva.resetEvaDefaults();
      settings.eva = eva.getEvaConfig();
      $("#duration").value = "300";
      save();
      syncEvaDrawerControls();
      renderEvaRules();
      toast("已恢复 EVA 面板上游默认参数");
    };
    renderEvaRules();
    syncEvaDrawerControls();
    const cachedUpdate = lastUpdateView || updater.getLastCheckResult();
    if (cachedUpdate) renderUpdateStatus(cachedUpdate);
    $("#checkUpdateBtn").onclick = () => runManualUpdateCheck();
    $("#openReleasePageBtn").onclick = () =>
      updater.openReleasePage(lastUpdateView?.releaseUrl);
    $("#openRepoBtn").onclick = () => updater.openReleasePage(REPO_URL);
    $("#autoUpdateCheck").onchange = (e) => {
      updater.setAutoCheckEnabled(e.target.checked);
      settings.updater = {
        autoCheck: e.target.checked,
        dismissedVersion: updater.getDismissedVersion(),
      };
      save();
    };
    $("#exportBackup").onclick = async () => {
      try {
        toast("正在生成本地备份…");
        const blob = await exportBackup(settings, engine.snapshot());
        await platform.downloadLocal(
          blob,
          "eva-chrono-" + APP_VERSION + ".evabackup",
        );
        toast("备份已生成");
      } catch (error) {
        toast(error.message);
      }
    };
    $("#importBackup").onclick = () => $("#backupInput").click();
    $("#backupInput").onchange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        toast("正在验证备份，原数据暂不改变…");
        const result = await importBackup(file);
        settings = result.settings;
        imagePool.dispose();
        fontPool.dispose();
        displayId = null;
        previewFont = null;
        engine.restore
          ? engine.restore(result.timer)
          : engine.setDuration(result.timer?.duration || 300000);
        if (settings.eva) eva.setEvaConfig(settings.eva);
        if (settings.updater) {
          updater.setAutoCheckEnabled(!!settings.updater.autoCheck);
          updater.dismissVersion(settings.updater.dismissedVersion || "");
        }
        await refreshFonts();
        await refreshImages();
        setPowerMode(settings.performance.mode);
        await keepAwake();
        applyTheme();
        save();
        drawer.hidden = true;
        toast("备份已恢复");
      } catch (error) {
        toast(error.message || "导入失败，原数据未改变");
      } finally {
        e.target.value = "";
      }
    };
  }
}

addEventListener("platform-back", async () => {
  if (!drawer.hidden) {
    drawer.hidden = true;
    return;
  }
  if (editing) {
    finishEditing();
    return;
  }
  if (settings.theme === "photo") {
    settings.theme = "eva";
    applyTheme();
    save();
    return;
  }
  save();
  clock.persist();
  await scenes.flushSaves();
  await platform.exitApp();
});
if (platform.isDesktop())
  addEventListener("contextmenu", (event) => {
    event.preventDefault();
    openDrawer("settings");
  });
