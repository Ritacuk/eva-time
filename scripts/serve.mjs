import http from "node:http";
import https from "node:https";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { parseArgs } from "node:util";
const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    port: { type: "string", default: "4173" },
    host: { type: "string", default: "0.0.0.0" },
    cert: { type: "string" },
    key: { type: "string" },
  },
});
const root = path.resolve(positionals[0] || ".");
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".txt": "text/plain",
};
const handler = async (req, res) => {
  try {
    const name = decodeURIComponent(
      new URL(req.url, "http://localhost").pathname,
    );
    if (name.split("/").some((segment) => segment.startsWith(".")))
      throw Error("private file");
    let file = path.resolve(root, "." + name);
    if (!file.startsWith(root + path.sep) && file !== root)
      throw Error("outside root");
    if ((await stat(file)).isDirectory()) file = path.join(file, "index.html");
    const content = await readFile(file);
    res.writeHead(200, {
      "Content-Type": types[path.extname(file)] || "application/octet-stream",
      "Cache-Control": "no-cache",
      "X-Content-Type-Options": "nosniff",
    });
    res.end(content);
  } catch {
    res.writeHead(404);
    res.end("Not found");
  }
};
const secure = values.cert && values.key;
const server = secure
  ? https.createServer(
      { cert: await readFile(values.cert), key: await readFile(values.key) },
      handler,
    )
  : http.createServer(handler);
server.listen(Number(values.port), values.host, () =>
  console.log(
    `EVA Chrono: ${secure ? "https" : "http"}://localhost:${values.port} (serving ${root})`,
  ),
);
