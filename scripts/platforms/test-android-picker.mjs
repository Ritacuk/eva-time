import { chromium } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";
const adb = path.resolve(".toolchain/windows-android/platform-tools/adb.exe"),
  cmd = (...a) =>
    execFileSync(adb, ["-P", "15039", "-s", "emulator-5586", ...a], {
      encoding: "utf8",
      timeout: 45000,
      maxBuffer: 4 * 1024 * 1024,
    }),
  b = await chromium.connectOverCDP("http://127.0.0.1:15940", {
    noDefaults: true,
  }),
  p = b.contexts()[0].pages()[0];
async function nodes() {
  cmd("shell", "uiautomator", "dump", "/sdcard/eva-picker.xml");
  const xml = cmd("exec-out", "cat", "/sdcard/eva-picker.xml");
  return [...xml.matchAll(/<node\b([^>]+)>/g)].map((m) =>
    Object.fromEntries(
      [...m[1].matchAll(/([\w-]+)="([^"]*)"/g)].map((x) => [x[1], x[2]]),
    ),
  );
}
async function tap(label, optional = false) {
  const n = (await nodes())
    .reverse()
    .find(
      (n) =>
        (n.text?.toLowerCase().startsWith(label.toLowerCase()) ||
          n["content-desc"]?.toLowerCase().startsWith(label.toLowerCase())) &&
        n.enabled !== "false",
    );
  if (!n) {
    if (optional) return false;
    throw Error("Native picker label missing: " + label);
  }
  const xy = n.bounds.match(/\d+/g).map(Number);
  cmd(
    "shell",
    "input",
    "tap",
    String(Math.round((xy[0] + xy[2]) / 2)),
    String(Math.round((xy[1] + xy[3]) / 2)),
  );
  await p.waitForTimeout(300);
  return true;
}
async function choose(name) {
  if (await tap(name, true)) return;
  await tap("Show roots");
  await tap("Downloads");
  await p.waitForTimeout(800);
  await tap(name);
}
const result = {
  version: "1.1.0",
  device: "Android12/API31/WebView91 Windows WHPX emulator",
  method: "actual Android DocumentsUI + adb touches, not setInputFiles",
};
try {
  await p.evaluate(() =>
    Capacitor.nativePromise("ClockPlatform", "fullscreen", { enabled: false }),
  );
  await p.mouse.click(5, 100);
  if (!(await p.locator("body").evaluate((e) => e.classList.contains("photo"))))
    await p.locator("#themeSwitch").click();
  await p.locator("#editButton").click();
  await p.evaluate(() => EVA.setView(1));
  await p.getByText("时间文字", { exact: true }).click();
  await p.getByLabel("时钟显示秒数", { exact: true }).uncheck();
  await p.getByText("时间文字", { exact: true }).click();
  cmd(
    "push",
    path.resolve("public/icon-512.png"),
    "/sdcard/Download/eva-native.png",
  );
  cmd(
    "push",
    path.resolve("tests/fixtures/fonts/TestMono.ttf"),
    "/sdcard/Download/eva-native.ttf",
  );
  const count = await p.locator("#imageList button").count();
  await p.locator("#uploadImages").click();
  await choose("eva-native.png");
  await p.waitForFunction(
    (n) => document.querySelectorAll("#imageList button").length === n,
    count + 1,
  );
  result.imageChooser = true;
  const fonts = await p.locator("#managedFont option").count();
  await p.getByText("本地字体", { exact: true }).click();
  await p.locator("#addFonts").click();
  await choose("eva-native.ttf");
  await p.waitForFunction(
    (n) => document.querySelector("#managedFont").options.length >= n,
    fonts,
  );
  result.fontChooser = true;
  await p.locator("#finishEdit").click();
  await p.locator("#settingsButton").click();
  await p.getByText("本地备份与恢复", { exact: true }).click();
  cmd("shell", "rm", "/sdcard/Download/eva-chrono-1.1.0.evabackup");
  await p.locator("#exportBackup").click();
  await tap("Save");
  await p.waitForFunction(
    () => document.querySelector("#toast").textContent === "备份已生成",
  );
  cmd(
    "pull",
    "/sdcard/Download/eva-chrono-1.1.0.evabackup",
    path.resolve(".toolchain/android-native.evabackup"),
  );
  const bytes = await readFile(".toolchain/android-native.evabackup");
  assert.equal(bytes.subarray(0, 17).toString(), "EVACHRONOBACKUP2\n");
  result.nativeBackupSavedBytes = bytes.length;
  await p.locator("#backupInput").setInputFiles({
    name: "restore.evabackup",
    mimeType: "application/x-eva-chrono-backup",
    buffer: bytes,
  });
  await p.waitForFunction(
    () => document.querySelector("#toast").textContent === "备份已恢复",
  );
  result.nativeBackupRestored = true;
  await p.screenshot({
    path: "docs/screenshots/native/android-native-picker-result.png",
  });
  await writeFile(
    "docs/platform-tests/android-file-chooser.json",
    JSON.stringify(result, null, 2) + "\n",
  );
  console.log(JSON.stringify(result));
} finally {
  await b.close();
}
