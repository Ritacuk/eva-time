import { test, expect } from "@playwright/test";
const start = async (page) => {
  await page.goto("/");
  await page.waitForFunction(() => window.EVA?.snapshot().powered);
};
const state = (page) => page.evaluate(() => window.EVA.snapshot());
const toPhoto = async (page) => {
  await page.locator("#themeSwitch").click();
  await expect(page.locator("#photoView")).toBeVisible();
};
const range = async (page, label, value) =>
  page.getByLabel(label, { exact: true }).evaluate((e, v) => {
    e.value = v;
    e.dispatchEvent(new Event("input", { bubbles: true }));
  }, String(value));
const rect = async (page, s) =>
  page.locator(s).evaluate((e) => {
    const r = e.getBoundingClientRect();
    return {
      left: r.left,
      top: r.top,
      right: r.right,
      bottom: r.bottom,
      width: r.width,
      height: r.height,
    };
  });
async function assertBounds(page, s) {
  const r = await rect(page, s),
    v = page.viewportSize();
  expect(r.left).toBeGreaterThanOrEqual(-0.5);
  expect(r.top).toBeGreaterThanOrEqual(-0.5);
  expect(r.right).toBeLessThanOrEqual(v.width + 0.5);
  expect(r.bottom).toBeLessThanOrEqual(v.height + 0.5);
}
test("original power, charging, square keyboard cycle, colors, reserve and speed indicators", async ({
  page,
}) => {
  await start(page);
  await expect(page.locator("body")).toHaveClass(/pw/);
  await expect
    .poll(() =>
      page
        .locator(".charge")
        .first()
        .evaluate((e) => getComputedStyle(e).maskPosition),
    )
    .toBe("-1500px -1260px");
  for (const m of [1, 2, 0]) {
    await page.locator("#clockHot").press("Enter");
    expect((await state(page)).viewMode).toBe(m);
  }
  await page.locator("#themeHot").press("Enter");
  await expect(page.locator("body")).toHaveClass(/roe/);
  await page.locator("#subBox").press("Enter");
  await expect(page.locator("body")).toHaveClass(/beast/);
  await page.keyboard.press("Escape");
  await expect(page.locator("body")).not.toHaveClass(/beast/);
  for (const i of [1, 2, 3, 0]) {
    await page.locator(`.cell[data-bar="${i}"]`).press("Enter");
    await expect(page.locator(`.cell[data-bar="${i}"] .redbar`)).toHaveClass(
      /on/,
    );
  }
  await page.locator("#modeExternal").press("Enter");
  expect((await state(page)).reserve).toBe(true);
  await page.locator("#powerBox").press("Enter");
  expect((await state(page)).powered).toBe(false);
  await page.locator("#powerBox").press("Enter");
  expect((await state(page)).powered).toBe(true);
});
test("countdown shares deadline across themes, danger, pause reload, background catch-up and zero", async ({
  page,
}) => {
  await start(page);
  await page.evaluate(() => {
    window.EVA.setDuration(8000);
    window.EVA.restart();
  });
  await page.waitForTimeout(1400);
  const first = await state(page);
  expect(first.isRunning).toBe(true);
  await toPhoto(page);
  await page.waitForTimeout(800);
  expect((await state(page)).remainingMs).toBeLessThan(first.remainingMs - 500);
  await expect(page.locator("body")).toHaveClass(/danger/);
  await page.evaluate(() => window.EVA.togglePause());
  const paused = await state(page);
  await page.waitForTimeout(250);
  expect((await state(page)).remainingMs).toBe(paused.remainingMs);
  await page.reload();
  await page.waitForFunction(() => window.EVA);
  expect((await state(page)).isFrozen).toBe(true);
  expect((await state(page)).isRunning).toBe(false);
  await page.evaluate(() => window.EVA.togglePause());
  await page.clock.install();
  await page.clock.fastForward(15000);
  await expect.poll(async () => (await state(page)).zero).toBe(true);
  await expect(page.locator("body")).toHaveClass(/zero/);
  await page.locator("#themeSwitch").click();
  expect((await state(page)).zero).toBe(true);
});
test("original square freezes then resumes countdown; theme switch does not", async ({
  page,
}) => {
  await start(page);
  await page.evaluate(() => window.EVA.restart());
  await page.waitForTimeout(1250);
  await page.locator("#clockHot").press("Enter");
  expect((await state(page)).isFrozen).toBe(true);
  const remaining = (await state(page)).remainingMs;
  await page.waitForTimeout(200);
  expect((await state(page)).remainingMs).toBe(remaining);
  await page.locator("#clockHot").press("Enter");
  await page.locator("#clockHot").press("Enter");
  expect((await state(page)).isRunning).toBe(true);
});
for (const [width, height] of [
  [375, 812],
  [390, 844],
  [844, 390],
  [1366, 768],
  [1920, 1080],
]) {
  test(`EVA and photo fit ${width}x${height}`, async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width, height },
      hasTouch: width < 900,
      isMobile: width < 900,
    });
    const page = await context.newPage();
    await start(page);
    await page.waitForTimeout(650);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    const portrait = height > width;
    if (portrait) {
      await expect(page.locator("#rotateNotice")).toBeVisible();
      expect(await page.locator("#evaView").evaluate((e) => e.inert)).toBe(
        true,
      );
      await page.screenshot({
        path: `docs/screenshots/chrono/eva-${width}x${height}.png`,
      });
      await page.locator("#portraitPhoto").click();
    } else {
      await assertBounds(page, "#panel");
      for (const id of ["#powerBox", "#modeInternal", "#modeExternal"]) {
        await assertBounds(page, id);
        expect((await rect(page, id)).height).toBeGreaterThan(28);
      }
      expect((await rect(page, "#segWrap")).height).toBeGreaterThan(95);
      await page.screenshot({
        path: `docs/screenshots/chrono/eva-${width}x${height}.png`,
      });
      await toPhoto(page);
    }
    expect(
      await page
        .locator("body")
        .evaluate((e) => e.classList.contains("portrait")),
    ).toBe(false);
    await assertBounds(page, "#timeBox");
    await page.locator("#editButton").click();
    await expect(page.locator("#drawer")).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    await page.screenshot({
      path: `docs/screenshots/chrono/edit-${width}x${height}.png`,
    });
    await context.close();
  });
}

test("upload, independent background properties, image replacement, reload and deletion", async ({
  page,
}) => {
  await start(page);
  await toPhoto(page);
  await page.locator("#editButton").click();
  await page.evaluate(() => {
    crypto.randomUUID = undefined;
  });
  await page.locator("#imageInput").setInputFiles("public/icon-512.png");
  await expect(page.locator("#imageList button")).toHaveCount(1);
  await range(page, "图片透明度", 0.6);
  await range(page, "图片亮度", 0.5);
  await range(page, "图片模糊", 6);
  expect(
    await page.locator("#wallpaper").evaluate((e) => e.style.opacity),
  ).toBe("0.6");
  expect(await page.locator("#wallpaper").evaluate((e) => e.style.filter)).toBe(
    "brightness(0.5) blur(6px)",
  );
  await page.getByLabel("图片适配", { exact: true }).selectOption("crop");
  await range(page, "裁剪缩放", 2);
  await range(page, "水平位置", 25);
  await range(page, "垂直位置", 75);
  await page.getByRole("button", { name: "完成", exact: true }).last().click();
  await page.reload();
  await expect(page.locator("#wallpaper")).toBeVisible();
  expect(
    await page.locator("#wallpaper").evaluate((e) => e.style.opacity),
  ).toBe("0.6");
  await page.locator("#editButton").click();
  const chooser = page.waitForEvent("filechooser");
  await page.locator("#replaceImage").click();
  await (await chooser).setFiles("public/icon-192.png");
  await expect(page.locator("#imageList button")).toHaveCount(1);
  await page.locator("#deleteImage").click();
  await expect(
    page.locator('#imageList button[data-image-id]:not([data-image-id=""])'),
  ).toHaveCount(0);
  await expect(page.locator("#wallpaper")).toBeHidden();
});
test("font, box appearance, mouse drag, resize handles and display lock persist", async ({
  page,
}) => {
  await start(page);
  await toPhoto(page);
  await page.locator("#editButton").click();
  await page.getByText("时间文字", { exact: true }).click();
  await range(page, "字体大小", 64);
  await range(page, "文字透明度", 0.7);
  await page.getByLabel("文字颜色", { exact: true }).fill("#f8c56a");
  await page.getByLabel("字体系列", { exact: true }).selectOption("monospace");
  await page.getByText("时间框外观", { exact: true }).click();
  await page
    .getByLabel("背景样式", { exact: true })
    .selectOption("translucent");
  expect(
    await page.locator("#timeBox").evaluate((e) => e.style.background),
  ).not.toBe("transparent");
  await page.locator("#closeDrawer").click();
  const initial = await rect(page, "#timeBox");
  await page.mouse.move(initial.left + 50, initial.top + 35);
  await page.mouse.down();
  await page.mouse.move(initial.left + 130, initial.top + 75, { steps: 12 });
  await page.mouse.up();
  const moved = await rect(page, "#timeBox");
  expect(moved.left - initial.left).toBeGreaterThan(50);
  const handle = await page
    .locator(".moveable-control.moveable-se")
    .boundingBox();
  await page.mouse.move(
    handle.x + handle.width / 2,
    handle.y + handle.height / 2,
  );
  await page.mouse.down();
  await page.mouse.move(handle.x + 55, handle.y + 35, { steps: 10 });
  await page.mouse.up();
  const resized = await rect(page, "#timeBox");
  expect(resized.width).toBeGreaterThan(moved.width + 10);
  await page.locator("#finishEdit").click();
  const stored = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("eva-chrono-settings")),
  );
  expect(stored.text.color).toBe("#f8c56a");
  expect(stored.layouts.landscape.x).not.toBe(0.5);
  await page.mouse.move(resized.left + 40, resized.top + 30);
  await page.mouse.down();
  await page.mouse.move(resized.left + 100, resized.top + 60, { steps: 8 });
  await page.mouse.up();
  const after = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("eva-chrono-settings")),
  );
  expect(after.layouts).toEqual(stored.layouts);
  await page.reload();
  await expect(page.locator("body")).toHaveClass(/photo/);
  expect(await page.locator("#timeBox").evaluate((e) => e.style.color)).toBe(
    "rgb(248, 197, 106)",
  );
});
test("native touch drag and two finger pinch use Moveable", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  await start(page);
  await toPhoto(page);
  await page.locator("#editButton").tap();
  await page.locator("#closeDrawer").tap();
  const cdp = await context.newCDPSession(page);
  let r = await rect(page, "#timeBox");
  const touch = async (type, points) => {
    await cdp.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: points.map(([x, y, id]) => ({
        x,
        y,
        id,
        radiusX: 5,
        radiusY: 5,
      })),
    });
    await page.waitForTimeout(35);
  };
  const cx = r.left + r.width / 2,
    cy = r.top + r.height / 2;
  await touch("touchStart", [[cx, cy, 0]]);
  for (let i = 1; i <= 8; i++) await touch("touchMove", [[cx, cy - i * 6, 0]]);
  await touch("touchEnd", []);
  const moved = await rect(page, "#timeBox");
  expect(moved.top).toBeLessThan(r.top - 25);
  const px = moved.left + moved.width / 2,
    py = moved.top + moved.height / 2;
  await touch("touchStart", [[px - 80, py, 0]]);
  await touch("touchStart", [
    [px - 80, py, 0],
    [px + 80, py, 1],
  ]);
  for (let i = 1; i <= 8; i++)
    await touch("touchMove", [
      [px - 80 + i * 4, py, 0],
      [px + 80 - i * 4, py, 1],
    ]);
  await touch("touchEnd", []);
  r = await rect(page, "#timeBox");
  expect(r.width).toBeLessThan(moved.width - 20);
  await assertBounds(page, "#timeBox");
  await context.close();
});
test("drift bounds, editing reset, and disabling preserve saved layout", async ({
  page,
}) => {
  await start(page);
  await page.clock.install();
  await page.clock.runFor(1000);
  await page.locator("#settingsButton").click();
  await range(page, "漂移范围（像素）", 96);
  await page.locator("#closeDrawer").click();
  await page.clock.fastForward(120000);
  await assertBounds(page, "#panel");
  await toPhoto(page);
  const base = await page.evaluate(
    () => JSON.parse(localStorage.getItem("eva-chrono-settings")).layouts,
  );
  await page.clock.fastForward(100000);
  await assertBounds(page, "#timeBox");
  const drift = await page
    .locator("#driftLayer")
    .evaluate((e) => e.style.getPropertyValue("--drift-x"));
  expect(Number.parseFloat(drift)).not.toBe(0);
  await page.locator("#editButton").click();
  expect(
    await page
      .locator("#driftLayer")
      .evaluate((e) => getComputedStyle(e).translate),
  ).toBe("0px");
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("eva-chrono-settings")).layouts,
    ),
  ).toEqual(base);
  await page.locator("#finishEdit").click();
  await page.locator("#settingsButton").click();
  await page.getByLabel("启用像素漂移", { exact: true }).uncheck();
  expect(
    await page
      .locator("#driftLayer")
      .evaluate((e) => getComputedStyle(e).translate),
  ).toBe("0px");
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("eva-chrono-settings")).layouts,
    ),
  ).toEqual(base);
});
test("auto black overlay wakes by touch, brightness is visual only", async ({
  page,
}) => {
  await start(page);
  await page.clock.install();
  await page.locator("#settingsButton").click();
  await range(page, "视觉变暗", 0.5);
  expect(await page.locator("#dimLayer").evaluate((e) => e.style.opacity)).toBe(
    "0.5",
  );
  await page.getByLabel("闲置自动黑屏", { exact: true }).selectOption("1");
  await page.locator("#closeDrawer").click();
  await page.clock.fastForward(61000);
  await expect(page.locator("#blackout")).toBeVisible();
  await page.locator("#blackout").click({ position: { x: 20, y: 20 } });
  await expect(page.locator("#blackout")).toBeHidden();
});
test("offline reload retains images, settings and complete local app assets", async ({
  page,
  context,
}) => {
  await start(page);
  await toPhoto(page);
  await page.locator("#editButton").click();
  await page.locator("#imageInput").setInputFiles("public/icon-512.png");
  await expect(page.locator("#wallpaper")).toBeVisible();
  await page.locator("#finishEdit").click();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator("#wallpaper")).toBeVisible();
  await page.locator("#editButton").click();
  await expect(page.locator(".moveable-control")).toHaveCount(4);
  await page.locator("#finishEdit").click();
  await page.locator("#themeSwitch").click();
  await expect(page.locator("#panel")).toBeVisible();
});
test("corrupt and unavailable storage safely degrade", async ({ browser }) => {
  for (const blocked of [false, true]) {
    const context = await browser.newContext();
    await context.addInitScript(
      ({ blocked }) => {
        if (blocked) {
          Storage.prototype.setItem = () => {
            throw new DOMException("Quota exceeded", "QuotaExceededError");
          };
          Object.defineProperty(window, "indexedDB", {
            get() {
              throw Error("denied");
            },
          });
        } else {
          localStorage.setItem(
            "eva-chrono-settings",
            '{"theme":"broken","text":{"size":null,"font":"<bad>"},"layouts":{"portrait":{"scale":1e99}}}',
          );
          localStorage.setItem("eva-chrono-engine", "{invalid");
        }
      },
      { blocked },
    );
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await start(page);
    await toPhoto(page);
    await expect(page.locator("#timeBox")).toBeVisible();
    await page.locator("#editButton").click();
    expect(errors).toEqual([]);
    await context.close();
  }
});
test("repeated mode/editor switches keep listeners, timers and DOM bounded; no external requests or console errors", async ({
  page,
  context,
  baseURL,
}) => {
  const errors = [],
    external = [],
    failed = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("request", (r) => {
    if (
      !r.url().startsWith(baseURL) &&
      !r.url().startsWith("blob:") &&
      !r.url().startsWith("data:")
    )
      external.push(r.url());
  });
  page.on("response", (r) => {
    if (r.status() >= 400) failed.push(r.url());
  });
  await page.addInitScript(() => {
    const st = window.setTimeout,
      ct = window.clearTimeout;
    const active = new Set();
    window.setTimeout = (fn, ms, ...args) => {
      let id;
      id = st(() => {
        active.delete(id);
        fn(...args);
      }, ms);
      active.add(id);
      return id;
    };
    window.clearTimeout = (id) => {
      active.delete(id);
      ct(id);
    };
    window.timerCount = () => active.size;
  });
  await start(page);
  await toPhoto(page);
  await page.locator("#editButton").click();
  await page.locator("#finishEdit").click();
  const cdp = await context.newCDPSession(page);
  await cdp.send("HeapProfiler.collectGarbage");
  const before = await cdp.send("Memory.getDOMCounters");
  const heapBefore = await cdp.send("Runtime.getHeapUsage");
  const timersBefore = await page.evaluate(() => window.timerCount());
  for (let i = 0; i < 20; i++) {
    await page.locator("#themeSwitch").click();
    await page.locator("#themeSwitch").click();
    await page.locator("#editButton").click();
    await page.locator("#finishEdit").click();
  }
  await page.waitForTimeout(1000);
  await cdp.send("HeapProfiler.collectGarbage");
  const after = await cdp.send("Memory.getDOMCounters"),
    heapAfter = await cdp.send("Runtime.getHeapUsage");
  expect(after.jsEventListeners - before.jsEventListeners).toBeLessThan(20);
  expect(after.nodes - before.nodes).toBeLessThan(20);
  expect(heapAfter.usedSize - heapBefore.usedSize).toBeLessThan(2000000);
  expect(await page.evaluate(() => window.timerCount())).toBeLessThanOrEqual(
    timersBefore + 1,
  );
  expect(errors).toEqual([]);
  expect(external).toEqual([]);
  expect(failed).toEqual([]);
  await test.info().attach("resource-stability", {
    body: JSON.stringify(
      {
        before,
        after,
        heapBefore,
        heapAfter,
        timersBefore,
        timersAfter: await page.evaluate(() => window.timerCount()),
      },
      null,
      2,
    ),
    contentType: "application/json",
  });
});
test("background slideshow advances and rotation keeps separate base layouts", async ({
  page,
}) => {
  await start(page);
  await toPhoto(page);
  await page.locator("#editButton").click();
  await page
    .locator("#imageInput")
    .setInputFiles(["public/icon-512.png", "public/icon-192.png"]);
  await expect(page.locator("#imageList button")).toHaveCount(2);
  await page.getByLabel("多张图片轮播", { exact: true }).check();
  await range(page, "轮播间隔（秒）", 10);
  await page.locator("#finishEdit").click();
  const first = await page.evaluate(
    () =>
      JSON.parse(localStorage.getItem("eva-chrono-settings")).background.active,
  );
  await expect
    .poll(
      () =>
        page.evaluate(
          () =>
            JSON.parse(localStorage.getItem("eva-chrono-settings")).background
              .active,
        ),
      { timeout: 14000, intervals: [1000] },
    )
    .not.toBe(first);
  await page.locator("#photoView").click({ position: { x: 5, y: 5 } });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator("#editButton").click();
  await page.locator("#closeDrawer").click();
  await page.locator("#timeBox").focus();
  await page.keyboard.press("Shift+ArrowUp");
  await page.locator("#finishEdit").click();
  const saved = await page.evaluate(
    () => JSON.parse(localStorage.getItem("eva-chrono-settings")).layouts,
  );
  expect(saved.portrait.y).not.toBe(0.42);
  await page.setViewportSize({ width: 844, height: 390 });
  // setViewportSize resolves before the renderer delivers its resize event.
  await expect
    .poll(async () => {
      const r = await rect(page, "#timeBox");
      return r.bottom <= 390.5 && r.right <= 844.5;
    })
    .toBe(true);
  await assertBounds(page, "#timeBox");
  expect(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("eva-chrono-settings")).layouts
          .portrait,
    ),
  ).toEqual(saved.portrait);
});
test("clock stays retrievable at edges; 12h display, large styles, align, defaults", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await start(page);
  await toPhoto(page);
  await page.locator("#editButton").click();
  await page.getByText("时间文字", { exact: true }).click();
  await range(page, "字体大小", 240);
  await page.locator("#sharedView").selectOption("2");
  await assertBounds(page, "#timeBox");
  await expect(page.locator("#timeText")).toContainText(/AM|PM/);
  await page.locator("#closeDrawer").click();
  await page.locator("#timeBox").focus();
  for (let i = 0; i < 45; i++) await page.keyboard.press("Shift+ArrowLeft");
  await assertBounds(page, "#timeBox");
  await page.locator("#propertiesButton").click();
  await page.getByText("位置与大小", { exact: true }).click();
  await page.locator("#centerBox").click();
  const r = await rect(page, "#timeBox");
  expect(Math.abs((r.left + r.right) / 2 - 187.5)).toBeLessThan(2);
  await page.locator("#finishEdit").click();
  await page.locator("#settingsButton").click();
  await page.getByText("本地设置", { exact: true }).click();
  await page.locator("#resetSettings").click();
  await expect(page.locator("body")).not.toHaveClass(/photo/);
  expect((await state(page)).duration).toBe(300000);
});
test("48 hour accelerated clock run and hidden-page deadline recovery", async ({
  page,
  context,
}) => {
  await start(page);
  await page.clock.install();
  await page.evaluate(() => {
    window.EVA.setView(1);
  });
  for (let n = 0; n < 48; n++) {
    await page.clock.fastForward(3600000);
    if (n % 8 === 0) {
      await page.locator("#themeSwitch").click();
      await page.locator("#themeSwitch").click();
    }
  }
  expect((await state(page)).viewMode).toBe(1);
  await page.evaluate(() => {
    window.EVA.setDuration(10000);
    window.EVA.restart();
  });
  await page.clock.runFor(1200);
  const before = (await state(page)).remainingMs;
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      get: () => true,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.clock.fastForward(5000);
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      get: () => false,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  expect((await state(page)).remainingMs).toBeLessThan(before - 4500);
  await page.clock.fastForward(10000);
  expect((await state(page)).zero).toBe(true);
});
test("duration edits apply to the next run without changing the active shared countdown", async ({
  page,
}) => {
  await start(page);
  await page.evaluate(() => window.EVA.restart());
  await page.waitForTimeout(1200);
  const before = await state(page);
  await page.evaluate(() => window.EVA.setDuration(5000));
  const after = await state(page);
  expect(after.duration).toBe(5000);
  expect(after.remainingMs).toBeGreaterThan(before.remainingMs - 200);
  await toPhoto(page);
  await expect(page.locator("#timeText")).toContainText("4:");
  await page.reload();
  await page.waitForFunction(() => window.EVA);
  expect((await state(page)).remainingMs).toBeGreaterThan(290000);
  await page.evaluate(() => window.EVA.restart());
  expect((await state(page)).remainingMs).toBeLessThanOrEqual(5000);
});
test("desktop fullscreen responds and missing system APIs degrade with a message", async ({
  page,
}) => {
  await start(page);
  if (await page.evaluate(() => document.fullscreenEnabled)) {
    await page.locator("#fullscreenButton").click();
    await expect
      .poll(() => page.evaluate(() => !!document.fullscreenElement))
      .toBe(true);
    await page.evaluate(() => document.exitFullscreen());
  }
  await page.evaluate(() => {
    document.documentElement.requestFullscreen = undefined;
    Object.defineProperty(navigator, "wakeLock", {
      configurable: true,
      value: undefined,
    });
  });
  await page.locator("#fullscreenButton").click();
  await expect(page.locator("#toast")).toContainText("不支持网页全屏");
  await page.locator("#settingsButton").click();
  await page.getByLabel("请求保持屏幕常亮", { exact: true }).check();
  await expect(page.locator("#toast")).toContainText("不支持保持常亮");
});
test("zero remains zero and red after editing next duration and reloading", async ({
  page,
}) => {
  await page.clock.install();
  await start(page);
  await page.evaluate(() => {
    window.EVA.setDuration(1000);
    window.EVA.restart();
  });
  await page.clock.runFor(2500);
  expect((await state(page)).zero).toBe(true);
  await page.evaluate(() => window.EVA.setDuration(300000));
  expect((await state(page)).remainingMs).toBe(0);
  await page.reload();
  await page.waitForFunction(() => window.EVA);
  expect((await state(page)).zero).toBe(true);
  await expect(page.locator("body")).toHaveClass(/danger/);
  await expect(page.locator("body")).toHaveClass(/zero/);
});
test("resume from clock updates EVA view classes; clock after zero stops countdown flashing", async ({
  page,
}) => {
  await page.clock.install();
  await start(page);
  await page.evaluate(() => window.EVA.restart());
  await page.clock.runFor(1500);
  await page.locator("#clockHot").press("Enter");
  expect((await state(page)).isFrozen).toBe(true);
  await page.locator("#settingsButton").click();
  await page.locator("#pauseCountdown").click();
  expect((await state(page)).isRunning).toBe(true);
  expect((await state(page)).viewMode).toBe(0);
  await expect(page.locator("body")).not.toHaveClass(/clk/);
  await page.locator("#closeDrawer").click();
  await page.evaluate(() => {
    window.EVA.setDuration(1000);
    window.EVA.restart();
  });
  await page.clock.runFor(2500);
  expect((await state(page)).zero).toBe(true);
  await toPhoto(page);
  expect(
    await page
      .locator("#timeText")
      .evaluate((e) => getComputedStyle(e).animationName),
  ).toBe("zeroA");
  await page.evaluate(() => window.EVA.setView(1));
  expect(
    await page
      .locator("#timeText")
      .evaluate((e) => getComputedStyle(e).animationName),
  ).toBe("none");
});
test("hidden EVA beast canvases stop painting in photo mode and resume on return", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const original = CanvasRenderingContext2D.prototype.fillRect;
    window.fxPaintCount = 0;
    CanvasRenderingContext2D.prototype.fillRect = function (...args) {
      if (["fxBg", "fxTop"].includes(this.canvas.id)) window.fxPaintCount++;
      return original.apply(this, args);
    };
  });
  await page.clock.install();
  await start(page);
  await page.locator("#themeHot").press("Enter");
  await page.locator("#subBox").press("Enter");
  await page.clock.runFor(500);
  const first = await page.evaluate(() => window.fxPaintCount);
  expect(first).toBeGreaterThan(100);
  await toPhoto(page);
  const stopped = await page.evaluate(() => window.fxPaintCount);
  await page.clock.runFor(500);
  expect(await page.evaluate(() => window.fxPaintCount)).toBe(stopped);
  await page.locator("#themeSwitch").click();
  await page.clock.runFor(500);
  expect(await page.evaluate(() => window.fxPaintCount)).toBeGreaterThan(
    stopped,
  );
});
