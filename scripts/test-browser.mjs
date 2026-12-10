import "./build-dev-sw.mjs";
import { spawn } from "node:child_process";
import net from "node:net";
import http from "node:http";
const port = await new Promise((resolve) => {
  const s = net.createServer().listen(0, "127.0.0.1", () => {
    const p = s.address().port;
    s.close(() => resolve(p));
  });
});
const server = spawn(
  process.execPath,
  [
    "scripts/serve.mjs",
    process.env.EVA_TEST_DIST === "1" ? "dist" : ".",
    "--port",
    String(port),
  ],
  { stdio: ["ignore", "pipe", "inherit"] },
);
let ready = false;
for (let n = 0; n < 100; n++) {
  ready = await new Promise((r) => {
    const req = http.get(`http://127.0.0.1:${port}`, (res) => {
      res.resume();
      r(res.statusCode === 200);
    });
    req.on("error", () => r(false));
    req.setTimeout(300, () => {
      req.destroy();
      r(false);
    });
  });
  if (ready) break;
  await new Promise((r) => setTimeout(r, 50));
}
if (!ready) {
  server.kill();
  throw Error("测试服务器无法启动");
}
try {
  const child = spawn(
    process.execPath,
    ["node_modules/@playwright/test/cli.js", "test", ...process.argv.slice(2)],
    {
      stdio: "inherit",
      env: {
        ...process.env,
        EVA_TEST_PORT: String(port),
        EVA_TEST_EXTERNAL: "1",
      },
    },
  );
  const code = await new Promise((r) => child.on("exit", r));
  process.exitCode = code || 0;
} finally {
  server.kill("SIGTERM");
}
