import { test, expect } from "@playwright/test";
test("EVA adapter disposal and remount retain one subscription, one button command and original digit count", async ({
  page,
}) => {
  await page.goto("/");
  await page.waitForFunction(() => window.chronoReady);
  await page.evaluate(() => EVA.external());
  const result = await page.evaluate(async () => {
    const base = new URL(document.querySelector("script[type=module]").src);
    const { createEvaView } = await import(new URL("./eva/adapter.js", base));
    const { clock } = await import(new URL("./core/time-engine.js", base));
    let current = window.EVA;
    const digits = document.querySelectorAll("#segWrap .digit").length,
      subscribers = clock.listeners.size;
    for (let i = 0; i < 20; i++) {
      current.dispose();
      current = createEvaView(clock);
    }
    const before = clock.snapshot().viewMode;
    document.querySelector("#clockHot").dispatchEvent(new MouseEvent("click"));
    const after = clock.snapshot().viewMode;
    const result = {
      digits,
      afterDigits: document.querySelectorAll("#segWrap .digit").length,
      subscribers,
      afterSubscribers: clock.listeners.size,
      before,
      after,
    };
    current.dispose();
    return result;
  });
  expect(result.afterDigits).toBe(result.digits);
  expect(result.afterSubscribers).toBe(result.subscribers);
  expect(result.after).toBe((result.before + 1) % 3);
});
