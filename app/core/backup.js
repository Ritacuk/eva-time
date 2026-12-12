import * as db from "./db.js";
import { normalize, capture, activate } from "./scenes.js";
import { writeLocal } from "../storage.js";
import { validPattern } from "./format.js";
import { APP_VERSION } from "../version.js";
const MAGIC = new TextEncoder().encode("EVACHRONOBACKUP2\n");
const LIMIT = 512 * 1024 * 1024,
  HEADER_LIMIT = 1024 * 1024;
const id = (value) =>
  typeof value === "string" && /^[a-zA-Z0-9_-]{1,100}$/.test(value);
async function digest(blob) {
  if (!crypto.subtle)
    throw Error("备份需要 HTTPS、localhost 或本地应用安全环境");
  return Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", await blob.arrayBuffer()),
    ),
    (v) => v.toString(16).padStart(2, "0"),
  ).join("");
}
export async function exportBackup(settings, timer) {
  capture(settings);
  const files = [],
    parts = [];
  for (const kind of ["images", "fonts"])
    for (const record of await db.all(kind)) {
      const blob = record.blob;
      if (!(blob instanceof Blob))
        throw Error("存在无法读取的文件，请先修复或删除");
      files.push({
        kind,
        id: record.id,
        name: record.name,
        type: blob.type,
        size: blob.size,
        sha256: await digest(blob),
      });
      parts.push(blob);
    }
  const header = new TextEncoder().encode(
    JSON.stringify({
      format: "EVA Chrono",
      version: 2,
      appVersion: APP_VERSION,
      settings,
      timer,
      files,
    }),
  );
  if (
    header.length > HEADER_LIMIT ||
    parts.reduce((n, p) => n + p.size, 0) > LIMIT
  )
    throw Error("备份超过本地导入上限（512 MB）");
  const length = new Uint8Array(4);
  new DataView(length.buffer).setUint32(0, header.length, true);
  return new Blob([MAGIC, length, header, ...parts], {
    type: "application/x-eva-chrono-backup",
  });
}
export function validateSettings(input) {
  if (
    !input ||
    input.version !== 2 ||
    !Array.isArray(input.scenes) ||
    !input.scenes.length ||
    input.scenes.length > 200
  )
    throw Error("备份配置版本或场景结构无效");
  const ids = new Set();
  for (const scene of input.scenes) {
    if (
      !id(scene.id) ||
      ids.has(scene.id) ||
      (scene.imageId !== null && !id(scene.imageId)) ||
      !scene.background ||
      !scene.text ||
      !scene.layouts
    )
      throw Error("场景标识或样式无效");
    ids.add(scene.id);
    if (scene.date?.preset === "custom" && !validPattern(scene.date.pattern))
      throw Error("日期模板无效");
    for (const l of Object.values(scene.layouts)) {
      if (
        !l ||
        !Number.isFinite(l.x) ||
        !Number.isFinite(l.y) ||
        !Number.isFinite(l.scale) ||
        l.x < 0 ||
        l.x > 1 ||
        l.y < 0 ||
        l.y > 1 ||
        l.scale <= 0 ||
        l.scale > 5
      )
        throw Error("时间框位置无效");
    }
    for (const [o, k] of [
      [scene.background, "color"],
      [scene.text, "color"],
      [scene.text, "boxColor"],
      [scene.text, "strokeColor"],
      [scene.date || {}, "color"],
    ])
      if (o[k] !== undefined && !/^#[0-9a-f]{6}$/i.test(o[k]))
        throw Error("备份颜色无效");
  }
  if (!ids.has(input.activeScene)) throw Error("当前场景无效");
  return normalize(input);
}
export async function inspectBackup(file) {
  if (
    !(file instanceof Blob) ||
    file.size > LIMIT + HEADER_LIMIT ||
    file.size < MAGIC.length + 4
  )
    throw Error("备份文件过大或不完整");
  const prefix = new Uint8Array(
    await file.slice(0, MAGIC.length + 4).arrayBuffer(),
  );
  if (MAGIC.some((b, i) => prefix[i] !== b))
    throw Error("不是支持的 EVA Chrono 备份格式");
  const size = new DataView(prefix.buffer).getUint32(MAGIC.length, true);
  if (size > HEADER_LIMIT || size < 2) throw Error("备份头损坏");
  let data;
  try {
    data = JSON.parse(
      await file.slice(MAGIC.length + 4, MAGIC.length + 4 + size).text(),
    );
  } catch {
    throw Error("备份清单无法读取");
  }
  if (
    data.format !== "EVA Chrono" ||
    data.version !== 2 ||
    !Array.isArray(data.files) ||
    data.files.length > 400
  )
    throw Error("不支持此备份版本");
  const settings = validateSettings(data.settings);
  let offset = MAGIC.length + 4 + size,
    fontBytes = 0;
  const images = [],
    fonts = [],
    media = [],
    keys = new Set();
  for (const item of data.files) {
    if (
      !["images", "fonts"].includes(item.kind) ||
      !id(item.id) ||
      !Number.isInteger(item.size) ||
      item.size <= 0 ||
      item.size > 30 * 1024 * 1024 ||
      keys.has(item.kind + item.id) ||
      typeof item.name !== "string" ||
      item.name.length > 256
    )
      throw Error("备份文件条目无效");
    keys.add(item.kind + item.id);
    if (offset + item.size > file.size) throw Error("备份内容截断");
    const blob = file.slice(offset, offset + item.size, item.type);
    offset += item.size;
    if ((await digest(blob)) !== item.sha256)
      throw Error("备份校验失败，原数据未改变");
    if (item.kind === "images") {
      if (!/^image\/(jpeg|png|webp|gif|avif|bmp)$/i.test(item.type))
        throw Error("图片类型无效");
      const bitmap = await createImageBitmap(blob);
      bitmap.close();
      images.push({ id: item.id, name: item.name, blob });
      media.push({
        id: item.id,
        name: item.name,
        size: item.size,
        mime: item.type,
      });
    } else {
      fontBytes += item.size;
      if (item.size > 10 * 1024 * 1024 || fontBytes > 32 * 1024 * 1024)
        throw Error("字体容量超过限制");
      await new FontFace("eva-backup-check", await blob.arrayBuffer()).load();
      fonts.push({
        id: item.id,
        name: item.name,
        size: item.size,
        mime: item.type,
        hash: item.sha256,
        blob,
      });
    }
  }
  if (offset !== file.size) throw Error("备份长度异常");
  for (const scene of settings.scenes) {
    if (scene.imageId && !keys.has("images" + scene.imageId))
      throw Error("场景图片文件缺失");
    for (const font of [scene.text.font, scene.date?.font])
      if (font?.startsWith("font-") && !keys.has("fonts" + font))
        throw Error("场景字体文件缺失");
  }
  activate(settings, settings.activeScene);
  return { settings, images, fonts, media, timer: data.timer };
}
export async function importBackup(file) {
  const data = await inspectBackup(file);
  await db.replaceAll(data);
  writeLocal("eva-chrono-settings", data.settings);
  return data;
}
