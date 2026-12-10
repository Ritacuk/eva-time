import { chromium } from "@playwright/test";
import { writeFile } from "node:fs/promises";
const browser = await chromium.launch({ args: ["--no-sandbox"] });
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  timezoneId: "Asia/Shanghai",
});
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.goto(process.env.EVA_GALLERY_URL || "http://localhost:4174");
await page.waitForFunction(() => window.EVA?.snapshot().powered);
await page.evaluate(() => window.EVA.setView(1));
await page.locator("#themeSwitch").click();
await page.locator("#editButton").click();
await page.locator("#finishEdit").click();
const cdp = await page.context().newCDPSession(page);
await cdp.send("Performance.enable");
const started = Date.now(),
  samples = [];
for (let index = 0; index <= 6; index++) {
  if (index) await page.waitForTimeout(10000);
  if (index === 3) {
    await page.locator("#photoView").click({ position: { x: 8, y: 150 } });
    await page.locator("#themeSwitch").click();
  }
  await cdp.send("HeapProfiler.collectGarbage");
  const metrics = Object.fromEntries(
    (await cdp.send("Performance.getMetrics")).metrics.map((m) => [
      m.name,
      m.value,
    ]),
  );
  samples.push({
    seconds: (Date.now() - started) / 1000,
    mode: index < 3 ? "photo" : "eva",
    dom: await cdp.send("Memory.getDOMCounters"),
    heap: await cdp.send("Runtime.getHeapUsage"),
    taskSeconds: metrics.TaskDuration,
    scriptSeconds: metrics.ScriptDuration,
  });
}
const result = {
  date: "2026-10-30",
  browser: await browser.version(),
  actualDurationSeconds: (Date.now() - started) / 1000,
  samples,
  errors,
  note: "Real 60-second headless idle sample; not an OLED hardware, battery, GPU or multi-day physical test.",
};
await writeFile(
  "docs/soak-results.json",
  JSON.stringify(result, null, 2) + "\n",
);
await browser.close();
console.log(JSON.stringify(result));
