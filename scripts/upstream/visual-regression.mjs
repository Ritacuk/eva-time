import { chromium } from "@playwright/test";
import { createServer } from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { extname, join, resolve } from "node:path";
import { spawnSync } from "node:child_process";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
};

function startStaticServer(rootDir) {
  const root = resolve(rootDir);
  return new Promise((resolveServer) => {
    const server = createServer(async (req, res) => {
      try {
        const cleanPath = decodeURIComponent((req.url || "/").split("?")[0]);
        const target = join(root, cleanPath === "/" ? "index.html" : cleanPath);
        const data = await readFile(target);
        res.writeHead(200, {
          "content-type": MIME[extname(target)] || "application/octet-stream",
        });
        res.end(data);
      } catch {
        res.writeHead(404);
        res.end("Not found");
      }
    });
    server.listen(0, "127.0.0.1", () => {
      resolveServer({
        server,
        url: `http://127.0.0.1:${server.address().port}`,
      });
    });
  });
}

const CASES = [
  {
    name: "power-off",
    viewport: { width: 1366, height: 768 },
    state: { mode: "off", roe: false, eva05: false },
    deterministic: true,
  },
  {
    name: "eoe-external",
    viewport: { width: 1366, height: 768 },
    state: { mode: "external", roe: false, eva05: false },
    deterministic: true,
  },
  {
    name: "eoe-danger",
    viewport: { width: 1366, height: 768 },
    state: { mode: "internal", roe: false, eva05: false, danger: true },
    deterministic: false,
  },
  {
    name: "eoe-zero",
    viewport: { width: 1366, height: 768 },
    state: { mode: "zero", roe: false, eva05: false, danger: true },
    deterministic: true,
  },
  {
    name: "roe-external",
    viewport: { width: 1366, height: 768 },
    state: { mode: "external", roe: true, eva05: false },
    deterministic: true,
  },
  {
    name: "roe-blue-reserve",
    viewport: { width: 1366, height: 768 },
    state: { mode: "reserve", roe: true, eva05: false, blue: true },
    deterministic: true,
  },
  {
    name: "roe-dusk-atfield",
    viewport: { width: 1366, height: 768 },
    state: { mode: "external", roe: true, eva05: false, dusk: true },
    deterministic: true,
  },
  {
    name: "roe-beast",
    viewport: { width: 1366, height: 768 },
    state: { mode: "external", roe: true, eva05: false, beast: true },
    deterministic: false,
  },
  {
    name: "eva05-external",
    viewport: { width: 1366, height: 768 },
    state: { mode: "external", roe: true, eva05: true },
    deterministic: true,
  },
  {
    name: "eva05-danger",
    viewport: { width: 1366, height: 768 },
    state: { mode: "internal", roe: true, eva05: true, danger: true },
    deterministic: false,
  },
  {
    name: "android-landscape-roe",
    viewport: { width: 844, height: 390 },
    state: { mode: "external", roe: true, eva05: false },
    deterministic: true,
  },
];

const OUT_DIR = "docs/screenshots/upstream-1.8";
await mkdir(OUT_DIR, { recursive: true });

const appSrv = await startStaticServer(".");
const upSrv = await startStaticServer("upstream/eva-ui-pannel/src");

const browser = await chromium.launch();
const results = [];

async function prepPage(page, isApp) {
  // Freeze CSS animations & transitions for deterministic panel-area comparison,
  // hide EVA-Time external chrome (#controls) and disable drift during panel-only comparison.
  await page.addStyleTag({
    content: `
      *, *::before, *::after {
        animation-play-state: paused !important;
        transition: none !important;
      }
      ${
        isApp
          ? "#controls, #editBadge, #toast { display: none !important; } #evaView { translate: 0 0 !important; }"
          : ".cfg-mask, .cfg-panel { display: none !important; }"
      }
    `,
  });
}

try {
  for (const tc of CASES) {
    const upCtx = await browser.newContext({
      viewport: tc.viewport,
      deviceScaleFactor: 1,
    });
    const appCtx = await browser.newContext({
      viewport: tc.viewport,
      deviceScaleFactor: 1,
    });
    const upPage = await upCtx.newPage();
    const appPage = await appCtx.newPage();

    await upPage.goto(
      `${upSrv.url}/${encodeURIComponent("活動限界まで.html")}`,
      { waitUntil: "networkidle" },
    );
    await appPage.goto(`${appSrv.url}/`, { waitUntil: "networkidle" });
    await appPage.waitForFunction(() => window.EVA && window.chronoReady);
    await upPage.waitForFunction(() => window.EVA);

    await prepPage(upPage, false);
    await prepPage(appPage, true);

    // Apply identical state via EVA.set()
    await upPage.evaluate((s) => {
      window.EVA.set(s);
      const p = document.getElementById("panel");
      // Align panel scale to 1.0 or identical fit so bounding box pixels align 1:1
      p.style.transform = "translate(-50%,-50%) scale(0.6)";
    }, tc.state);

    await appPage.evaluate((s) => {
      window.EVA.set(s);
      const p = document.getElementById("panel");
      p.style.transform = "translate(-50%,-50%) scale(0.6)";
    }, tc.state);

    // Wait a tick for layout & paint
    await upPage.waitForTimeout(250);
    await appPage.waitForTimeout(250);

    const upPath = `${OUT_DIR}/${tc.name}-upstream.png`;
    const appPath = `${OUT_DIR}/${tc.name}-evatime.png`;

    await upPage.locator("#panel").screenshot({ path: upPath });
    await appPage.locator("#panel").screenshot({ path: appPath });

    // Compute pixel difference via Python Pillow
    const py = spawnSync(
      "python3",
      [
        "-c",
        `
import sys, json
from PIL import Image, ImageChops
a = Image.open(sys.argv[1]).convert('RGB')
b = Image.open(sys.argv[2]).convert('RGB')
if a.size != b.size:
    b = b.resize(a.size)
diff = ImageChops.difference(a, b)
px = list(diff.getdata())
total = len(px)
changed = sum(1 for r,g,bl in px if max(r,g,bl) > 8)
mean_err = sum((r+g+bl)/3.0 for r,g,bl in px) / total
print(json.dumps({"size": list(a.size), "diffPct": round(changed*100.0/total, 3), "meanChannelDiff": round(mean_err, 3)}))
`,
        upPath,
        appPath,
      ],
      { encoding: "utf8" },
    );

    const metrics =
      py.status === 0 ? JSON.parse(py.stdout.trim()) : { error: py.stderr };
    results.push({
      name: tc.name,
      viewport: `${tc.viewport.width}x${tc.viewport.height}`,
      deterministic: tc.deterministic,
      upstreamPng: upPath,
      evatimePng: appPath,
      ...metrics,
    });

    await upCtx.close();
    await appCtx.close();
  }
} finally {
  await browser.close();
  appSrv.server.close();
  upSrv.server.close();
}

await writeFile(
  `${OUT_DIR}/report.json`,
  JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      upstreamVersion: "1.8 (4019b7f)",
      cases: results,
    },
    null,
    2,
  ) + "\n",
);
console.log(JSON.stringify(results, null, 2));
