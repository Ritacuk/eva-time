import * as db from "./db.js";
import { uid } from "./scenes.js";
export async function listImages() {
  return db.all("media");
}
async function bitmap(blob) {
  if (typeof createImageBitmap === "function") return createImageBitmap(blob);
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob),
      image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      image.close = () => {};
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(Error("图片无法解码"));
    };
    image.src = url;
  });
}
async function raster(blob, maxWidth, maxHeight) {
  const image = await bitmap(blob);
  try {
    const ratio = Math.min(1, maxWidth / image.width, maxHeight / image.height),
      canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.width * ratio));
    canvas.height = Math.max(1, Math.round(image.height * ratio));
    const ctx = canvas.getContext("2d");
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const result = await new Promise((resolve) =>
      canvas.toBlob(resolve, "image/webp", 0.88),
    );
    canvas.width = canvas.height = 1;
    if (!result) throw Error("图片缓存生成失败");
    return { blob: result, width: image.width, height: image.height };
  } finally {
    image.close?.();
  }
}
export async function importImage(file) {
  if (
    !/^image\/(jpeg|png|webp|gif|avif|bmp)$/i.test(file.type) ||
    file.size > 30 * 1024 * 1024
  )
    throw Error("请选择小于 30 MB 的 JPEG、PNG、WebP、GIF 或 AVIF 图片");
  const thumb = await raster(file, 160, 120),
    record = { id: uid(), name: file.name, blob: file };
  await db.transaction(["images", "media"], "readwrite", (s) => {
    s.images.put(record);
    s.media.put({
      id: record.id,
      name: file.name,
      size: file.size,
      mime: file.type,
      width: thumb.width,
      height: thumb.height,
      thumb: thumb.blob,
    });
  });
  return record.id;
}
export async function deleteImage(id) {
  await db.transaction(["images", "media", "cache"], "readwrite", (s) => {
    s.images.delete(id);
    s.media.delete(id);
    const cursor = s.cache.openCursor();
    cursor.onsuccess = () => {
      const c = cursor.result;
      if (c) {
        if (c.value.imageId === id) c.delete();
        c.continue();
      }
    };
  });
}
export class ImagePool {
  constructor() {
    this.urls = new Map();
    this.generation = 0;
    this.limit = 2;
  }
  async acquire(id, width, height, quality = "standard") {
    const generation = this.generation;
    const cap = quality === "eco" ? 1280 : 2560,
      w = Math.min(cap, Math.ceil(width / 64) * 64),
      h = Math.min(cap, Math.ceil(height / 64) * 64),
      key = `${id}:${w}x${h}`;
    if (this.urls.has(key)) {
      const v = this.urls.get(key);
      this.urls.delete(key);
      this.urls.set(key, v);
      return { key, url: v };
    }
    let cached = await db.get("cache", key);
    if (!cached) {
      const original = await db.get("images", id);
      if (!original?.blob) throw Error("图片原文件缺失");
      const scaled = await raster(original.blob, w, h);
      cached = { id: key, imageId: id, blob: scaled.blob };
      await db.put("cache", cached);
      const all = await db.all("cache");
      for (const old of all.slice(0, Math.max(0, all.length - 3)))
        if (old.id !== key) await db.remove("cache", old.id);
    }
    if (generation !== this.generation)
      throw new DOMException("Image request cancelled", "AbortError");
    const url = URL.createObjectURL(cached.blob);
    this.urls.set(key, url);
    this.trim(new Set([key]));
    return { key, url };
  }
  trim(keep = new Set()) {
    for (const [key, url] of this.urls) {
      if (this.urls.size <= this.limit) break;
      if (!keep.has(key)) {
        URL.revokeObjectURL(url);
        this.urls.delete(key);
      }
    }
  }
  releaseExcept(keys = []) {
    const keep = new Set(keys);
    for (const [key, url] of this.urls)
      if (!keep.has(key)) {
        URL.revokeObjectURL(url);
        this.urls.delete(key);
      }
  }
  dispose() {
    this.generation++;
    this.releaseExcept();
  }
}
export async function thumbnail(id) {
  const meta = await db.get("media", id);
  if (meta?.thumb) return meta.thumb;
  const original = await db.get("images", id);
  if (!original) return null;
  const scaled = await raster(original.blob, 160, 120);
  await db.put("media", { ...meta, thumb: scaled.blob });
  return scaled.blob;
}
