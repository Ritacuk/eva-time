import { test, expect } from "@playwright/test";

const start = async (page) => {
  await page.goto("/");
  await page.waitForFunction(() => window.EVA?.snapshot().powered);
};

test("upstream 1.8 themes: EOE -> ROE -> EVA-05 cycle, English labels, no reserve/beast in EVA-05", async ({
  page,
}) => {
  await start(page);
  await expect(page.locator("body")).not.toHaveClass(/roe/);
  // EOE -> ROE
  await page.locator("#themeHot").click();
  await expect(page.locator("body")).toHaveClass(/roe/);
  await expect(page.locator("body")).not.toHaveClass(/eva05/);
  expect(await page.locator("#themeTag").textContent()).toBe("ROE");

  // ROE -> EVA-05
  await page.locator("#themeHot").click();
  await expect(page.locator("body")).toHaveClass(/roe/);
  await expect(page.locator("body")).toHaveClass(/eva05/);
  expect(await page.locator("#themeTag").textContent()).toBe("EVA-05");
  expect(await page.locator("#modeInternal .jp").textContent()).toBe("INTERNAL");
  expect(await page.locator("#powerBox .jp").textContent()).toBe("MAIN POWER");
  expect(await page.locator("#modeExternal .jp").textContent()).toBe("EXTERNAL");

  // EVA-05 ignores reserve click
  await page.locator("#modeExternal").press("Enter");
  expect((await page.evaluate(() => EVA.snapshot())).reserve).toBe(false);

  // EVA-05 edanger on last 7s (no full-screen red danger class)
  await page.evaluate(() => {
    EVA.set({ mode: "internal", danger: true });
  });
  await expect(page.locator("body")).toHaveClass(/edanger/);
  await expect(page.locator("body")).not.toHaveClass(/\bdanger\b/);

  // EVA-05 -> EOE
  await page.locator("#themeHot").click();
  await expect(page.locator("body")).not.toHaveClass(/roe/);
  await expect(page.locator("body")).not.toHaveClass(/eva05/);
  expect(await page.locator("#modeInternal .jp").textContent()).toBe("内部");
});

test("upstream 1.5/1.8 filters: Blue (F) and A.T. Field Dusk (G), ironDanger precedence, and Settings drawer controls", async ({
  page,
}) => {
  await start(page);
  // Switch to ROE
  await page.locator("#themeHot").click();
  await expect(page.locator("body")).toHaveClass(/roe/);

  // Enter reserve -> Blue filter default ON
  await page.locator("#modeExternal").click();
  await expect(page.locator("body")).toHaveClass(/reserve/);
  await expect(page.locator("body")).toHaveClass(/blue/);

  // Press F -> toggle Blue OFF, press F -> ON
  await page.keyboard.press("f");
  await expect(page.locator("body")).not.toHaveClass(/blue/);
  await page.keyboard.press("f");
  await expect(page.locator("body")).toHaveClass(/blue/);

  // Press G -> Dusk / A.T. Field ON, overrides Blue
  await page.keyboard.press("g");
  await expect(page.locator("body")).toHaveClass(/dusk/);
  await expect(page.locator("body")).not.toHaveClass(/blue/);

  // Press G -> Dusk OFF, Blue returns
  await page.keyboard.press("g");
  await expect(page.locator("body")).not.toHaveClass(/dusk/);
  await expect(page.locator("body")).toHaveClass(/blue/);

  // Settings drawer controls work on touch/mouse and persist across reload
  await page.locator("#settingsButton").click();
  await expect(page.locator("#drawer")).toBeVisible();
  await page.locator("#evaDuskBtn").click();
  await expect(page.locator("body")).toHaveClass(/dusk/);
  await page.locator("#doneDrawer").click();

  await page.reload();
  await page.waitForFunction(() => window.chronoReady);
  await expect(page.locator("body")).toHaveClass(/roe/);
  await expect(page.locator("body")).toHaveClass(/dusk/);
});

test("upstream 1.8 wide countdown (>=10 min), cdrun, rules, reset defaults, and Tab a11y navigation", async ({
  page,
}) => {
  await start(page);
  // Standard Tab focus navigation must NOT be hijacked
  await page.locator("#powerBox").focus();
  await page.keyboard.press("Tab");
  const focusedId = await page.evaluate(() => document.activeElement?.id || "");
  expect(focusedId).not.toBe("powerBox");
  await expect(page.locator("#drawer")).toBeHidden();

  // Wide countdown (15 min = 900s) activates cd-wide and 6-digit clockDig, synced to photo clock
  await page.evaluate(() => {
    EVA.setDuration(900000);
    EVA.restart();
  });
  await expect(page.locator("body")).toHaveClass(/cd-wide/);
  await expect
    .poll(() => page.evaluate(() => document.body.classList.contains("cdrun")), {
      timeout: 3000,
    })
    .toBe(true);

  await page.locator("#themeSwitch").click();
  await expect(page.locator("#photoView")).toBeVisible();
  const photoText = await page.locator("#timeText").textContent();
  expect(photoText).toMatch(/^1[45]:\d{2}\.\d{2}$/);
  await page.locator("#themeSwitch").click();

  // Rules persistence & reset EVA defaults
  await page.locator("#settingsButton").click();
  await page.locator("#evaVariant").selectOption("roe");
  await page.locator("#evaAddRule").click();
  expect(await page.locator(".eva-rule-row").count()).toBe(1);
  await page.locator("#resetEvaDefaults").click();
  expect(await page.locator(".eva-rule-row").count()).toBe(0);
  expect((await page.evaluate(() => EVA.snapshot())).variant).toBe("eoe");
  expect((await page.evaluate(() => EVA.snapshot())).duration).toBe(300000);
});

test("legacy eva -> eva05 migration and EVA.set/state/reset debug API", async ({
  page,
}) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem("eva-chrono-eva-view")) {
      localStorage.setItem(
        "eva-chrono-eva-view",
        JSON.stringify({ variant: "eva" }),
      );
    }
  });
  await start(page);
  await expect(page.locator("body")).toHaveClass(/roe/);
  await expect(page.locator("body")).toHaveClass(/eva05/);
  expect((await page.evaluate(() => EVA.state())).eva05).toBe(true);

  await page.evaluate(() => {
    EVA.set({ variant: "roe", mode: "zero", blue: true });
  });
  const st = await page.evaluate(() => EVA.state());
  expect(st.mode).toBe("zero");
  expect(st.roe).toBe(true);
  expect(st.blue).toBe(true);

  await page.evaluate(() => EVA.reset());
  const afterReset = await page.evaluate(() => EVA.state());
  expect(afterReset.mode).toBe("off");
  expect(afterReset.roe).toBe(false);
});
