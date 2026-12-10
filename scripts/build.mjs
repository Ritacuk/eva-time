import "./notices.mjs";
import { prepareVendor } from "./prepare-vendor.mjs";
import {
  mkdir,
  cp,
  copyFile,
  readFile,
  writeFile,
  rm,
  readdir,
  stat,
} from "node:fs/promises";
import { copyRuntime, releaseInfo, runtimeFiles } from "./build-common.mjs";
await prepareVendor();
const info = await releaseInfo(),
  snapshot = "releases/" + info.id;
let previous = [];
try {
  const entries = await readdir("dist/releases");
  const dated = await Promise.all(
    entries.map(async (name) => ({
      name,
      time: (await stat("dist/releases/" + name)).mtimeMs,
    })),
  );
  previous = dated
    .sort((a, b) => b.time - a.time)
    .filter((x) => x.name !== info.id)
    .slice(0, 1)
    .map((x) => x.name);
  await rm(".toolchain/previous-release", { recursive: true, force: true });
  for (const name of previous)
    await cp("dist/releases/" + name, ".toolchain/previous-release/" + name, {
      recursive: true,
    });
} catch {}
await rm("dist", { recursive: true, force: true });
await copyRuntime("dist/" + snapshot, info);
for (const name of previous)
  await cp(".toolchain/previous-release/" + name, "dist/releases/" + name, {
    recursive: true,
  });
let index = await readFile("index.html", "utf8");
index = index.replace(
  /(src|href)="((?:app|vendor|public)\/[^"#]+)"/g,
  `$1="./${snapshot}/$2"`,
);
await writeFile("dist/index.html", index);
const manifest = JSON.parse(await readFile("manifest.webmanifest"));
manifest.name = "EVA Chrono " + info.version;
for (const icon of manifest.icons) icon.src = "./" + snapshot + "/" + icon.src;
await writeFile("dist/manifest.webmanifest", JSON.stringify(manifest, null, 2));
const assets = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  ...(await runtimeFiles()).map((file) => "./" + snapshot + "/" + file),
];
const sw = (await readFile("scripts/sw-template.js", "utf8"))
  .replace("__CACHE__", JSON.stringify("eva-chrono-release-" + info.id))
  .replace("__ASSETS__", JSON.stringify(assets));
await writeFile("dist/sw.js", sw);
for (const file of ["LICENSE", "README.md", "README.zh-CN.md", "README.en.md"])
  await copyFile(file, "dist/" + file);
await cp("docs", "dist/docs", { recursive: true });
await cp("public", "dist/public", { recursive: true });
await writeFile(
  "dist/build-info.json",
  JSON.stringify({ ...info, snapshot, assets }, null, 2),
);
await writeFile(
  "dist/启动说明.txt",
  "EVA Chrono " +
    info.version +
    " 静态 PWA\n解压后在本目录执行 python3 -m http.server 8080，然后打开 http://localhost:8080 。手机安装/离线需要该设备的 localhost 或可信 HTTPS。更新完整资源快照准备好后，可在应用中点击「更新」保存并安全刷新。\n",
);
console.log("Atomic offline PWA:", info.id);
