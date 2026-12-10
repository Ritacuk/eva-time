import { test, expect } from "@playwright/test";
test("mobile EVA requests landscape without changing deadline; portrait offers pictures and original wide armor returns after rotation", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  await page.goto("/");
  await page.waitForFunction(() => window.chronoReady);
  await expect(page.locator("#rotateNotice")).toBeVisible();
  await page.evaluate(() => {
    EVA.setDuration(300000);
    EVA.restart();
  });
  await page.waitForTimeout(1250);
  const deadline = await page.evaluate(() => EVA.snapshot().endTime);
  await page.locator("#portraitPhoto").click();
  await expect(page.locator("#photoView")).toBeVisible();
  await expect(page.locator("#rotateNotice")).toBeHidden();
  expect(await page.evaluate(() => EVA.snapshot().endTime)).toBe(deadline);
  await page.locator("#themeSwitch").click();
  await expect(page.locator("#rotateNotice")).toBeVisible();
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.locator("#rotateNotice")).toBeHidden();
  expect(
    await page
      .locator("body")
      .evaluate((e) => e.classList.contains("portrait")),
  ).toBe(false);
  expect(await page.evaluate(() => EVA.snapshot().endTime)).toBe(deadline);
  const box = await page.locator("#panel").boundingBox();
  expect(box.width / box.height).toBeCloseTo(1300 / 600, 1);
  await page.locator("#clockHot").press("Enter");
  expect(await page.evaluate(() => EVA.snapshot().viewMode)).toBe(1);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator("#rotateNotice")).toBeVisible();
  await page.locator("#portraitPhoto").click();
  await page.locator("#editButton").click();
  await expect(page.locator("#drawer")).toBeVisible();
  await context.close();
});
