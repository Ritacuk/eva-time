import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
const label = process.argv[2] || "baseline",
  root = process.env.EVA_PROFILE_URL || "http://localhost:4183";
const out = `docs/performance/${label}`;
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ args: ["--no-sandbox"] });
const results = [];
for (const scenario of [
  "boot",
  "clock",
  "countdown",
  "danger",
  "photo",
  "slideshow",
  "drift",
  "switches",
  "countdown-no-panel-filter",
]) {
  const context = await browser.newContext({
      viewport: { width: 1366, height: 768 },
      timezoneId: "Asia/Shanghai",
    }),
    page = await context.newPage(),
    cdp = await context.newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await cdp.send("Performance.enable");
  await page.addInitScript((mode) => {
    localStorage.setItem(
      "eva-chrono-settings",
      JSON.stringify({ version: 2, performance: { mode } }),
    );
    const timeouts = new Set(),
      original = window.setTimeout,
      clear = window.clearTimeout;
    window.setTimeout = (fn, ms, ...args) => {
      let id;
      id = original(() => {
        timeouts.delete(id);
        fn(...args);
      }, ms);
      timeouts.add(id);
      return id;
    };
    window.clearTimeout = (id) => {
      timeouts.delete(id);
      clear(id);
    };
    window.profileTimers = () => timeouts.size;
    window.profileData = { frames: [], mutations: 0, longTasks: [] };
    let previous = 0;
    function frame(t) {
      if (previous) profileData.frames.push(t - previous);
      previous = t;
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    new MutationObserver(
      (list) => (profileData.mutations += list.length),
    ).observe(document, {
      subtree: true,
      attributes: true,
      characterData: true,
      childList: true,
    });
    new PerformanceObserver((list) =>
      profileData.longTasks.push(...list.getEntries().map((e) => e.duration)),
    ).observe({ type: "longtask", buffered: true });
  }, process.env.EVA_PROFILE_MODE || "standard");
  let streamResolve;
  const streamPromise = new Promise((r) => (streamResolve = r));
  cdp.on("Tracing.tracingComplete", streamResolve);
  await cdp.send("Tracing.start", {
    categories:
      "devtools.timeline,blink.user_timing,disabled-by-default-devtools.timeline,disabled-by-default-devtools.timeline.frame",
    transferMode: "ReturnAsStream",
  });
  await page.goto(root);
  await page.waitForFunction(() => window.EVA?.snapshot().powered);
  if (scenario === "clock") await page.evaluate(() => EVA.setView(1));
  if (scenario.includes("countdown") || scenario === "danger")
    await page.evaluate(
      (d) => {
        EVA.setDuration(d);
        EVA.restart();
      },
      scenario === "danger" ? 6500 : 300000,
    );
  if (scenario === "countdown-no-panel-filter")
    await page.addStyleTag({ content: ".panel{filter:none!important}" });
  if (["photo", "slideshow"].includes(scenario))
    await page.locator("#themeSwitch").click();
  if (scenario === "slideshow") {
    await page.locator("#editButton").click();
    await page
      .locator("#imageInput")
      .setInputFiles(["public/icon-192.png", "tests/fixtures/wallpaper.png"]);
    await page.getByLabel("多张图片轮播", { exact: true }).check();
    await page.getByLabel("轮播间隔（秒）", { exact: true }).evaluate((e) => {
      e.value = 10;
      e.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await page.locator("#finishEdit").click();
  }
  await page.waitForTimeout(scenario === "boot" ? 0 : 1250);
  await page.evaluate(() => {
    profileData.frames = [];
    profileData.mutations = 0;
    profileData.longTasks = [];
  });
  const before = Object.fromEntries(
    (await cdp.send("Performance.getMetrics")).metrics.map((m) => [
      m.name,
      m.value,
    ]),
  );
  const began = Date.now();
  if (scenario === "switches") {
    for (let i = 0; i < 8; i++) {
      await page.locator("#themeSwitch").click();
      await page.waitForTimeout(100);
    }
  } else await page.waitForTimeout(scenario === "slideshow" ? 10500 : 3500);
  const elapsed = (Date.now() - began) / 1000;
  const after = Object.fromEntries(
    (await cdp.send("Performance.getMetrics")).metrics.map((m) => [
      m.name,
      m.value,
    ]),
  );
  const data = await page.evaluate(() => ({
    ...profileData,
    timers: profileTimers(),
  }));
  await cdp.send("Tracing.end");
  const { stream } = await streamPromise;
  let trace = "";
  while (true) {
    const r = await cdp.send("IO.read", { handle: stream });
    trace += r.data;
    if (r.eof) break;
  }
  await cdp.send("IO.close", { handle: stream });
  await writeFile(`${out}/${scenario}.trace.json`, trace);
  const events = JSON.parse(trace).traceEvents,
    counts = {};
  for (const e of events)
    if (
      e.ph === "X" &&
      [
        "Paint",
        "Layout",
        "UpdateLayoutTree",
        "RasterTask",
        "CompositeLayers",
        "FunctionCall",
        "RunTask",
      ].includes(e.name)
    ) {
      counts[e.name] ??= { count: 0, ms: 0 };
      counts[e.name].count++;
      counts[e.name].ms += (e.dur || 0) / 1000;
    }
  const frames = data.frames.sort((a, b) => a - b),
    q = (p) =>
      frames[Math.min(frames.length - 1, Math.floor(frames.length * p))] || 0;
  const row = {
    scenario,
    elapsed,
    cpuThrottle: 4,
    fps: frames.length / elapsed,
    frameMs: { p50: q(0.5), p95: q(0.95), p99: q(0.99) },
    slowFrames: frames.filter((n) => n > 25).length,
    mutations: data.mutations,
    longTasks: data.longTasks,
    timers: data.timers,
    dom: await cdp.send("Memory.getDOMCounters"),
    heap: after.JSHeapUsedSize,
    delta: Object.fromEntries(
      [
        "TaskDuration",
        "ScriptDuration",
        "LayoutDuration",
        "RecalcStyleDuration",
        "LayoutCount",
        "RecalcStyleCount",
      ].map((k) => [k, after[k] - before[k]]),
    ),
    traceEvents: counts,
  };
  results.push(row);
  console.log(JSON.stringify(row));
  await context.close();
}
await browser.close();
await writeFile(
  `${out}/summary.json`,
  JSON.stringify(
    {
      label,
      performanceMode: process.env.EVA_PROFILE_MODE || "standard",
      browser: "Chromium",
      viewport: "1366x768",
      note: "4x CPU throttle in headless Linux; renderer frame cadence and CDP timings, not physical GPU/FPS or phone battery measurement.",
      results,
    },
    null,
    2,
  ) + "\n",
);
