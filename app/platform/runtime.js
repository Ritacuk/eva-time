export const isAndroid = () =>
  !!window.Capacitor?.isNativePlatform?.() &&
  window.Capacitor.getPlatform() === "android";
export const isDesktop = () => !!window.__TAURI_INTERNALS__;
const android = (method, options = {}) =>
  window.Capacitor.nativePromise("ClockPlatform", method, options);
const desktop = (command, options = {}) =>
  window.__TAURI__.core.invoke(command, options);
export async function windowAction(action, value) {
  if (isDesktop()) return desktop("window_action", { action, value });
}
export async function toggleFullscreen() {
  if (isAndroid()) {
    await android("fullscreen");
  } else if (isDesktop()) await windowAction("fullscreen");
  else if (document.fullscreenElement) await document.exitFullscreen();
  else if (document.documentElement.requestFullscreen)
    await document.documentElement.requestFullscreen();
  else throw Error("此浏览器不支持网页全屏，可从主屏幕打开 PWA。");
}
export async function keepScreenOn(enabled) {
  if (isAndroid()) {
    await android("keepAwake", { enabled });
    return { release: () => android("keepAwake", { enabled: false }) };
  }
  if (!enabled) return null;
  if (navigator.wakeLock) return navigator.wakeLock.request("screen");
  if (isDesktop())
    throw Error("桌面系统可能自动休眠，请在系统电源设置中保持亮屏");
  throw Error("此浏览器不支持保持常亮。");
}
export async function downloadLocal(blob, name) {
  if (!isAndroid() && !isDesktop()) {
    const url = URL.createObjectURL(blob),
      a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    return;
  }
  if (isAndroid()) await android("beginBackup", { name });
  else await desktop("begin_backup", { name });
  try {
    for (let offset = 0; offset < blob.size; offset += 512 * 1024) {
      const bytes = new Uint8Array(
        await blob.slice(offset, offset + 512 * 1024).arrayBuffer(),
      );
      let binary = "";
      for (let i = 0; i < bytes.length; i += 8192)
        binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
      const data = btoa(binary);
      if (isAndroid()) await android("writeBackup", { data });
      else await desktop("write_backup", { data });
    }
  } finally {
    if (isAndroid()) await android("finishBackup");
    else await desktop("finish_backup");
  }
}
export async function exitApp() {
  if (isAndroid()) await android("exit");
  else if (isDesktop()) await windowAction("quit");
}
export async function nativeReady() {
  if (isDesktop()) await desktop("smoke_ready");
}
export async function startWindowDrag() {
  if (isDesktop()) await windowAction("drag");
}

export const windowPreferences = () => desktop("window_preferences");

export const isMobileDisplay = () =>
  isAndroid() ||
  (!isDesktop() &&
    (matchMedia("(pointer: coarse)").matches ||
      /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)));
export async function setDisplayOrientation(theme) {
  if (isAndroid())
    return android("orientation", { landscape: theme === "eva" });
  if (isDesktop()) return;
  if (theme === "photo") screen.orientation?.unlock?.();
  else if (document.fullscreenElement && screen.orientation?.lock)
    await screen.orientation.lock("landscape").catch(() => {});
}
export async function requestLandscape() {
  if (isAndroid()) return setDisplayOrientation("eva");
  if (!document.fullscreenElement && document.documentElement.requestFullscreen)
    await document.documentElement.requestFullscreen();
  if (!screen.orientation?.lock)
    throw Error("此浏览器不能锁定方向，请横放手机，或使用图片时钟。");
  await screen.orientation.lock("landscape");
}
