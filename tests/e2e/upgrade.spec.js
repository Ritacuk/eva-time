import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
const start = async (page) => {
  await page.goto("/");
  await page.waitForFunction(() => window.chronoReady);
};
const edit = async (page) => {
  if (
    !(await page.locator("body").evaluate((e) => e.classList.contains("photo")))
  )
    await page.locator("#themeSwitch").click();
  await page.locator("#editButton").click();
};
const read = (page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem("eva-chrono-settings")));
const change = async (page, label, value) =>
  page.getByLabel(label, { exact: true }).evaluate((e, v) => {
    e.value = v;
    e.dispatchEvent(new Event("input", { bubbles: true }));
  }, String(value));
async function two(page) {
  await edit(page);
  await page
    .locator("#imageInput")
    .setInputFiles(["public/icon-192.png", "tests/fixtures/wallpaper.png"]);
  await expect(page.locator("#imageList button")).toHaveCount(2);
}
test("each image retains independent time/date style, layout and background across restart", async ({
  page,
}) => {
  await start(page);
  await two(page);
  await page.getByText("时间文字", { exact: true }).click();
  await change(page, "文字颜色", "#2266ff");
  await change(page, "字体大小", 48);
  await page.getByText("日期样式", { exact: true }).click();
  await page.getByLabel("日期预设", { exact: true }).selectOption("compact");
  await change(page, "日期字号", 23);
  const blue = (await read(page)).activeScene;
  await page.locator("#imageList button").first().click();
  expect((await read(page)).text.color).toBe("#ffffff");
  await page.getByText("时间文字", { exact: true }).click();
  await change(page, "文字颜色", "#ffcc00");
  const yellow = (await read(page)).activeScene;
  await page.locator("#imageList button").last().click();
  expect((await read(page)).activeScene).toBe(blue);
  expect((await read(page)).text.color).toBe("#2266ff");
  expect((await read(page)).date.preset).toBe("compact");
  await page.locator("#finishEdit").click();
  await page.reload();
  await page.waitForFunction(() => window.chronoReady);
  expect((await read(page)).activeScene).toBe(blue);
  expect(
    (await read(page)).scenes.find((s) => s.id === yellow).text.color,
  ).toBe("#ffcc00");
  await expect(page.locator("#wallpaper")).toBeVisible();
});
test("scene copy, reorder, fixed/random/manual playback do not reset a running timer", async ({
  page,
}) => {
  await start(page);
  await page.evaluate(() => {
    EVA.setDuration(300000);
    EVA.restart();
  });
  await two(page);
  const end = await page.evaluate(() => EVA.snapshot().endTime);
  const before = (await read(page)).scenes.map((s) => s.id);
  await page
    .locator(".scene-card")
    .first()
    .dragTo(page.locator(".scene-card").last());
  expect((await read(page)).scenes.map((s) => s.id)).toEqual(
    [...before].reverse(),
  );
  await page.locator("#duplicateScene").click();
  expect((await read(page)).scenes.length).toBe(3);
  await page.getByLabel("播放顺序", { exact: true }).selectOption("random");
  let previous = (await read(page)).activeScene;
  for (let i = 0; i < 8; i++) {
    await page.locator("#nextScene").click();
    const current = (await read(page)).activeScene;
    expect(current).not.toBe(previous);
    previous = current;
  }
  expect(await page.evaluate(() => EVA.snapshot().endTime)).toBe(end);
  await page.locator("#fixScene").click();
  expect((await read(page)).playback.enabled).toBe(false);
  await page.locator("#addSolidScene").click();
  expect((await read(page)).scenes.at(-1).imageId).toBe(null);
  await page
    .locator("#copyStyleFrom")
    .selectOption((await read(page)).scenes[0].id);
  await page.locator("#copySceneStyle").click();
  expect((await read(page)).scenes.length).toBe(4);
});
test("local TTF/OTF/WOFF/WOFF2 imports persist, deduplicate, fall back on damage and unload on deletion", async ({
  page,
}) => {
  await start(page);
  await edit(page);
  await page
    .locator("#fontInput")
    .setInputFiles([
      "tests/fixtures/fonts/TestMono.ttf",
      "tests/fixtures/fonts/TestMono.woff2",
      "tests/fixtures/fonts/TestMono.woff",
      "tests/fixtures/fonts/TestSans.otf",
    ]);
  await expect(page.locator("#managedFont option")).toHaveCount(4);
  const id = await page
    .locator("#managedFont option")
    .first()
    .getAttribute("value");
  await page.getByText("时间文字", { exact: true }).click();
  await page.getByLabel("字体系列", { exact: true }).selectOption(id);
  await expect
    .poll(() => page.locator("#timeBox").evaluate((e) => e.style.fontFamily))
    .toContain("eva-local-");
  await page
    .locator("#fontInput")
    .setInputFiles("tests/fixtures/fonts/TestMono.ttf");
  await expect(page.locator("#managedFont option")).toHaveCount(4);
  await page.locator("#finishEdit").click();
  await page.reload();
  await page.waitForFunction(() => window.chronoReady);
  await expect
    .poll(() => page.locator("#timeBox").evaluate((e) => e.style.fontFamily))
    .toContain(id);
  await edit(page);
  await page.locator("#fontInput").setInputFiles({
    name: "broken.ttf",
    mimeType: "font/ttf",
    buffer: Buffer.from("not a font"),
  });
  await expect(page.locator("#managedFont option")).toHaveCount(4);
  await page.locator("#managedFont").selectOption(id);
  await page.locator("#deleteFont").click();
  await expect(page.locator("#managedFont option")).toHaveCount(3);
  expect((await read(page)).text.font).toBe("system-ui");
  expect(await page.evaluate(() => document.fonts.size)).toBeLessThanOrEqual(3);
});
test("date presets and safe custom format preview independent of time format", async ({
  page,
}) => {
  await page.clock.install({ time: new Date("2026-10-30T13:04:05+08:00") });
  await start(page);
  await edit(page);
  await page.getByText("日期样式", { exact: true }).click();
  await page.getByLabel("日期预设", { exact: true }).selectOption("english");
  await expect(page.locator("#dateText")).toHaveText("OCT 30, 2026");
  await page.getByLabel("日期预设", { exact: true }).selectOption("japanese");
  await expect(page.locator("#dateText")).toHaveText("2026年10月30日 金曜日");
  await change(page, "自定义日期模板", "YYYY.MM.DD ddd");
  await page.getByLabel("日期语言", { exact: true }).selectOption("en-US");
  await expect(page.locator("#dateText")).toHaveText("2026.10.30 Fri");
  const good = (await read(page)).date.pattern;
  await change(page, "自定义日期模板", "<script>window.hacked=1</script>");
  expect((await read(page)).date.pattern).toBe(good);
  expect(await page.evaluate(() => window.hacked)).toBeUndefined();
});
test("complete local backup restores scenes/fonts and corruption leaves originals untouched", async ({
  page,
}) => {
  await start(page);
  await two(page);
  await page
    .locator("#fontInput")
    .setInputFiles("tests/fixtures/fonts/TestMono.woff2");
  await change(page, "图片亮度", 0.65);
  await page.locator("#finishEdit").click();
  await page.locator("#settingsButton").click();
  await page.getByText("运行与省电", { exact: true }).click();
  await page.getByLabel("运行模式", { exact: true }).selectOption("eco");
  await page.getByText("本地备份与恢复", { exact: true }).click();
  const downloadPromise = page.waitForEvent("download");
  await page.locator("#exportBackup").click();
  const download = await downloadPromise;
  const bytes = await readFile(await download.path());
  const original = await read(page);
  await page.getByText("本地设置", { exact: true }).click();
  await page.locator("#resetSettings").click();
  await page.locator("#settingsButton").click();
  await page.getByText("运行与省电", { exact: true }).click();
  await page.getByLabel("运行模式", { exact: true }).selectOption("standard");
  await expect(page.locator("body")).not.toHaveClass(/power-eco/);
  await page.locator("#backupInput").setInputFiles({
    name: "restore.evabackup",
    mimeType: "application/x-eva-chrono-backup",
    buffer: bytes,
  });
  await expect(page.locator("#toast")).toContainText("备份已恢复");
  expect((await read(page)).scenes.length).toBe(original.scenes.length);
  expect((await read(page)).background.brightness).toBe(0.65);
  await expect(page.locator("body")).toHaveClass(/power-eco/);
  await page.locator("#settingsButton").click();
  const before = await read(page);
  const broken = Buffer.from(bytes);
  broken[broken.length - 1] ^= 1;
  await page.locator("#backupInput").setInputFiles({
    name: "corrupt.evabackup",
    mimeType: "application/x-eva-chrono-backup",
    buffer: broken,
  });
  await expect(page.locator("#toast")).toContainText("校验失败");
  expect(await read(page)).toEqual(before);
});
test("1.0 local configuration and image bytes migrate without altering the rollback database", async ({
  page,
}) => {
  const image = (await readFile("public/icon-192.png")).toString("base64");
  await page.goto("/public/icon.svg");
  await page.evaluate(async (base64) => {
    localStorage.setItem(
      "eva-chrono-settings",
      JSON.stringify({
        version: 1,
        theme: "photo",
        background: { active: "old-image", brightness: 0.7 },
        text: { color: "#12ab34", font: "monospace", size: 64 },
        layouts: {
          portrait: { x: 0.3, y: 0.25, scale: 0.8 },
          landscape: { x: 0.6, y: 0.5, scale: 1 },
        },
      }),
    );
    await new Promise((resolve, reject) => {
      const r = indexedDB.open("eva-chrono", 1);
      r.onupgradeneeded = () =>
        r.result.createObjectStore("images", { keyPath: "id" });
      r.onsuccess = () => {
        const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
        const tx = r.result.transaction("images", "readwrite");
        tx.objectStore("images").put({
          id: "old-image",
          name: "legacy.png",
          blob: new Blob([bytes], { type: "image/png" }),
        });
        tx.oncomplete = () => {
          r.result.close();
          resolve();
        };
        tx.onerror = reject;
      };
    });
  }, image);
  await start(page);
  const s = await read(page);
  expect(s.version).toBe(2);
  expect(s.text.color).toBe("#12ab34");
  expect(s.background.brightness).toBe(0.7);
  expect(s.layouts.portrait.x).toBe(0.3);
  expect(s.scenes[0].imageId).toBe("old-image");
  await expect(page.locator("#wallpaper")).toBeVisible();
  expect(
    await page.evaluate(
      () => !!localStorage.getItem("eva-chrono-settings-v1-backup"),
    ),
  ).toBe(true);
  expect(
    await page.evaluate(async () => {
      const db = await new Promise((r) => {
        const q = indexedDB.open("eva-chrono", 1);
        q.onsuccess = () => r(q.result);
      });
      return new Promise((r) => {
        const q = db
          .transaction("images")
          .objectStore("images")
          .get("old-image");
        q.onsuccess = () => {
          db.close();
          r(q.result.blob.size);
        };
      });
    }),
  ).toBe(Buffer.from(image, "base64").length);
});
test("power modes and image resources remain bounded under many scene changes", async ({
  page,
}) => {
  await start(page);
  await two(page);
  await page.locator("#finishEdit").click();
  await page.locator("#settingsButton").click();
  await page.getByText("运行与省电", { exact: true }).click();
  await page.getByLabel("运行模式", { exact: true }).selectOption("eco");
  await expect(page.locator("body")).toHaveClass(/power-eco/);
  await page.locator("#closeDrawer").click();
  await edit(page);
  for (let i = 0; i < 20; i++) await page.locator("#nextScene").click();
  await page.locator("#finishEdit").click();
  await expect(page.locator("#wallpaper")).toBeVisible();
  const cache = await page.evaluate(async () => {
    const db = await new Promise((r) => {
      const q = indexedDB.open("eva-chrono-v2", 1);
      q.onsuccess = () => r(q.result);
    });
    return new Promise((r) => {
      const q = db.transaction("cache").objectStore("cache").count();
      q.onsuccess = () => {
        db.close();
        r(q.result);
      };
    });
  });
  expect(cache).toBeLessThanOrEqual(3);
});
test("newer synchronous configuration survives a pending IndexedDB write and structuredClone absence", async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.structuredClone = undefined;
  });
  await start(page);
  await edit(page);
  await page.locator("#finishEdit").click();
  await page.goto("/public/icon.svg");
  await page.evaluate(() => {
    const key = "eva-chrono-settings",
      s = JSON.parse(localStorage.getItem(key));
    s.revision += 10000;
    s.text.color = "#aabbcc";
    s.scenes.find((x) => x.id === s.activeScene).text.color = "#aabbcc";
    localStorage.setItem(key, JSON.stringify(s));
  });
  await page.goto("/");
  await page.waitForFunction(() => window.chronoReady);
  expect((await read(page)).text.color).toBe("#aabbcc");
  await expect(page.locator("#timeBox")).toHaveCSS(
    "color",
    "rgb(170, 187, 204)",
  );
});
test("scene order responds to native touch handle dragging on a phone viewport", async ({
  browser,
}) => {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await start(page);
  await two(page);
  const before = (await read(page)).scenes.map((s) => s.id);
  const handles = page.locator(".scene-handle");
  await handles.first().scrollIntoViewIfNeeded();
  const from = await handles.first().boundingBox(),
    to = await handles.last().boundingBox();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [
      { x: from.x + from.width / 2, y: from.y + from.height / 2, id: 1 },
    ],
  });
  for (let n = 1; n <= 8; n++) {
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [
        {
          x: from.x + from.width / 2 + ((to.x - from.x) * n) / 8,
          y: from.y + from.height / 2 + ((to.y - from.y) * n) / 8,
          id: 1,
        },
      ],
    });
    await page.waitForTimeout(25);
  }
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  expect((await read(page)).scenes.map((s) => s.id)).toEqual(
    [...before].reverse(),
  );
  await context.close();
});
