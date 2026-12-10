import * as db from "./db.js";
export const FONT_LIMIT = 10 * 1024 * 1024,
  TOTAL_LIMIT = 32 * 1024 * 1024;
export async function fontList() {
  return (await db.all("fonts")).map(({ blob, ...meta }) => meta);
}
export async function importFont(file, name = file.name) {
  if (
    !/\.(ttf|otf|woff2?)$/i.test(file.name) ||
    file.size > FONT_LIMIT ||
    !file.size
  )
    throw Error("字体需为 TTF/OTF/WOFF/WOFF2，单个不超过 10 MB");
  if (!globalThis.FontFace)
    throw Error("此 WebView 不支持字体加载，请更新浏览器");
  const buffer = await file.arrayBuffer();
  const face = new FontFace("eva-font-validation", buffer);
  await face.load();
  const digest = crypto.subtle
    ? Array.from(
        new Uint8Array(await crypto.subtle.digest("SHA-256", buffer)),
        (x) => x.toString(16).padStart(2, "0"),
      ).join("")
    : null;
  const existing = await fontList();
  const duplicate = existing.find((f) => f.hash && f.hash === digest);
  if (duplicate) return duplicate.id;
  if (existing.reduce((n, f) => n + f.size, 0) + file.size > TOTAL_LIMIT)
    throw Error("本地字体总量不能超过 32 MB");
  const id =
    "font-" + (digest || crypto.getRandomValues(new Uint32Array(4)).join(""));
  await db.put("fonts", {
    id,
    name: String(name).slice(0, 80),
    size: file.size,
    mime: file.type,
    hash: digest,
    blob: file,
  });
  return id;
}
export async function renameFont(id, name) {
  const font = await db.get("fonts", id);
  if (font)
    await db.put("fonts", {
      ...font,
      name: String(name).trim().slice(0, 80) || font.name,
    });
}
export class FontPool {
  constructor() {
    this.loaded = new Map();
    this.failed = new Set();
    this.desired = [];
    this.running = null;
    this.onFailure = () => {};
  }
  use(ids) {
    this.desired = [
      ...new Set(
        ids.filter((id) => typeof id === "string" && id.startsWith("font-")),
      ),
    ];
    if (!this.running)
      this.running = this.flush().finally(() => (this.running = null));
    return this.running;
  }
  async flush() {
    let key;
    do {
      key = this.desired.join("|");
      for (const [id, face] of this.loaded)
        if (!this.desired.includes(id)) {
          document.fonts.delete(face);
          this.loaded.delete(id);
        }
      for (const id of this.desired) {
        if (this.loaded.has(id) || this.failed.has(id)) continue;
        try {
          const record = await db.get("fonts", id);
          if (!record?.blob) throw Error("字体文件缺失");
          const face = await new FontFace(
            "eva-local-" + id,
            await record.blob.arrayBuffer(),
          ).load();
          if (this.desired.includes(id)) {
            document.fonts.add(face);
            this.loaded.set(id, face);
          }
        } catch {
          this.failed.add(id);
          this.onFailure("字体无法加载，已回退系统字体");
        }
      }
    } while (key !== this.desired.join("|"));
  }
  family(value) {
    return value?.startsWith("font-")
      ? this.loaded.has(value)
        ? `"eva-local-${value}"`
        : "system-ui"
      : value;
  }
  remove(id) {
    const face = this.loaded.get(id);
    if (face) document.fonts.delete(face);
    this.loaded.delete(id);
    this.failed.delete(id);
    return db.remove("fonts", id);
  }
  dispose() {
    for (const face of this.loaded.values()) document.fonts.delete(face);
    this.loaded.clear();
    this.desired = [];
  }
}
