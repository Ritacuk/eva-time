// A new database preserves the entire 1.0 database as a rollback copy.
const STORES = ["images", "media", "fonts", "cache", "state"];
let promise;
export function database() {
  if (!promise)
    promise = new Promise((resolve, reject) => {
      const r = indexedDB.open("eva-chrono-v2", 1);
      r.onupgradeneeded = () => {
        for (const name of STORES)
          r.result.createObjectStore(name, { keyPath: "id" });
      };
      r.onsuccess = () => {
        r.result.onversionchange = () => r.result.close();
        resolve(r.result);
      };
      r.onerror = () => reject(r.error);
      r.onblocked = () => reject(Error("请关闭其他 EVA Chrono 窗口后重试"));
    });
  return promise;
}
export async function transaction(names, mode, work) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(names, mode);
    let value;
    try {
      value = work(
        Object.fromEntries(names.map((n) => [n, tx.objectStore(n)])),
      );
    } catch (e) {
      tx.abort();
      reject(e);
      return;
    }
    tx.oncomplete = () => resolve(value);
    tx.onabort = tx.onerror = () =>
      reject(tx.error || Error("本地存储事务失败"));
  });
}
export async function get(store, id) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const r = db.transaction(store).objectStore(store).get(id);
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
export const put = (store, value) =>
  transaction([store], "readwrite", (s) => s[store].put(value));
export const remove = (store, id) =>
  transaction([store], "readwrite", (s) => s[store].delete(id));
export async function all(store) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const r = db.transaction(store).objectStore(store).getAll();
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
export async function legacyImages() {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open("eva-chrono", 1);
    r.onupgradeneeded = () =>
      r.result.createObjectStore("images", { keyPath: "id" });
    r.onerror = () => reject(r.error);
    r.onsuccess = () => {
      const db = r.result;
      if (!db.objectStoreNames.contains("images")) {
        db.close();
        resolve([]);
        return;
      }
      const request = db.transaction("images").objectStore("images").getAll();
      request.onsuccess = () => {
        db.close();
        resolve(request.result);
      };
      request.onerror = () => {
        db.close();
        reject(request.error);
      };
    };
  });
}
export async function replaceAll({
  settings,
  images = [],
  media = [],
  fonts = [],
}) {
  await transaction(STORES, "readwrite", (s) => {
    for (const name of STORES) s[name].clear();
    for (const item of images) s.images.put(item);
    for (const item of media) s.media.put(item);
    for (const item of fonts) s.fonts.put(item);
    s.state.put({ id: "settings", value: settings });
  });
}
