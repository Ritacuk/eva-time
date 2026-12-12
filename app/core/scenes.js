import {
  defaults as legacyDefaults,
  loadSettings as loadLegacy,
  readLocal,
  writeLocal,
} from "../storage.js";
import * as db from "./db.js";
import { validPattern } from "./format.js";
export const DATE_DEFAULT = {
  preset: "custom",
  locale: "zh-CN",
  pattern: "YYYY年MM月DD日 dddd",
  year: true,
  month: true,
  weekday: true,
  order: "ymd",
  separator: "-",
  font: "inherit",
  size: 16.72,
  color: "#ffffff",
  gap: 10,
  uppercase: false,
};
export const EVA_DEFAULT = {
  variant: "eoe",
  blueReserve: true,
  blueZero: false,
  dusk: false,
  rules: [],
};
export function normalizeEva(input) {
  const out = {
    variant: "eoe",
    blueReserve: true,
    blueZero: false,
    dusk: false,
    rules: [],
  };
  if (!input || typeof input !== "object") return out;
  if (input.variant === "eva05" || input.variant === "eva")
    out.variant = "eva05";
  else if (input.variant === "roe") out.variant = "roe";
  else if (input.variant === "eoe") out.variant = "eoe";
  if (typeof input.blueReserve === "boolean")
    out.blueReserve = input.blueReserve;
  if (typeof input.blueZero === "boolean") out.blueZero = input.blueZero;
  if (typeof input.dusk === "boolean")
    out.dusk = input.dusk && out.variant === "roe";
  if (Array.isArray(input.rules)) {
    for (const r of input.rules) {
      if (
        !r ||
        (r.axis !== "countdown" && r.axis !== "clock") ||
        !Number.isFinite(Number(r.at)) ||
        Number(r.at) <= 0 ||
        !r.act ||
        typeof r.act !== "object"
      )
        continue;
      out.rules.push({
        id: String(r.id || uid()).slice(0, 64),
        axis: r.axis,
        at: Math.max(1 / 60, Math.min(1440, Number(r.at))),
        act: {
          danger: !!r.act.danger,
          blue: !!r.act.blue,
          dusk: !!r.act.dusk,
          beast: !!r.act.beast,
        },
      });
      if (out.rules.length >= 50) break;
    }
  }
  return out;
}
export function uid() {
  return typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : Array.from(crypto.getRandomValues(new Uint32Array(4)), (v) =>
        v.toString(16).padStart(8, "0"),
      ).join("");
}
const clone = (v) =>
  typeof structuredClone === "function"
    ? structuredClone(v)
    : JSON.parse(JSON.stringify(v));
export function sceneFrom(s, id = uid(), imageId = null, name = "纯色时钟") {
  return {
    id,
    name,
    imageId,
    background: clone(s.background),
    text: { ...clone(s.text), timeFormat: s.text.timeFormat || "inherit" },
    date: {
      ...DATE_DEFAULT,
      ...clone(s.date || {}),
      color: s.date?.color || s.text.color,
    },
    layouts: clone(s.layouts),
  };
}
const RANGE = {
  zoom: [1, 5],
  opacity: [0, 1],
  brightness: [0, 2],
  blur: [0, 30],
  size: [8, 240],
  weight: [100, 900],
  spacing: [-5, 30],
  shadow: [0, 40],
  stroke: [0, 3],
  boxOpacity: [0, 1],
  radius: [0, 64],
  padding: [0, 64],
  scale: [0.05, 5],
  range: [1, 96],
  period: [1, 1440],
  dim: [0, 0.9],
  idle: [0, 240],
  gap: [0, 100],
  interval: [1, 86400],
  fade: [0, 1000],
};
function shape(base, value, path = "") {
  const out = clone(base);
  if (!value || typeof value !== "object") return out;
  for (const key of Object.keys(base)) {
    const v = value[key],
      type = typeof base[key];
    if (type === "object") {
      out[key] = shape(base[key], v, path + "." + key);
    } else if (type === "boolean" && typeof v === "boolean") out[key] = v;
    else if (type === "number" && Number.isFinite(v)) {
      const limits =
        key === "x" || key === "y"
          ? path.includes("layouts")
            ? [0, 1]
            : [0, 100]
          : RANGE[key] || [0, 1000];
      out[key] = Math.max(limits[0], Math.min(limits[1], v));
    } else if (type === "string" && typeof v === "string" && v.length <= 150)
      out[key] = v;
  }
  return out;
}
function style(input) {
  const value = {
    background: shape(legacyDefaults.background, input.background),
    text: shape({ ...legacyDefaults.text, timeFormat: "inherit" }, input.text),
    date: shape(DATE_DEFAULT, input.date),
    layouts: shape(legacyDefaults.layouts, input.layouts, "layouts"),
  };
  for (const [o, k] of [
    [value.background, "color"],
    [value.text, "color"],
    [value.text, "boxColor"],
    [value.text, "strokeColor"],
    [value.date, "color"],
  ])
    if (!/^#[0-9a-f]{6}$/i.test(o[k])) o[k] = "#ffffff";
  if (!["cover", "contain", "crop"].includes(value.background.fit))
    value.background.fit = "cover";
  if (!["none", "translucent", "solid"].includes(value.text.box))
    value.text.box = "none";
  if (!["inherit", "12", "24"].includes(value.text.timeFormat))
    value.text.timeFormat = "inherit";
  for (const o of [value.text, value.date])
    if (
      ![
        "system-ui",
        "monospace",
        "serif",
        "inherit",
        '"EVA Matisse", serif',
      ].includes(o.font) &&
      !/^font-[a-zA-Z0-9_-]{1,95}$/.test(o.font)
    )
      o.font = "system-ui";
  if (!["zh-CN", "en-US", "ja-JP"].includes(value.date.locale))
    value.date.locale = "zh-CN";
  if (!validPattern(value.date.pattern))
    value.date.pattern = DATE_DEFAULT.pattern;
  if (!["ymd", "dmy", "mdy"].includes(value.date.order))
    value.date.order = "ymd";
  if (!["-", ".", "/", " "].includes(value.date.separator))
    value.date.separator = "-";
  return value;
}
export function normalize(input = loadLegacy()) {
  const initialDate = {
    ...DATE_DEFAULT,
    size: (input.text?.size || 76) * 0.22,
    gap: (input.text?.size || 76) * 0.132,
    color: input.text?.color || "#ffffff",
    ...input.date,
  };
  const s = {
    revision: Number.isSafeInteger(input.revision) ? input.revision : 0,
    version: 2,
    theme: input.theme === "photo" ? "photo" : "eva",
    ...style({ ...input, date: initialDate }),
    care: shape(legacyDefaults.care, input.care),
    performance: {
      mode: ["auto", "standard", "eco"].includes(input.performance?.mode)
        ? input.performance.mode
        : "auto",
    },
    eva: normalizeEva(input.eva),
    updater: {
      autoCheck: !!input.updater?.autoCheck,
      dismissedVersion:
        typeof input.updater?.dismissedVersion === "string"
          ? input.updater.dismissedVersion.slice(0, 64)
          : "",
    },
  };
  s.playback = shape(
    {
      enabled: !!input.background?.slideshow,
      paused: false,
      mode: "sequential",
      interval: input.background?.interval || 300,
      fade: 350,
    },
    input.playback,
  );
  if (!["sequential", "random"].includes(s.playback.mode))
    s.playback.mode = "sequential";
  s.scenes = Array.isArray(input.scenes)
    ? input.scenes
        .filter(
          (x) =>
            x &&
            typeof x.id === "string" &&
            /^[a-zA-Z0-9_-]{1,100}$/.test(x.id),
        )
        .slice(0, 200)
        .map((x) => ({
          ...style(x),
          id: x.id,
          name: String(x.name || "场景").slice(0, 80),
          imageId:
            typeof x.imageId === "string" &&
            /^[a-zA-Z0-9_-]{1,100}$/.test(x.imageId)
              ? x.imageId
              : null,
          ...(x.placeholder ? { placeholder: true } : {}),
        }))
    : [];
  if (!s.scenes.length) s.scenes = [{ ...sceneFrom(s), placeholder: true }];
  s.activeScene = s.scenes.some((x) => x.id === input.activeScene)
    ? input.activeScene
    : s.scenes[0].id;
  return s;
}
export function capture(s) {
  const current = s.scenes.find((x) => x.id === s.activeScene);
  if (current)
    Object.assign(
      current,
      sceneFrom(s, current.id, current.imageId, current.name),
    );
}
export function activate(s, id) {
  capture(s);
  const target = s.scenes.find((x) => x.id === id);
  if (!target) return false;
  s.activeScene = id;
  const global = {
    slideshow: s.playback.enabled,
    interval: s.playback.interval,
  };
  s.background = {
    ...clone(target.background),
    ...global,
    active: target.imageId || "",
  };
  s.text = clone(target.text);
  s.date = { ...DATE_DEFAULT, ...clone(target.date) };
  s.layouts = clone(target.layouts);
  return true;
}
export function addScene(s, imageId = null, name = "纯色时钟") {
  capture(s);
  const scene = sceneFrom(s, uid(), imageId, name);
  s.scenes.push(scene);
  activate(s, scene.id);
  return scene;
}
export function copyStyle(s, from) {
  const source = s.scenes.find((x) => x.id === from),
    target = s.scenes.find((x) => x.id === s.activeScene);
  if (!source || !target) return;
  const { id, name, imageId } = target;
  Object.assign(target, clone(source), { id, name, imageId });
  const keep = s.activeScene;
  s.activeScene = "";
  activate(s, keep);
}
export function duplicate(s) {
  capture(s);
  const old = s.scenes.find((x) => x.id === s.activeScene);
  const copy = { ...clone(old), id: uid(), name: old.name + " 副本" };
  s.scenes.splice(s.scenes.indexOf(old) + 1, 0, copy);
  activate(s, copy.id);
  return copy;
}
export function deleteScene(s, id) {
  if (s.scenes.length === 1) {
    const old = s.scenes[0];
    s.scenes = [sceneFrom(s, uid(), null, "纯色时钟")];
    s.activeScene = "";
    activate(s, s.scenes[0].id);
    return old;
  }
  const index = s.scenes.findIndex((x) => x.id === id);
  if (index < 0) return;
  const [removed] = s.scenes.splice(index, 1);
  if (s.activeScene === id) {
    s.activeScene = "";
    activate(s, s.scenes[Math.min(index, s.scenes.length - 1)].id);
  }
  return removed;
}
export function reorder(s, id, targetId) {
  const from = s.scenes.findIndex((x) => x.id === id),
    to = s.scenes.findIndex((x) => x.id === targetId);
  if (from < 0 || to < 0) return;
  s.scenes.splice(to, 0, s.scenes.splice(from, 1)[0]);
}
export function nextScene(s, direction = 1, random = Math.random) {
  if (s.scenes.length < 2) return s.activeScene;
  const at = s.scenes.findIndex((x) => x.id === s.activeScene);
  const n =
    s.playback.mode === "random"
      ? Math.floor(random() * (s.scenes.length - 1)) + 1
      : direction;
  return s.scenes[(at + n + s.scenes.length) % s.scenes.length].id;
}
let queue = Promise.resolve();
export function save(s) {
  capture(s);
  s.revision = Math.max(
    Date.now(),
    Math.min(Number.MAX_SAFE_INTEGER - 1, s.revision || 0) + 1,
  );
  const value = clone(s);
  const success = writeLocal("eva-chrono-settings", value);
  queue = queue
    .catch(() => {})
    .then(() => db.put("state", { id: "settings", value }))
    .catch(() => {});
  return success;
}
export async function initialize() {
  const raw = readLocal("eva-chrono-settings");
  let settings = normalize(raw?.version === 2 ? raw : loadLegacy());
  try {
    const existing = await db.get("state", "settings");
    if (existing?.value?.version === 2) {
      settings = normalize(
        raw?.version === 2 &&
          (raw.revision || 0) > (existing.value.revision || 0)
          ? raw
          : existing.value,
      );
      activate(settings, settings.activeScene);
      await db.put("state", { id: "settings", value: settings });
      return settings;
    }
    const old = await db.legacyImages();
    if (raw?.version !== 2 && old.length) {
      settings.scenes = old.map((item) =>
        sceneFrom(settings, uid(), item.id, item.name || "图片时钟"),
      );
      settings.activeScene =
        settings.scenes.find((x) => x.imageId === settings.background.active)
          ?.id || settings.scenes[0].id;
      activate(settings, settings.activeScene);
    }
    if (raw && raw.version !== 2 && !readLocal("eva-chrono-settings-v1-backup"))
      writeLocal("eva-chrono-settings-v1-backup", raw);
    await db.transaction(["images", "media", "state"], "readwrite", (s) => {
      for (const item of old) {
        s.images.put(item);
        s.media.put({
          id: item.id,
          name: item.name || "图片",
          size: item.blob.size,
          mime: item.blob.type,
        });
      }
      s.state.put({ id: "settings", value: settings });
    });
    writeLocal("eva-chrono-settings", settings);
  } catch {
    /* Storage refusal leaves a fully usable in-memory clock. */
  }
  activate(settings, settings.activeScene);
  return settings;
}

export const flushSaves = () => queue;
