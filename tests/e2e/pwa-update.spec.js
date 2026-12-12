import { test, expect } from "@playwright/test";
import http from "node:http";
import { readFile } from "node:fs/promises";
import { runtimeFiles } from "../../scripts/build-common.mjs";
test("PWA waits for approval, saves edits and atomically switches complete immutable snapshots offline", async ({
  page,
  context,
}) => {
  const files = await runtimeFiles(),
    runtime = new Map(
      await Promise.all(files.map(async (f) => [f, await readFile(f)])),
    ),
    template = await readFile("scripts/sw-template.js", "utf8");
  let current = "a";
  const mime = (f) =>
    f.endsWith(".js")
      ? "text/javascript"
      : f.endsWith(".css")
        ? "text/css"
        : f.endsWith(".html")
          ? "text/html"
          : f.endsWith(".svg")
            ? "image/svg+xml"
            : f.endsWith(".png")
              ? "image/png"
              : f.endsWith(".woff2")
                ? "font/woff2"
                : "application/json";
  const index = (id) =>
    runtime
      .get("index.html")
      .toString()
      .replace(
        /(src|href)="((?:app|vendor|public)\/[^"#]+)"/g,
        `$1="./releases/${id}/$2"`,
      );
  const server = http.createServer((req, res) => {
    const path = new URL(req.url, "http://localhost").pathname;
    res.setHeader("Cache-Control", "no-store");
    let body, type;
    if (path === "/sw.js") {
      body = template
        .replace(
          "__CACHE__",
          JSON.stringify("eva-chrono-release-test-" + current),
        )
        .replace(
          "__ASSETS__",
          JSON.stringify([
            "./",
            "./index.html",
            "./manifest.webmanifest",
            ...files.map((f) => "./releases/" + current + "/" + f),
          ]),
        );
      type = "text/javascript";
    } else if (path === "/" || path === "/index.html") {
      body = index(current);
      type = "text/html";
    } else if (path === "/manifest.webmanifest") {
      body = runtime.get("manifest.webmanifest");
      type = "application/manifest+json";
    } else {
      const match = path.match(/^\/releases\/([ab])\/(.+)$/);
      if (match) {
        const [, id, f] = match;
        body =
          f === "app/version.js"
            ? runtime
                .get(f)
                .toString()
                .replace(
                  /export const RELEASE_ID\s*=\s*"[^"]*";/,
                  `export const RELEASE_ID = "test-${id}";`,
                )
            : runtime.get(f);
        type = mime(f);
      }
    }
    if (body === undefined) {
      res.writeHead(404);
      res.end();
      return;
    }
    res.setHeader("Content-Type", type);
    res.end(body);
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const origin = `http://127.0.0.1:${server.address().port}`;
  try {
    await page.goto(origin);
    await page.waitForFunction(
      () => window.chronoReady && navigator.serviceWorker.controller,
    );
    expect(await page.evaluate(() => chronoVersion.release)).toBe("test-a");
    await page.locator("#themeSwitch").click();
    await page.locator("#editButton").click();
    await page.getByText("时间文字", { exact: true }).click();
    await page.getByLabel("文字颜色", { exact: true }).evaluate((e) => {
      e.value = "#2288dd";
      e.dispatchEvent(new Event("input", { bubbles: true }));
    });
    current = "b";
    await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.getRegistration();
      await reg.update();
    });
    await expect(page.locator("#updateApp")).toBeVisible();
    expect(await page.evaluate(() => chronoVersion.release)).toBe("test-a");
    await page.reload();
    await page.waitForFunction(() => window.chronoReady);
    expect(await page.evaluate(() => chronoVersion.release)).toBe("test-a");
    await expect(page.locator("#updateApp")).toBeVisible();
    await context.setOffline(true);
    await page.locator("#updateApp").click();
    await page.waitForFunction(
      () => window.chronoReady && window.chronoVersion.release === "test-b",
    );
    expect(await page.locator("#timeBox").evaluate((e) => e.style.color)).toBe(
      "rgb(34, 136, 221)",
    );
    const modules = await page.evaluate(() =>
      performance
        .getEntriesByType("resource")
        .map((e) => e.name)
        .filter((n) => n.includes("/app/")),
    );
    expect(modules.length).toBeGreaterThan(10);
    expect(modules.every((n) => n.includes("/releases/b/"))).toBe(true);
    await page.reload();
    await page.waitForFunction(() => window.chronoReady);
    expect(await page.evaluate(() => chronoVersion.release)).toBe("test-b");
  } finally {
    await context.setOffline(false);
    server.closeAllConnections();
    await new Promise((r) => server.close(r));
  }
});
