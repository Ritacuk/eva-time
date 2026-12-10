import { chromium } from "@playwright/test";
import { mkdir } from "node:fs/promises";
await mkdir("docs/screenshots/1.1.0", { recursive: true });
const browser = await chromium.launch({ args: ["--no-sandbox"] }),
  page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    timezoneId: "Asia/Shanghai",
  });
await page.goto(process.env.EVA_GALLERY_URL || "http://localhost:4184");
await page.waitForFunction(() => window.chronoReady);
await page.locator("#themeSwitch").click();
await page.locator("#editButton").click();
await page
  .locator("#imageInput")
  .setInputFiles(["tests/fixtures/wallpaper.png", "public/icon-512.png"]);
await page.screenshot({ path: "docs/screenshots/1.1.0/scenes.png" });
await page
  .locator("#fontInput")
  .setInputFiles("tests/fixtures/fonts/TestMono.woff2");
await page.waitForFunction(
  () => document.querySelector("#managedFont")?.options.length === 1,
);
await page.getByText("本地字体", { exact: true }).scrollIntoViewIfNeeded();
await page.screenshot({ path: "docs/screenshots/1.1.0/fonts.png" });
await page.getByText("日期样式", { exact: true }).click();
await page.getByLabel("日期预设", { exact: true }).selectOption("compact");
await page.getByText("日期样式", { exact: true }).scrollIntoViewIfNeeded();
await page.screenshot({ path: "docs/screenshots/1.1.0/date.png" });
await page.locator("#finishEdit").click();
await page.waitForTimeout(5500);
await page.screenshot({ path: "docs/screenshots/1.1.0/display.png" });
await browser.close();
