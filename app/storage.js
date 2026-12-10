export function readLocal(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}
let warned = false;
export let pendingWarning = null;
export function storageWarning(message) {
  pendingWarning = message;
  if (!warned) {
    warned = true;
    window.dispatchEvent(
      new CustomEvent("storage-warning", { detail: message }),
    );
  }
}
export function writeLocal(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    storageWarning("设备无法保存设置；本次修改仍可使用，关闭后可能丢失。");
    return false;
  }
}
let dbPromise;
function db() {
  if (!dbPromise)
    dbPromise = new Promise((resolve, reject) => {
      const r = indexedDB.open("eva-chrono", 1);
      r.onupgradeneeded = () =>
        r.result.createObjectStore("images", { keyPath: "id" });
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
      r.onblocked = () => reject(Error("存储被其他页面占用"));
    });
  return dbPromise;
}
export async function images(action, value) {
  const d = await db();
  return new Promise((resolve, reject) => {
    const t = d.transaction(
      "images",
      action === "all" ? "readonly" : "readwrite",
    );
    const s = t.objectStore("images");
    const r =
      action === "all"
        ? s.getAll()
        : action === "put"
          ? s.put(value)
          : action === "clear"
            ? s.clear()
            : s.delete(value);
    t.oncomplete = () => resolve(r.result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}
export const defaults = {
  version: 1,
  theme: "eva",
  background: {
    color: "#101415",
    fit: "cover",
    zoom: 1,
    x: 50,
    y: 50,
    opacity: 1,
    brightness: 1,
    blur: 0,
    active: "",
    slideshow: false,
    interval: 300,
  },
  text: {
    font: "system-ui",
    size: 76,
    weight: 300,
    color: "#ffffff",
    spacing: 0,
    opacity: 1,
    shadow: 12,
    stroke: 0,
    strokeColor: "#000000",
    seconds: true,
    date: true,
    box: "none",
    boxColor: "#000000",
    boxOpacity: 0.35,
    radius: 16,
    padding: 18,
  },
  layouts: {
    portrait: { x: 0.5, y: 0.42, scale: 1 },
    landscape: { x: 0.5, y: 0.5, scale: 1 },
  },
  care: {
    enabled: true,
    mode: "circle",
    range: 24,
    period: 5,
    dim: 0,
    idle: 0,
    reduceFlash: false,
    awake: false,
  },
};
const limits = {
  zoom: [1, 5],
  x: [0, 100],
  y: [0, 100],
  opacity: [0, 1],
  brightness: [0, 2],
  blur: [0, 30],
  interval: [10, 86400],
  size: [18, 240],
  weight: [100, 900],
  spacing: [-5, 30],
  shadow: [0, 40],
  stroke: [0, 3],
  boxOpacity: [0, 1],
  radius: [0, 64],
  padding: [0, 64],
  range: [1, 96],
  period: [1, 1440],
  dim: [0, 0.9],
  idle: [0, 240],
  scale: [0.15, 5],
};
function clean(base, input) {
  const out =
    typeof structuredClone === "function"
      ? structuredClone(base)
      : JSON.parse(JSON.stringify(base));
  if (!input || typeof input !== "object") return out;
  for (const k of Object.keys(base)) {
    const v = input[k];
    if (typeof base[k] === "object") out[k] = clean(base[k], v);
    else if (
      typeof base[k] === "number" &&
      typeof v === "number" &&
      Number.isFinite(v)
    ) {
      const [lo, hi] = limits[k] || [0, 1];
      out[k] = Math.min(hi, Math.max(lo, v));
    } else if (typeof base[k] === "boolean" && typeof v === "boolean")
      out[k] = v;
    else if (
      typeof base[k] === "string" &&
      typeof v === "string" &&
      v.length < 150
    )
      out[k] = v;
  }
  return out;
}
export function loadSettings() {
  const s = clean(defaults, readLocal("eva-chrono-settings"));
  if (!["eva", "photo"].includes(s.theme)) s.theme = "eva";
  for (const o of Object.values(s.layouts)) {
    o.x = Math.min(1, o.x);
    o.y = Math.min(1, o.y);
  }
  if (!["circle", "disc"].includes(s.care.mode)) s.care.mode = "circle";
  for (const [o, k, values] of [
    [s.background, "fit", ["cover", "contain", "crop"]],
    [
      s.text,
      "font",
      ["system-ui", "monospace", "serif", '\"EVA Matisse\", serif'],
    ],
    [s.text, "box", ["none", "translucent", "solid"]],
  ])
    if (!values.includes(o[k]))
      o[k] = defaults[o === s.background ? "background" : "text"][k];
  for (const [o, k] of [
    [s.background, "color"],
    [s.text, "color"],
    [s.text, "boxColor"],
    [s.text, "strokeColor"],
  ])
    if (!/^#[0-9a-f]{6}$/i.test(o[k]))
      o[k] = defaults[o === s.background ? "background" : "text"][k];
  return s;
}
export function saveSettings(s) {
  return writeLocal("eva-chrono-settings", s);
}
