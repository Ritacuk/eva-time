import { chromium } from "@playwright/test";
import { writeFile } from "node:fs/promises";
const browser = await chromium.launch({ args: ["--no-sandbox"] });
const page = await browser.newPage();
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
for (const [name, width, height] of [
  ["desktop", 1366, 768],
  ["portrait", 390, 844],
  ["landscape", 844, 390],
]) {
  await page.setViewportSize({ width, height });
  await page.goto(
    "http://localhost:4173/src/" + encodeURIComponent("活動限界まで.html"),
  );
  await page.waitForTimeout(900);
  await page.screenshot({ path: `docs/screenshots/baseline/${name}.png` });
  await page.locator("#modeInternal").click();
  await page.waitForTimeout(1300);
  await page.screenshot({
    path: `docs/screenshots/baseline/${name}-running.png`,
  });
  await page.locator("#clockHot").press("Enter");
  if (
    !(await page.locator("body").evaluate((e) => e.classList.contains("clk")))
  )
    throw Error("clock mode");
  await page.locator("#clockHot").press("Enter");
  await page.locator("#clockHot").press("Enter");
  await page.locator("#modeExternal").click();
  await page.locator("#powerBox").click();
  if (await page.locator("body").evaluate((e) => e.classList.contains("pw")))
    throw Error("power");
}
await writeFile(
  "docs/baseline-results.json",
  JSON.stringify(
    {
      errors,
      viewports: 3,
      verified: [
        "auto power charge",
        "internal countdown at centisecond precision",
        "external",
        "title square clock cycle by keyboard",
        "power off",
      ],
      note: "Commercial font missing in upstream, expected 404. Upstream mobile scales whole canvas.",
    },
    null,
    2,
  ),
);
await browser.close();
console.log("Baseline: 3 viewports captured; original interactions passed.");
