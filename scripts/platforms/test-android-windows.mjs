// Run using portable Windows node.exe: the device is hosted by Windows WHPX.
import { chromium } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";
const adb = path.resolve(".toolchain/windows-android/platform-tools/adb.exe"),
  serial = "emulator-5586";
const cmd = (...args) =>
  execFileSync(adb, ["-P", "15039", "-s", serial, ...args], {
    encoding: "utf8",
    timeout: 45000,
    maxBuffer: 4 * 1024 * 1024,
  });
const pid = cmd("shell", "pidof", "app.eva.chrono").trim();
cmd("forward", "tcp:15940", "localabstract:webview_devtools_remote_" + pid);
const browser = await chromium.connectOverCDP("http://127.0.0.1:15940", {
    timeout: 30000,
    noDefaults: true,
  }),
  page = browser.contexts()[0].pages()[0],
  errors = [];
page.on("pageerror", (e) => errors.push(e.message));
try {
  await page.waitForFunction(() => window.chronoReady, null, {
    timeout: 30000,
  });
  await page.mouse.click(5, 100);
  const report = {
    version: "1.1.0",
    release: await page.evaluate(() => chronoVersion.release),
    device: "Android12 API31 AOSP x86_64, Windows WHPX emulator",
    webview: await page.evaluate(() => navigator.userAgent),
    debuggable: true,
    networkPermission: false,
    fileInputMethod: "real WebView File buffers; OS chooser not automated",
    ready: true,
  };
  if (await page.locator("#finishEdit").isVisible())
    await page.locator("#finishEdit").click();
  await page.locator("#settingsButton").click();
  await page.getByText("本地设置", { exact: true }).click();
  await page.locator("#resetSettings").click();
  await page.waitForFunction(
    () =>
      document.querySelector("#drawer").hidden &&
      !document.body.classList.contains("photo"),
  );
  await page.evaluate(() =>
    Capacitor.nativePromise("ClockPlatform", "fullscreen", { enabled: false }),
  );
  await page.waitForFunction(() => innerWidth > innerHeight);

  if (await page.locator("body").evaluate((e) => e.classList.contains("photo")))
    await page.locator("#themeSwitch").click();
  await page.evaluate(() => {
    EVA.setDuration(599000);
    EVA.restart();
  });
  await page.waitForFunction(() => EVA.snapshot().phase === "running");
  const deadline = await page.evaluate(() => EVA.snapshot().endTime);
  report.evaLandscape = await page.evaluate(() => innerWidth > innerHeight);
  assert(report.evaLandscape);
  await page.screenshot({
    path: "docs/screenshots/native/android-debug-countdown.png",
  });
  await page.locator("#themeSwitch").click();
  cmd("shell", "settings", "put", "system", "accelerometer_rotation", "0");
  cmd("shell", "settings", "put", "system", "user_rotation", "1");
  cmd("shell", "settings", "put", "system", "user_rotation", "0");
  await page.waitForFunction(() => innerHeight > innerWidth);
  report.picturePortrait = true;
  await page.locator("#editButton").click();
  await page.locator("#imageInput").setInputFiles(
    await Promise.all(
      ["public/icon-512.png", "tests/fixtures/wallpaper.png"].map(
        async (f) => ({
          name: path.basename(f),
          mimeType: "image/png",
          buffer: await readFile(f),
        }),
      ),
    ),
  );
  await page.waitForFunction(
    () =>
      document.querySelectorAll("#imageList button").length === 2 &&
      !document.querySelector("#wallpaper").hidden,
  );
  await page.locator("#fontInput").setInputFiles({
    name: "LocalMono.woff2",
    mimeType: "font/woff2",
    buffer: await readFile("tests/fixtures/fonts/TestMono.woff2"),
  });
  await page.waitForFunction(
    () => document.querySelector("#managedFont")?.options.length === 1,
  );
  const font = await page
    .locator("#managedFont option")
    .first()
    .getAttribute("value");
  await page.getByText("时间文字", { exact: true }).click();
  await page.getByLabel("字体系列", { exact: true }).selectOption(font);
  await page.waitForFunction(() =>
    document.querySelector("#timeBox").style.fontFamily.includes("eva-local"),
  );
  await page.getByText("日期样式", { exact: true }).click();
  await page.getByLabel("日期预设", { exact: true }).selectOption("compact");
  await page.locator("#closeDrawer").click();
  const before = await page.locator("#timeBox").boundingBox();
  const x = Math.round(before.x + before.width / 2),
    y = Math.round(before.y + before.height / 2);
  cmd(
    "shell",
    "input",
    "swipe",
    String(x),
    String(y + 24),
    String(x),
    String(y - 36 + 24),
    "450",
  );
  await page.waitForTimeout(250);
  const after = await page.locator("#timeBox").boundingBox();
  report.nativeTouchMethod =
    "adb input swipe through Android touch input (24px status bar on fixed 480x800/mdpi test device)";
  report.touchBoxes = { before, after };
  report.nativeTouchDragged = after.y < before.y - 10;
  assert(report.nativeTouchDragged);

  await page.locator("#finishEdit").click();
  assert.equal(await page.evaluate(() => EVA.snapshot().endTime), deadline);
  report.sharedCountdown = true;
  await page.locator("#settingsButton").click();
  const care = page.getByText("屏幕保护", { exact: true });
  if (!(await care.evaluate((e) => e.parentElement.open))) await care.click();
  await page.getByLabel("请求保持屏幕常亮", { exact: true }).check();
  const windows = cmd("shell", "dumpsys", "window", "windows");
  report.keepAwakeFlagPresent = windows.includes("KEEP_SCREEN_ON");
  report.keepAwakeEvidence = windows
    .split("\n")
    .filter((l) => l.includes("KEEP_SCREEN_ON"))
    .map((l) => l.trim());
  assert(report.keepAwakeFlagPresent);
  await page.locator("#closeDrawer").click();
  const height = await page.evaluate(() => innerHeight);
  await page.locator("#fullscreenButton").click();
  await page.waitForTimeout(600);
  report.fullscreenHeight = {
    before: height,
    after: await page.evaluate(() => innerHeight),
  };
  console.log("Fullscreen bounds", report.fullscreenHeight);
  assert(report.fullscreenHeight.after > height);
  const confirmed =
    cmd(
      "shell",
      "settings",
      "get",
      "secure",
      "immersive_mode_confirmations",
    ).trim() === "confirmed";
  if (!confirmed) cmd("shell", "uiautomator", "dump", "/sdcard/eva-guide.xml");
  const guide = confirmed
    ? ""
    : cmd("exec-out", "cat", "/sdcard/eva-guide.xml");
  const gotIt = guide.match(
    /<node[^>]*text="GOT IT"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/i,
  );
  report.fullscreenSystemGuideDismissed = !!gotIt;
  if (gotIt) {
    cmd(
      "shell",
      "input",
      "tap",
      String(Math.round((Number(gotIt[1]) + Number(gotIt[3])) / 2)),
      String(Math.round((Number(gotIt[2]) + Number(gotIt[4])) / 2)),
    );
  }
  await page.screenshot({
    path: "docs/screenshots/native/android-fullscreen-photo.png",
  });
  await page.reload();
  await page.waitForFunction(() => window.chronoReady);
  await page.waitForFunction(
    () => !document.querySelector("#wallpaper").hidden,
  );
  report.reloadRetainsImage = true;
  report.reloadRetainsFont = await page
    .locator("#timeBox")
    .evaluate((e) => e.style.fontFamily.includes("eva-local"));
  assert(report.reloadRetainsFont);
  cmd("shell", "input", "keyevent", "4");
  await page.waitForFunction(() => !document.body.classList.contains("photo"));
  report.backReturnsEva = true;
  await page.waitForFunction(() => innerWidth > innerHeight);
  report.backRestoresLandscape = true;
  await page.evaluate(() => EVA.setView(1));
  await page.screenshot({
    path: "docs/screenshots/native/android-debug-restored-eva.png",
  });
  report.cssIndividualTranslate = await page.evaluate(() =>
    CSS.supports("translate", "1px"),
  );
  report.driftTransformFallback = await page
    .locator("#evaView")
    .evaluate((e) => getComputedStyle(e).transform);
  report.errors = errors;
  assert.equal(errors.length, 0);
  await mkdir("docs/platform-tests", { recursive: true });
  await writeFile(
    "docs/platform-tests/android-webview.json",
    JSON.stringify(report, null, 2) + "\n",
  );
  console.log(JSON.stringify(report));
} finally {
  await browser.close();
}
