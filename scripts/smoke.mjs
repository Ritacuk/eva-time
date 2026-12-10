import { chromium } from "@playwright/test";
import { readFile } from "node:fs/promises";
const browser = await chromium.launch({ args: ["--no-sandbox"] });
const icon = await browser.newPage();
await icon.setContent(
  "<html><head></head><body>" +
    (await readFile("public/icon.svg", "utf8")) +
    "</body></html>",
);
for (const size of [192, 512]) {
  await icon.setViewportSize({ width: size, height: size });
  await icon.addStyleTag({
    content: `svg{width:${size}px;height:${size}px}body{margin:0}`,
  });
  await icon.screenshot({ path: `public/icon-${size}.png` });
}
await icon.close();
for (const [name, width, height] of [
  ["desktop", 1366, 768],
  ["portrait", 390, 844],
  ["landscape", 844, 390],
]) {
  const context = await browser.newContext({ viewport: { width, height } }),
    page = await context.newPage();
  page.on("pageerror", (e) => console.log("PAGE ERROR", e.message));
  page.on("console", (m) => {
    if (m.type() === "error") console.log("CONSOLE", m.text());
  });
  await page.goto("http://localhost:4173");
  await page.waitForTimeout(1000);
  await page.screenshot({ path: `docs/screenshots/chrono/eva-${name}.png` });
  console.log(
    name,
    await page.evaluate(() => ({
      engine: window.EVA?.snapshot(),
      scroll: document.documentElement.scrollWidth,
      width: innerWidth,
      panel: document.querySelector("#panel").getBoundingClientRect().toJSON(),
    })),
  );
  await page.locator("#themeSwitch").click();
  await page.screenshot({ path: `docs/screenshots/chrono/photo-${name}.png` });
  await page.locator("#editButton").click();
  await page.screenshot({ path: `docs/screenshots/chrono/edit-${name}.png` });
  await context.close();
}
await browser.close();
