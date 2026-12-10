import { defineConfig } from "@playwright/test";
const port = Number(process.env.EVA_TEST_PORT || 4173);
const baseURL = `http://localhost:${port}`;
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 30000,
  expect: { timeout: 6000 },
  fullyParallel: false,
  workers: 1,
  reporter: [
    ["list"],
    ["json", { outputFile: "docs/test-results.json" }],
    ["html", { outputFolder: "playwright-report", open: "never" }],
  ],
  use: {
    baseURL,
    viewport: { width: 1366, height: 768 },
    timezoneId: "Asia/Shanghai",
    headless: true,
    launchOptions: { args: ["--no-sandbox"] },
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer:
    process.env.EVA_TEST_EXTERNAL === "1"
      ? undefined
      : {
          command: `node scripts/serve.mjs ${process.env.EVA_TEST_DIST === "1" ? "dist" : "."} --port ${port}`,
          url: baseURL,
          reuseExistingServer: true,
        },
});
