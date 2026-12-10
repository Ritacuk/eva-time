import { chromium } from "@playwright/test";
import { writeFile } from "node:fs/promises";
const browser = await chromium.launch({ args: ["--no-sandbox"] });
const fixture = await browser.newPage({
  viewport: { width: 1600, height: 1000 },
});
await fixture.setContent(
  "<html><head><style>*{margin:0}body{height:100vh;background:linear-gradient(155deg,#192c3c 0%,#3a4d54 37%,#92796b 70%,#bd9d79 100%)}</style></head><body></body></html>",
);
await fixture.screenshot({ path: "tests/fixtures/wallpaper.png" });
await fixture.close();
for (const [name, width, height] of [
  ["desktop", 1366, 768],
  ["portrait", 390, 844],
  ["landscape", 844, 390],
]) {
  const context = await browser.newContext({
      viewport: { width, height },
      isMobile: width < 900,
      hasTouch: width < 900,
      timezoneId: "Asia/Shanghai",
    }),
    page = await context.newPage();
  await page.goto(process.env.EVA_GALLERY_URL || "http://localhost:4173");
  await page.waitForFunction(() => window.EVA?.snapshot().powered);
  await page.evaluate(() => window.EVA.setView(1));
  await page.waitForTimeout(1000);
  await page.screenshot({ path: `docs/screenshots/chrono/eva-${name}.png` });
  if (name === "portrait") {
    await page.locator("#themeSwitch").click();
    await page.locator("#editButton").click();
    await page
      .locator("#imageInput")
      .setInputFiles("tests/fixtures/wallpaper.png");
    await page.waitForFunction(
      () => !document.querySelector("#wallpaper").hidden,
    );
    await page.getByText("时间文字", { exact: true }).click();
    await page.getByLabel("时钟显示秒数", { exact: true }).uncheck();
    await page.locator("#closeDrawer").click();
    await page.screenshot({
      path: "docs/screenshots/chrono/photo-edit-handles.png",
    });
    await page.locator("#propertiesButton").click();
    await page.screenshot({ path: "docs/screenshots/chrono/photo-editor.png" });
    await page.locator("#finishEdit").click();
    await page.waitForTimeout(5600);
    await page.screenshot({
      path: "docs/screenshots/chrono/photo-display.png",
    });
    await page.locator("#photoView").click({ position: { x: 12, y: 160 } });
    await page.locator("#settingsButton").click();
    await page.screenshot({ path: "docs/screenshots/chrono/settings.png" });
  }
  if (name === "desktop") {
    await page.evaluate(() => {
      window.EVA.setDuration(6000);
      window.EVA.restart();
    });
    await page.waitForTimeout(1300);
    await page.screenshot({ path: "docs/screenshots/chrono/eva-danger.png" });
  }
  await context.close();
}
await browser.close();
console.log(
  "Gallery captured (native local test gradient, no bundled default wallpaper).",
);
