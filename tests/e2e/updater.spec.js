import { test, expect } from "@playwright/test";

test("updater stays strictly offline by default and handles up-to-date, update-available (XSS-safe), dismiss, and network error", async ({
  page,
}) => {
  const externalHits = [];
  await page.route("https://**/*", (route) => {
    externalHits.push(route.request().url());
    route.abort("internetdisconnected");
  });

  await page.goto("/");
  await page.waitForFunction(() => window.chronoReady);
  await page.waitForTimeout(500);
  // Auto-check is OFF by default -> zero external network requests
  expect(externalHits.length).toBe(0);

  await page.locator("#settingsButton").click();
  await expect(page.locator("#drawer")).toBeVisible();
  await page.locator("#aboutUpdateSection summary").click();
  expect(await page.locator("#autoUpdateCheck").isChecked()).toBe(false);

  // 1. Network failure must NOT say up-to-date
  await page.locator("#checkUpdateBtn").click();
  await expect(page.locator("#updateStatusBox")).toBeVisible();
  await expect(page.locator("#updateStatusBox")).toContainText(
    "暂时无法连接更新服务器",
  );
  await expect(page.locator("#updateStatusBox")).toContainText(
    "本地功能不受影响",
  );

  // 2. Mock up-to-date (v0.0.2)
  await page.unroute("https://**/*");
  await page.route("https://**/*", (route) => {
    const url = route.request().url();
    if (url.includes("api.github.com")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          tag_name: "v0.0.2",
          html_url: "https://github.com/RiSASic/eva-time/releases/tag/v0.0.2",
          body: "Current release",
          published_at: "2026-12-12T10:00:00Z",
          assets: [],
        }),
      });
    }
    return route.fulfill({ status: 404, body: "{}" });
  });
  await page.locator("#checkUpdateBtn").click();
  await expect(page.locator("#updateStatusBox")).toContainText(
    "当前已是最新版本",
  );

  // 3. Mock newer version v0.0.3 with XSS payload in release notes -> must render safely as text!
  await page.unroute("https://**/*");
  await page.route("https://**/*", (route) => {
    const url = route.request().url();
    if (url.includes("api.github.com")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          tag_name: "v0.0.3",
          html_url: "https://github.com/RiSASic/eva-time/releases/tag/v0.0.3",
          body: "<img src=x onerror=\"window.__xss=1\"> 新特性说明",
          published_at: "2026-12-20T10:00:00Z",
          assets: [],
        }),
      });
    }
    return route.fulfill({ status: 404, body: "{}" });
  });
  await page.locator("#checkUpdateBtn").click();
  await expect(page.locator("#updateStatusBox")).toContainText(
    "发现新版本 v0.0.3",
  );
  expect(await page.evaluate(() => !!window.__xss)).toBe(false);
  await expect(page.locator("#settingsButton")).toHaveClass(/has-update/);

  // Dismiss ("稍后提醒") hides card and clears badge
  await page.getByRole("button", { name: "稍后提醒" }).click();
  await expect(page.locator("#updateStatusBox")).toBeHidden();
  await expect(page.locator("#settingsButton")).not.toHaveClass(/has-update/);

  // Auto-check toggle persists across reload
  await page.locator("#autoUpdateCheck").check();
  await page.locator("#doneDrawer").click();
  await page.reload();
  await page.waitForFunction(() => window.chronoReady);
  expect(await page.evaluate(() => window.EVA_UPDATER.getAutoCheckEnabled())).toBe(
    true,
  );
});
